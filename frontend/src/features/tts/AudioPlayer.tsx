import { Download, FileText, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { strings } from "@/lib/strings";

export function AudioPlayer({
  url,
  onSubtitles,
  isSrtLoading,
  srtDisabled,
}: {
  url: string;
  onSubtitles: () => void;
  isSrtLoading: boolean;
  srtDisabled?: boolean;
}) {
  return (
    <section className="rounded-2xl border border-border p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{strings.tts.playerTitle}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={onSubtitles}
            disabled={isSrtLoading || srtDisabled}
          >
            {isSrtLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            {isSrtLoading ? strings.tts.preparingSrt : strings.tts.downloadSrt}
          </Button>
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <a href={url} download="speech.mp3">
              <Download className="h-4 w-4" />
              {strings.tts.downloadMp3}
            </a>
          </Button>
        </div>
      </div>
      <audio controls src={url} className="w-full" preload="metadata" />
    </section>
  );
}
