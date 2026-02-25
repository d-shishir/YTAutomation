import { useProjectStore } from "../store/useProjectStore";
import { useSettingsStore } from "../store/useSettingsStore";
import { mockImageProvider } from "./providers/mock";
import { openAiImageProvider } from "./providers/openai";
import type { Scene } from "../types";

// Helper for concurrency
async function asyncPool<T>(
  concurrency: number, 
  items: T[], 
  iteratorFn: (item: T) => Promise<void>
) {
  const ret: Promise<void>[] = [];
  const executing: Promise<void>[] = [];
  
  for (const item of items) {
    const p = Promise.resolve().then(() => iteratorFn(item));
    ret.push(p);
    
    if (concurrency <= items.length) {
      const e: Promise<void> = p.then(() => { executing.splice(executing.indexOf(e), 1); });
      executing.push(e);
      if (executing.length >= concurrency) {
        await Promise.race(executing);
      }
    }
  }
  return Promise.all(ret);
}

export async function runGenerationPipeline(
  _projectId: string, 
  sceneIds: string[], 
  signal: AbortSignal,
  onProgress?: (msg: string) => void
) {
  const { scenes, addAsset, updateAsset } = useProjectStore.getState();
  const { imageProvider } = useSettingsStore.getState();
  
  const provider = imageProvider === "openai" ? openAiImageProvider : mockImageProvider;
  
  const targetScenes = scenes.filter(s => sceneIds.includes(s.id));
  
  // Create Run record
  // (In a fuller implementation, we'd log this run to the DB via a RunStore or ProjectStore)
  
  await asyncPool(2, targetScenes, async (scene: Scene) => {
    if (signal.aborted) return;
    
    onProgress?.(`Starting generation for Scene ${scene.index + 1}`);

    // Create a placeholder asset
    const pendingAssetId = await addAsset({
      sceneId: scene.id,
      type: "image",
      version: 1,
      isPrimary: true,
      status: "generating",
      provider: provider.id as any,
      prompt: scene.prompt,
      seed: scene.seed,
      createdAt: Date.now()
    });

    try {
      const blob = await provider.generateImage({
        prompt: scene.prompt,
        negativePrompt: scene.negativePrompt,
        aspectRatio: scene.aspectRatio,
        seed: scene.seed,
        signal
      });

      if (signal.aborted) throw new Error("Aborted");

      await updateAsset(pendingAssetId, {
        status: "completed",
        blob
      });
      onProgress?.(`Scene ${scene.index + 1} completed`);
    } catch (err: any) {
      if (signal.aborted) return;
      console.error(`Error generating scene ${scene.id}:`, err);
      await updateAsset(pendingAssetId, { status: "failed" });
      onProgress?.(`Scene ${scene.index + 1} failed: ${err.message}`);
    }
  });

  if (!signal.aborted) {
    onProgress?.("All generations completed.");
  }
}
