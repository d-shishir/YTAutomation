
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { useProjectStore } from "../../store/useProjectStore";
import { SceneItem } from "./SceneItem";
import { Button } from "../ui/button";
import { Plus } from "lucide-react";
import { parseScriptToScenes } from "../../lib/scriptParser";

interface SceneListProps {
  activeSceneId: string | null;
  onSelectScene: (id: string) => void;
}

export function SceneList({ activeSceneId, onSelectScene }: SceneListProps) {
  const { scenes, addScene, deleteScene, reorderScenes, project } = useProjectStore();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = scenes.findIndex((s) => s.id === active.id);
      const newIndex = scenes.findIndex((s) => s.id === over.id);
      reorderScenes(arrayMove(scenes, oldIndex, newIndex));
    }
  };

  const handleAddScene = () => {
    addScene({
       index: scenes.length,
       title: `Scene ${scenes.length + 1}`,
       narration: "",
       prompt: project?.globalSettings?.masterPrompt || "",
       aspectRatio: project?.globalSettings?.aspectRatio || "16:9",
       durationSec: 5,
       stylePreset: project?.globalSettings?.stylePreset || "cinematic"
    });
  };

  const handleImportScript = () => {
    if (!project?.script) {
       alert("No script found in project. Please add a script first.");
       return;
    }
    const parsed = parseScriptToScenes(project.script);
    if (confirm(`This will append ${parsed.length} scenes. Continue?`)) {
       parsed.forEach(p => {
         addScene({
           index: 0, // will be corrected by addScene logic
           title: "Imported Scene",
           narration: p.narration,
           prompt: `${project?.globalSettings?.masterPrompt || ""} ${p.prompt}`.trim(),
           aspectRatio: project?.globalSettings?.aspectRatio || "16:9",
           durationSec: 5,
           stylePreset: project?.globalSettings?.stylePreset || "cinematic"
         });
       });
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b font-medium text-sm flex justify-between items-center bg-card">
        Scenes ({scenes.length})
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={handleImportScript}>
            Import Script
          </Button>
          <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={handleAddScene}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      <div className="flex-1 overflow-auto p-4 space-y-2">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={scenes.map(s => s.id)} strategy={verticalListSortingStrategy}>
            {scenes.map((scene) => (
              <SceneItem
                key={scene.id}
                scene={scene}
                isActive={activeSceneId === scene.id}
                onSelect={onSelectScene}
                onDelete={deleteScene}
              />
            ))}
          </SortableContext>
        </DndContext>
        
        {scenes.length === 0 && (
          <div className="text-center p-8 text-muted-foreground text-sm border-2 border-dashed rounded-lg bg-card mt-4">
            No scenes yet. <br/> Import from script or add manually.
          </div>
        )}
      </div>
    </div>
  );
}
