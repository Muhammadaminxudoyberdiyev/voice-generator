import { create } from "zustand";

interface TtsState {
  text: string;
  locale: string;
  voice: string;
  rate: number;
  pitch: number;
  setText: (text: string) => void;
  setLocale: (locale: string) => void;
  setVoice: (voice: string) => void;
  setRate: (rate: number) => void;
  setPitch: (pitch: number) => void;
}

export const useTtsStore = create<TtsState>((set) => ({
  text: "",
  locale: "",
  voice: "",
  rate: 0,
  pitch: 0,
  setText: (text) => set({ text }),
  setLocale: (locale) => set({ locale }),
  setVoice: (voice) => set({ voice }),
  setRate: (rate) => set({ rate }),
  setPitch: (pitch) => set({ pitch }),
}));
