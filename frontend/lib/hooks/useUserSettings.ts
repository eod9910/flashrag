import { useState, useEffect } from 'react';
import { useToast } from "@/hooks/use-toast";

// Define the types for API providers
export type ApiProvider = 'openai' | 'huggingface' | 'gemini' | 'azure' | 'anthropic' | 'local';

// Define the type for API key entries
export interface ApiKeyEntry {
  provider: ApiProvider;
  apiKey: string;
  isEnabled: boolean;
  name?: string;
  model?: string;
  endpoint?: string;
  description?: string;
}

// Define the type for user settings
interface UserSettings {
  // Legacy settings
  openaiApiKey?: string;
  geminiApiKey?: string;
  huggingfaceApiKey?: string;
  useLocalModels?: boolean;
  localModelPath?: string;
  
  // Enhanced API management settings
  apiKeys?: ApiKeyEntry[];
  activeApiProvider?: ApiProvider;
  handwritingRecognitionEnabled?: boolean;
  
  // Service-specific provider mappings
  serviceProviders: {
    rag: string;
    embeddings: string;
    handwriting: string;
    chat: string;
    metadataExtraction: string;
  };
  
  // LightRAG Config Fields
  lightragEmbeddingProvider?: string;
  lightragEmbeddingModel?: string;
  lightragEmbeddingApiKey?: string;
}

export function useUserSettings() {
  const { toast } = useToast();
  
  const [settings, setSettings] = useState<UserSettings>({
    apiKeys: [],
    serviceProviders: {
      rag: '',
      embeddings: '',
      handwriting: '',
      chat: '',
      metadataExtraction: '',
    },
    lightragEmbeddingProvider: 'openai',
    lightragEmbeddingModel: 'text-embedding-3-small'
  });
  const [isLoaded, setIsLoaded] = useState(false);

  // Load settings on first render
  useEffect(() => {
    const loadSettings = async () => {
      try {
        // Try to load settings from localStorage
        const savedSettings = localStorage.getItem('flashrag_settings');
        let currentSettings: UserSettings = {
          serviceProviders: { rag: '', embeddings: '', handwriting: '', chat: '', metadataExtraction: '' },
          lightragEmbeddingProvider: 'openai',
          lightragEmbeddingModel: 'text-embedding-3-small'
        };
        
        if (savedSettings) {
          try {
            currentSettings = JSON.parse(savedSettings);
            
            // Ensure defaults are present if loading old settings missing new keys
            currentSettings.serviceProviders = currentSettings.serviceProviders || { rag: '', embeddings: '', handwriting: '', chat: '', metadataExtraction: '' };
            currentSettings.lightragEmbeddingProvider = currentSettings.lightragEmbeddingProvider || 'openai';
            currentSettings.lightragEmbeddingModel = currentSettings.lightragEmbeddingModel || 'text-embedding-3-small';
            currentSettings.lightragEmbeddingApiKey = currentSettings.lightragEmbeddingApiKey || '';
            
            setSettings(currentSettings);
          } catch (e) {
            console.error('Error parsing saved settings:', e);
          }
        }
        
        // Then try to fetch from backend to get the most up-to-date serviceProviders
        try {
          // Using absolute path to backend
          const response = await fetch('http://localhost:3001/api/settings'); 
          
          if (response.ok) {
            const data = await response.json();
            
            if (data.success && data.settings) {
              // Merge backend serviceProviders with potentially newer local settings
              const mergedSettings = {
                ...currentSettings,
                serviceProviders: data.settings.serviceProviders || currentSettings.serviceProviders,
                lightragEmbeddingProvider: currentSettings.lightragEmbeddingProvider || 'openai',
                lightragEmbeddingModel: currentSettings.lightragEmbeddingModel || 'text-embedding-3-small',
                lightragEmbeddingApiKey: currentSettings.lightragEmbeddingApiKey || ''
              };
              
              setSettings(mergedSettings);
              // Update localStorage with fully merged settings
              localStorage.setItem('flashrag_settings', JSON.stringify(mergedSettings));
            }
          } else {
            console.warn(`API returned ${response.status}, using local settings`);
          }
        } catch (error) {
          console.error('Error fetching settings from API:', error);
        }
      } catch (error) {
        console.error('Error in loadSettings:', error);
      } finally {
        setIsLoaded(true);
      }
    };

    loadSettings();
  }, []);

  // Function to update settings (now also saves to backend)
  const updateSettings = (newSettings: Partial<UserSettings>) => {
    const updatedSettings = { ...settings, ...newSettings };
    setSettings(updatedSettings);
    localStorage.setItem('flashrag_settings', JSON.stringify(updatedSettings));
    
    // --- Trigger Backend Save --- 
    // Extract only the settings the backend endpoint expects
    const settingsToSave = {
      serviceProviders: updatedSettings.serviceProviders,
      lightragEmbeddingProvider: updatedSettings.lightragEmbeddingProvider,
      lightragEmbeddingModel: updatedSettings.lightragEmbeddingModel,
      lightragEmbeddingApiKey: updatedSettings.lightragEmbeddingApiKey
    };
    
    try {
      fetch('http://localhost:3001/api/settings/service-providers', { 
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(settingsToSave),
      })
      .then(async response => { // Make async to await response.json()
          if (!response.ok) {
              const errData = await response.json().catch(() => ({})); // Gracefully handle no JSON body
              console.error('Backend error saving settings:', response.status, errData);
              // Show error toast
              toast({
                title: "Error Saving Settings",
                description: `Failed to save settings to backend. ${errData.error || 'Please try again.'}`,
                variant: "destructive",
              });
          } else {
              console.log(`Successfully saved settings to backend.`);
              const data = await response.json();
              // Check if LightRAG config changed and show persistent toast if needed
              if (data.lightragConfigChanged) {
                  toast({
                    title: "LightRAG Settings Updated",
                    description: "Restart the LightRAG service for changes to take effect.",
                    variant: "default", 
                    duration: Infinity, // Make it persistent until dismissed
                    // You might want to add an action button here later to trigger the restart API
                  });
              } else {
                  // Show standard success toast if no restart needed (or handled elsewhere)
                  // Potentially redundant if saveSettings in page.tsx shows one?
                  // Let's comment this out for now to avoid double toasts
                  /*
                  toast({
                      title: "Settings Saved",
                      description: "Settings saved to backend.",
                  });
                  */
              }
          }
      })
      .catch(err => {
          console.error('Failed to save settings to backend (fetch error):', err);
           toast({
                title: "Network Error",
                description: "Could not connect to backend to save settings.",
                variant: "destructive",
            });
      });
    } catch (error) {
      console.error('Error constructing request to save settings to backend:', error);
       toast({
            title: "Client Error",
            description: "Could not prepare settings data to send to backend.",
            variant: "destructive",
        });
    }
  };
  
  // Function to add or update an API key
  const addApiKey = (entry: ApiKeyEntry) => {
    const existingKeys = settings.apiKeys || [];
    const existingIndex = existingKeys.findIndex(k => 
      k.provider === entry.provider && 
      k.model === entry.model && 
      k.endpoint === entry.endpoint
    );
    
    let updatedKeys;
    if (existingIndex >= 0) {
      updatedKeys = [...existingKeys];
      updatedKeys[existingIndex] = entry;
    } else {
      updatedKeys = [...existingKeys, entry];
    }
    
    // Only update local state + localStorage now
    // Backend save happens when general 'Save Settings' is clicked via updateSettings
    const updatedSettings = { ...settings, apiKeys: updatedKeys };
    setSettings(updatedSettings);
    localStorage.setItem('flashrag_settings', JSON.stringify(updatedSettings));
  };
  
  // Function to remove an API key
  const removeApiKey = (provider: ApiProvider, model?: string, endpoint?: string) => {
    const existingKeys = settings.apiKeys || [];
    const updatedKeys = existingKeys.filter(k => 
      !(k.provider === provider && 
        (model ? k.model === model : true) && 
        (endpoint ? k.endpoint === endpoint : true))
    );
     // Only update local state + localStorage now
    const updatedSettings = { ...settings, apiKeys: updatedKeys };
    setSettings(updatedSettings);
    localStorage.setItem('flashrag_settings', JSON.stringify(updatedSettings));
  };
  
  // Function to set the active API provider
  const setActiveApiProvider = (provider: ApiProvider) => {
     // Only update local state + localStorage now
    const updatedSettings = { ...settings, activeApiProvider: provider };
    setSettings(updatedSettings);
    localStorage.setItem('flashrag_settings', JSON.stringify(updatedSettings));
  };

  return {
    settings,
    updateSettings,
    isLoaded,
    addApiKey,
    removeApiKey,
    setActiveApiProvider,
  };
} 