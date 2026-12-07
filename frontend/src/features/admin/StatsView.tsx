import { useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminStats } from "@/features/admin/api";
import { strings } from "@/lib/strings";

const formatter = new Intl.NumberFormat("uz-UZ");

export function StatsView() {
  const [days, setDays] = useState(30);
  const statsQuery = useAdminStats(days);
  const data = statsQuery.data;

  if (statsQuery.isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const totalRequests = data.daily.reduce((sum, item) => sum + item.requests, 0);
  const totalChars = data.daily.reduce((sum, item) => sum + item.chars, 0);
  const maxRequests = Math.max(1, ...data.daily.map((item) => item.requests));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex gap-6">
          <Metric label={strings.admin.requests} value={totalRequests} />
          <Metric label={strings.admin.chars} value={totalChars} />
        </div>
        <div className="w-36">
          <Select
            value={String(days)}
            onValueChange={(value) => setDays(Number(value))}
          >
            <SelectTrigger aria-label={strings.admin.days}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 {strings.admin.days}</SelectItem>
              <SelectItem value="30">30 {strings.admin.days}</SelectItem>
              <SelectItem value="90">90 {strings.admin.days}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{strings.admin.dailyChart}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {data.daily.map((item) => (
            <div
              key={item.date}
              className="grid grid-cols-[90px_minmax(0,1fr)_72px] items-center gap-3 text-xs"
            >
              <span className="text-muted-foreground">
                {new Date(`${item.date}T00:00:00Z`).toLocaleDateString("uz-UZ", {
                  day: "2-digit",
                  month: "2-digit",
                })}
              </span>
              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-neutral-900"
                  style={{
                    width: `${Math.max(
                      item.requests > 0 ? 4 : 0,
                      (item.requests / maxRequests) * 100,
                    )}%`,
                  }}
                />
              </div>
              <span className="text-right tabular-nums text-muted-foreground">
                {formatter.format(item.requests)} / {formatter.format(item.chars)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Ranking
          title={strings.admin.topVoices}
          label={strings.admin.voice}
          rows={data.top_voices.map((item) => ({
            key: item.voice,
            label: item.voice,
            requests: item.requests,
            chars: item.chars,
          }))}
        />
        <Ranking
          title={strings.admin.topUsers}
          label={strings.admin.user}
          rows={data.top_users.map((item) => ({
            key: item.user_id,
            label: item.email,
            requests: item.requests,
            chars: item.chars,
          }))}
        />
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-xl font-semibold tabular-nums">
        {formatter.format(value)}
      </p>
    </div>
  );
}

function Ranking({
  title,
  label,
  rows,
}: {
  title: string;
  label: string;
  rows: { key: string; label: string; requests: number; chars: number }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{strings.admin.noData}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-8 px-0">{label}</TableHead>
                <TableHead className="h-8 px-0 text-right">
                  {strings.admin.requests}
                </TableHead>
                <TableHead className="h-8 px-0 text-right">
                  {strings.admin.chars}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.key}>
                  <TableCell className="max-w-[240px] truncate px-0">
                    {row.label}
                  </TableCell>
                  <TableCell className="px-0 text-right tabular-nums">
                    {formatter.format(row.requests)}
                  </TableCell>
                  <TableCell className="px-0 text-right tabular-nums">
                    {formatter.format(row.chars)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
