import type { ImageProvider, LLMProvider, GenerationOptions, ScenePrompt } from "./index";
import { useSettingsStore } from "../../store/useSettingsStore";

// ─── OpenAI Image (DALL-E 3, GPT Image 1) ────────────────────────────────────

export const openAiImageProvider: ImageProvider = {
  id: "openai",
  name: "OpenAI DALL-E / GPT Image",
  generateImage: async (options: GenerationOptions): Promise<Blob> => {
    const { openAiKey, imageModel } = useSettingsStore.getState();
    if (!openAiKey) throw new Error("OpenAI API key is required. Add it in Settings.");

    const model = imageModel || "dall-e-3";

    // DALL-E 3 and GPT Image 1 support different sizes
    let size: string;
    if (model === "gpt-image-1") {
      // GPT Image 1: 1024x1024, 1024x1536, 1536x1024
      if (options.aspectRatio === "9:16") size = "1024x1536";
      else if (options.aspectRatio === "16:9") size = "1536x1024";
      else size = "1024x1024";
    } else {
      // DALL-E 3: 1024x1024, 1024x1792, 1792x1024
      if (options.aspectRatio === "9:16") size = "1024x1792";
      else if (options.aspectRatio === "16:9") size = "1792x1024";
      else size = "1024x1024";
    }

    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${openAiKey}`
      },
      signal: options.signal,
      body: JSON.stringify({
        model,
        prompt: options.prompt,
        n: 1,
        size,
        response_format: "b64_json",
        ...(model === "dall-e-3" ? { quality: "hd" } : {}),
      })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `OpenAI image error: ${response.status}`);
    }

    const data = await response.json();
    const b64 = data.data[0].b64_json;
    const bytes = atob(b64);
    const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    return new Blob([arr], { type: "image/png" });
  }
};

// ─── OpenAI LLM (GPT-4o, GPT-4o mini) ───────────────────────────────────────

export const openAiLlmProvider: LLMProvider = {
  id: "openai",
  name: "OpenAI GPT",

  generateScript: async (topic: string, length: string, signal?: AbortSignal): Promise<string> => {
    const { openAiKey, llmModel } = useSettingsStore.getState();
    if (!openAiKey) throw new Error("OpenAI API key is required. Add it in Settings.");

    const wordCount = length === "short" ? "100-150" : "500-1000";
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${openAiKey}` },
      signal,
      body: JSON.stringify({
        model: llmModel || "gpt-4o-mini",
        messages: [{
          role: "user",
          content: `Write a YouTube ${length === "short" ? "Shorts" : "video"} VoiceOver script about "${topic}". ` +
            `Target: ~${wordCount} words. Return ONLY the raw narration text — no headings, timestamps, B-roll notes, or markdown.`
        }],
        temperature: 0.8,
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `OpenAI LLM error: ${res.status}`);
    }
    const data = await res.json();
    return data.choices[0].message.content.trim();
  },

  generatePrompts: async (script: string, imageCount?: number, signal?: AbortSignal): Promise<ScenePrompt[]> => {
    const { openAiKey, llmModel } = useSettingsStore.getState();
    if (!openAiKey) throw new Error("OpenAI API key is required. Add it in Settings.");
    const count = imageCount ?? 5;
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${openAiKey}` },
      signal,
      body: JSON.stringify({
        model: llmModel || "gpt-4o-mini",
        messages: [{
          role: "user",
          content: `Extract ${count} visual scene descriptions from this YouTube script for AI image generation. ` +
            `Return ONLY a valid JSON array of ${count} strings, no markdown, no code fences. ` +
            `Each must be a vivid, SFW visual description under 200 chars.\n\nScript:\n${script}`
        }],
        temperature: 0.7,
        response_format: { type: "json_object" },
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `OpenAI LLM error: ${res.status}`);
    }
    const data = await res.json();
    const text = data.choices[0].message.content;
    try {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : (parsed.scenes ?? parsed.prompts ?? Object.values(parsed)[0]);
      if (Array.isArray(arr)) return arr.map((item: any) => ({
        imagePrompt: String(typeof item === 'string' ? item : (item.imagePrompt || item.prompt || "")),
        videoPrompt: String(typeof item === 'string' ? "gentle camera zoom" : (item.videoPrompt || "gentle camera zoom"))
      })).filter((s: ScenePrompt) => s.imagePrompt.length > 5);
    } catch { /* fall through */ }
    return [{ imagePrompt: text, videoPrompt: "gentle camera zoom" }];
  }
};
