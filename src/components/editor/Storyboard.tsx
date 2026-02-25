import { useProjectStore } from "../../store/useProjectStore";
import type { Scene } from "../../types";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { Badge } from "../ui/badge";
import { Image as ImageIcon, Sparkles, Check, Copy } from "lucide-react";

interface StoryboardProps {
  activeSceneId: string | null;
  onSelectScene: (id: string) => void;
}

export function Storyboard({ activeSceneId, onSelectScene }: StoryboardProps) {
  const { scenes, assets } = useProjectStore();

  return (
    <div className="flex-1 overflow-auto bg-muted/5 p-6 h-full">
      {scenes.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground opacity-60">
          <ImageIcon className="w-12 h-12 mb-4" />
          <p>No scenes to display in Storyboard.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
          {scenes.map((scene) => {
            const sceneAssets = assets.filter((a) => a.sceneId === scene.id);
            const primaryImage = sceneAssets.find((a) => a.isPrimary && a.type === "image");
            
            return (
              <SceneCard 
                 key={scene.id} 
                 scene={scene} 
                 isActive={activeSceneId === scene.id}
                 onSelect={() => onSelectScene(scene.id)}
                 status={primaryImage?.status || "none"}
                 imageUrl={primaryImage?.blob ? URL.createObjectURL(primaryImage.blob) : undefined}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

interface SceneCardProps {
  scene: Scene;
  isActive: boolean;
  onSelect: () => void;
  status: string;
  imageUrl?: string;
}

function SceneCard({ scene, isActive, onSelect, status, imageUrl }: SceneCardProps) {
  return (
    <Card 
      className={`overflow-hidden transition-all cursor-pointer border-2 ${
        isActive ? "border-primary ring-2 ring-primary/20 shadow-md" : "border-transparent hover:border-border"
      }`}
      onClick={onSelect}
    >
      <div className="aspect-video bg-muted/30 relative flex items-center justify-center group overflow-hidden">
        {imageUrl ? (
          <img src={imageUrl} alt={`Scene ${scene.index + 1}`} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
        ) : (
          <div className="flex flex-col items-center text-muted-foreground opacity-50">
            <ImageIcon className="w-8 h-8 mb-2" />
            <span className="text-xs font-medium uppercase tracking-wider">No Image</span>
          </div>
        )}

        {/* Status Badge */}
        <div className="absolute top-2 left-2 flex gap-2">
          <Badge variant="secondary" className="bg-background/80 backdrop-blur border-foreground/10 text-xs">
            {scene.index + 1}
          </Badge>
          {status === "generating" && <Badge className="bg-blue-500/80">Generating...</Badge>}
          {status === "bad" && <Badge variant="destructive">Marked Bad</Badge>}
          {status === "completed" && <Badge variant="default" className="bg-green-600/80"><Check className="w-3 h-3 mr-1"/> Ready</Badge>}
        </div>
        
        {/* Quick Actions overlay */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <Button size="sm" variant="secondary" className="h-8 gap-1">
             <Sparkles className="w-3 h-3" /> Gen
          </Button>
          <Button size="sm" variant="secondary" className="h-8 gap-1">
             <Copy className="w-3 h-3" /> Vars
          </Button>
        </div>
      </div>
      <CardContent className="p-3">
        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
          {scene.narration || "Empty narration"}
        </p>
      </CardContent>
    </Card>
  );
}
