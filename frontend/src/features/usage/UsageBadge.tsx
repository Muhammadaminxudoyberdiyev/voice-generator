import { Skeleton } from "@/components/ui/spinner";
import { useMe } from "@/features/usage/api";
import { strings } from "@/lib/strings";

const formatter = new Intl.NumberFormat("uz-UZ");

export function UsageBadge() {
  const { data, isLoading } = useMe();

  if (isLoading) {
    return <Skeleton className="h-8 w-28 rounded-full" />;
  }

  if (!data) {
    return null;
  }

  return (
    <div
      className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs"
      title={`${strings.usage.today}: ${formatter.format(data.used_today)} / ${formatter.format(data.daily_char_limit)} ${strings.usage.chars}`}
    >
      <span className="hidden text-muted-foreground sm:inline">
        {strings.usage.today}
      </span>
      <span className="font-medium tabular-nums">
        {formatter.format(data.used_today)}
      </span>
      <span className="text-muted-foreground">
        {strings.usage.of} {formatter.format(data.daily_char_limit)}
      </span>
    </div>
  );
}

export function UsageMeter() {
  const { data, isLoading } = useMe();

  if (isLoading) {
    return <Skeleton className="h-[74px] w-full" />;
  }

  if (!data) {
    return null;
  }

  const limit = Math.max(1, data.daily_char_limit);
  const percent = Math.min(100, Math.round((data.used_today / limit) * 100));
  const remaining = Math.max(0, data.daily_char_limit - data.used_today);

  return (
    <div className="rounded-xl border border-border p-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{strings.usage.today}</span>
        <span className="font-medium tabular-nums">
          {formatter.format(data.used_today)} /{" "}
          {formatter.format(data.daily_char_limit)}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-neutral-900 transition-[width] duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        {formatter.format(remaining)} {strings.usage.chars}{" "}
        {strings.usage.remaining}
      </p>
    </div>
  );
}
