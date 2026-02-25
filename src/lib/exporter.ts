import JSZip from "jszip";
import { saveAs } from "file-saver";
import type { Project, Scene, Asset } from "../types";

export function getPaddedNumber(num: number, total: number): string {
  if (total >= 100) return String(num).padStart(3, "0");
  return String(num).padStart(2, "0");
}

export async function exportProjectZip(project: Project, scenes: Scene[], assets: Asset[], finalVideoBlob?: Blob) {
  const zip = new JSZip();

  // 1. Script
  zip.file("script.txt", project.script || "");

  // 2. Metadata
  const metadata = {
    projectId: project.id,
    projectName: project.name,
    exportedAt: new Date().toISOString(),
    globalSettings: project.globalSettings,
    scenes: scenes.map(s => ({
      id: s.id,
      index: s.index,
      title: s.title,
      narration: s.narration,
      prompt: s.prompt,
      seed: s.seed,
      durationSec: s.durationSec
    }))
  };
  zip.file("metadata.json", JSON.stringify(metadata, null, 2));

  // 3. Images & Clips
  const imagesDir = zip.folder("images");
  const clipsDir = zip.folder("clips");
  
  const totalScenes = scenes.length;

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const numPad = getPaddedNumber(i + 1, totalScenes);
    
    // Find primary assets for this scene
    // If strict numbering requires multiple variations, we could append a, b, c
    // "If multiple images per scene: 01a.png, 01b.png (only if user enabled multi-output)"
    // We only deal with primary for now.

    const sceneAssets = assets.filter(a => a.sceneId === scene.id);
    const primaryImage = sceneAssets.find(a => a.isPrimary && a.type === "image");
    const primaryClip = sceneAssets.find(a => a.isPrimary && a.type === "clip");

    if (primaryImage?.blob && imagesDir) {
      imagesDir.file(`${numPad}.png`, primaryImage.blob);
    }
    
    if (primaryClip?.blob && clipsDir) {
      clipsDir.file(`${numPad}.mp4`, primaryClip.blob);
    }
  }

  // 4. Final Video Array
  if (finalVideoBlob) {
    zip.file("final_video.mp4", finalVideoBlob);
  }

  // Generate and download
  const content = await zip.generateAsync({ type: "blob" });
  
  const dateStr = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16);
  const safeName = project.name.replace(/[^a-z0-9-_]/gi, '_');
  saveAs(content, `${safeName}_${dateStr}.zip`);
}
