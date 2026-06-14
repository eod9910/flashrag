"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { useUserSettings, ApiProvider, ApiKeyEntry } from "@/lib/hooks/useUserSettings"
import { useSearchParams } from "next/navigation"
import { Trash, Plus, Key } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

// Update the ApiKeyEntry interface (should also be updated in useUserSettings.ts)
export interface ApiKeyEntry {
  provider: ApiProvider;
  apiKey: string;
  isEnabled: boolean;
  name?: string;
  model?: string;
  endpoint?: string;
  description?: string;
}

export default function SettingsPage() {
  const { toast } = useToast()
  const searchParams = useSearchParams()
  const defaultTab = searchParams.get('tab') || 'api'
  const { settings, updateSettings, addApiKey, setActiveApiProvider, isLoaded, setServiceProvider } = useUserSettings()

  // Add state for form fields
  const [name, setName] = useState("John Doe")
  const [email, setEmail] = useState("john@example.com")
  const [useLocalModels, setUseLocalModels] = useState(false)
  const [localModelPath, setLocalModelPath] = useState("/models/embeddings/")
  const [reminderTime, setReminderTime] = useState("18:00")
  const [autoFlipDelay, setAutoFlipDelay] = useState("5")

  // API management state
  const [apiKeys, setApiKeys] = useState<ApiKeyEntry[]>([])
  
  // Service-specific provider mappings
  const [serviceProviders, setServiceProviders] = useState<Record<string, string>>({
    rag: '',
    embeddings: '',
    handwriting: '',
    chat: '',
    metadataExtraction: '',
  })
  
  // New API key dialog state
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [newApiProvider, setNewApiProvider] = useState<ApiProvider>('openai')
  const [newApiKey, setNewApiKey] = useState('')
  const [newApiName, setNewApiName] = useState('')
  const [newApiModel, setNewApiModel] = useState('')
  const [newApiEndpoint, setNewApiEndpoint] = useState('')
  const [newApiDescription, setNewApiDescription] = useState('')

  // --- Add State for LightRAG Config ---
  const [lightragEmbeddingProvider, setLightragEmbeddingProvider] = useState<string>('openai');
  const [lightragEmbeddingModel, setLightragEmbeddingModel] = useState<string>('text-embedding-3-small');
  const [lightragEmbeddingApiKey, setLightragEmbeddingApiKey] = useState<string>('');
  // -------------------------------------

  // Load settings when they're available
  useEffect(() => {
    if (isLoaded) {
      // Load old settings
      setUseLocalModels(settings.useLocalModels || false)
      setLocalModelPath(settings.localModelPath || '/models/embeddings/')
      
      // Load API settings
      setApiKeys(settings.apiKeys || [])
      
      // Load service provider mappings if available
      if (settings.serviceProviders) {
        setServiceProviders(settings.serviceProviders)
      }
      
      // --- Load LightRAG Config State ---
      setLightragEmbeddingProvider(settings.lightragEmbeddingProvider || 'openai');
      setLightragEmbeddingModel(settings.lightragEmbeddingModel || 'text-embedding-3-small');
      setLightragEmbeddingApiKey(settings.lightragEmbeddingApiKey || '');
      // ----------------------------------
    }
  }, [isLoaded, settings])

  const saveSettings = async () => {
    // Save settings to localStorage
    updateSettings({
      // General settings
      useLocalModels,
      localModelPath,
      
      // API management
      apiKeys,
      serviceProviders,
      
      // --- Add LightRAG Config State ---
      lightragEmbeddingProvider,
      lightragEmbeddingModel,
      lightragEmbeddingApiKey
      // ----------------------------------
    });

    toast({
      title: "Settings Saved",
      description: "Your settings have been updated successfully.",
    });
  }
  
  const handleAddNewApiKey = () => {
    // Create a display name if not provided (Provider + Model)
    const displayName = newApiName || 
      `${newApiProvider.charAt(0).toUpperCase() + newApiProvider.slice(1)}${newApiModel ? ` (${newApiModel})` : ''}`;
    
    const newEntry: ApiKeyEntry = {
      provider: newApiProvider,
      apiKey: newApiKey,
      isEnabled: true,
      name: displayName,
      model: newApiModel || undefined,
      endpoint: newApiEndpoint || undefined,
      description: newApiDescription || undefined
    }
    
    // Add to local state
    const existingIndex = apiKeys.findIndex(k => 
      k.provider === newApiProvider && 
      k.model === newApiModel && 
      k.endpoint === newApiEndpoint
    );
    
    let updatedKeys: ApiKeyEntry[]
    
    if (existingIndex >= 0) {
      updatedKeys = [...apiKeys]
      updatedKeys[existingIndex] = newEntry
    } else {
      updatedKeys = [...apiKeys, newEntry]
    }
    
    setApiKeys(updatedKeys)
    
    // Add to settings
    addApiKey(newEntry)
    
    // Reset form
    setNewApiKey('')
    setNewApiName('')
    setNewApiModel('')
    setNewApiEndpoint('')
    setNewApiDescription('')
    setShowAddDialog(false)
    
    toast({
      title: "API Key Added",
      description: `${displayName} API key has been added successfully.`,
    })
  }

  // Helper to get provider value string from components
  const getProviderValueString = (provider: string, model?: string, endpoint?: string) => {
    return `${provider}:${model || ''}:${endpoint || ''}`;
  }
  
  // Helper to update a service provider mapping
  const updateServiceProviderMapping = (service: string, value: string) => {
    // Update local state
    setServiceProviders(prev => ({
      ...prev,
      [service]: value
    }));
    
    // Update hook state (also handles backend save)
    setServiceProvider(service, value);
  }
  
  // Helper to remove an API key
  const removeApiKeyHandler = (key: ApiKeyEntry) => {
    const updatedKeys = apiKeys.filter(k => 
      !(k.provider === key.provider && 
        k.model === key.model && 
        k.endpoint === key.endpoint)
    );
    setApiKeys(updatedKeys);
    
    // Update settings (no need to explicitly update backend)
    updateSettings({ apiKeys: updatedKeys });
    
    toast({
      title: "API Key Removed",
      description: `${key.name || key.provider} API key has been removed.`,
    });
  }

  return (
    <div className="container py-6 pt-16">
      <h1 className="text-3xl font-bold mb-6">FlashRAG Settings</h1>

      <Tabs defaultValue={defaultTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="study">Study Preferences</TabsTrigger>
          <TabsTrigger value="api">API & Services</TabsTrigger>
        </TabsList>

        <TabsContent value="account">
          <Card>
            <CardHeader>
              <CardTitle>Account Settings</CardTitle>
              <CardDescription>Manage your account information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" defaultValue="••••••••••••" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Select defaultValue="student">
                  <SelectTrigger id="role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="teacher">Teacher</SelectItem>
                    <SelectItem value="admin">Administrator</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
            <CardFooter>
              <Button onClick={saveSettings} className="ml-auto">
                Save Changes
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="appearance">
          <Card>
            <CardHeader>
              <CardTitle>Appearance Settings</CardTitle>
              <CardDescription>Customize the look and feel of the application</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="theme">Theme</Label>
                <Select defaultValue="system">
                  <SelectTrigger id="theme">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="dark">Dark</SelectItem>
                    <SelectItem value="system">System</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="font-size">Font Size</Label>
                <Select defaultValue="medium">
                  <SelectTrigger id="font-size">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="small">Small</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="large">Large</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="animations">Enable Animations</Label>
                <Switch id="animations" defaultChecked />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="compact-mode">Compact Mode</Label>
                <Switch id="compact-mode" />
              </div>
            </CardContent>
            <CardFooter>
              <Button onClick={saveSettings} className="ml-auto">
                Save Changes
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="study">
          <Card>
            <CardHeader>
              <CardTitle>Study Preferences</CardTitle>
              <CardDescription>Configure your study experience</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cards-per-session">Cards Per Study Session</Label>
                <Select defaultValue="20">
                  <SelectTrigger id="cards-per-session">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10 cards</SelectItem>
                    <SelectItem value="20">20 cards</SelectItem>
                    <SelectItem value="30">30 cards</SelectItem>
                    <SelectItem value="50">50 cards</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="spaced-repetition">Spaced Repetition Algorithm</Label>
                <Select defaultValue="sm2">
                  <SelectTrigger id="spaced-repetition">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sm2">SM-2</SelectItem>
                    <SelectItem value="fsrs">FSRS</SelectItem>
                    <SelectItem value="leitner">Leitner System</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="auto-flip">Auto-flip Cards</Label>
                <Switch id="auto-flip" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="auto-flip-delay">Auto-flip Delay (seconds)</Label>
                <Input
                  id="auto-flip-delay"
                  type="number"
                  value={autoFlipDelay}
                  onChange={(e) => setAutoFlipDelay(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="daily-reminder">Daily Study Reminder</Label>
                <Switch id="daily-reminder" defaultChecked />
              </div>

              <div className="space-y-2">
                <Label htmlFor="reminder-time">Reminder Time</Label>
                <Input
                  id="reminder-time"
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="local-model-path">Local Model Path (for offline use)</Label>
                <Input
                  id="local-model-path"
                  value={localModelPath}
                  onChange={(e) => setLocalModelPath(e.target.value)}
                  disabled={!useLocalModels}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="use-local-models">Use Local Models When Available</Label>
                <Switch 
                  id="use-local-models" 
                  checked={useLocalModels}
                  onCheckedChange={setUseLocalModels}
                />
              </div>
            </CardContent>
            <CardFooter>
              <Button onClick={saveSettings} className="ml-auto">
                Save Changes
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="api">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* --- API Key Management Card --- */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>API Keys & Service Providers</span>
                  <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm">
                        <Plus className="h-4 w-4 mr-2" />
                        Add API Key
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add New API Key</DialogTitle>
                        <DialogDescription>
                          Add a new API key for AI services
                        </DialogDescription>
                      </DialogHeader>
                      
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="new-provider">Provider</Label>
                          <Select 
                            value={newApiProvider} 
                            onValueChange={(value: ApiProvider) => setNewApiProvider(value)}
                          >
                            <SelectTrigger id="new-provider">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="openai">OpenAI</SelectItem>
                              <SelectItem value="gemini">Google (Gemini)</SelectItem>
                              <SelectItem value="huggingface">HuggingFace</SelectItem>
                              <SelectItem value="azure">Azure Cognitive Services</SelectItem>
                              <SelectItem value="anthropic">Anthropic (Claude)</SelectItem>
                              <SelectItem value="local">Local Model</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="new-name">Display Name (Optional)</Label>
                          <Input 
                            id="new-name" 
                            value={newApiName}
                            onChange={(e) => setNewApiName(e.target.value)}
                            placeholder="e.g., Personal OpenAI, Work Gemini" 
                          />
                          <p className="text-xs text-muted-foreground">
                            A friendly name for this API key in dropdown menus
                          </p>
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="new-model">Model (Optional)</Label>
                          <Input 
                            id="new-model" 
                            value={newApiModel}
                            onChange={(e) => setNewApiModel(e.target.value)}
                            placeholder={
                              newApiProvider === 'openai' 
                                ? 'e.g., gpt-4-turbo, gpt-4o' 
                                : newApiProvider === 'gemini'
                                ? 'e.g., gemini-1.5-pro, gemini-1.5-flash'
                                : 'e.g., claude-3-opus'
                            }
                          />
                          <p className="text-xs text-muted-foreground">
                            The specific model to use with this provider
                          </p>
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="new-key">API Key</Label>
                          <Input 
                            id="new-key" 
                            type="password"
                            value={newApiKey}
                            onChange={(e) => setNewApiKey(e.target.value)}
                            placeholder="Enter your API key"
                          />
                        </div>
                        
                        {(newApiProvider === 'azure' || newApiProvider === 'local' || newApiProvider === 'huggingface') && (
                          <div className="space-y-2">
                            <Label htmlFor="new-endpoint">
                              {newApiProvider === 'local' ? 'Model Path' : 'API Endpoint'}
                            </Label>
                            <Input 
                              id="new-endpoint" 
                              value={newApiEndpoint}
                              onChange={(e) => setNewApiEndpoint(e.target.value)}
                              placeholder={
                                newApiProvider === 'azure' 
                                  ? 'https://your-resource.cognitiveservices.azure.com/' 
                                  : newApiProvider === 'local'
                                  ? '/path/to/local/model'
                                  : 'https://api-inference.huggingface.co/models/...'
                              }
                            />
                          </div>
                        )}
                        
                        <div className="space-y-2">
                          <Label htmlFor="new-description">Description (Optional)</Label>
                          <Input 
                            id="new-description" 
                            value={newApiDescription}
                            onChange={(e) => setNewApiDescription(e.target.value)}
                            placeholder="e.g., Personal key for embeddings"
                          />
                        </div>
                      </div>
                      
                      <DialogFooter>
                        <Button 
                          variant="outline" 
                          onClick={() => setShowAddDialog(false)}
                        >
                          Cancel
                        </Button>
                        <Button 
                          onClick={handleAddNewApiKey}
                          disabled={!newApiKey} // Disable if no API key
                        >
                          Add API Key
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </CardTitle>
                <CardDescription>
                  Add API keys and configure which provider to use for different services
                </CardDescription>
              </CardHeader>
              
              <CardContent className="space-y-8">
                {/* Your API Keys Section */}
                {apiKeys.length > 0 ? (
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Your API Keys</h3>
                    <div className="space-y-3">
                      {apiKeys.map((key, index) => (
                        <div key={`key-${index}`} className="flex items-center justify-between p-3 border rounded-md">
                          <div className="flex-1">
                            <div className="font-medium">{key.name || key.provider}</div>
                            <div className="text-sm text-muted-foreground">
                              {key.provider.toUpperCase()} 
                              {key.model && ` • ${key.model}`}
                              {key.endpoint && ` • ${key.endpoint}`}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {key.apiKey ? '••••' + key.apiKey.slice(-4) : 'No API key set'}
                            </div>
                          </div>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            onClick={() => removeApiKeyHandler(key)}
                            className="text-destructive"
                          >
                            <Trash className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-center border border-dashed rounded-lg">
                    <Key className="w-12 h-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-1">No API Keys Added</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Add at least one API key to start using FlashRAG services.
                    </p>
                    <Button 
                      variant="outline" 
                      onClick={() => setShowAddDialog(true)}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Your First API Key
                    </Button>
                  </div>
                )}
                
                {/* Service-Specific Providers Section */}
                {apiKeys.length > 0 && (
                  <div className="space-y-4 pt-4 border-t">
                    <h3 className="text-lg font-medium">Service-Specific Providers & Models</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Configure both the API provider AND specific model to use for each service
                    </p>
                    
                    <div className="space-y-6">
                      {/* RAG Service Configuration */}
                      <div className="p-4 border rounded-md">
                        <h4 className="text-md font-medium mb-2">RAG (Retrieval-Augmented Generation)</h4>
                        <p className="text-xs text-muted-foreground mb-4">
                          Used for retrieving information from large documents. Recommended: Gemini 1.5 Pro (1M token window)
                        </p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Provider Selection */}
                          <div className="space-y-2">
                            <Label htmlFor="rag-provider">Select Provider</Label>
                            <Select 
                              value={serviceProviders.rag?.split(':')[0] || ''} 
                              onValueChange={(provider) => {
                                // Update settings directly
                                const currentSettings = serviceProviders;
                                updateSettings({ 
                                    serviceProviders: { 
                                        ...currentSettings, 
                                        rag: provider // Just provider, model gets set below
                                    }
                                });
                              }}
                            >
                              <SelectTrigger id="rag-provider">
                                <SelectValue placeholder="Select a provider" />
                              </SelectTrigger>
                              <SelectContent>
                                {/* Create a unique list of providers from the API keys */}
                                {Array.from(new Set(apiKeys
                                  .filter(k => k.isEnabled !== false)
                                  .map(k => k.provider)))
                                  .map((provider, idx) => (
                                    <SelectItem key={`rag-provider-${idx}`} value={provider}>
                                      {provider.charAt(0).toUpperCase() + provider.slice(1)}
                                    </SelectItem>
                                  ))
                                }
                              </SelectContent>
                            </Select>
                          </div>
                          
                          {/* Model Selection - only show if provider is selected */}
                          {serviceProviders.rag?.split(':')[0] && (
                            <div className="space-y-2">
                              <Label htmlFor="rag-model">Enter Specific Model</Label>
                              <Input
                                id="rag-model"
                                value={serviceProviders.rag?.split(':')[1] || ''} 
                                onChange={(e) => {
                                  const provider = serviceProviders.rag?.split(':')[0] || '';
                                  const model = e.target.value;
                                  const valueString = model ? getProviderValueString(provider, model, '') : provider;
                                  // Update settings directly
                                  const currentSettings = serviceProviders;
                                  updateSettings({ 
                                      serviceProviders: { 
                                          ...currentSettings, 
                                          rag: valueString
                                      }
                                  });
                                }}
                                placeholder={
                                  serviceProviders.rag?.split(':')[0] === 'openai' 
                                    ? 'e.g., gpt-4-turbo, gpt-4o' 
                                    : serviceProviders.rag?.split(':')[0] === 'gemini'
                                    ? 'e.g., gemini-1.5-pro (recommended for 1M token context)' 
                                    : 'Enter model name'
                                }
                              />
                              <p className="text-xs text-muted-foreground">
                                Required: Type the exact model name to use for RAG queries
                              </p>
                            </div>
                          )}
                        </div>
                        
                        {/* Display the selected configuration */}
                        {serviceProviders.rag && (
                          <div className="mt-4 p-2 bg-muted rounded-md">
                            <p className="text-sm font-medium">Selected Configuration:</p>
                            <p className="text-sm">
                              Provider: <span className="font-semibold">{serviceProviders.rag.split(':')[0]}</span>
                              {serviceProviders.rag.split(':')[1] && (
                                <>, Model: <span className="font-semibold">{serviceProviders.rag.split(':')[1]}</span></>
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                      
                      {/* Embeddings Service Configuration */}
                      <div className="p-4 border rounded-md">
                        <h4 className="text-md font-medium mb-2">Chunking & Embeddings</h4>
                        <p className="text-xs text-muted-foreground mb-4">
                          Used for document chunking and generating embeddings. Recommended: OpenAI text-embedding-3-small
                        </p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Provider Selection */}
                          <div className="space-y-2">
                            <Label htmlFor="embeddings-provider">Select Provider</Label>
                            <Select 
                              value={serviceProviders.embeddings?.split(':')[0] || ''} 
                              onValueChange={(provider) => {
                                // Update settings directly
                                const currentSettings = serviceProviders;
                                updateSettings({ 
                                    serviceProviders: { 
                                        ...currentSettings, 
                                        embeddings: provider // Just provider
                                    }
                                });
                              }}
                            >
                              <SelectTrigger id="embeddings-provider">
                                <SelectValue placeholder="Select a provider" />
                              </SelectTrigger>
                              <SelectContent>
                                {/* Create a unique list of providers from the API keys */}
                                {Array.from(new Set(apiKeys
                                  .filter(k => k.isEnabled !== false)
                                  .map(k => k.provider)))
                                  .map((provider, idx) => (
                                    <SelectItem key={`embeddings-provider-${idx}`} value={provider}>
                                      {provider.charAt(0).toUpperCase() + provider.slice(1)}
                                    </SelectItem>
                                  ))
                                }
                              </SelectContent>
                            </Select>
                          </div>
                          
                          {/* Model Selection - only show if provider is selected */}
                          {serviceProviders.embeddings?.split(':')[0] && (
                            <div className="space-y-2">
                              <Label htmlFor="embeddings-model">Enter Specific Model</Label>
                              <Input
                                id="embeddings-model"
                                value={serviceProviders.embeddings?.split(':')[1] || ''} 
                                onChange={(e) => {
                                  const provider = serviceProviders.embeddings?.split(':')[0] || '';
                                  const model = e.target.value;
                                  const valueString = model ? getProviderValueString(provider, model, '') : provider;
                                  // Update settings directly
                                   const currentSettings = serviceProviders;
                                   updateSettings({ 
                                      serviceProviders: { 
                                          ...currentSettings, 
                                          embeddings: valueString
                                      }
                                  });
                                }}
                                placeholder={
                                  serviceProviders.embeddings?.split(':')[0] === 'openai' 
                                    ? 'e.g., text-embedding-3-small (recommended)' 
                                    : serviceProviders.embeddings?.split(':')[0] === 'gemini'
                                    ? 'e.g., embedding-001' 
                                    : 'Enter model name'
                                }
                              />
                              <p className="text-xs text-muted-foreground">
                                Required: Type the exact model name to use for embeddings
                              </p>
                            </div>
                          )}
                        </div>
                        
                        {/* Display the selected configuration */}
                        {serviceProviders.embeddings && (
                          <div className="mt-4 p-2 bg-muted rounded-md">
                            <p className="text-sm font-medium">Selected Configuration:</p>
                            <p className="text-sm">
                              Provider: <span className="font-semibold">{serviceProviders.embeddings.split(':')[0]}</span>
                              {serviceProviders.embeddings.split(':')[1] && (
                                <>, Model: <span className="font-semibold">{serviceProviders.embeddings.split(':')[1]}</span></>
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                      
                      {/* Handwriting Recognition Service Configuration */}
                      <div className="p-4 border rounded-md">
                        <h4 className="text-md font-medium mb-2">Handwriting Recognition</h4>
                        <p className="text-xs text-muted-foreground mb-4">
                          Used for handwriting recognition in notes. Recommended: OpenAI GPT-4o (vision capabilities required)
                        </p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Provider Selection */}
                          <div className="space-y-2">
                            <Label htmlFor="handwriting-provider">Select Provider</Label>
                            <Select 
                              value={serviceProviders.handwriting?.split(':')[0] || ''} 
                              onValueChange={(provider) => {
                                // Update settings directly
                                const currentSettings = serviceProviders;
                                updateSettings({ 
                                    serviceProviders: { 
                                        ...currentSettings, 
                                        handwriting: provider // Just provider
                                    }
                                });
                              }}
                            >
                              <SelectTrigger id="handwriting-provider">
                                <SelectValue placeholder="Select a provider" />
                              </SelectTrigger>
                              <SelectContent>
                                {/* Create a unique list of providers from the API keys */}
                                {Array.from(new Set(apiKeys
                                  .filter(k => k.isEnabled !== false)
                                  .map(k => k.provider)))
                                  .map((provider, idx) => (
                                    <SelectItem key={`handwriting-provider-${idx}`} value={provider}>
                                      {provider.charAt(0).toUpperCase() + provider.slice(1)}
                                    </SelectItem>
                                  ))
                                }
                              </SelectContent>
                            </Select>
                          </div>
                          
                          {/* Model Selection - only show if provider is selected */}
                          {serviceProviders.handwriting?.split(':')[0] && (
                            <div className="space-y-2">
                              <Label htmlFor="handwriting-model">Enter Specific Model</Label>
                              <Input
                                id="handwriting-model"
                                value={serviceProviders.handwriting?.split(':')[1] || ''} 
                                onChange={(e) => {
                                   const provider = serviceProviders.handwriting?.split(':')[0] || '';
                                   const model = e.target.value;
                                   const valueString = model ? getProviderValueString(provider, model, '') : provider;
                                   // Update settings directly
                                   const currentSettings = serviceProviders;
                                   updateSettings({ 
                                      serviceProviders: { 
                                          ...currentSettings, 
                                          handwriting: valueString
                                      }
                                  });
                                }}
                                placeholder={
                                  serviceProviders.handwriting?.split(':')[0] === 'openai' 
                                    ? 'e.g., gpt-4o (recommended for vision capabilities)' 
                                    : serviceProviders.handwriting?.split(':')[0] === 'gemini'
                                    ? 'e.g., gemini-1.5-pro-vision' 
                                    : 'Enter model name'
                                }
                              />
                              <p className="text-xs text-muted-foreground">
                                Required: Type the exact model name (must have vision capabilities)
                              </p>
                            </div>
                          )}
                        </div>
                        
                        {/* Display the selected configuration */}
                        {serviceProviders.handwriting && (
                          <div className="mt-4 p-2 bg-muted rounded-md">
                            <p className="text-sm font-medium">Selected Configuration:</p>
                            <p className="text-sm">
                              Provider: <span className="font-semibold">{serviceProviders.handwriting.split(':')[0]}</span>
                              {serviceProviders.handwriting.split(':')[1] && (
                                <>, Model: <span className="font-semibold">{serviceProviders.handwriting.split(':')[1]}</span></>
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                      
                      {/* Chat Service Configuration */}
                      <div className="p-4 border rounded-md">
                        <h4 className="text-md font-medium mb-2">Chat Functionality</h4>
                        <p className="text-xs text-muted-foreground mb-4">
                          Used for chat and question answering. Recommended: Gemini 2.5-flash or 2.5-pro (1M token context window)
                        </p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Provider Selection */}
                          <div className="space-y-2">
                            <Label htmlFor="chat-provider">Select Provider</Label>
                            <Select 
                              value={serviceProviders.chat?.split(':')[0] || ''} 
                              onValueChange={(provider) => {
                                // Update settings directly
                                const currentSettings = serviceProviders;
                                updateSettings({ 
                                    serviceProviders: { 
                                        ...currentSettings, 
                                        chat: provider // Just provider
                                    }
                                });
                              }}
                            >
                              <SelectTrigger id="chat-provider">
                                <SelectValue placeholder="Select a provider" />
                              </SelectTrigger>
                              <SelectContent>
                                {/* Create a unique list of providers from the API keys */}
                                {Array.from(new Set(apiKeys
                                  .filter(k => k.isEnabled !== false)
                                  .map(k => k.provider)))
                                  .map((provider, idx) => (
                                    <SelectItem key={`chat-provider-${idx}`} value={provider}>
                                      {provider.charAt(0).toUpperCase() + provider.slice(1)}
                                    </SelectItem>
                                  ))
                                }
                              </SelectContent>
                            </Select>
                          </div>
                          
                          {/* Model Selection - only show if provider is selected */}
                          {serviceProviders.chat?.split(':')[0] && (
                            <div className="space-y-2">
                              <Label htmlFor="chat-model">Enter Specific Model</Label>
                              <Input
                                id="chat-model"
                                value={serviceProviders.chat?.split(':')[1] || ''} 
                                onChange={(e) => {
                                   const provider = serviceProviders.chat?.split(':')[0] || '';
                                   const model = e.target.value;
                                   const valueString = model ? getProviderValueString(provider, model, '') : provider;
                                   // Update settings directly
                                    const currentSettings = serviceProviders;
                                   updateSettings({ 
                                      serviceProviders: { 
                                          ...currentSettings, 
                                          chat: valueString
                                      }
                                  });
                                }}
                                placeholder={
                                  serviceProviders.chat?.split(':')[0] === 'openai' 
                                    ? 'e.g., gpt-4-turbo, gpt-4o' 
                                    : serviceProviders.chat?.split(':')[0] === 'gemini'
                                    ? 'e.g., gemini-2.5-flash, gemini-2.5-pro (1M tokens)' 
                                    : serviceProviders.chat?.split(':')[0] === 'anthropic'
                                    ? 'e.g., claude-3-opus, claude-3-sonnet'
                                    : 'Enter model name'
                                }
                              />
                              <p className="text-xs text-muted-foreground">
                                Required: Type the exact model name to use for chat functionality
                              </p>
                            </div>
                          )}
                        </div>
                        
                        {/* Display the selected configuration */}
                        {serviceProviders.chat && (
                          <div className="mt-4 p-2 bg-muted rounded-md">
                            <p className="text-sm font-medium">Selected Configuration:</p>
                            <p className="text-sm">
                              Provider: <span className="font-semibold">{serviceProviders.chat.split(':')[0]}</span>
                              {serviceProviders.chat.split(':')[1] && (
                                <>, Model: <span className="font-semibold">{serviceProviders.chat.split(':')[1]}</span></>
                              )}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Card for Metadata Extraction (Example - find the actual one) */}
                      <Card>
                        <CardHeader>
                          <CardTitle>Metadata Extraction</CardTitle>
                          <CardDescription>
                            Configure the provider and model for metadata extraction
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>Provider</Label>
                              <Select
                                value={serviceProviders.metadataExtraction?.split(':')[0] || ''}
                                onValueChange={(newProvider) => {
                                  const [, existingModel, existingEndpoint] = serviceProviders.metadataExtraction?.split(':') || ['', '', ''];
                                  updateServiceProviderMapping(
                                    'metadataExtraction',
                                    getProviderValueString(newProvider, existingModel, existingEndpoint)
                                  );
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Select provider" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="openai">OpenAI</SelectItem>
                                  <SelectItem value="gemini">Gemini</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label>Model</Label>
                              <Input
                                placeholder="Enter specific model"
                                value={serviceProviders.metadataExtraction?.split(':')[1] || ''} 
                                onChange={(e) => {
                                  const newModel = e.target.value;
                                  const [existingProvider, , existingEndpoint] = serviceProviders.metadataExtraction?.split(':') || ['', '', ''];
                                  updateServiceProviderMapping(
                                    'metadataExtraction',
                                    getProviderValueString(existingProvider, newModel, existingEndpoint) 
                                  );
                                }}
                              />
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    
                    </div>
                  </div>
                )}
              </CardContent>
              
              <CardFooter>
                <Button onClick={() => updateSettings({})} className="ml-auto">
                  Save All Settings
                </Button>
              </CardFooter>
            </Card>

            {/* --- LightRAG Embedding Configuration Card --- */}
            <Card className="lg:col-span-2"> {/* Span across both columns for now */}
              <CardHeader>
                <CardTitle>LightRAG Embedding Configuration</CardTitle>
                <CardDescription>
                  Configure the embedding model used internally by the LightRAG service.
                  Changes require restarting the LightRAG service.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Provider Selection */}
                  <div className="space-y-2">
                    <Label htmlFor="lightrag-provider">Embedding Provider</Label>
                    <Select 
                      value={lightragEmbeddingProvider} 
                      onValueChange={setLightragEmbeddingProvider}
                    >
                      <SelectTrigger id="lightrag-provider">
                        <SelectValue placeholder="Select Provider" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="openai">OpenAI</SelectItem>
                        <SelectItem value="ollama">Ollama</SelectItem>
                        {/* Add other providers like azure_openai, lollms if needed */}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Model Name Input */}
                  <div className="space-y-2">
                    <Label htmlFor="lightrag-model">Embedding Model Name</Label>
                    <Input 
                      id="lightrag-model" 
                      value={lightragEmbeddingModel} 
                      onChange={(e) => setLightragEmbeddingModel(e.target.value)} 
                      placeholder={lightragEmbeddingProvider === 'openai' ? "text-embedding-3-small" : "nomic-embed-text"}
                    />
                    <p className="text-xs text-muted-foreground">
                      e.g., {lightragEmbeddingProvider === 'openai' ? "text-embedding-ada-002, text-embedding-3-small" : "nomic-embed-text, mxbai-embed-large"}
                    </p>
                  </div>
                </div>

                {/* API Key Input (Conditional?) */}
                {lightragEmbeddingProvider === 'openai' && (
                   <div className="space-y-2">
                    <Label htmlFor="lightrag-api-key">Embedding API Key (OpenAI)</Label>
                    <Input 
                      id="lightrag-api-key" 
                      type="password"
                      value={lightragEmbeddingApiKey} 
                      onChange={(e) => setLightragEmbeddingApiKey(e.target.value)} 
                      placeholder="sk-..."
                    />
                     <p className="text-xs text-muted-foreground">
                      Optional. If not provided here, LightRAG will try to use the globally set OPENAI_API_KEY or EMBEDDING_API_KEY environment variables.
                    </p>
                  </div>
                )}
                {/* Add conditional inputs for other providers if they need specific keys */}

              </CardContent>
              <CardFooter>
                <Button onClick={() => updateSettings({})} className="ml-auto">
                  Save All Settings
                </Button>
              </CardFooter>
            </Card>
            {/* --- End LightRAG Card --- */}

          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
