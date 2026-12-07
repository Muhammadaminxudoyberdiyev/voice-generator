import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useToast } from "@/components/ui/toast";
import { LimitEditor } from "@/features/admin/LimitEditor";
import {
  createAdminUser,
  updateAdminUser,
  useAdminUsers,
  type AdminUserChanges,
  type AdminUserCreateInput,
} from "@/features/admin/api";
import { errorMessage } from "@/lib/apiClient";
import { useDebouncedValue } from "@/lib/debounce";
import { strings } from "@/lib/strings";
import type { AdminUser } from "@/types/api";

const PAGE_SIZE = 20;
const numberFormatter = new Intl.NumberFormat("uz-UZ");

export function UsersTable() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [offset, setOffset] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);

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
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          {strings.admin.createUser}
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border">
        <Table className="min-w-[820px]">
          <TableHeader className="bg-muted/50">
            <TableRow className="hover:bg-transparent">
              <TableHead>{strings.admin.emailColumn}</TableHead>
              <TableHead>{strings.admin.roleColumn}</TableHead>
              <TableHead>{strings.admin.limitColumn}</TableHead>
              <TableHead>{strings.admin.statusColumn}</TableHead>
              <TableHead>{strings.admin.createdColumn}</TableHead>
              <TableHead className="text-right">
                {strings.admin.actionsColumn}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usersQuery.isLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-muted-foreground"
                >
                  {strings.admin.noUsers}
                </TableCell>
              </TableRow>
            ) : (
              items.map((user) => (
                <UserRow
                  key={user.id}
                  user={user}
                  onUpdate={(changes) =>
                    updateMutation.mutate({ userId: user.id, changes })
                  }
                  busy={
                    updateMutation.isPending &&
                    updateMutation.variables?.userId === user.id
                  }
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {strings.admin.total}: {numberFormatter.format(total)}
        </span>
        <div className="flex items-center gap-2">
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

      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={() => {
          setCreateOpen(false);
          void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
          toast({ title: strings.admin.created });
        }}
      />
    </div>
  );
}

function UserRow({
  user,
  onUpdate,
  busy,
}: {
  user: AdminUser;
  onUpdate: (changes: AdminUserChanges) => void;
  busy: boolean;
}) {
  return (
    <TableRow>
      <TableCell className="max-w-[240px] truncate font-medium">
        {user.email}
      </TableCell>
      <TableCell>
        <Select
          value={user.role}
          disabled={busy}
          onValueChange={(value) =>
            onUpdate({ role: value as "user" | "admin" })
          }
        >
          <SelectTrigger className="h-9 w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="user">{strings.admin.roleUser}</SelectItem>
            <SelectItem value="admin">{strings.admin.roleAdmin}</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        <LimitEditor
          value={user.daily_char_limit}
          disabled={busy}
          onSave={(value) => onUpdate({ daily_char_limit: value })}
        />
      </TableCell>
      <TableCell>
        <Badge variant={user.is_active ? "success" : "secondary"}>
          {user.is_active ? strings.admin.active : strings.admin.inactive}
        </Badge>
      </TableCell>
      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
        {new Date(user.created_at).toLocaleDateString("uz-UZ")}
      </TableCell>
      <TableCell className="text-right">
        <Button
          variant={user.is_active ? "outline" : "secondary"}
          size="sm"
          disabled={busy}
          onClick={() => onUpdate({ is_active: !user.is_active })}
        >
          {user.is_active ? strings.admin.block : strings.admin.unblock}
        </Button>
      </TableCell>
    </TableRow>
  );
}

function CreateUserDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState<AdminUserCreateInput>({
    email: "",
    password: "",
    role: "user",
    daily_char_limit: null,
  });
  const [limitDraft, setLimitDraft] = useState("");

  const mutation = useMutation({
    mutationFn: createAdminUser,
    onSuccess: () => {
      setForm({
        email: "",
        password: "",
        role: "user",
        daily_char_limit: null,
      });
      setLimitDraft("");
      onCreated();
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: strings.errors.title,
        description: errorMessage(error),
      });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate({
      ...form,
      daily_char_limit: limitDraft ? Number(limitDraft) : null,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{strings.admin.createTitle}</DialogTitle>
          <DialogDescription>{strings.admin.createSubtitle}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-1.5">
            <Label htmlFor="new-email">{strings.admin.email}</Label>
            <Input
              id="new-email"
              type="email"
              required
              value={form.email}
              onChange={(event) =>
                setForm((current) => ({ ...current, email: event.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">{strings.admin.password}</Label>
            <Input
              id="new-password"
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  password: event.target.value,
                }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="new-role">{strings.admin.role}</Label>
              <Select
                value={form.role}
                onValueChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    role: value as "user" | "admin",
                  }))
                }
              >
                <SelectTrigger id="new-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">
                    {strings.admin.roleUser}
                  </SelectItem>
                  <SelectItem value="admin">
                    {strings.admin.roleAdmin}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-limit">{strings.admin.dailyLimit}</Label>
              <Input
                id="new-limit"
                inputMode="numeric"
                placeholder={strings.admin.dailyLimitPlaceholder}
                value={limitDraft}
                onChange={(event) =>
                  setLimitDraft(event.target.value.replace(/[^\d]/g, ""))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending
                ? strings.admin.creating
                : strings.admin.createSubmit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
