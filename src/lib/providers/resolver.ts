/**
 * Central provider resolver.
 * Reads the user's selected provider from settings and returns the correct
 * implementation. All provider files are imported here — the Editor and other
 * callers only need to import from this single file.
 */

import type { ImageProvider, LLMProvider } from "./index";
import { useSettingsStore } from "../../store/useSettingsStore";

// Image providers
import { openAiImageProvider } from "./openai";
import { googleImageProvider } from "./google";
import { stabilityImageProvider } from "./stability";
import { pollinationsImageProvider } from "./pollinations";

// LLM providers
import { openAiLlmProvider } from "./openai";
import { anthropicLlmProvider } from "./anthropic";
import { googleLlmProvider } from "./google";
import { pollinationsLlmProvider } from "./pollinations";
import { openRouterLlmProvider } from "./openrouter";

const IMAGE_PROVIDERS: Record<string, ImageProvider> = {
  openai: openAiImageProvider,
  google: googleImageProvider,
  stability: stabilityImageProvider,
  pollinations: pollinationsImageProvider,
};

const LLM_PROVIDERS: Record<string, LLMProvider> = {
  openai: openAiLlmProvider,
  anthropic: anthropicLlmProvider,
  google: googleLlmProvider,
  pollinations: pollinationsLlmProvider,
  openrouter: openRouterLlmProvider,
};

/** Returns the currently selected image provider */
export function getImageProvider(): ImageProvider {
  const { imageProvider } = useSettingsStore.getState();
  return IMAGE_PROVIDERS[imageProvider] ?? pollinationsImageProvider;
}

/** Returns the currently selected LLM provider */
export function getLlmProvider(): LLMProvider {
  const { llmProvider } = useSettingsStore.getState();
  return LLM_PROVIDERS[llmProvider] ?? pollinationsLlmProvider;
}

// Re-export individual providers in case callers need them directly
export {
  openAiImageProvider, openAiLlmProvider,
  anthropicLlmProvider,
  googleImageProvider, googleLlmProvider,
  stabilityImageProvider,
  pollinationsImageProvider, pollinationsLlmProvider,
  openRouterLlmProvider,
};
