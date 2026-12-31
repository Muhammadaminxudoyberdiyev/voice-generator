import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { AudioPlayer } from "@/features/tts/AudioPlayer";
import { SettingsPanel } from "@/features/tts/SettingsPanel";
import { TextEditor } from "@/features/tts/TextEditor";
import {
  fetchSubtitles,
  synthesize,
  useVoices,
  type TtsPayload,
} from "@/features/tts/api";
import { useTtsStore } from "@/features/tts/ttsStore";
import { useToast } from "@/components/ui/toast";
import { errorMessage, isAbortError } from "@/lib/apiClient";
import {
  blobToDataUrl,
  loadStoredAudio,
  saveStoredAudio,
} from "@/lib/audioStorage";
import { sortLocales } from "@/lib/locale";
import { strings } from "@/lib/strings";

const MAX_CHARS = 5000;

export function TtsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const voicesQuery = useVoices();

  const text = useTtsStore((state) => state.text);
  const locale = useTtsStore((state) => state.locale);
  const voice = useTtsStore((state) => state.voice);
  const rate = useTtsStore((state) => state.rate);
  const pitch = useTtsStore((state) => state.pitch);
  const setText = useTtsStore((state) => state.setText);
  const setLocale = useTtsStore((state) => state.setLocale);
  const setVoice = useTtsStore((state) => state.setVoice);
  const setRate = useTtsStore((state) => state.setRate);
  const setPitch = useTtsStore((state) => state.setPitch);

  // Oxirgi audio sessionStorage'dan tiklanadi (sahifa yangilansa ham qoladi).
  const [audioUrl, setAudioUrl] = useState<string | null>(() =>
    loadStoredAudio(),
  );
  const [srtLoading, setSrtLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const voices = voicesQuery.data ?? [];

  const locales = useMemo(
    () => sortLocales(Array.from(new Set(voices.map((item) => item.locale)))),
    [voices],
  );

  useEffect(() => {
    if (voices.length === 0) {
      return;
    }
    if (voices.some((item) => item.name === voice)) {
      return;
    }
    const preferredLocale =
      locale && voices.some((item) => item.locale === locale)
        ? locale
        : voices.some((item) => item.locale === "uz-UZ")
          ? "uz-UZ"
          : voices[0].locale;
    const nextVoice =
      voices.find((item) => item.locale === preferredLocale) ?? voices[0];
    setLocale(nextVoice.locale);
    setVoice(nextVoice.name);
  }, [voices, locale, voice, setLocale, setVoice]);

  function payload(): TtsPayload {
    return { text, voice, rate, pitch };
  }

  const generate = useMutation({
    mutationFn: async (data: TtsPayload) => {
      const controller = new AbortController();
      abortRef.current = controller;
      const blob = await synthesize(data, controller.signal);
      return blobToDataUrl(blob);
    },
    onSuccess: (dataUrl) => {
      setAudioUrl(dataUrl);
      saveStoredAudio(dataUrl);
      toast({ title: strings.tts.audioReady });
      window.setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      }, 400);
    },
    onError: (error) => {
      if (isAbortError(error)) {
        return;
      }
      toast({
        variant: "destructive",
        title: strings.errors.title,
        description: errorMessage(error),
      });
    },
    onSettled: () => {
      abortRef.current = null;
    },
  });

  const canGenerate =
    text.trim().length > 0 &&
    text.length <= MAX_CHARS &&
    voice.length > 0 &&
    voices.length > 0;

  function handleGenerate() {
    if (!canGenerate || generate.isPending) {
      return;
    }
    generate.mutate(payload());
  }

  function handleCancel() {
    abortRef.current?.abort();
  }

  async function handleSubtitles() {
    if (!canGenerate || srtLoading) {
      return;
    }
    setSrtLoading(true);
    try {
      const blob = await fetchSubtitles(payload());
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "subtitles.srt";
      anchor.click();
      URL.revokeObjectURL(url);
      toast({ title: strings.tts.srtReady });
      window.setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      }, 400);
    } catch (error) {
      toast({
        variant: "destructive",
        title: strings.errors.title,
        description: errorMessage(error),
      });
    } finally {
      setSrtLoading(false);
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader title={strings.tts.title} subtitle={strings.tts.subtitle} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-4">
          <TextEditor
            value={text}
            onChange={setText}
            onGenerate={handleGenerate}
            onCancel={handleCancel}
            isGenerating={generate.isPending}
            canGenerate={canGenerate}
          />
          {audioUrl ? (
            <AudioPlayer
              url={audioUrl}
              onSubtitles={handleSubtitles}
              isSrtLoading={srtLoading}
              srtDisabled={!canGenerate || generate.isPending}
            />
          ) : null}
        </div>

        <SettingsPanel
          voices={voices}
          locales={locales}
          locale={locale}
          voice={voice}
          rate={rate}
          pitch={pitch}
          onLocaleChange={(nextLocale) => {
            const first = voices.find((item) => item.locale === nextLocale);
            setLocale(nextLocale);
            if (first) {
              setVoice(first.name);
            }
          }}
          onVoiceChange={setVoice}
          onRateChange={setRate}
          onPitchChange={setPitch}
        />
      </div>

      <p className="text-xs text-muted-foreground">
        {strings.tts.historyHint}
      </p>
    </div>
  );
}
