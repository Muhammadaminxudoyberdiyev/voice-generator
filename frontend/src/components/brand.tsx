import { Volume2 } from "lucide-react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/cn";
import { strings } from "@/lib/strings";

export function Brand({
  className,
  withTagline = true,
}: {
  className?: string;
  withTagline?: boolean;
}) {
  return (
    <Link to="/" className={cn("flex items-center gap-2", className)}>
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-900 text-white">
        <Volume2 className="h-4 w-4" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-sm font-semibold tracking-tight">
          {strings.appName}
        </span>
        {withTagline ? (
          <span className="mt-0.5 text-[11px] text-muted-foreground">
            {strings.appTagline}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
