import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { strings } from "@/lib/strings";

export function AudioPlayer({ url }: { url: string }) {
  return (
    <section className="rounded-2xl border border-border p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{strings.tts.playerTitle}</h2>
        <Button asChild variant="outline" size="sm" className="rounded-full">
          <a href={url} download="speech.mp3">
            <Download className="h-4 w-4" />
            {strings.tts.downloadMp3}
          </a>
        </Button>
      </div>
      <audio controls src={url} className="w-full" preload="metadata" />
    </section>
  );
}
