export interface GenerationOptions {
  prompt: string;
  negativePrompt?: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  seed?: number;
  signal?: AbortSignal;
}

export interface ImageProvider {
  id: string;
  name: string;
  generateImage: (options: GenerationOptions) => Promise<Blob>;
}

export interface VideoProvider {
  id: string;
  name: string;
  generateVideo: (imageBlob: Blob, options: GenerationOptions) => Promise<Blob>;
}

export interface ScenePrompt {
  imagePrompt: string;
  videoPrompt: string;
}

export interface LLMProvider {
  id: string;
  name: string;
  generateScript: (topic: string, length: string, signal?: AbortSignal) => Promise<string>;
  generatePrompts: (script: string, imageCount?: number, signal?: AbortSignal) => Promise<ScenePrompt[]>;
}
