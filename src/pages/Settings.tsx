import { useState } from "react";
import { Link } from "react-router-dom";
import { useSettingsStore } from "../store/useSettingsStore";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { ArrowLeft, Eye, EyeOff, Image, MessageSquare, Check, AlertTriangle } from "lucide-react";
import { useToast } from "../hooks/use-toast";

// ─── Model Catalogs ──────────────────────────────────────────────────────────

const IMAGE_PROVIDERS = [
  {
    id: "pollinations",
    name: "Pollinations.ai",
    description: "FLUX-based generation — supports Enterprise keys",
    requiresKey: "pollinationsKey",
    models: [
      { id: "flux", name: "FLUX.1 (Default)", description: "Best quality, free tier" },
      { id: "flux-schnell", name: "FLUX.1 Schnell", description: "Fastest generation" },
      { id: "flux-pro", name: "FLUX.1 Pro", description: "Highest fidelity (free tier)" },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    description: "GPT Image & DALL·E models",
    requiresKey: "openAiKey",
    models: [
      { id: "gpt-image-1", name: "GPT Image 1", description: "Latest — best text + composition" },
      { id: "dall-e-3", name: "DALL·E 3 HD", description: "Vivid, highly detailed" },
      { id: "dall-e-2", name: "DALL·E 2", description: "Fast, lower cost" },
    ],
  },
  {
    id: "google",
    name: "Google",
    description: "Imagen & Gemini image models",
    requiresKey: "googleKey",
    models: [
      { id: "nano-banana-pro", name: "Nano Banana Pro ✨", description: "Gemini 3 Pro Image — 4K, best quality" },
      { id: "nano-banana", name: "Nano Banana", description: "Gemini 2.5 Flash Image — fast & sharp" },
      { id: "imagen-4-ultra", name: "Imagen 4 Ultra", description: "Highest fidelity, photorealistic" },
      { id: "imagen-4", name: "Imagen 4", description: "Excellent text rendering" },
      { id: "imagen-3.0-generate-001", name: "Imagen 3", description: "Production-stable" },
      { id: "gemini-2.0-flash-exp-image-generation", name: "Gemini 2.0 Flash Image", description: "Image + text in one model" },
    ],
  },
  {
    id: "stability",
    name: "Stability AI",
    description: "Stable Diffusion & SDXL models",
    requiresKey: "stabilityKey",
    models: [
      { id: "sd3.5-large-turbo", name: "SD 3.5 Large Turbo", description: "Fastest, great quality ⚡" },
      { id: "sd3.5-large", name: "SD 3.5 Large", description: "Best quality, 8B params" },
      { id: "sd3.5-medium", name: "SD 3.5 Medium", description: "Balanced quality & speed" },
      { id: "sd3-large", name: "SD 3 Large", description: "Great photorealism" },
      { id: "stable-image-ultra", name: "Stable Image Ultra", description: "Premium flagship" },
      { id: "stable-image-core", name: "Stable Image Core", description: "Affordable, fast" },
    ],
  },
];


const LLM_PROVIDERS = [
  {
    id: "openrouter",
    name: "OpenRouter",
    description: "Free models from Meta, Google, Mistral & more",
    requiresKey: "openrouterKey",
    models: [
      { id: "arcee-ai/trinity-large-preview:free", name: "Arcee Trinity Large ⭐", description: "Best free model — creative writing & storytelling" },
      { id: "openrouter/free", name: "Auto (Best Free)", description: "Auto-picks the best available free model" },
      { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Llama 3.3 70B Instruct", description: "GPT-4 level, great general performance" },
      { id: "google/gemini-2.0-flash-exp:free", name: "Gemini 2.0 Flash (Free)", description: "1M context, multimodal" },
      { id: "mistralai/devstral-2:free", name: "Devstral 2", description: "Coding & agents, 262K context" },
      { id: "stepfun/step-3.5-flash:free", name: "Step 3.5 Flash", description: "Fast MoE, long context" },
      { id: "nvidia/nemotron-3-nano-30b-a3b:free", name: "Nemotron 3 Nano 30B", description: "Lightweight agents" },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    description: "GPT & reasoning models",
    requiresKey: "openAiKey",
    models: [
      { id: "gpt-4.1", name: "GPT-4.1", description: "Best for coding" },
      { id: "gpt-4o", name: "GPT-4o", description: "Flagship multimodal" },
      { id: "gpt-4o-mini", name: "GPT-4o Mini", description: "Fast & affordable" },
      { id: "o3", name: "o3", description: "Advanced reasoning" },
      { id: "o4-mini", name: "o4-mini", description: "Cost-effective reasoning" },
      { id: "gpt-4-turbo", name: "GPT-4 Turbo", description: "128k context" },
    ],
  },
  {
    id: "anthropic",
    name: "Anthropic",
    description: "Claude model family",
    requiresKey: "anthropicKey",
    models: [
      { id: "claude-sonnet-4-20250514", name: "Claude Sonnet 4", description: "Latest balanced model" },
      { id: "claude-opus-4-20250514", name: "Claude Opus 4", description: "Most capable" },
      { id: "claude-sonnet-4-5-20250930", name: "Claude Sonnet 4.5", description: "Top agents & coding" },
      { id: "claude-haiku-4-5-20251015", name: "Claude Haiku 4.5", description: "Fast & lightweight" },
      { id: "claude-3-5-sonnet-20241022", name: "Claude 3.5 Sonnet", description: "Proven workhorse" },
      { id: "claude-3-5-haiku-20241022", name: "Claude 3.5 Haiku", description: "Budget friendly" },
    ],
  },
  {
    id: "google",
    name: "Google",
    description: "Gemini model family",
    requiresKey: "googleKey",
    models: [
      { id: "gemini-3.1-pro-preview", name: "Gemini 3.1 Pro ✨", description: "Latest — most intelligent (Feb 2026)" },
      { id: "gemini-3.1-pro-preview-customtools", name: "Gemini 3.1 Pro (Custom Tools)", description: "Agentic workflows" },
      { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", description: "Most intelligent (prev gen)" },
      { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", description: "Fast default" },
      { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash Lite", description: "Budget option" },
      { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", description: "Multimodal outputs" },
      { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro", description: "1M token context" },
    ],
  },
];

const API_KEY_FIELDS = [
  { stateKey: "openAiKey" as const, label: "OpenAI", placeholder: "sk-...", setter: "setOpenAiKey" as const },
  { stateKey: "anthropicKey" as const, label: "Anthropic", placeholder: "sk-ant-...", setter: "setAnthropicKey" as const },
  { stateKey: "googleKey" as const, label: "Google", placeholder: "AIzaSy...", setter: "setGoogleKey" as const },
  { stateKey: "stabilityKey" as const, label: "Stability AI", placeholder: "sk-...", setter: "setStabilityKey" as const },
  { stateKey: "openrouterKey" as const, label: "OpenRouter", placeholder: "sk-or-...", setter: "setOpenrouterKey" as const },
  { stateKey: "pollinationsKey" as const, label: "Pollinations", placeholder: "sk-...", setter: "setPollinationsKey" as const },
];

// ─── Components ──────────────────────────────────────────────────────────────

function ProviderCard({
  title,
  description,
  icon,
  providers,
  selectedProvider,
  selectedModel,
  onProviderChange,
  onModelChange,
  keyState,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  providers: typeof IMAGE_PROVIDERS;
  selectedProvider: string;
  selectedModel: string;
  onProviderChange: (id: string) => void;
  onModelChange: (id: string) => void;
  keyState: Record<string, string>;
}) {
  const activeProvider = providers.find(p => p.id === selectedProvider);
  const hasKey = activeProvider?.requiresKey
    ? Boolean(keyState[activeProvider.requiresKey])
    : true;

  return (
    <Card className="border border-border/60 bg-card/50 backdrop-blur-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            {icon}
          </div>
          <div>
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription className="text-xs">{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Provider Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {providers.map(p => (
            <button
              key={p.id}
              onClick={() => {
                onProviderChange(p.id);
                onModelChange(p.models[0].id);
              }}
              className={`
                px-3 py-1.5 rounded-md text-xs font-medium transition-all
                ${selectedProvider === p.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
                }
              `}
            >
              {p.name}
            </button>
          ))}
        </div>

        {/* Key status */}
        {activeProvider?.requiresKey && (
          <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-md ${
            hasKey 
              ? "bg-green-500/10 text-green-400 border border-green-500/20" 
              : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
          }`}>
            {hasKey ? <Check className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
            {hasKey ? "API key configured" : "API key required — add it below"}
          </div>
        )}

        {/* Model Grid */}
        {activeProvider && (
          <div className="grid gap-2">
            {activeProvider.models.map(model => (
              <button
                key={model.id}
                onClick={() => onModelChange(model.id)}
                className={`
                  flex items-center justify-between p-3 rounded-lg text-left transition-all border
                  ${selectedModel === model.id
                    ? "border-primary/50 bg-primary/5 shadow-sm"
                    : "border-transparent bg-muted/30 hover:bg-muted/50"
                  }
                `}
              >
                <div>
                  <div className="text-sm font-medium flex items-center gap-2">
                    {model.name}
                    {selectedModel === model.id && (
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">{model.description}</div>
                </div>
                {selectedModel === model.id && (
                  <Check className="w-4 h-4 text-primary shrink-0" />
                )}
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Main Settings Page ──────────────────────────────────────────────────────

export default function Settings() {
  const { toast } = useToast();
  const store = useSettingsStore();
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});

  const toggleKeyVisibility = (key: string) => {
    setVisibleKeys(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const keyState: Record<string, string> = {
    openAiKey: store.openAiKey,
    anthropicKey: store.anthropicKey,
    googleKey: store.googleKey,
    stabilityKey: store.stabilityKey,
    openrouterKey: store.openrouterKey,
    pollinationsKey: store.pollinationsKey,
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border/50 bg-card/30 backdrop-blur-sm sticky top-0 z-10">
        <div className="container max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild className="rounded-lg">
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
              <p className="text-xs text-muted-foreground">Providers, models & API keys</p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => toast({ title: "Saved", description: "Settings persisted locally." })}
            className="rounded-lg"
          >
            Save Changes
          </Button>
        </div>
      </div>

      <div className="container max-w-5xl mx-auto px-6 py-8 space-y-10">

        {/* ── Provider Selection ─────────────────────────── */}
        <section>
          <div className="mb-6">
            <h2 className="text-lg font-semibold">Generative Models</h2>
            <p className="text-sm text-muted-foreground">Choose a provider and model for each task independently.</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ProviderCard
              title="Image Generation"
              description="Storyboard & scene visuals"
              icon={<Image className="w-4 h-4" />}
              providers={IMAGE_PROVIDERS}
              selectedProvider={store.imageProvider}
              selectedModel={store.imageModel}
              onProviderChange={store.setImageProvider}
              onModelChange={store.setImageModel}
              keyState={keyState}
            />
            <ProviderCard
              title="LLM / Script Writing"
              description="Scene expansion & prompt refinement"
              icon={<MessageSquare className="w-4 h-4" />}
              providers={LLM_PROVIDERS}
              selectedProvider={store.llmProvider}
              selectedModel={store.llmModel}
              onProviderChange={store.setLlmProvider}
              onModelChange={store.setLlmModel}
              keyState={keyState}
            />
          </div>
        </section>

        {/* ── API Keys ──────────────────────────────────── */}
        <section>
          <div className="mb-6">
            <h2 className="text-lg font-semibold">API Keys</h2>
            <p className="text-sm text-muted-foreground">
              Stored locally in IndexedDB. Never leave your browser.
            </p>
          </div>
          <Card className="border border-border/60 bg-card/50 backdrop-blur-sm">
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {API_KEY_FIELDS.map(field => (
                  <div key={field.stateKey} className="space-y-2">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                      {field.label}
                    </label>
                    <div className="flex gap-2">
                      <Input
                        type={visibleKeys[field.stateKey] ? "text" : "password"}
                        placeholder={field.placeholder}
                        value={store[field.stateKey]}
                        onChange={(e) => store[field.setter](e.target.value)}
                        className="font-mono text-xs bg-muted/30"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => toggleKeyVisibility(field.stateKey)}
                        className="shrink-0"
                      >
                        {visibleKeys[field.stateKey]
                          ? <EyeOff className="w-3.5 h-3.5" />
                          : <Eye className="w-3.5 h-3.5" />
                        }
                      </Button>
                    </div>
                    {store[field.stateKey] && (
                      <div className="flex items-center gap-1.5 text-[10px] text-green-400">
                        <Check className="w-3 h-3" /> Configured
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>

      </div>
    </div>
  );
}
