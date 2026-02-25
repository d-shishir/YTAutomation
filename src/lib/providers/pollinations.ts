import type { ImageProvider, LLMProvider, GenerationOptions, ScenePrompt } from "./index";
import { useSettingsStore } from "../../store/useSettingsStore";

// ─── Service notice detector ──────────────────────────────────────────────────
function isServiceNotice(text: string): boolean {
  return (
    text.includes("enter.pollinations.ai") &&
    (text.includes("IMPORTANT NOTICE") || text.includes("deprecated"))
  );
}

// ─── Prompt sanitizer ─────────────────────────────────────────────────────────
function sanitizeImagePrompt(prompt: string): string {
  const clean = prompt
    .replace(/[\u{1F000}-\u{1FFFF}]/gu, "")
    .replace(/[⚠️✅❌🚨★☆⚠]/g, "")
    .replace(/\*\*.*?\*\*/g, "")
    .replace(/[^\x00-\x7F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (
    clean.length < 10 ||
    /notice|deprecated|pollinations|migrate|authenticated/i.test(clean)
  ) {
    return "A beautiful photorealistic cinematic landscape, golden hour lighting, atmospheric depth";
  }
  return clean;
}

// ─── Client-side scene splitter (zero-API fallback) ───────────────────────────
// When the LLM text API is unavailable, we split the script into
// evenly-spaced chunks and extract a visual description from each chunk.
function extractScenesLocally(script: string, count = 5): string[] {
  // Split into sentences
  const sentences = script
    .replace(/\n+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 10);

  if (sentences.length === 0) {
    return Array.from({ length: count }, (_, i) => `Cinematic scene ${i + 1}: ${script.slice(0, 80)}`);
  }

  const results: string[] = [];
  const chunkSize = Math.max(1, Math.floor(sentences.length / count));

  for (let i = 0; i < count; i++) {
    const start = i * chunkSize;
    const chunk = sentences.slice(start, start + chunkSize).join(" ");
    // Turn narration into a visual description
    const visual = chunk.length > 10 ? chunk : sentences[0];
    // Prefix with cinematic language to guide the image model
    results.push(`Cinematic shot: ${visual.slice(0, 160)}`);
  }

  return results.map(sanitizeImagePrompt);
}

// ─── Pollinations text fetch (try direct POST, no proxy fallback needed) ──────
async function pollinationsFetch(userPrompt: string, signal?: AbortSignal): Promise<string> {
  const { pollinationsKey } = useSettingsStore.getState();
  const seed = Math.floor(Math.random() * 9999);

  // Try Enterprise API if key is present
  if (pollinationsKey) {
    try {
      const res = await fetch("https://gen.pollinations.ai/v1/chat/completions", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${pollinationsKey}`
        },
        body: JSON.stringify({
          messages: [{ role: "user", content: userPrompt }],
          model: "openai",
          seed,
        }),
        signal,
      });

      if (res.ok) {
        const data = await res.json();
        return data.choices?.[0]?.message?.content || "";
      }
    } catch (err) {
      console.warn("[Pollinations] Enterprise fetch failed, falling back to public:", err);
    }
  }

  /*
   * Try 1: POST (modern endpoint) with credentials omitted.
   * This works when the user is NOT logged into pollinations.ai.
   */
  try {
    const res = await fetch("https://text.pollinations.ai/", {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: userPrompt }],
        model: "openai",
        private: true,
        seed,
      }),
      signal,
    });

    if (res.ok) {
      const body = await res.text();
      if (!isServiceNotice(body)) return body;
    }
  } catch { /* swallow, try GET */ }

  /*
   * Try 2: GET (legacy endpoint). Same anonymous intent.
   */
  const encodedPrompt = encodeURIComponent(userPrompt);
  const getRes = await fetch(
    `https://text.pollinations.ai/${encodedPrompt}?model=openai&private=true&seed=${seed}`,
    { credentials: "omit", signal }
  );

  if (getRes.ok) {
    const body = await getRes.text();
    if (!isServiceNotice(body)) return body;
  }

  // Both endpoints returned a service notice (user is logged into Pollinations).
  throw new Error("POLLINATIONS_AUTH");
}

// ─── IMAGE PROVIDER ───────────────────────────────────────────────────────────
export const pollinationsImageProvider: ImageProvider = {
  id: "pollinations",
  name: "Pollinations.ai (Free)",
  generateImage: async (options: GenerationOptions): Promise<Blob> => {
    let w = 1920, h = 1080;
    if (options.aspectRatio === "9:16") { w = 1080; h = 1920; }
    else if (options.aspectRatio === "1:1") { w = 1080; h = 1080; }

    const seed = options.seed || Math.floor(Math.random() * 999999);
    const safePrompt = sanitizeImagePrompt(options.prompt);
    const encodedPrompt = encodeURIComponent(safePrompt);

    // Read selected model from settings (flux, flux-schnell, flux-pro)
    const { imageModel, pollinationsKey } = useSettingsStore.getState();
    const model = imageModel && imageModel !== "pollinations" ? imageModel : "flux";

    // Use gen.pollinations.ai with /image/ path if key is present, otherwise image.pollinations.ai with /prompt/
    const baseUrl = pollinationsKey ? "https://gen.pollinations.ai" : "https://image.pollinations.ai";
    const path = pollinationsKey ? "image" : "prompt";
    
    // Enterprise gateway (gen.pollinations.ai) uses 'flux' for Schnell quality and doesn't support 'flux-schnell' or 'flux-pro' IDs.
    // It also usually doesn't need 'nologo'.
    const enterpriseModel = (model === "flux-schnell" || model === "flux-pro") ? "flux" : model;
    const finalModel = pollinationsKey ? enterpriseModel : model;
    const nologoParam = pollinationsKey ? "" : "&nologo=true";

    const url = `${baseUrl}/${path}/${encodedPrompt}?width=${w}&height=${h}&seed=${seed}${nologoParam}&model=${finalModel}`;

    const headers: Record<string, string> = {};
    if (pollinationsKey) {
      headers["Authorization"] = `Bearer ${pollinationsKey}`;
    }

    // Note: no credentials:'omit' here — the Cloudflare Turnstile cookie must be sent
    const response = await fetch(url, { headers, signal: options.signal });

    if (!response.ok) {
      const msg = await response.text().catch(() => response.statusText);
      throw new Error(`Image generation failed (${response.status}): ${msg.slice(0, 120)}`);
    }

    const contentType = response.headers.get("Content-Type") || "";
    if (!contentType.startsWith("image/")) {
      const body = await response.text();
      if (isServiceNotice(body)) {
        throw new Error("Pollinations returned a service notice as image response.");
      }
      throw new Error(`Unexpected content type: ${contentType}`);
    }

    return await response.blob();
  }
};

// ─── LLM PROVIDER ────────────────────────────────────────────────────────────
export const pollinationsLlmProvider: LLMProvider = {
  id: "pollinations",
  name: "Pollinations.ai (Free Text)",

  generateScript: async (topic: string, length: string, signal?: AbortSignal): Promise<string> => {
    const wordCount = length === "short" ? "100-150" : "500-1000";
    const prompt =
      `Write a YouTube ${length === "short" ? "Shorts" : "video"} VoiceOver script about "${topic}". ` +
      `Target length: approximately ${wordCount} words. ` +
      `Return ONLY the raw narration text a voice actor would read aloud. ` +
      `No section headings, no timestamps, no B-roll notes, no [brackets], no markdown.`;

    try {
      const raw = await pollinationsFetch(prompt, signal);
      return raw
        .replace(/^#+\s.*$/gm, "")
        .replace(/^\*\*.*?\*\*\s*$/gm, "")
        .replace(/\[.*?\]/g, "")
        .replace(/\*\*/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    } catch (err: any) {
      if (err.message === "POLLINATIONS_AUTH") {
        // User is logged into Pollinations — generate a simple template script
        return (
          `Welcome to this video about ${topic}.\n\n` +
          `${topic} is a fascinating subject that many people find interesting and worth exploring. ` +
          `In this video, we'll cover the most important aspects and give you a comprehensive overview.\n\n` +
          `Let's dive in and discover what makes ${topic} so compelling. ` +
          `Whether you're a beginner or already familiar with the topic, there's something here for everyone.\n\n` +
          `Thanks for watching, and don't forget to like and subscribe for more content like this.`
        );
      }
      throw err;
    }
  },

  generatePrompts: async (script: string, imageCount?: number, signal?: AbortSignal): Promise<ScenePrompt[]> => {
    const count = imageCount ?? 5;
    const prompt =
      `You are a visual director. Given this YouTube narration script, extract ${count} visual scene descriptions suitable for AI image and video generation. ` +
      `For each scene, provide:\n` +
      `1. imagePrompt: A vivid visual description under 180 characters.\n` +
      `2. videoPrompt: A short animation/motion description (e.g., "gentle camera zoom", "slow pan right", "character waving").\n\n` +
      `Return ONLY a valid JSON array of exactly ${count} objects with these keys. No markdown, no code fences.\n\nScript:\n${script}`;

    try {
      const text = await pollinationsFetch(prompt, signal);

      // Try direct JSON parse
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item: any) => ({
            imagePrompt: sanitizeImagePrompt(typeof item === 'string' ? item : (item.imagePrompt || item.prompt || "")),
            videoPrompt: typeof item === 'string' ? "gentle camera zoom" : (item.videoPrompt || "gentle camera zoom")
          })).filter(p => p.imagePrompt.length > 5);
        }
      } catch { /* fall through */ }

      // Extract embedded JSON array from anywhere in text
      const match = text.match(/\[[\s\S]*?\]/);
      if (match) {
        try {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed)) {
            return parsed.map((item: any) => ({
              imagePrompt: sanitizeImagePrompt(typeof item === 'string' ? item : (item.imagePrompt || item.prompt || "")),
              videoPrompt: typeof item === 'string' ? "gentle camera zoom" : (item.videoPrompt || "gentle camera zoom")
            })).filter(p => p.imagePrompt.length > 5);
          }
        } catch { /* fall through */ }
      }

      // Last resort: parse bullet/numbered lines
      const lines = text
        .split("\n")
        .map(l => l.replace(/^[\-\*\d\.\s"]+/, "").replace(/"$/, "").trim())
        .filter(l => l.length > 15 && l.length < 300)
        .map(l => ({
          imagePrompt: sanitizeImagePrompt(l),
          videoPrompt: "gentle camera zoom"
        }))
        .filter(p => p.imagePrompt.length > 5);

      if (lines.length > 0) return lines;
    } catch (err: any) {
      if (err.message !== "POLLINATIONS_AUTH") throw err;
      // fall through to client-side extraction below
    }

    // Client-side fallback — no API needed
    console.info("[Pollinations] Using client-side scene extraction (LLM unavailable).");
    return extractScenesLocally(script, count).map(p => ({
      imagePrompt: p,
      videoPrompt: "gentle camera zoom"
    }));
  }
};
