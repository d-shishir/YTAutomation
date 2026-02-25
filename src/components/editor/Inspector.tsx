import { useState, useEffect } from "react";
import { useProjectStore } from "../../store/useProjectStore";
import type { Scene } from "../../types";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Separator } from "../ui/separator";
import { Switch } from "../ui/switch";
import { RefreshCw, Wand2, Image as ImageIcon, Loader2 } from "lucide-react";
import { useState as useLocalState } from "react";

interface InspectorProps {
  activeSceneId: string | null;
  onGenerateImage?: (sceneId: string) => Promise<void>;
}

export function Inspector({ activeSceneId, onGenerateImage }: InspectorProps) {
  const { scenes, updateScene, setNodes } = useProjectStore();
  const scene = scenes.find((s) => s.id === activeSceneId);
  const [isGenerating, setIsGenerating] = useLocalState(false);

  const [localTitle, setLocalTitle] = useState("");
  const [localNarration, setLocalNarration] = useState("");
  const [localPrompt, setLocalPrompt] = useState("");
  const [localVideoPrompt, setLocalVideoPrompt] = useState("");
  const [localUseMasterPrompt, setLocalUseMasterPrompt] = useState(true);
  const [localSeed, setLocalSeed] = useState<number | "">("");

  useEffect(() => {
    if (scene) {
      setLocalTitle(scene.title);
      setLocalNarration(scene.narration);
      setLocalPrompt(scene.prompt);
      setLocalVideoPrompt(scene.videoPrompt || "");
      setLocalUseMasterPrompt(scene.useMasterPrompt ?? true);
      setLocalSeed(scene.seed ?? "");
    }
  }, [scene]);

  const handleSave = (field: keyof Scene, value: any) => {
    if (!scene) return;
    updateScene(scene.id, { [field]: value });
    
    // Sync updates visually to the canvas node
    if (field === "prompt" || field === "videoPrompt" || field === "narration") {
      setNodes(nds => nds.map(n => {
        if (n.type === 'sceneNode' && n.data.sceneId === scene.id) {
          return {
            ...n,
            data: {
               ...n.data,
               prompt: field === "prompt" ? value : n.data.prompt,
               videoPrompt: field === "videoPrompt" ? value : n.data.videoPrompt,
               text: field === "narration" ? value : n.data.text,
            }
          };
        }
        return n;
      }));
    }
  };

  return (
    <div className="flex flex-col h-full bg-card">
      <div className="p-4 border-b font-medium text-sm flex justify-between items-center">
        {scene ? `Inspector (Scene ${scene.index + 1})` : "Inspector"}
      </div>
      
      {!scene ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-muted-foreground bg-muted/5 h-full w-full">
          <Wand2 className="h-8 w-8 mb-4 opacity-50" />
          <p className="text-sm">Select a scene from the left to inspect and edit details.</p>
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-4 space-y-6">

          {/* Image Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <ImageIcon className="w-3 h-3" /> Generated Image
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-xs text-primary bg-primary/10 hover:bg-primary/20"
                disabled={isGenerating || !onGenerateImage}
                onClick={async () => {
                  if (!onGenerateImage || !scene) return;
                  setIsGenerating(true);
                  try { await onGenerateImage(scene.id); } finally { setIsGenerating(false); }
                }}
              >
                {isGenerating ? (
                  <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Generating...</>
                ) : scene.thumbnailUrl ? (
                  <><RefreshCw className="w-3 h-3 mr-1" /> Regenerate</>
                ) : (
                  <><RefreshCw className="w-3 h-3 mr-1" /> Generate Image</>
                )}
              </Button>
            </div>
            <div className="relative w-full aspect-video bg-muted/30 rounded-md overflow-hidden border border-border/40 flex items-center justify-center">
              {isGenerating ? (
                <div className="flex flex-col items-center gap-2 text-muted-foreground/50">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-[10px]">Generating... (10-30s)</span>
                </div>
              ) : scene.thumbnailUrl ? (
                <img
                  src={scene.thumbnailUrl}
                  alt={`Scene ${scene.index + 1}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-muted-foreground/30">
                  <ImageIcon className="w-7 h-7" />
                  <span className="text-[9px] uppercase font-bold tracking-wider">No image yet</span>
                </div>
              )}
            </div>
          </div>
          {/* Basic Details */}
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-muted-foreground">Title</Label>
              <Input 
                value={localTitle} 
                onChange={(e) => setLocalTitle(e.target.value)}
                onBlur={() => handleSave("title", localTitle)}
                className="h-8"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-muted-foreground">Narration / Script</Label>
              <Textarea 
                value={localNarration} 
                onChange={(e) => setLocalNarration(e.target.value)}
                onBlur={() => handleSave("narration", localNarration)}
                className="resize-none min-h-[80px] text-sm"
                placeholder="What the narrator says..."
              />
            </div>
          </div>

          <Separator />

          {/* Generation Prompt */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-muted-foreground">Image Prompt</Label>
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-6 px-2 text-xs text-primary bg-primary/10 hover:bg-primary/20"
                disabled={!onGenerateImage || !scene}
                onClick={() => {
                  if (onGenerateImage && scene) onGenerateImage(scene.id);
                }}
              >
                <RefreshCw className="w-3 h-3 mr-1" /> Generate Image
              </Button>
            </div>
            <Textarea 
              value={localPrompt} 
              onChange={(e) => setLocalPrompt(e.target.value)}
              onBlur={() => handleSave("prompt", localPrompt)}
              className="resize-none min-h-[120px] text-sm"
              placeholder="Visual description of the scene..."
            />
            <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
              <Switch 
                 checked={localUseMasterPrompt} 
                 onCheckedChange={(checked) => {
                   setLocalUseMasterPrompt(checked);
                   handleSave("useMasterPrompt", checked);
                 }}
                 className="scale-75 origin-left"
              />
              <span>Prefixed by Master Prompt</span>
            </div>
          </div>

          <Separator />

          {/* Video Animation Prompt */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-muted-foreground">Video Animation Prompt</Label>
            </div>
            <Textarea 
              value={localVideoPrompt} 
              onChange={(e) => setLocalVideoPrompt(e.target.value)}
              onBlur={() => handleSave("videoPrompt", localVideoPrompt)}
              className="resize-none min-h-[80px] text-sm"
              placeholder="How this scene should animate (e.g. slow pan right, glowing particles)..."
            />
          </div>

          <Separator />

          {/* Advanced Settings */}
          <div className="space-y-4">
            <Label className="text-xs font-semibold text-muted-foreground">Advanced</Label>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Seed (Optional)</Label>
                <Input 
                  type="number"
                  value={localSeed} 
                  onChange={(e) => setLocalSeed(e.target.value ? parseInt(e.target.value) : "")}
                  onBlur={() => handleSave("seed", localSeed === "" ? undefined : localSeed)}
                  placeholder="Random"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Duration (s)</Label>
                <Input 
                  type="number"
                  min={1}
                  value={scene.durationSec ?? 5} 
                  onChange={(e) => handleSave("durationSec", parseInt(e.target.value))}
                  className="h-8 text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
