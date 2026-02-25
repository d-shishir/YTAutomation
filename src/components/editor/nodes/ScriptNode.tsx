import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import { Card, CardHeader, CardTitle, CardContent } from "../../ui/card";
import { Input } from "../../ui/input";
import { Button } from "../../ui/button";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";
import { Switch } from "../../ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Sparkles, FileText, RefreshCw, Cpu } from "lucide-react";
import { useSettingsStore } from "../../../store/useSettingsStore";

// ─── Provider + model catalog (LLM only) ─────────────────────────────────────
const PROVIDER_MODELS: Record<string, { label: string; models: { id: string; label: string }[] }> = {
  pollinations: {
    label: "Pollinations (free)",
    models: [{ id: "openai", label: "OpenAI via Pollinations" }],
  },
  openrouter: {
    label: "OpenRouter (free)",
    models: [
      { id: "arcee-ai/trinity-large-preview:free", label: "Arcee Trinity Large ⭐ (Best)" },
      { id: "openrouter/free", label: "Auto (Best Free)" },
      { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B" },
      { id: "google/gemini-2.0-flash-exp:free", label: "Gemini 2.0 Flash" },
      { id: "mistralai/devstral-2:free", label: "Devstral 2" },
      { id: "stepfun/step-3.5-flash:free", label: "Step 3.5 Flash" },
      { id: "nvidia/nemotron-3-nano-30b-a3b:free", label: "Nemotron 3 Nano 30B" },
    ],
  },
  openai: {
    label: "OpenAI",
    models: [
      { id: "gpt-4o", label: "GPT-4o" },
      { id: "gpt-4o-mini", label: "GPT-4o Mini" },
      { id: "gpt-4.1", label: "GPT-4.1" },
      { id: "o3", label: "o3 (Reasoning)" },
    ],
  },
  anthropic: {
    label: "Anthropic",
    models: [
      { id: "claude-3-7-sonnet-20250219", label: "Claude 3.7 Sonnet" },
      { id: "claude-sonnet-4-20250514", label: "Claude Sonnet 4" },
      { id: "claude-3-5-haiku-20241022", label: "Claude 3.5 Haiku" },
    ],
  },
  google: {
    label: "Google",
    models: [
      { id: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro ✨" },
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
    ],
  },
};

export type ScriptNodeData = {
  topic: string;
  script: string;
  length: "short" | "long";
  targetDurationMins: number;
  imageCount: number;
  generateAudio: boolean;
  isGeneratingScript: boolean;
  isGeneratingScenes: boolean;
  hasScenes: boolean;
  onTopicChange: (id: string, val: string) => void;
  onScriptChange: (id: string, val: string) => void;
  onLengthChange: (id: string, val: "short" | "long") => void;
  onDurationChange: (id: string, val: number) => void;
  onImageCountChange: (id: string, val: number) => void;
  onAudioChange: (id: string, val: boolean) => void;
  onGenerateScript: (id: string) => void;
  onGenerateScenes: (id: string) => void;
};

export function ScriptNode({ id, data }: NodeProps<any>) {
  const nodeData = data as ScriptNodeData;
  const { llmProvider, llmModel, setLlmProvider, setLlmModel } = useSettingsStore();

  const models = PROVIDER_MODELS[llmProvider]?.models ?? [];

  function handleProviderChange(p: string) {
    setLlmProvider(p);
    const first = PROVIDER_MODELS[p]?.models?.[0]?.id ?? "";
    setLlmModel(first);
  }

  return (
    <Card className="w-80 shadow-md border-primary/20 bg-card/95 backdrop-blur">
      <CardHeader className="p-4 bg-muted/30 border-b flex flex-row items-center gap-2">
        <div className="p-1.5 bg-primary/10 rounded-md text-primary">
          <FileText className="w-4 h-4" />
        </div>
        <CardTitle className="text-sm flex-1">Script Generator</CardTitle>
      </CardHeader>

      <CardContent className="p-4 space-y-4">

        {/* ── LLM Provider / Model selector ── */}
        <div className="space-y-1.5 p-2.5 rounded-md bg-muted/40 border border-border/30">
          <Label className="text-[10px] font-semibold text-muted-foreground flex items-center gap-1">
            <Cpu className="w-3 h-3" /> LLM Provider
          </Label>
          <Select value={llmProvider} onValueChange={handleProviderChange}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue placeholder="Select provider" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PROVIDER_MODELS).map(([pid, { label }]) => (
                <SelectItem key={pid} value={pid} className="text-xs">{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {models.length > 1 && (
            <Select value={llmModel} onValueChange={setLlmModel}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue placeholder="Select model" />
              </SelectTrigger>
              <SelectContent>
                {models.map(m => (
                  <SelectItem key={m.id} value={m.id} className="text-xs">{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* ── Topic ── */}
        <div className="space-y-1.5">
          <Label className="text-xs">Topic / Idea</Label>
          <Input
            value={nodeData.topic || ""}
            onChange={(e) => nodeData.onTopicChange(id, e.target.value)}
            placeholder="e.g. History of Rome..."
            className="h-8 text-xs"
          />
        </div>

        {/* ── Format ── */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Video Format</Label>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={nodeData.length === "short" ? "default" : "outline"}
              size="sm" className="h-8 text-xs"
              onClick={() => nodeData.onLengthChange(id, "short")}
            >Shorts (9:16)</Button>
            <Button
              variant={nodeData.length === "long" ? "default" : "outline"}
              size="sm" className="h-8 text-xs"
              onClick={() => nodeData.onLengthChange(id, "long")}
            >Long Form (16:9)</Button>
          </div>
        </div>

        {/* ── Duration ── */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Target Duration (Minutes)</Label>
          <Input type="number" min={0.5} max={60} step={0.5}
            value={nodeData.targetDurationMins || 1}
            onChange={(e) => nodeData.onDurationChange(id, parseFloat(e.target.value))}
            className="h-8 text-xs" />
        </div>

        {/* ── Image count ── */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Number of Images</Label>
          <Input type="number" min={1} max={50}
            value={nodeData.imageCount || 5}
            onChange={(e) => nodeData.onImageCountChange(id, parseInt(e.target.value))}
            className="h-8 text-xs" />
        </div>

        {/* ── TTS toggle ── */}
        <div className="flex items-center justify-between pb-1">
          <Label className="text-xs text-muted-foreground">Generate TTS (Gemini 2.5 Pro)</Label>
          <Switch checked={nodeData.generateAudio} onCheckedChange={(val) => nodeData.onAudioChange(id, val)} />
        </div>

        {/* ── Manual Script ── */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Manual Script (VO)</Label>
          <Textarea
            value={nodeData.script || ""}
            onChange={(e) => nodeData.onScriptChange(id, e.target.value)}
            placeholder="Write or paste your script here..."
            className="text-xs min-h-[120px] resize-none"
          />
        </div>

        {/* ── Generate Script button ── */}
        <Button
          className="w-full h-8 text-xs mb-2 bg-secondary text-secondary-foreground hover:bg-secondary/80"
          onClick={() => nodeData.onGenerateScript(id)}
          disabled={nodeData.isGeneratingScript || !nodeData.topic}
        >
          {nodeData.isGeneratingScript
            ? <span className="animate-pulse">Writing VO Script...</span>
            : <><FileText className="w-3 h-3 mr-2" /> Generate VO Script</>}
        </Button>

        {/* ── Generate / Regenerate Scenes button ── */}
        <Button
          className={`w-full h-8 text-xs ${nodeData.hasScenes ? 'bg-amber-600 hover:bg-amber-700 text-white' : ''}`}
          onClick={(e) => { e.stopPropagation(); nodeData.onGenerateScenes(id); }}
          disabled={nodeData.isGeneratingScenes || !nodeData.script}
        >
          {nodeData.isGeneratingScenes ? (
            <span className="animate-pulse">Generating Scenes...</span>
          ) : nodeData.hasScenes ? (
            <><RefreshCw className="w-3 h-3 mr-2" /> Regenerate Scenes</>
          ) : (
            <><Sparkles className="w-3 h-3 mr-2" /> Generate Scene Prompts</>
          )}
        </Button>

      </CardContent>

      <Handle type="source" position={Position.Right} className="w-3 h-3 bg-primary" />
    </Card>
  );
}
