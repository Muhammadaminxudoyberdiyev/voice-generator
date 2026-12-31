import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast";
import { VoicePreviewButton } from "@/components/voice-preview-button";
import { useVoices } from "@/features/tts/api";
import { useTtsStore } from "@/features/tts/ttsStore";
import { errorMessage } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import { useDebouncedValue } from "@/lib/debounce";
import { localeLabel, sortLocales } from "@/lib/locale";
import { strings } from "@/lib/strings";
import { genderLabel, voiceDisplayName } from "@/lib/voice";
import { useVoicePreview } from "@/lib/voicePreview";
import type { Voice } from "@/types/api";

const PAGE_SIZE = 60;
const numberFormatter = new Intl.NumberFormat("uz-UZ");

const GENDER_FILTERS = [
  { value: "all", label: strings.voices.all },
  { value: "Female", label: strings.voices.female },
  { value: "Male", label: strings.voices.male },
] as const;

type GenderFilter = (typeof GENDER_FILTERS)[number]["value"];

function compareVoices(a: Voice, b: Voice): number {
  if (a.locale === "uz-UZ" && b.locale !== "uz-UZ") return -1;
  if (b.locale === "uz-UZ" && a.locale !== "uz-UZ") return 1;
  const byLocale = localeLabel(a.locale).localeCompare(
    localeLabel(b.locale),
    "uz",
  );
  if (byLocale !== 0) return byLocale;
  return voiceDisplayName(a).localeCompare(voiceDisplayName(b), "uz");
}

export default function VoicesPage() {
  const voicesQuery = useVoices();
  const navigate = useNavigate();
  const { toast } = useToast();
  const currentVoice = useTtsStore((state) => state.voice);
  const setLocale = useTtsStore((state) => state.setLocale);
  const setVoice = useTtsStore((state) => state.setVoice);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 150);
  const [localeFilter, setLocaleFilter] = useState("all");
  const [gender, setGender] = useState<GenderFilter>("all");
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    return () => useVoicePreview.getState().stop();
  }, []);

  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [debouncedSearch, localeFilter, gender]);

  const voices = useMemo(() => voicesQuery.data ?? [], [voicesQuery.data]);

  const locales = useMemo(
    () => sortLocales(Array.from(new Set(voices.map((item) => item.locale)))),
    [voices],
  );

  const filtered = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    return voices
      .filter((voice) => localeFilter === "all" || voice.locale === localeFilter)
      .filter((voice) => gender === "all" || voice.gender === gender)
      .filter((voice) => {
        if (!query) return true;
        return (
          voice.name.toLowerCase().includes(query) ||
          voiceDisplayName(voice).toLowerCase().includes(query) ||
          localeLabel(voice.locale).toLowerCase().includes(query)
        );
      })
      .sort(compareVoices);
  }, [voices, localeFilter, gender, debouncedSearch]);

  const visible = filtered.slice(0, limit);

  function choose(voice: Voice) {
    setLocale(voice.locale);
    setVoice(voice.name);
    useVoicePreview.getState().stop();
    toast({ title: strings.voices.selectedToast });
    navigate("/");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={strings.voices.title}
        subtitle={strings.voices.subtitle}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={strings.voices.search}
            aria-label={strings.voices.search}
            className="pl-9"
          />
        </div>

        <div className="sm:ml-auto">
          <Select value={localeFilter} onValueChange={setLocaleFilter}>
            <SelectTrigger
              className="w-full sm:w-72"
              aria-label={strings.tts.language}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{strings.voices.allLanguages}</SelectItem>
              {locales.map((item) => (
                <SelectItem key={item} value={item}>
                  {localeLabel(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <div
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label={strings.voices.genderFilter}
        >
          {GENDER_FILTERS.map((item) => (
            <Button
              key={item.value}
              size="sm"
              variant={gender === item.value ? "secondary" : "ghost"}
              className={cn(
                "rounded-full px-3",
                gender === item.value
                  ? "text-foreground"
                  : "text-muted-foreground",
              )}
              aria-pressed={gender === item.value}
              onClick={() => setGender(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        {voicesQuery.data ? (
          <span className="ml-auto text-xs tabular-nums text-muted-foreground">
            {numberFormatter.format(filtered.length)} /{" "}
            {numberFormatter.format(voices.length)} {strings.voices.total}
          </span>
        ) : null}
      </div>

      {voicesQuery.isLoading ? (
        <div className="space-y-2 rounded-2xl border border-border p-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-11 w-full" />
          ))}
        </div>
      ) : voicesQuery.isError ? (
        <div className="rounded-2xl border border-border p-6 text-center">
          <p className="text-sm font-medium">{strings.voices.errorTitle}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {errorMessage(voicesQuery.error)}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 rounded-full"
            onClick={() => void voicesQuery.refetch()}
          >
            {strings.voices.retry}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-border p-10 text-center text-sm text-muted-foreground">
          {strings.voices.empty}
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
            {visible.map((voice) => (
              <li
                key={voice.name}
                className="flex items-center gap-2 px-3 py-2 sm:px-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">
                      {voiceDisplayName(voice)}
                    </span>
                    <Badge
                      variant="outline"
                      className="shrink-0 border-border/70 px-1.5 py-0 text-[10px] font-normal leading-4 text-muted-foreground"
                    >
                      {genderLabel(voice.gender)}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {localeLabel(voice.locale)}
                  </p>
                </div>

                <VoicePreviewButton voice={voice.name} />

                {voice.name === currentVoice ? (
                  <span className="inline-flex min-w-[76px] justify-center px-2 text-xs text-muted-foreground">
                    {strings.voices.selected}
                  </span>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-w-[76px] rounded-full"
                    onClick={() => choose(voice)}
                  >
                    {strings.voices.select}
                  </Button>
                )}
              </li>
            ))}
          </ul>

          {visible.length < filtered.length ? (
            <div className="flex justify-center">
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => setLimit((current) => current + PAGE_SIZE)}
              >
                {strings.voices.showMore}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
