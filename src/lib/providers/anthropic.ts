import type { LLMProvider, ScenePrompt } from "./index";
import { useSettingsStore } from "../../store/useSettingsStore";

// ─── Anthropic Claude LLM ─────────────────────────────────────────────────────
// Docs: https://docs.anthropic.com/en/api/messages

async function claudeFetch(prompt: string, model: string, key: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    signal,
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Anthropic API error: ${res.status}`);
  }
  const data = await res.json();
  return data.content[0].text.trim();
}

export const anthropicLlmProvider: LLMProvider = {
  id: "anthropic",
  name: "Anthropic Claude",

  generateScript: async (topic: string, length: string, signal?: AbortSignal): Promise<string> => {
    const { anthropicKey, llmModel } = useSettingsStore.getState();
    if (!anthropicKey) throw new Error("Anthropic API key required. Add it in Settings.");
    const wordCount = length === "short" ? "100-150" : "500-1000";
    const model = llmModel || "claude-3-5-haiku-20241022";
    return claudeFetch(
      `Write a YouTube ${length === "short" ? "Shorts" : "video"} VoiceOver script about "${topic}". ` +
      `Target: ~${wordCount} words. Return ONLY the raw narration text — no headings, timestamps, B-roll notes, or markdown.`,
      model, anthropicKey, signal
    );
  },

  generatePrompts: async (script: string, imageCount?: number, signal?: AbortSignal): Promise<ScenePrompt[]> => {
    const { anthropicKey, llmModel } = useSettingsStore.getState();
    if (!anthropicKey) throw new Error("Anthropic API key required. Add it in Settings.");
    const count = imageCount ?? 5;
    const model = llmModel || "claude-3-5-haiku-20241022";
    const text = await claudeFetch(
      `Extract ${count} visual scene descriptions from this YouTube narration script for AI image generation. ` +
      `For each scene, provide:\n` +
      `1. imagePrompt: A vivid visual description under 180 characters.\n` +
      `2. videoPrompt: A short animation/motion description (e.g., "gentle camera zoom", "slow pan right").\n\n` +
      `Return ONLY a JSON array of ${count} objects with these keys. No markdown, no code fences.\n\nScript:\n${script}`,
      model, anthropicKey, signal
    );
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
    // line-by-line fallback
    return text.split("\n").map(l => ({
      imagePrompt: l.replace(/^[\-\*\d\.\s"]+/, "").trim(),
      videoPrompt: "gentle camera zoom"
    })).filter(l => l.imagePrompt.length > 10);
  }
};
