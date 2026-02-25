import { create } from "zustand";
import { db } from "../lib/db";
import type { Project, Scene, Asset, GlobalSettings } from "../types";
import type { Node, Edge } from "@xyflow/react";

export interface ProjectState {
  // Current active project
  project: Project | null;
  scenes: Scene[];
  assets: Asset[];

  // React Flow state
  nodes: Node[];
  edges: Edge[];

  // Global app state
  projects: Project[]; // list of all projects for the dashboard
  isLoading: boolean;

  // Actions
  loadProjectsList: () => Promise<void>;
  createProject: (name: string, script?: string) => Promise<string>;
  loadProject: (id: string) => Promise<void>;
  updateProject: (updates: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;

  // Flow Actions
  setNodes: (nodes: Node[] | ((val: Node[]) => Node[])) => void;
  setEdges: (edges: Edge[] | ((val: Edge[]) => Edge[])) => void;
  saveFlow: () => Promise<void>;

  // Scene Actions
  addScene: (scene: Omit<Scene, "id" | "projectId">) => Promise<string>;
  updateScene: (id: string, updates: Partial<Scene>) => Promise<void>;
  deleteScene: (id: string) => Promise<void>;
  reorderScenes: (newScenes: Scene[]) => Promise<void>;

  // Asset Actions
  addAsset: (asset: Omit<Asset, "id">) => Promise<string>;
  updateAsset: (id: string, updates: Partial<Asset>) => Promise<void>;
}

const defaultGlobalSettings: GlobalSettings = {
  aspectRatio: "16:9",
  stylePreset: "cinematic",
  masterPrompt: "masterpiece, highest quality, highly detailed",
};

export const useProjectStore = create<ProjectState>((set, get) => ({
  project: null,
  scenes: [],
  assets: [],
  nodes: [],
  edges: [],
  projects: [],
  isLoading: false,

  loadProjectsList: async () => {
    set({ isLoading: true });
    try {
      const projects = await db.projects.orderBy("createdAt").reverse().toArray();
      set({ projects });
    } finally {
      set({ isLoading: false });
    }
  },

  createProject: async (name: string, script: string = "") => {
    const newProject: Project = {
      id: crypto.randomUUID(),
      name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      script,
      globalSettings: defaultGlobalSettings,
      scenes: [],
      flowNodes: [],
      flowEdges: [],
    };
    await db.projects.add(newProject);
    await get().loadProjectsList();
    return newProject.id;
  },

  loadProject: async (id: string) => {
    set({ isLoading: true });
    try {
      const project = await db.projects.get(id);
      if (!project) throw new Error("Project not found");

      const scenes = await db.scenes.where("projectId").equals(id).sortBy("index");
      const sceneIds = scenes.map((s) => s.id);
      
      let assets: Asset[] = [];
      if (sceneIds.length > 0) {
        assets = await db.assets.where("sceneId").anyOf(sceneIds).toArray();
      }

      set({ 
        project, 
        scenes, 
        assets,
        nodes: project.flowNodes || [],
        edges: project.flowEdges || []
      });
    } finally {
      set({ isLoading: false });
    }
  },

  updateProject: async (updates: Partial<Project>) => {
    const { project } = get();
    if (!project) return;
    const newProject = { ...project, ...updates, updatedAt: Date.now() };
    await db.projects.put(newProject);
    set({ project: newProject });
  },

  setNodes: (nodesOrUpdater) => {
    set((state) => ({
      nodes: typeof nodesOrUpdater === 'function' ? nodesOrUpdater(state.nodes) : nodesOrUpdater
    }));
  },

  setEdges: (edgesOrUpdater) => {
    set((state) => ({
      edges: typeof edgesOrUpdater === 'function' ? edgesOrUpdater(state.edges) : edgesOrUpdater
    }));
  },

  saveFlow: async () => {
    const { project, nodes, edges } = get();
    if (!project) return;
    // Strip functions to prevent IndexedDB DataCloneError
    const cleanNodes = nodes.map(n => {
      const cleanData = { ...n.data };
      for (const key in cleanData) {
        if (typeof cleanData[key] === "function") {
          delete cleanData[key];
        }
      }
      return { ...n, data: cleanData };
    });

    const newProject = { 
      ...project, 
      flowNodes: cleanNodes, 
      flowEdges: edges, 
      updatedAt: Date.now() 
    };
    await db.projects.put(newProject);
    set({ project: newProject });
  },

  deleteProject: async (id: string) => {
    await db.transaction('rw', db.projects, db.scenes, db.assets, db.runs, async () => {
      await db.projects.delete(id);
      const scenes = await db.scenes.where("projectId").equals(id).toArray();
      const sceneIds = scenes.map(s => s.id);
      await db.scenes.bulkDelete(sceneIds);
      
      const assets = await db.assets.where("sceneId").anyOf(sceneIds).toArray();
      await db.assets.bulkDelete(assets.map(a => a.id));
      
      const runs = await db.runs.where("projectId").equals(id).toArray();
      await db.runs.bulkDelete(runs.map(r => r.id));
    });
    
    // reset if active
    if (get().project?.id === id) {
      set({ project: null, scenes: [], assets: [] });
    }
    await get().loadProjectsList();
  },

  addScene: async (sceneData) => {
    const { project, scenes } = get();
    if (!project) throw new Error("No active project");
    
    // The scene index logic - typically appended
    const newScene: Scene = {
      ...sceneData,
      id: crypto.randomUUID(),
      projectId: project.id,
      index: scenes.length,
    };
    
    await db.scenes.add(newScene);
    
    // Update project scene references
    const newSceneIds = [...project.scenes, newScene.id];
    await db.projects.update(project.id, { scenes: newSceneIds, updatedAt: Date.now() });
    
    const updatedProject = { ...project, scenes: newSceneIds, updatedAt: Date.now() };
    set({ project: updatedProject, scenes: [...scenes, newScene] });
    return newScene.id;
  },

  updateScene: async (id: string, updates: Partial<Scene>) => {
    const { scenes } = get();
    if (!id) return;
    
    const updatedScenes = scenes.map(s => s.id === id ? { ...s, ...updates } : s);
    set({ scenes: updatedScenes });
    await db.scenes.update(id, updates);
  },

  deleteScene: async (id: string) => {
    const { project, scenes, assets } = get();
    if (!project) return;
    
    await db.transaction('rw', db.projects, db.scenes, db.assets, async () => {
      await db.scenes.delete(id);
      await db.assets.where("sceneId").equals(id).delete();
      
      // Update scene array in project
      const newSceneIds = project.scenes.filter(sId => sId !== id);
      await db.projects.update(project.id, { scenes: newSceneIds, updatedAt: Date.now() });
    });
    
    // Reindex remaining locally for UI instantly (optional to reindex in DB, dnd usually does it)
    const newScenes = scenes.filter(s => s.id !== id);
    const newAssets = assets.filter(a => a.sceneId !== id);
    set({ 
      project: { ...project, scenes: project.scenes.filter(sid => sid !== id) },
      scenes: newScenes, 
      assets: newAssets 
    });
  },

  reorderScenes: async (newScenes: Scene[]) => {
    // newScenes are passed in current arranged order
    const { project } = get();
    if (!project) return;
    
    const indexed = newScenes.map((s, index) => ({ ...s, index }));
    set({ scenes: indexed });
    
    // Update IDs array in project to maintain explicit order
    const sceneIds = indexed.map(s => s.id);
    await db.transaction('rw', db.projects, db.scenes, async () => {
      await db.projects.update(project.id, { scenes: sceneIds, updatedAt: Date.now() });
      await Promise.all(indexed.map(s => db.scenes.update(s.id, { index: s.index })));
    });
    set({ project: { ...project, scenes: sceneIds, updatedAt: Date.now() } });
  },

  addAsset: async (assetData) => {
    const newAsset: Asset = {
      ...assetData,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    };
    
    await db.assets.add(newAsset);
    set(state => ({ assets: [...state.assets, newAsset] }));
    return newAsset.id;
  },

  updateAsset: async (id: string, updates: Partial<Asset>) => {
    await db.assets.update(id, updates);
    set(state => ({
      assets: state.assets.map(a => a.id === id ? { ...a, ...updates } : a)
    }));
  },
}));
