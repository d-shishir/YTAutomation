import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";

// Store a single instance to reuse
let ffmpeg: FFmpeg | null = null;

export async function initFFmpeg(): Promise<FFmpeg> {
  if (ffmpeg && ffmpeg.loaded) return ffmpeg;
  
  ffmpeg = new FFmpeg();
  const baseURL = "https://unpkg.com/@ffmpeg/core-mt@0.12.6/dist/esm";
  
  // Note: For real production, these should be self-hosted to avoid CORS issues
  // or Cross-Origin-Opener-Policy requirements.
  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
    workerURL: await toBlobURL(`${baseURL}/ffmpeg-core.worker.js`, "text/javascript"),
  });
  
  return ffmpeg;
}

export interface AssembleOptions {
  scenes: { id: string, imageBlob: Blob, durationSec: number }[];
  onProgress: (p: number) => void;
  onLog: (msg: string) => void;
}

export async function assembleVideo(options: AssembleOptions): Promise<Blob> {
  const { scenes, onProgress, onLog } = options;
  if (scenes.length === 0) throw new Error("No scenes to assemble");

  const ff = await initFFmpeg();
  
  ff.on("log", ({ message }) => onLog(message));
  ff.on("progress", ({ progress }) => {
    onProgress(progress);
  });

  // Write files to virtual FS
  // Create a concat demuxer file list
  let concatText = "";
  
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const filename = `scene_${i}.png`;
    const data = new Uint8Array(await scene.imageBlob.arrayBuffer());
    await ff.writeFile(filename, data);
    
    concatText += `file '${filename}'\n`;
    concatText += `duration ${scene.durationSec}\n`;
  }
  
  // ffmpeg concat demuxer requires the last file to be repeated without duration
  const lastFilename = `scene_${scenes.length - 1}.png`;
  concatText += `file '${lastFilename}'\n`;

  await ff.writeFile("concat.txt", concatText);

  // Run FFmpeg
  // -f concat -safe 0 -i concat.txt -c:v libx264 -pix_fmt yuv420p output.mp4
  await ff.exec([
    "-f", "concat",
    "-safe", "0",
    "-i", "concat.txt",
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "output.mp4"
  ]);

  const outputData = await ff.readFile("output.mp4");
  const blob = new Blob([new Uint8Array(outputData as any)], { type: "video/mp4" });

  // Cleanup virtual FS
  await ff.deleteFile("concat.txt");
  await ff.deleteFile("output.mp4");
  for (let i = 0; i < scenes.length; i++) {
    await ff.deleteFile(`scene_${i}.png`);
  }

  return blob;
}
