import type { ImageProvider, GenerationOptions } from "./index";
import { useSettingsStore } from "../../store/useSettingsStore";

// ─── Stability AI Image Provider ──────────────────────────────────────────────
// Docs: https://platform.stability.ai/docs/api-reference

export const stabilityImageProvider: ImageProvider = {
  id: "stability",
  name: "Stability AI",
  generateImage: async (options: GenerationOptions): Promise<Blob> => {
    const { stabilityKey, imageModel } = useSettingsStore.getState();
    if (!stabilityKey) throw new Error("Stability AI API key required. Add it in Settings.");

    const model = imageModel || "sd3.5-large";

    // Determine aspect ratio
    let aspectRatio = "16:9";
    if (options.aspectRatio === "9:16") aspectRatio = "9:16";
    else if (options.aspectRatio === "1:1") aspectRatio = "1:1";

    // Use the Stable Diffusion 3 / Stable Image API (unified endpoint)
    // For SD3+ models use the "stable-image/generate/sd3" endpoint
    // For SDXL use "stable-image/generate/core"
    let endpoint: string;
    if (model === "sdxl" || model === "stable-image-core") {
      endpoint = "https://api.stability.ai/v2beta/stable-image/generate/core";
    } else if (model === "stable-image-ultra") {
      endpoint = "https://api.stability.ai/v2beta/stable-image/generate/ultra";
    } else {
      // sd3-large, sd3.5-large, sd3.5-large-turbo etc
      endpoint = "https://api.stability.ai/v2beta/stable-image/generate/sd3";
    }

    const formData = new FormData();
    formData.append("prompt", options.prompt);
    formData.append("aspect_ratio", aspectRatio);
    formData.append("output_format", "png");
    if (model !== "sdxl" && model !== "stable-image-core" && model !== "stable-image-ultra") {
      formData.append("model", model);
    }
    if (options.negativePrompt) {
      formData.append("negative_prompt", options.negativePrompt);
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${stabilityKey}`,
        "Accept": "image/*",
      },
      signal: options.signal,
      body: formData,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      let errMsg = `Stability AI error: ${res.status}`;
      try { errMsg = JSON.parse(errText)?.errors?.[0] ?? errMsg; } catch { /* fine */ }
      throw new Error(errMsg);
    }

    return await res.blob();
  }
};
