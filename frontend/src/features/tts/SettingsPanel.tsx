import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { localeLabel } from "@/lib/locale";
import { strings } from "@/lib/strings";
import { VoicePicker } from "@/features/tts/VoicePicker";
import type { Voice } from "@/types/api";

export function SettingsPanel({
  voices,
  locales,
  locale,
  voice,
  rate,
  pitch,
  onLocaleChange,
  onVoiceChange,
  onRateChange,
  onPitchChange,
}: {
  voices: Voice[];
  locales: string[];
  locale: string;
  voice: string;
  rate: number;
  pitch: number;
  onLocaleChange: (locale: string) => void;
  onVoiceChange: (voice: string) => void;
  onRateChange: (rate: number) => void;
  onPitchChange: (pitch: number) => void;
}) {
  const localeVoices = voices.filter((item) => item.locale === locale);

  return (
    <aside className="h-fit rounded-2xl border border-border p-5">
      <h2 className="text-sm font-semibold">{strings.tts.settings}</h2>

      <div className="mt-5 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="locale">{strings.tts.language}</Label>
          <Select value={locale} onValueChange={onLocaleChange}>
            <SelectTrigger id="locale">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {locales.map((item) => (
                <SelectItem key={item} value={item}>
                  {localeLabel(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>{strings.tts.voice}</Label>
          <VoicePicker
            voices={localeVoices}
            value={voice}
            onChange={onVoiceChange}
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="rate">{strings.tts.speed}</Label>
            <span className="rounded-full border border-border px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
              {rate > 0 ? "+" : ""}
              {rate}%
            </span>
          </div>
          <Slider
            id="rate"
            min={-50}
            max={100}
            step={1}
            value={[rate]}
            onValueChange={([value]) => onRateChange(value)}
            aria-label={strings.tts.speed}
          />
          <p className="text-[11px] text-muted-foreground">
            {strings.tts.speedHint}
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="pitch">{strings.tts.pitch}</Label>
            <span className="rounded-full border border-border px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
              {pitch > 0 ? "+" : ""}
              {pitch}Hz
            </span>
          </div>
          <Slider
            id="pitch"
            min={-50}
            max={50}
            step={1}
            value={[pitch]}
            onValueChange={([value]) => onPitchChange(value)}
            aria-label={strings.tts.pitch}
          />
          <p className="text-[11px] text-muted-foreground">
            {strings.tts.pitchHint}
          </p>
        </div>
      </div>
    </aside>
  );
}
