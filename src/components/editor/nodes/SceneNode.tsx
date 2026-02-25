import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import { Card, CardHeader, CardTitle, CardContent } from "../../ui/card";
import { Button } from "../../ui/button";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";
import { Image as ImageIcon, Video, Settings2 } from "lucide-react";

export type SceneNodeData = {
  sceneId: string;
  index: number;
  text: string;
  prompt?: string;
  videoPrompt?: string;
  thumbnailUrl?: string;
  status: {
    image: "pending" | "generating" | "done" | "error";
    video: "pending" | "generating" | "done" | "error";
  };
  onGenerateImage: (id: string) => void;
  onPromptChange: (id: string, val: string) => void;
  onVideoPromptChange: (id: string, val: string) => void;
  onEdit: (id: string) => void;
  onCreateVideoNode: (id: string) => void;
};

export function SceneNode({ id, data, isConnectable }: NodeProps<any>) {
  const nodeData = data as SceneNodeData;

  return (
    <Card className="w-48 shadow-xl border-border/60 bg-card">
      <Handle type="target" position={Position.Left} isConnectable={isConnectable} className="w-2 h-4 rounded bg-primary border-none left-[-5px]" />
      
      <CardHeader className="p-2 bg-muted/20 border-b flex flex-row items-center justify-between">
        <div className="flex items-center gap-1.5">
          <div className="flex items-center justify-center w-5 h-5 rounded-full bg-primary/20 text-primary text-[10px] font-bold">
            {nodeData.index + 1}
          </div>
          <CardTitle className="text-xs font-semibold truncate w-24">Scene {nodeData.index + 1}</CardTitle>
        </div>
        <Button variant="ghost" size="icon" className="w-5 h-5" onClick={() => nodeData.onEdit(nodeData.sceneId)}>
          <Settings2 className="w-3.5 h-3.5 text-muted-foreground" />
        </Button>
      </CardHeader>
      
      <CardContent className="p-0">
        {/* Thumbnail Area */}
        <div className="relative w-full aspect-video bg-muted/30 flex flex-col items-center justify-center overflow-hidden border-b border-border/40 group">
          {nodeData.thumbnailUrl ? (
            <img src={nodeData.thumbnailUrl} alt="Thumbnail" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
          ) : (
            <div className="text-muted-foreground/30 flex flex-col items-center gap-1.5 p-3 text-center">
              <ImageIcon className="w-6 h-6" />
              <span className="text-[9px] uppercase font-bold tracking-wider">No Asset</span>
            </div>
          )}
        </div>

        {/* Status Indicators */}
        <div className="flex bg-muted/10 divide-x divide-border/40">
           <div className={`flex-1 py-1 text-[9px] font-medium uppercase tracking-wider text-center flex items-center justify-center gap-1 ${
             nodeData.status.image === "done" ? 'text-green-500' : 
             nodeData.status.image === "generating" ? 'text-amber-500 animate-pulse' : 'text-muted-foreground/50'
           }`}>
              <ImageIcon className="w-3 h-3" /> Img Status
           </div>
        </div>

        {/* Script Text */}
        <div className="p-2">
          <p className="text-[10px] text-muted-foreground line-clamp-2 leading-snug">
            {nodeData.text || "Empty scene..."}
          </p>
        </div>

        {/* Prompts Area */}
        <div className="flex flex-col bg-muted/5 border-t border-border/20 divide-y divide-border/20">
          
          {/* Image Section */}
          <div className="p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[8px] font-semibold text-muted-foreground uppercase tracking-wider">Image Prompt</Label>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={(e) => {
                  e.stopPropagation();
                  nodeData.onGenerateImage(nodeData.sceneId);
                }} 
                className="h-5 px-1.5 text-[8px] flex items-center bg-background hover:bg-muted" 
                disabled={nodeData.status.image === "generating"}
              >
                <ImageIcon className="w-2.5 h-2.5 mr-1" /> Generate
              </Button>
            </div>
            <Textarea 
              value={nodeData.prompt || ""} 
              onChange={(e) => nodeData.onPromptChange(id, e.target.value)} 
              placeholder="Describe image..."
              className="text-[9px] min-h-[40px] px-2 py-1 resize-none nodrag bg-background"
            />
          </div>

          {/* Video Animation Section */}
          <div className="p-2 space-y-1.5 bg-muted/5">
            <Label className="text-[8px] font-semibold text-muted-foreground uppercase tracking-wider">Animation Prompt</Label>
            <Textarea 
              value={nodeData.videoPrompt || ""} 
              onChange={(e) => nodeData.onVideoPromptChange(id, e.target.value)} 
              placeholder="Describe motion..."
              className="text-[9px] min-h-[40px] px-2 py-1 resize-none nodrag bg-background"
            />
          </div>

          {/* Add Video Branch Section */}
          <div className="p-2 bg-muted/10 flex items-center justify-between">
            <span className="text-[8px] font-semibold text-muted-foreground uppercase tracking-wider">Video Node</span>
            <Button 
              size="sm" 
              variant="default"
              onClick={() => nodeData.onCreateVideoNode(nodeData.sceneId)} 
              className="h-5 px-2 text-[8px] flex items-center" 
              disabled={!nodeData.thumbnailUrl}
            >
              <Video className="w-2.5 h-2.5 mr-1" /> Add
            </Button>
          </div>
        </div>
      </CardContent>

      <Handle type="source" position={Position.Right} id="image-out" isConnectable={isConnectable} className="w-2 h-4 rounded bg-primary border-none right-[-5px]" />
    </Card>
  );
}
