import { useQuery } from "@tanstack/react-query";

import { apiBlob, apiJson } from "@/lib/apiClient";
import type { Voice } from "@/types/api";

export interface TtsPayload {
  text: string;
  voice: string;
  rate: number;
  pitch: number;
}

export function useVoices() {
  return useQuery({
    queryKey: ["voices"],
    queryFn: () => apiJson<Voice[]>("/tts/voices"),
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function synthesize(payload: TtsPayload, signal?: AbortSignal) {
  return apiBlob("/tts", {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
  });
}

export function fetchSubtitles(payload: TtsPayload, signal?: AbortSignal) {
  return apiBlob("/tts/subtitles", {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
  });
}
