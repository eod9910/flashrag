import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";

export type ApiProvider = "openai" | "huggingface" | "gemini" | "azure" | "anthropic" | "local";

export interface ApiKeyEntry {
  provider: ApiProvider;
  apiKey?: string;
  isEnabled: boolean;
  name?: string;
  model?: string;
  endpoint?: string;
  description?: string;
}

export interface ServiceProviders {
  rag: string;
  embeddings: string;
  handwriting: string;
  chat: string;
  metadataExtraction: string;
}

export interface UserSettings {
  openaiApiKey?: string;
  geminiApiKey?: string;
  huggingfaceApiKey?: string;
  useLocalModels?: boolean;
  localModelPath?: string;
  apiKeys?: ApiKeyEntry[];
  activeApiProvider?: ApiProvider;
  handwritingRecognitionEnabled?: boolean;
  serviceProviders: ServiceProviders;
  lightragEmbeddingProvider?: string;
  lightragEmbeddingModel?: string;
  lightragEmbeddingApiKey?: string;
}

const defaultServiceProviders: ServiceProviders = {
  rag: "",
  embeddings: "",
  handwriting: "",
  chat: "",
  metadataExtraction: "",
};

const defaultSettings: UserSettings = {
  apiKeys: [],
  serviceProviders: defaultServiceProviders,
  lightragEmbeddingProvider: "openai",
  lightragEmbeddingModel: "text-embedding-3-small",
  lightragEmbeddingApiKey: "",
};

function normalizeServiceProviders(value?: Partial<ServiceProviders>): ServiceProviders {
  return {
    ...defaultServiceProviders,
    ...(value || {}),
  };
}

function normalizeSettings(value?: Partial<UserSettings>): UserSettings {
  return {
    ...defaultSettings,
    ...(value || {}),
    serviceProviders: normalizeServiceProviders(value?.serviceProviders),
    apiKeys: value?.apiKeys || [],
  };
}

function sanitizeApiKeysForStorage(apiKeys?: ApiKeyEntry[]): ApiKeyEntry[] {
  return (apiKeys || []).map(({ apiKey, ...entry }) => entry);
}

function sanitizeSettingsForStorage(settings: UserSettings): UserSettings {
  return {
    ...settings,
    apiKeys: sanitizeApiKeysForStorage(settings.apiKeys),
    lightragEmbeddingApiKey: "",
  };
}

function saveLocalSettings(settings: UserSettings) {
  localStorage.setItem("flashrag_settings", JSON.stringify(sanitizeSettingsForStorage(settings)));
}

export function useUserSettings() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      let currentSettings = defaultSettings;

      try {
        const savedSettings = localStorage.getItem("flashrag_settings");

        if (savedSettings) {
          currentSettings = normalizeSettings(JSON.parse(savedSettings));
          setSettings(currentSettings);
        }

        try {
          const response = await fetch("/api/settings");

          if (response.ok) {
            const data = await response.json();

            if (data.success && data.settings) {
              const mergedSettings = normalizeSettings({
                ...currentSettings,
                serviceProviders: data.settings.serviceProviders || currentSettings.serviceProviders,
                lightragEmbeddingProvider:
                  currentSettings.lightragEmbeddingProvider || data.settings.lightragEmbeddingProvider,
                lightragEmbeddingModel: currentSettings.lightragEmbeddingModel || data.settings.lightragEmbeddingModel,
              });

              setSettings(mergedSettings);
              saveLocalSettings(mergedSettings);
            }
          } else {
            console.warn(`API returned ${response.status}, using local settings`);
          }
        } catch (error) {
          console.error("Error fetching settings from API:", error);
        }
      } catch (error) {
        console.error("Error in loadSettings:", error);
      } finally {
        setIsLoaded(true);
      }
    };

    loadSettings();
  }, []);

  const persistSettings = (updatedSettings: UserSettings) => {
    setSettings(updatedSettings);
    saveLocalSettings(updatedSettings);
  };

  const updateSettings = (newSettings: Partial<UserSettings>) => {
    const updatedSettings = normalizeSettings({ ...settings, ...newSettings });
    persistSettings(updatedSettings);

    const settingsToSave = {
      serviceProviders: updatedSettings.serviceProviders,
      lightragEmbeddingProvider: updatedSettings.lightragEmbeddingProvider,
      lightragEmbeddingModel: updatedSettings.lightragEmbeddingModel,
      lightragEmbeddingApiKey: updatedSettings.lightragEmbeddingApiKey,
    };

    fetch("/api/settings/service-providers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(settingsToSave),
    })
      .then(async (response) => {
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          console.error("Backend error saving settings:", response.status, errData);
          toast({
            title: "Error Saving Settings",
            description: `Failed to save settings to backend. ${errData.error || "Please try again."}`,
            variant: "destructive",
          });
          return;
        }

        const data = await response.json().catch(() => ({}));
        if (data.lightragConfigChanged) {
          toast({
            title: "LightRAG Settings Updated",
            description: "Restart the LightRAG service for changes to take effect.",
            variant: "default",
            duration: Infinity,
          });
        }
      })
      .catch((err) => {
        console.error("Failed to save settings to backend (fetch error):", err);
        toast({
          title: "Network Error",
          description: "Could not connect to backend to save settings.",
          variant: "destructive",
        });
      });
  };

  const addApiKey = (entry: ApiKeyEntry) => {
    const existingKeys = settings.apiKeys || [];
    const existingIndex = existingKeys.findIndex(
      (key) => key.provider === entry.provider && key.model === entry.model && key.endpoint === entry.endpoint,
    );

    const updatedKeys = [...existingKeys];
    if (existingIndex >= 0) {
      updatedKeys[existingIndex] = entry;
    } else {
      updatedKeys.push(entry);
    }

    persistSettings({ ...settings, apiKeys: updatedKeys });

    if (entry.apiKey) {
      fetch("/api/settings/savekeys", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ apiKeys: [entry] }),
      }).catch((err) => {
        console.error("Failed to save API key to backend:", err);
      });
    }
  };

  const removeApiKey = (provider: ApiProvider, model?: string, endpoint?: string) => {
    const updatedKeys = (settings.apiKeys || []).filter(
      (key) =>
        !(key.provider === provider && (model ? key.model === model : true) && (endpoint ? key.endpoint === endpoint : true)),
    );

    persistSettings({ ...settings, apiKeys: updatedKeys });
  };

  const setActiveApiProvider = (provider: ApiProvider) => {
    persistSettings({ ...settings, activeApiProvider: provider });
  };

  const setServiceProvider = (service: keyof ServiceProviders, value: string) => {
    updateSettings({
      serviceProviders: {
        ...settings.serviceProviders,
        [service]: value,
      },
    });
  };

  return {
    settings,
    updateSettings,
    isLoaded,
    addApiKey,
    removeApiKey,
    setActiveApiProvider,
    setServiceProvider,
  };
}
