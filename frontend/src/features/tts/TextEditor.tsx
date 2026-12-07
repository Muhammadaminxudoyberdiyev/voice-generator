import { FileText, Loader2, Square, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useDebouncedValue } from "@/lib/debounce";
import { strings } from "@/lib/strings";

const MAX_CHARS = 5000;
const formatter = new Intl.NumberFormat("uz-UZ");

export function TextEditor({
  value,
  onChange,
  onGenerate,
  onCancel,
  onSubtitles,
  isGenerating,
  isSrtLoading,
  canGenerate,
}: {
  value: string;
  onChange: (value: string) => void;
  onGenerate: () => void;
  onCancel: () => void;
  onSubtitles: () => void;
  isGenerating: boolean;
  isSrtLoading: boolean;
  canGenerate: boolean;
}) {
  const debouncedValue = useDebouncedValue(value, 150);
  const overLimit = value.length > MAX_CHARS;

  return (
    <div className="rounded-2xl border border-border transition-colors focus-within:border-neutral-400">
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={strings.tts.textPlaceholder}
        className="min-h-[300px] resize-none rounded-t-2xl rounded-b-none border-0 bg-transparent p-4 text-[15px] leading-relaxed focus-visible:border-transparent focus-visible:ring-0 sm:min-h-[340px] sm:p-5"
        spellCheck={false}
        aria-label={strings.tts.textPlaceholder}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
        <div className="flex flex-col gap-1">
          <span
            className={
              overLimit
                ? "text-xs tabular-nums text-destructive"
                : "text-xs tabular-nums text-muted-foreground"
            }
          >
            {formatter.format(debouncedValue.length)} /{" "}
            {formatter.format(MAX_CHARS)} {strings.tts.characters}
          </span>
          {overLimit ? (
            <span className="text-xs text-destructive">
              {strings.tts.limitExceeded}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onSubtitles}
            disabled={!canGenerate || isSrtLoading || isGenerating}
            className="rounded-full"
          >
            {isSrtLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {isSrtLoading ? strings.tts.preparingSrt : strings.tts.downloadSrt}
            </span>
            <span className="sm:hidden">SRT</span>
          </Button>

          {isGenerating ? (
            <Button
              variant="outline"
              size="lg"
              onClick={onCancel}
              className="gap-2"
            >
              <Square className="h-3.5 w-3.5" />
              {strings.tts.cancel}
            </Button>
          ) : (
            <Button
              size="lg"
              onClick={onGenerate}
              disabled={!canGenerate}
              className="gap-2"
            >
              <Sparkles className="h-4 w-4" />
              {strings.tts.generate}
            </Button>
          )}
        </div>
      </div>

      {isGenerating ? (
        <div className="flex items-center gap-2 border-t border-border px-4 py-2 text-xs text-muted-foreground sm:px-5">
          <Spinner className="h-3.5 w-3.5" />
          {strings.tts.generating}
        </div>
      ) : null}
    </div>
  );
}
