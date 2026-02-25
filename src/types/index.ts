import type { Node, Edge } from "@xyflow/react";

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  script: string;
  globalSettings: GlobalSettings;
  scenes: string[]; // Order of scenes
  flowNodes?: Node[];
  flowEdges?: Edge[];
}

export interface GlobalSettings {
  aspectRatio: "16:9" | "9:16" | "1:1";
  stylePreset: string;
  masterPrompt: string;
  targetDurationMins?: number;
}

export interface Scene {
  id: string;
  projectId: string;
  index: number;
  title: string;
  narration: string;
  onScreenText?: string;
  prompt: string;
  videoPrompt?: string;
  negativePrompt?: string;
  useMasterPrompt?: boolean;
  seed?: number;
  aspectRatio: "16:9" | "9:16" | "1:1";
  durationSec: number;
  notes?: string;
  stylePreset: string;
  thumbnailUrl?: string;   // Persisted URL of the generated image
}

export type AssetType = "image" | "clip" | "audio";
export type AssetProvider = "mock" | "openai" | "fallback" | "pollinations";
export type AssetStatus = "generating" | "completed" | "failed" | "bad";

export interface Asset {
  id: string;
  sceneId: string;
  type: AssetType;
  version: number;
  isPrimary: boolean;
  status: AssetStatus;
  provider: AssetProvider;
  prompt: string;
  negativePrompt?: string;
  seed?: number;
  params?: any;
  blob?: Blob;
  createdAt: number;
}

export interface Run {
  id: string;
  projectId: string;
  startedAt: number;
  finishedAt?: number;
  status: "running" | "completed" | "failed";
  steps: any[];
  logs: string[];
}
