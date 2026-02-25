import type { ImageProvider, LLMProvider, GenerationOptions, ScenePrompt } from "./index";
import { useSettingsStore } from "../../store/useSettingsStore";

// ─── Google Gemini LLM ────────────────────────────────────────────────────────
// Docs: https://ai.google.dev/gemini-api/docs/text-generation

async function geminiFetch(prompt: string, model: string, key: string, signal?: AbortSignal): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.8, maxOutputTokens: 2048 },
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err?.error?.message || `Gemini API error: ${res.status}`;
    throw new Error(msg);
  }
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
}

export const googleLlmProvider: LLMProvider = {
  id: "google",
  name: "Google Gemini",

  generateScript: async (topic: string, length: string, signal?: AbortSignal): Promise<string> => {
    const { googleKey, llmModel } = useSettingsStore.getState();
    if (!googleKey) throw new Error("Google API key required. Add it in Settings.");
    const wordCount = length === "short" ? "100-150" : "500-1000";
    const model = llmModel || "gemini-2.0-flash";
    return geminiFetch(
      `Write a YouTube ${length === "short" ? "Shorts" : "video"} VoiceOver script about "${topic}". ` +
      `Target: ~${wordCount} words. Return ONLY the raw narration text — no headings, timestamps, B-roll notes, or markdown.`,
      model, googleKey, signal
    );
  },

  generatePrompts: async (script: string, imageCount?: number, signal?: AbortSignal): Promise<ScenePrompt[]> => {
    const { googleKey, llmModel } = useSettingsStore.getState();
    if (!googleKey) throw new Error("Google API key required. Add it in Settings.");
    const count = imageCount ?? 5;
    const model = llmModel || "gemini-2.0-flash";
    const text = await geminiFetch(
      `Extract ${count} visual scene descriptions from this YouTube script for AI image generation. ` +
      `Return ONLY a JSON array of ${count} strings. No markdown, no code fences.\n\nScript:\n${script}`,
      model, googleKey, signal
    );
    try {
      // Gemini sometimes wraps in ```json ... ```
      const cleaned = text.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
      const match = cleaned.match(/\[[\s\S]*?\]/);
      if (match) {
        const arr = JSON.parse(match[0]);
        if (Array.isArray(arr)) return arr.map((item: any) => ({
          imagePrompt: String(typeof item === 'string' ? item : (item.imagePrompt || item.prompt || "")),
          videoPrompt: String(typeof item === 'string' ? "gentle camera zoom" : (item.videoPrompt || "gentle camera zoom"))
        })).filter((s: ScenePrompt) => s.imagePrompt.length > 5);
      }
      const direct = JSON.parse(cleaned);
      if (Array.isArray(direct)) return direct.map((item: any) => ({
        imagePrompt: String(typeof item === 'string' ? item : (item.imagePrompt || item.prompt || "")),
        videoPrompt: String(typeof item === 'string' ? "gentle camera zoom" : (item.videoPrompt || "gentle camera zoom"))
      })).filter((s: ScenePrompt) => s.imagePrompt.length > 5);
    } catch { /* fall through */ }
    return text.split("\n").map(l => ({
      imagePrompt: l.replace(/^[\-\*\d\.\s"]+/, "").trim(),
      videoPrompt: "gentle camera zoom"
    })).filter(l => l.imagePrompt.length > 10);
  }
};

// ─── Google Imagen (Image Generation) ────────────────────────────────────────
// Docs: https://ai.google.dev/gemini-api/docs/image-generation

export const googleImageProvider: ImageProvider = {
  id: "google",
  name: "Google Imagen / Gemini Image",
  generateImage: async (options: GenerationOptions): Promise<Blob> => {
    const { googleKey, imageModel } = useSettingsStore.getState();
    if (!googleKey) throw new Error("Google API key required. Add it in Settings.");

    const model = imageModel || "imagen-3.0-generate-001";

    // ── Gemini / Nano Banana image generation (generateContent API) ──
    if (model.startsWith("gemini") || model.startsWith("nano-banana")) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${googleKey}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: options.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: options.prompt }] }],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `Gemini image error: ${res.status}`);
      }
      const data = await res.json();
      const part = data.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
      if (!part?.inlineData?.data) throw new Error("Gemini returned no image data.");
      const bytes = atob(part.inlineData.data);
      const arr = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      return new Blob([arr], { type: part.inlineData.mimeType || "image/png" });
    }

    // ── Imagen (predict API) ──
    let aspectRatio = "16:9";
    if (options.aspectRatio === "9:16") aspectRatio = "9:16";
    else if (options.aspectRatio === "1:1") aspectRatio = "1:1";

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:predict?key=${googleKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: options.signal,
      body: JSON.stringify({
        instances: [{ prompt: options.prompt }],
        parameters: { sampleCount: 1, aspectRatio, safetySetting: "block_only_high" }
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Imagen error: ${res.status}`);
    }
    const data = await res.json();
    const b64 = data.predictions?.[0]?.bytesBase64Encoded;
    if (!b64) throw new Error("Imagen returned no image data.");
    const bytes = atob(b64);
    const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    return new Blob([arr], { type: "image/png" });
  }
};
