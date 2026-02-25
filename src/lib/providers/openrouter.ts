import type { LLMProvider, ScenePrompt } from "./index";
import { useSettingsStore } from "../../store/useSettingsStore";

// ─── OpenRouter LLM Provider ──────────────────────────────────────────────────
// OpenRouter exposes an OpenAI-compatible API endpoint.
// Free models use the ":free" suffix. Docs: https://openrouter.ai/docs

async function openRouterFetch(
  messages: { role: string; content: string }[],
  model: string,
  key: string,
  signal?: AbortSignal
): Promise<string> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${key}`,
      "HTTP-Referer": "https://ytautomation.app",   // required by OpenRouter
      "X-Title": "YTAutomation",
    },
    signal,
    body: JSON.stringify({
      model,
      messages,
      max_tokens: 2048,
      temperature: 0.8,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err?.error?.message || `OpenRouter error: ${res.status}`;
    throw new Error(msg);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

export const openRouterLlmProvider: LLMProvider = {
  id: "openrouter",
  name: "OpenRouter (Free)",

  generateScript: async (topic: string, length: string, signal?: AbortSignal): Promise<string> => {
    const { openrouterKey, llmModel } = useSettingsStore.getState();
    if (!openrouterKey) throw new Error("OpenRouter API key required. Add it in Settings.");

    const wordCount = length === "short" ? "100-150" : "500-1000";
    const model = llmModel || "meta-llama/llama-3.3-70b-instruct:free";

    return openRouterFetch([{
      role: "user",
      content:
        `Write a YouTube ${length === "short" ? "Shorts" : "video"} VoiceOver script about "${topic}". ` +
        `Target: ~${wordCount} words. Return ONLY the raw narration text — no headings, timestamps, B-roll notes, or markdown.`,
    }], model, openrouterKey, signal);
  },

  generatePrompts: async (script: string, imageCount?: number, signal?: AbortSignal): Promise<ScenePrompt[]> => {
    const { openrouterKey, llmModel } = useSettingsStore.getState();
    if (!openrouterKey) throw new Error("OpenRouter API key required. Add it in Settings.");

    const count = imageCount ?? 5;
    const model = llmModel || "meta-llama/llama-3.3-70b-instruct:free";

    const text = await openRouterFetch([{
      role: "user",
      content:
        `Extract ${count} visual scene descriptions from this YouTube narration script for AI image generation. ` +
        `For each scene, provide:\n` +
        `1. imagePrompt: A vivid visual description under 180 characters.\n` +
        `2. videoPrompt: A short animation/motion description (e.g., "gentle camera zoom", "slow pan right").\n\n` +
        `Return ONLY a JSON array of ${count} objects with these keys. No markdown, no code fences.\n\nScript:\n${script}`,
    }], model, openrouterKey, signal);

    try {
      const match = text.match(/\[[\s\S]*?\]/);
      const toParse = match ? match[0] : text;
      const parsed = JSON.parse(toParse);
      const arr = Array.isArray(parsed) ? parsed : (parsed.scenes ?? parsed.prompts ?? Object.values(parsed)[0]);
      
      if (Array.isArray(arr)) return arr.map((item: any) => ({
        imagePrompt: String(typeof item === 'string' ? item : (item.imagePrompt || item.prompt || "")),
        videoPrompt: String(typeof item === 'string' ? "gentle camera zoom" : (item.videoPrompt || "gentle camera zoom"))
      })).filter((s: ScenePrompt) => s.imagePrompt.length > 5);
    } catch { /* fall through */ }

    // Line-by-line fallback
    return text
      .split("\n")
      .map(l => ({
        imagePrompt: l.replace(/^[\-\*\d\.\s"]+/, "").trim(),
        videoPrompt: "gentle camera zoom"
      }))
      .filter(l => l.imagePrompt.length > 10);
  },
};
