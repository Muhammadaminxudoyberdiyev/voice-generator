import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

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

// Matn va sozlamalar sessionStorage'da saqlanadi:
// sahifa yangilansa ham qoladi, tab yopilsa o'chadi.
export const useTtsStore = create<TtsState>()(
  persist(
    (set) => ({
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
    }),
    {
      name: "ovoz:tts",
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: (state) => ({
        text: state.text,
        locale: state.locale,
        voice: state.voice,
        rate: state.rate,
        pitch: state.pitch,
      }),
    },
  ),
);
