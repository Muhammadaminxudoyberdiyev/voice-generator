import { create } from "zustand";

import { apiBlob } from "@/lib/apiClient";

type PreviewStatus = "idle" | "loading" | "playing";

interface VoicePreviewState {
  voice: string | null;
  status: PreviewStatus;
  toggle: (voice: string) => Promise<void>;
  stop: () => void;
}

const sampleCache = new Map<string, Blob>();
let audio: HTMLAudioElement | null = null;
let audioUrl: string | null = null;
let requestCounter = 0;

function releaseAudio() {
  requestCounter += 1;
  if (audio) {
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    audio = null;
  }
  if (audioUrl) {
    URL.revokeObjectURL(audioUrl);
    audioUrl = null;
  }
}

export const useVoicePreview = create<VoicePreviewState>((set, get) => ({
  voice: null,
  status: "idle",
  stop: () => {
    releaseAudio();
    set({ voice: null, status: "idle" });
  },
  toggle: async (voice) => {
    const current = get();
    if (current.voice === voice && current.status !== "idle") {
      current.stop();
      return;
    }

    releaseAudio();
    const token = requestCounter;
    set({ voice, status: "loading" });

    try {
      let blob = sampleCache.get(voice);
      if (!blob) {
        blob = await apiBlob(
          `/tts/voices/${encodeURIComponent(voice)}/sample`,
        );
        sampleCache.set(voice, blob);
      }
      if (token !== requestCounter) {
        return;
      }

      const url = URL.createObjectURL(blob);
      audioUrl = url;
      const element = new Audio(url);
      audio = element;
      element.onended = () => {
        if (element !== audio) return;
        releaseAudio();
        set({ voice: null, status: "idle" });
      };
      element.onerror = () => {
        if (element !== audio) return;
        releaseAudio();
        set({ voice: null, status: "idle" });
      };

      set({ voice, status: "playing" });
      await element.play();
    } catch (error) {
      if (token === requestCounter) {
        releaseAudio();
        set({ voice: null, status: "idle" });
      }
      throw error;
    }
  },
}));
