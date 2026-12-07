import { Check } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { strings } from "@/lib/strings";

export function LimitEditor({
  value,
  disabled,
  onSave,
}: {
  value: number | null;
  disabled: boolean;
  onSave: (value: number | null) => void;
}) {
  const [draft, setDraft] = useState(value === null ? "" : String(value));

  useEffect(() => {
    setDraft(value === null ? "" : String(value));
  }, [value]);

  const parsed = draft.trim() === "" ? null : Number(draft);
  const dirty = parsed !== value;

  return (
    <div className="flex items-center gap-1">
      <Input
        value={draft}
        disabled={disabled}
        inputMode="numeric"
        placeholder={strings.admin.dailyLimitPlaceholder}
        onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, ""))}
        className="h-9 w-24"
      />
      <Button
        variant="ghost"
        size="icon"
        disabled={disabled || !dirty || (parsed !== null && parsed < 1)}
        onClick={() => onSave(parsed)}
        aria-label={strings.admin.save}
      >
        <Check className="h-4 w-4" />
      </Button>
    </div>
  );
}
