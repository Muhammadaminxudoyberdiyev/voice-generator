import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { strings } from "@/lib/strings";
import type { Voice } from "@/types/api";

function displayName(voice: Voice): string {
  return voice.name.startsWith(`${voice.locale}-`)
    ? voice.name.slice(voice.locale.length + 1)
    : voice.name;
}

function genderLabel(gender: string): string {
  if (gender === "Female") return "ayol";
  if (gender === "Male") return "erkak";
  return gender;
}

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
        displayName(voice).toLowerCase().includes(query),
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
          className="pl-9"
        />
      </div>

      <div className="max-h-52 space-y-0.5 overflow-y-auto rounded-xl border border-border p-1">
        {filtered.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            {strings.tts.noVoices}
          </p>
        ) : (
          filtered.map((voice) => {
            const selected = voice.name === value;
            return (
              <Button
                key={voice.name}
                variant={selected ? "secondary" : "ghost"}
                onClick={() => onChange(voice.name)}
                className="h-auto w-full justify-between gap-2 whitespace-normal px-3 py-2 text-left font-normal"
                aria-pressed={selected}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate">{displayName(voice)}</span>
                  <Badge variant="outline" className="shrink-0 uppercase">
                    {genderLabel(voice.gender)}
                  </Badge>
                </span>
                {selected ? <Check className="h-4 w-4 shrink-0" /> : null}
              </Button>
            );
          })
        )}
      </div>
    </div>
  );
}
