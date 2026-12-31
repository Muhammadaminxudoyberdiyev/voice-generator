import { Loader2, Square, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { errorMessage } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import { strings } from "@/lib/strings";
import { useVoicePreview } from "@/lib/voicePreview";

export function VoicePreviewButton({
  voice,
  className,
}: {
  voice: string;
  className?: string;
}) {
  const status = useVoicePreview((state) =>
    state.voice === voice ? state.status : "idle",
  );
  const { toast } = useToast();
  const active = status !== "idle";

  async function handleClick() {
    try {
      await useVoicePreview.getState().toggle(voice);
    } catch (error) {
      toast({
        variant: "destructive",
        title: strings.errors.title,
        description: errorMessage(error),
      });
    }
  }

  const label = active ? strings.voices.stopPreview : strings.voices.preview;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={handleClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground",
        active && "bg-secondary text-foreground hover:bg-secondary",
        className,
      )}
    >
      {status === "loading" ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : status === "playing" ? (
        <Square className="h-3.5 w-3.5" />
      ) : (
        <Volume2 className="h-4 w-4" />
      )}
    </Button>
  );
}
