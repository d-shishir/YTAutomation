import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Scene } from "../../types";
import { GripVertical, Trash2 } from "lucide-react";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";

interface SceneItemProps {
  scene: Scene;
  isActive: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export function SceneItem({ scene, isActive, onSelect, onDelete }: SceneItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: scene.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex flex-col gap-2 p-3 border rounded-md mb-2 bg-card text-card-foreground shadow-sm group",
        isDragging && "opacity-50 z-50",
        isActive && "border-primary ring-1 ring-primary"
      )}
      onClick={() => onSelect(scene.id)}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2 font-medium text-sm">
          <div
            {...attributes}
            {...listeners}
            className="cursor-move text-muted-foreground hover:text-foreground active:cursor-grabbing p-1 -ml-2 rounded"
          >
            <GripVertical className="h-4 w-4" />
          </div>
          Scene {scene.index + 1}
        </div>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => {
            e.stopPropagation();
            if (confirm("Delete this scene?")) onDelete(scene.id);
          }}
        >
          <Trash2 className="h-3 w-3 text-destructive" />
        </Button>
      </div>
      <p className="text-xs text-muted-foreground line-clamp-2">
        {scene.narration || "No narration"}
      </p>
    </div>
  );
}
