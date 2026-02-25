import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { StateStorage } from "zustand/middleware";
import { get, set, del } from "idb-keyval";

const idbStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    return (await get(name)) || null;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    await set(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    await del(name);
  },
};

export interface SettingsState {
  openAiKey: string;
  anthropicKey: string;
  googleKey: string;
  stabilityKey: string;
  openrouterKey: string;
  pollinationsKey: string;
  
  imageProvider: string;
  imageModel: string;
  
  llmProvider: string;
  llmModel: string;
  
  setOpenAiKey: (key: string) => void;
  setAnthropicKey: (key: string) => void;
  setGoogleKey: (key: string) => void;
  setStabilityKey: (key: string) => void;
  setOpenrouterKey: (key: string) => void;
  setPollinationsKey: (key: string) => void;
  setImageProvider: (p: string) => void;
  setImageModel: (m: string) => void;
  setLlmProvider: (p: string) => void;
  setLlmModel: (m: string) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      openAiKey: "",
      anthropicKey: "",
      googleKey: "",
      stabilityKey: "",
      openrouterKey: "",
      pollinationsKey: "",
      
      imageProvider: "pollinations",
      imageModel: "pollinations",
      
      llmProvider: "pollinations",
      llmModel: "pollinations",
      
      setOpenAiKey: (key) => set({ openAiKey: key }),
      setAnthropicKey: (key) => set({ anthropicKey: key }),
      setGoogleKey: (key) => set({ googleKey: key }),
      setStabilityKey: (key) => set({ stabilityKey: key }),
      setOpenrouterKey: (key) => set({ openrouterKey: key }),
      setPollinationsKey: (key) => set({ pollinationsKey: key }),
      setImageProvider: (p) => set({ imageProvider: p }),
      setImageModel: (m) => set({ imageModel: m }),
      setLlmProvider: (p) => set({ llmProvider: p }),
      setLlmModel: (m) => set({ llmModel: m }),
    }),
    {
      name: "ytautomation-settings-v2", // bumped version
      storage: createJSONStorage(() => idbStorage),
    }
  )
);
