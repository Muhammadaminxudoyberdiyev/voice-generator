import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { LimitEditor } from "@/features/admin/LimitEditor";
import {
  updateAdminUser,
  useAdminUsers,
  type AdminUserChanges,
} from "@/features/admin/api";
import { errorMessage } from "@/lib/apiClient";
import { useDebouncedValue } from "@/lib/debounce";
import { strings } from "@/lib/strings";

const PAGE_SIZE = 20;
const numberFormatter = new Intl.NumberFormat("uz-UZ");

export function LimitsView() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    setOffset(0);
  }, [debouncedSearch]);

  const usersQuery = useAdminUsers(debouncedSearch, PAGE_SIZE, offset);

  const updateMutation = useMutation({
    mutationFn: ({
      userId,
      changes,
    }: {
      userId: string;
      changes: AdminUserChanges;
    }) => updateAdminUser(userId, changes),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      toast({ title: strings.admin.saved });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: strings.errors.title,
        description: errorMessage(error),
      });
    },
  });

  const total = usersQuery.data?.total ?? 0;
  const items = usersQuery.data?.items ?? [];

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-border bg-muted/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
        {strings.admin.limitsHint}
      </p>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={strings.admin.searchUsers}
            className="pl-9"
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {strings.admin.total}: {numberFormatter.format(total)}
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border">
        <Table className="min-w-[720px]">
          <TableHeader className="bg-muted/50">
            <TableRow className="hover:bg-transparent">
              <TableHead>{strings.admin.emailColumn}</TableHead>
              <TableHead>{strings.admin.roleColumn}</TableHead>
              <TableHead>{strings.admin.statusColumn}</TableHead>
              <TableHead>{strings.admin.customLimit}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usersQuery.isLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={4}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-10 text-center text-muted-foreground"
                >
                  {strings.admin.noUsers}
                </TableCell>
              </TableRow>
            ) : (
              items.map((user) => {
                const busy =
                  updateMutation.isPending &&
                  updateMutation.variables?.userId === user.id;
                return (
                  <TableRow key={user.id}>
                    <TableCell className="max-w-[260px] truncate font-medium">
                      {user.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {user.role === "admin"
                          ? strings.admin.roleAdmin
                          : strings.admin.roleUser}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={user.is_active ? "success" : "secondary"}
                      >
                        {user.is_active
                          ? strings.admin.active
                          : strings.admin.inactive}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <LimitEditor
                        value={user.daily_char_limit}
                        disabled={busy}
                        onSave={(value) =>
                          updateMutation.mutate({
                            userId: user.id,
                            changes: { daily_char_limit: value },
                          })
                        }
                      />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={offset === 0}
          onClick={() =>
            setOffset((current) => Math.max(0, current - PAGE_SIZE))
          }
        >
          {strings.admin.prev}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={offset + PAGE_SIZE >= total}
          onClick={() => setOffset((current) => current + PAGE_SIZE)}
        >
          {strings.admin.next}
        </Button>
      </div>
    </div>
  );
}
