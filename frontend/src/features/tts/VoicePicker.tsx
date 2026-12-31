import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { VoicePreviewButton } from "@/components/voice-preview-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { strings } from "@/lib/strings";
import { genderLabel, voiceDisplayName } from "@/lib/voice";
import type { Voice } from "@/types/api";

export function VoicePicker({
  voices,
  value,
  onChange,
}: {
  voices: Voice[];
  value: string;
  onChange: (voice: string) => void;
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return voices;
    }
    return voices.filter(
      (voice) =>
        voice.name.toLowerCase().includes(query) ||
        voiceDisplayName(voice).toLowerCase().includes(query),
    );
  }, [voices, search]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={strings.tts.voiceSearch}
          aria-label={strings.tts.voiceSearch}
          className="pl-9"
        />
      </div>

      <div className="max-h-56 space-y-0.5 overflow-y-auto rounded-xl border border-border p-1">
        {filtered.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            {strings.tts.noVoices}
          </p>
        ) : (
          filtered.map((voice) => {
            const selected = voice.name === value;
            return (
              <div
                key={voice.name}
                className={cn(
                  "flex items-center gap-1 rounded-lg pr-0.5",
                  selected ? "bg-secondary" : "hover:bg-muted",
                )}
              >
                <Button
                  variant="ghost"
                  onClick={() => onChange(voice.name)}
                  className="h-auto min-w-0 flex-1 justify-start gap-2 whitespace-normal px-3 py-2 text-left font-normal hover:bg-transparent"
                  aria-pressed={selected}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {voiceDisplayName(voice)}
                  </span>
                  <Badge
                    variant="outline"
                    className="shrink-0 border-border/70 px-1.5 py-0 text-[10px] font-normal leading-4 text-muted-foreground"
                  >
                    {genderLabel(voice.gender)}
                  </Badge>
                  {selected ? (
                    <Check className="h-4 w-4 shrink-0" />
                  ) : null}
                </Button>
                <VoicePreviewButton voice={voice.name} />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
