import type { ImageProvider, LLMProvider, VideoProvider, GenerationOptions, ScenePrompt } from "./index";

export const mockImageProvider: ImageProvider = {
  id: "mock",
  name: "Mock Canvas Provider",
  generateImage: async (options: GenerationOptions): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      // Simulate network delay (1-2s)
      const timeoutId = setTimeout(() => {
        if (options.signal?.aborted) {
          reject(new Error("Aborted"));
          return;
        }
        
        const canvas = document.createElement("canvas");
        
        let w = 1920;
        let h = 1080;
        if (options.aspectRatio === "9:16") { w = 1080; h = 1920; }
        else if (options.aspectRatio === "1:1") { w = 1080; h = 1080; }
        
        canvas.width = w;
        canvas.height = h;
        
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Failed to get context"));
        
        // Background
        ctx.fillStyle = `hsl(${Math.floor(Math.random() * 360)}, 60%, 25%)`;
        ctx.fillRect(0, 0, w, h);
        
        // Grid pattern
        ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
        ctx.lineWidth = 2;
        for (let x = 0; x < w; x += 100) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        for (let y = 0; y < h; y += 100) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }

        // Text
        ctx.fillStyle = "white";
        ctx.font = "bold 60px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        
        const text = options.prompt.length > 50 ? options.prompt.substring(0, 47) + "..." : options.prompt;
        ctx.fillText(text, w / 2, h / 2);
        
        // Seed
        if (options.seed) {
          ctx.font = "40px sans-serif";
          ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
          ctx.fillText(`Seed: ${options.seed}`, w / 2, h - 100);
        }
        
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Failed to create blob"));
        }, "image/png");
      }, 1500);

      // Handle abort explicitly
      if (options.signal) {
          options.signal.addEventListener("abort", () => {
              clearTimeout(timeoutId);
              reject(new Error("Aborted"));
          });
      }
    });
  }
};

export const mockLlmProvider: LLMProvider = {
  id: "mock",
  name: "Mock LLM",
  generateScript: async (topic: string) => `This is a mock script about ${topic}.`,
  generatePrompts: async (script: string, imageCount?: number): Promise<ScenePrompt[]> => {
    const count = imageCount ?? 5;
    return Array.from({ length: count }, (_, i) => ({
      imagePrompt: `Mock scene description ${i + 1} for: ${script.slice(0, 30)}...`,
      videoPrompt: "gentle camera zoom"
    }));
  }
};

export const mockVideoProvider: VideoProvider = {
  id: "mock",
  name: "Mock Video",
  generateVideo: async (blob: Blob) => blob // just return image as video for mock
};
