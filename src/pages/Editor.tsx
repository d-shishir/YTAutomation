import { useState, useCallback, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useProjectStore } from "../store/useProjectStore";
import { Button } from "../components/ui/button";
import { Inspector } from "../components/editor/Inspector";
import { ArrowLeft, Play, Settings2, Download, RefreshCw, Loader2, ImagePlus } from "lucide-react";
import { exportProjectZip } from "../lib/exporter";
import { useToast } from "../hooks/use-toast";

import { 
  ReactFlow, 
  Background, 
  Controls, 
  MiniMap,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  BackgroundVariant
} from '@xyflow/react';
import type { NodeTypes, Connection, Edge, Node, NodeChange, EdgeChange } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { ScriptNode } from "../components/editor/nodes/ScriptNode";
import { SceneNode } from "../components/editor/nodes/SceneNode";
import { VideoNode } from "../components/editor/nodes/VideoNode";
import { getLlmProvider, getImageProvider } from "../lib/providers/resolver";
import type { LLMProvider, ScenePrompt } from "../lib/providers/index";
import { useSettingsStore } from "../store/useSettingsStore";
import { db } from "../lib/db";

const nodeTypes: NodeTypes = {
  scriptNode: ScriptNode as any,
  sceneNode: SceneNode as any,
  videoNode: VideoNode as any,
};

// Layout constants
const START_X = 100;
const START_Y = 150;
const SCENE_START_X = 500;
const SCENE_SPACING_Y = 450; // Vastly increased spacing to guarantee no vertical overlap

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const { 
    project, 
    scenes, 
    assets,
    nodes, 
    edges, 
    setNodes, 
    setEdges, 
    saveFlow, 
    loadProject, 
    isLoading 
  } = useProjectStore();
  
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  
  const [isAssembling, setIsAssembling] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  
  const { toast } = useToast();

  useEffect(() => {
    if (id) {
      loadProject(id);
    }
  }, [id, loadProject]);

  // Seed initial node if canvas is empty
  useEffect(() => {
    if (project && !isLoading && nodes.length === 0) {
      const initialScriptNode: Node = {
        id: "script-1",
        type: "scriptNode",
        position: { x: START_X, y: START_Y },
        data: {
          topic: project.name || "",
          length: "short",
          targetDurationMins: 1,
          imageCount: 5,
          generateAudio: false,
          script: "",
          isGeneratingScript: false,
          isGeneratingScenes: false,
          hasScenes: false,
          onTopicChange: handleTopicChange,
          onScriptChange: handleScriptChange,
          onLengthChange: handleLengthChange,
          onDurationChange: handleDurationChange,
          onImageCountChange: handleImageCountChange,
          onAudioChange: handleAudioChange,
          onGenerateScript: handleGenerateScript,
          onGenerateScenes: handleGenerateScenes,
        }
      };
      setNodes([initialScriptNode]);
    } else if (project && nodes.length > 0) {
      // Re-bind functions when re-loading to ensure closures have latest state
      setNodes(nds => nds.map(n => {
        if (n.type === "scriptNode") {
          const currentHasScenes = useProjectStore.getState().nodes.some(nd => nd.type === 'sceneNode');
          return {
            ...n,
            data: {
              ...n.data,
              hasScenes: currentHasScenes,
              onTopicChange: handleTopicChange,
              onScriptChange: handleScriptChange,
              onLengthChange: handleLengthChange,
              onDurationChange: handleDurationChange,
              onImageCountChange: handleImageCountChange,
              onAudioChange: handleAudioChange,
              onGenerateScript: handleGenerateScript,
              onGenerateScenes: handleGenerateScenes,
            }
          };
        }
        if (n.type === "sceneNode") {
          return {
             ...n,
              data: {
                ...n.data,
                onEdit: setActiveNodeId,
                onPromptChange: handlePromptChange,
                onCreateVideoNode: handleCreateVideoNode,
                onGenerateImage: () => handleGenerateImage(n.data.sceneId as string),
             }
          }
        }
        return n;
      }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, isLoading]);

  // ─── Flow Event Handlers ───────────────────────────────────────────────────

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => setNodes((nds) => applyNodeChanges(changes, nds)),
    [setNodes]
  );
  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    [setEdges]
  );
  const onConnect = useCallback(
    (params: Connection | Edge) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const handleGenerateImage = useCallback(async (sceneId: string) => {
    const { nodes: currentNodes, project, updateScene } = useProjectStore.getState();
    const sceneNode = currentNodes.find(n => n.type === 'sceneNode' && n.data.sceneId === sceneId);
    if (!sceneNode || !project) return;

    const newNodeId = sceneNode.id;
    const currentPrompt = (sceneNode.data?.prompt as string) || "A beautiful cinematic landscape";

    setNodes(nds => nds.map(n => n.id === newNodeId
      ? { ...n, data: { ...n.data, status: { ...(n.data as any).status, image: "generating" } } }
      : n
    ));
    toast({ title: "Generating Image", description: "Building your scene image..." });

    const { imageProvider } = useSettingsStore.getState();
    const aspectRatio = project.globalSettings?.aspectRatio || "16:9";
    const seed = Math.floor(Math.random() * 999999);

    const safePrompt = currentPrompt
      .replace(/[^\x00-\x7F]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 400);

    try {
      let thumbnailUrl: string;

      // Use the unified provider flow for all providers (including Pollinations Enterprise/Anonymous)
      const provider = getImageProvider();
      const blob = await provider.generateImage({
        prompt: safePrompt,
        aspectRatio,
        seed,
        signal: undefined,
      });

      thumbnailUrl = URL.createObjectURL(blob);

      // Save blob to DB
      await db.assets.add({
        id: crypto.randomUUID(), 
        sceneId, 
        type: "image",
        blob, 
        version: 1, 
        isPrimary: true, 
        status: "completed",
        provider: imageProvider as any, 
        prompt: safePrompt, 
        createdAt: Date.now()
      }).catch(() => {});

      // Persist to scene record
      await updateScene(sceneId, { thumbnailUrl });

      setNodes(nds => nds.map(n => n.id === newNodeId
        ? { ...n, data: { ...n.data, thumbnailUrl, status: { ...(n.data as any).status, image: "done" } } }
        : n
      ));
      toast({ title: "Image Generated ✓", description: "Scene image is ready." });
    } catch (err: any) {
      setNodes(nds => nds.map(n => n.id === newNodeId
        ? { ...n, data: { ...n.data, status: { ...(n.data as any).status, image: "error" } } }
        : n
      ));
      toast({ title: "Image Error", description: err.message, variant: "destructive" });
    }
  }, [setNodes, toast]);

  const handleGenerateAllImages = useCallback(async () => {
    if (!project || isBatchGenerating) return;
    
    // Find all scene nodes
    const sceneNodes = nodes.filter(n => n.type === 'sceneNode');
    if (sceneNodes.length === 0) {
      toast({ title: "No Scenes", description: "There are no scenes to generate images for." });
      return;
    }

    setIsBatchGenerating(true);
    toast({ title: "Batch Generation Started", description: `Generating images for ${sceneNodes.length} scenes...` });

    try {
      // Process in small batches or all at once? Let's do all at once for now as providers usually handle some concurrency.
      // But let's at least wrap it in Promise.allSettled so one failure doesn't stop others.
      const promises = sceneNodes.map(node => handleGenerateImage(String(node.data.sceneId)));
      await Promise.allSettled(promises);
      
      toast({ title: "Batch Generation Complete", description: "Finished processing all scenes." });
    } catch (err: any) {
      toast({ title: "Batch Generation Error", description: err.message, variant: "destructive" });
    } finally {
      setIsBatchGenerating(false);
    }
  }, [project, nodes, isBatchGenerating, handleGenerateImage, toast]);

  const handlePromptChange = useCallback((nodeId: string, prompt: string) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, prompt } } : n));
  }, [setNodes]);

  const handleVideoPromptChange = useCallback((nodeId: string, videoPrompt: string) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, videoPrompt } } : n));
  }, [setNodes]);

  const handleCreateVideoNode = useCallback(async (sceneId: string) => {
    const { nodes: currentNodes, scenes } = useProjectStore.getState();
    const sceneNode = currentNodes.find(n => n.type === 'sceneNode' && n.data.sceneId === sceneId);
    const scene = scenes.find(s => s.id === sceneId);
    
    if (!sceneNode || !scene) return;
    
    // Check if it already exists
    const existingVideoNode = currentNodes.find(n => n.type === 'videoNode' && n.data.sceneId === sceneId);
    if (existingVideoNode) {
      toast({ title: "Node Exists", description: "Video node already exists for this scene." });
      return;
    }

    const newNodeId = `video-node-${sceneId}`;
    const newVideoNode: Node = {
      id: newNodeId,
      type: "videoNode",
      position: { x: sceneNode.position.x + 350, y: sceneNode.position.y },
      data: {
        sceneId: sceneId,
        index: scene.index,
        videoPrompt: scene.videoPrompt,
        thumbnailUrl: sceneNode.data.thumbnailUrl, // Pass down the image thumbnail
        status: { video: (sceneNode.data as any).status?.video || "pending" },
        onEdit: setActiveNodeId,
        onVideoPromptChange: handleVideoPromptChange,
        onGenerateVideo: () => toast({ title: "Generating Video", description: `Scene ${scene.index + 1}` })
      }
    };

    const newEdge: Edge = {
      id: `e-${sceneNode.id}-${newNodeId}`,
      source: sceneNode.id,
      sourceHandle: "image-out",
      target: newNodeId
    };

    setNodes(nds => [...nds, newVideoNode]);
    setEdges(eds => [...eds, newEdge]);
    saveFlow();
  }, [setNodes, setEdges, saveFlow, toast, setActiveNodeId, handleVideoPromptChange]);

  const onNodeClick = useCallback((_: any, node: Node) => {
    if (node.type === "sceneNode") {
       setActiveNodeId(node.data.sceneId as string);
    } else {
       setActiveNodeId(null);
    }
  }, []);

  const onPaneClick = useCallback(() => {
    setActiveNodeId(null);
  }, []);

  // ─── Script Node Handlers ──────────────────────────────────────────────────

  const handleTopicChange = useCallback((nodeId: string, topic: string) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, topic } } : n));
  }, [setNodes]);

  const handleScriptChange = useCallback((nodeId: string, script: string) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, script } } : n));
  }, [setNodes]);

  const handleLengthChange = useCallback((nodeId: string, length: string) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, length } } : n));
  }, [setNodes]);

  const handleDurationChange = useCallback((nodeId: string, targetDurationMins: number) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, targetDurationMins } } : n));
  }, [setNodes]);

  const handleImageCountChange = useCallback((nodeId: string, imageCount: number) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, imageCount } } : n));
  }, [setNodes]);

  const handleAudioChange = useCallback((nodeId: string, generateAudio: boolean) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, generateAudio } } : n));
  }, [setNodes]);

  const handleGenerateScript = useCallback(async (nodeId: string) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, isGeneratingScript: true } } : n));
    
    toast({ title: "Writing Script", description: "Asking LLM to write the VO..." });
    const { nodes: currentNodes } = useProjectStore.getState();
    const node = currentNodes.find(n => n.id === nodeId);
    const topic = (node?.data?.topic as string) || "A random interesting fact";
    const length = (node?.data?.length as string) || "short";
    const { llmProvider, llmModel } = useSettingsStore.getState();

    console.group(`[YTAuto] generateScript — provider: ${llmProvider} / model: ${llmModel}`);
    console.log('Topic:', topic, '| Length:', length);

    try {
      const script = await getLlmProvider().generateScript(topic, length);
      console.log('[YTAuto] Script result (first 300 chars):', script?.slice(0, 300));
      console.groupEnd();
      setNodes(nds => nds.map(n => n.id === nodeId ? { 
        ...n, 
        data: { ...n.data, isGeneratingScript: false, script } 
      } : n));
      saveFlow();
      toast({ title: "Script Generated ✓", description: "Script is ready — edit it then generate scenes." });
    } catch (err: any) {
      console.error('[YTAuto] generateScript ERROR:', err);
      console.groupEnd();
      const providerLabel = `${llmProvider}/${llmModel}`;
      const detail = err?.message || String(err);
      toast({
        title: "Script Gen Failed",
        description: `[${providerLabel}] ${detail}`,
        variant: "destructive"
      });
      setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, isGeneratingScript: false } } : n));
    }
  }, [setNodes, saveFlow, toast]);

  const handleGenerateScenes = useCallback(async (nodeId: string) => {
    const { nodes: currentNodes, addScene, project } = useProjectStore.getState();
    const node = currentNodes.find(n => n.id === nodeId);
    const imageCount = Math.max(1, (node?.data?.imageCount as number) || 1);
    const script = (node?.data?.script as string) || "";

    // ── Clear any existing scene/video nodes and their DB records ──
    const oldSceneIds = currentNodes
      .filter(n => n.type === 'sceneNode')
      .map(n => n.data.sceneId as string);

    if (oldSceneIds.length > 0) {
      toast({ title: "Clearing old scenes", description: `Removing ${oldSceneIds.length} previous scene(s)...` });
      // Remove from DB
      for (const sid of oldSceneIds) {
        await db.scenes.delete(sid).catch(() => {});
        await db.assets.where('sceneId').equals(sid).delete().catch(() => {});
      }
      // Remove from store scenes list
      const updatedProject = useProjectStore.getState().project;
      if (updatedProject) {
        await db.projects.update(updatedProject.id, { scenes: [] }).catch(() => {});
      }
    }

    setNodes(nds => nds.filter(n => n.type === 'scriptNode'));
    setEdges([]);
    setActiveNodeId(null);
    // Update hasScenes on the script node
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, isGeneratingScenes: true, hasScenes: false } } : n));

    toast({ title: "Extracting Scenes", description: "Generating scene prompts from the script..." });
    try {
      const prompts = await getLlmProvider().generatePrompts(script, imageCount);

      setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, isGeneratingScenes: false } } : n));
      
      const newSceneNodes: Node[] = [];
      const newEdges: Edge[] = [];
      let prevNodeId = nodeId;

      const genCount = Math.min(prompts.length, imageCount) > 0 ? Math.min(prompts.length, imageCount) : imageCount;

      for (let i = 1; i <= genCount; i++) {
        // Create actual DB Scene
        const sceneData = prompts[i-1];
        const scenePrompt = sceneData?.imagePrompt || `A beautiful cinematic shot of scene ${i}...`;
        const sceneVideoPrompt = sceneData?.videoPrompt || `Slow cinematic pan...`;
        
        // Very rough script chunking
        const scriptChunks = script.split(/[.\n]+/).filter(Boolean);
        const chunkIndex = Math.floor((i-1) * (scriptChunks.length / genCount));
        const sceneText = scriptChunks[chunkIndex] ? scriptChunks[chunkIndex].trim() + "." : `Narration for scene ${i}...`;

        const realSceneId = await addScene({
           title: `Scene ${i}`,
           narration: sceneText,
           prompt: scenePrompt,
           videoPrompt: sceneVideoPrompt,
           stylePreset: project?.globalSettings?.stylePreset || "cinematic",
           aspectRatio: project?.globalSettings?.aspectRatio || "16:9",
           durationSec: 5,
           useMasterPrompt: true,
           index: i - 1
        });

        const newNodeId = `scene-node-${realSceneId}`;

        newSceneNodes.push({
          id: newNodeId,
          type: "sceneNode",
          position: { x: SCENE_START_X, y: START_Y + (i-1) * SCENE_SPACING_Y },
          data: {
            sceneId: realSceneId,
            index: i - 1,
            text: sceneText,
            prompt: scenePrompt,
            videoPrompt: sceneVideoPrompt,
            status: { image: "idle", audio: "idle", video: "idle" },
            onEdit: setActiveNodeId,
            onPromptChange: handlePromptChange,
            onVideoPromptChange: handleVideoPromptChange,
            onCreateVideoNode: handleCreateVideoNode,
            onGenerateImage: () => handleGenerateImage(realSceneId)
          }
        });

        newEdges.push({ id: `e-${prevNodeId}-${newNodeId}`, source: prevNodeId, target: newNodeId });
        prevNodeId = newNodeId;
      }

      setNodes(nds => [
        ...nds.filter(n => n.type === 'scriptNode').map(n => ({ ...n, data: { ...n.data, hasScenes: true } })),
        ...newSceneNodes
      ]);
      setEdges(newEdges);
      saveFlow();
      toast({ title: "Scenes Ready", description: `${genCount} scene(s) created. Click Generate on each card to make images.`});
    } catch (err: any) {
      toast({ title: "Extraction Failed", description: err.message, variant: "destructive" });
      setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, isGeneratingScenes: false } } : n));
    }
  }, [setNodes, setEdges, saveFlow, toast, setActiveNodeId, handlePromptChange, handleCreateVideoNode]);

  // ─── Top Bar Actions ───────────────────────────────────────────────────────

  const handleExport = async () => {
    if (!project) return;
    setIsExporting(true);
    try {
      await exportProjectZip(project, scenes, assets);
      toast({ title: "Export Complete", description: "ZIP file downloading..." });
    } catch (err: any) {
      toast({ title: "Export Failed", description: err.message, variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveWorkspace = () => {
    saveFlow();
    toast({ title: "Saved", description: "Canvas layout saved." });
  };

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center">Loading project...</div>;
  }

  if (!project) {
    return <div className="flex h-screen items-center justify-center">Project not found.</div>;
  }

  return (
    <div className="flex flex-col h-screen w-full bg-background overflow-hidden items-stretch">
      {/* Top Navigation Bar */}
      <header className="flex h-14 items-center justify-between border-b px-4 bg-card shrink-0 z-10 shadow-sm relative">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="font-semibold text-sm">{project.name}</div>
          <div className="text-[10px] uppercase font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-sm">
            n8n Editor Mode
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleSaveWorkspace}>
            Save Layout
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/settings">
              <Settings2 className="w-4 h-4 mr-2" /> Settings
            </Link>
          </Button>
          
          <div className="w-px h-6 bg-border mx-2" />
          
          <Button variant="secondary" size="sm" disabled>
            <RefreshCw className="w-4 h-4 mr-2" /> Global Prompts
          </Button>
          
          <Button size="sm" variant="secondary" disabled={isAssembling}>
            {isAssembling ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2 text-primary" />} 
            Final Assembly
          </Button>
          
          <div className="w-px h-6 bg-border mx-2" />
          
          <Button variant="secondary" size="sm" onClick={handleGenerateAllImages} disabled={isBatchGenerating}>
            {isBatchGenerating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ImagePlus className="w-4 h-4 mr-2" />}
            Generate All
          </Button>

          <Button variant="default" size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={handleExport} disabled={isExporting}>
            {isExporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            Export Outputs
          </Button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <main className="flex flex-1 overflow-hidden relative">
        {/* React Flow Canvas */}
        <div className="flex-1 h-full w-full relative">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            fitView
            className="bg-muted/10"
            minZoom={0.2}
            maxZoom={2}
          >
            <Background variant={BackgroundVariant.Dots} gap={12} size={1} />
            <Controls className="bg-card border-border shadow-sm rounded-md" />
            <MiniMap 
              className="bg-card border border-border shadow-sm rounded-md" 
              maskColor="rgba(0, 0, 0, 0.1)"
              nodeColor={(n) => n.type === 'scriptNode' ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))'}
            />
          </ReactFlow>
        </div>

        {/* Right Sidebar - Inspector */}
        <aside className={`w-80 border-l bg-card flex flex-col shrink-0 min-h-0 absolute right-0 top-0 bottom-0 shadow-[-10px_0_15px_-5px_rgba(0,0,0,0.1)] transition-transform duration-300 ${activeNodeId ? 'translate-x-0' : 'translate-x-full'}`}>
          <Inspector activeSceneId={activeNodeId} onGenerateImage={handleGenerateImage} />
        </aside>
      </main>
    </div>
  );
}
