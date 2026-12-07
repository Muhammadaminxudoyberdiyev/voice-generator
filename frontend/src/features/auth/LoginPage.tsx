import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";

import { Brand } from "@/components/brand";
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
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast";
import { fetchAuthConfig, login, register } from "@/features/auth/api";
import { useAuthStore } from "@/features/auth/authStore";
import { errorMessage } from "@/lib/apiClient";
import { strings } from "@/lib/strings";
import type { RegisterConfig } from "@/types/api";

const loginSchema = z.object({
  email: z.string().email(strings.auth.errors.email),
  password: z.string().min(1, strings.auth.errors.password),
});

const registerSchema = z.object({
  email: z.string().email(strings.auth.errors.email),
  password: z.string().min(8, strings.auth.errors.password),
  inviteCode: z.string().min(1, strings.auth.errors.invite),
});

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export function LoginPage() {
  const status = useAuthStore((state) => state.status);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [registerOpen, setRegisterOpen] = useState(false);

  const state = location.state as { from?: string } | null;
  const from = state?.from ?? "/";

  const configQuery = useQuery<RegisterConfig>({
    queryKey: ["auth", "config"],
    queryFn: fetchAuthConfig,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 0,
  });

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  if (status === "authenticated") {
    return <Navigate to={from} replace />;
  }

  async function onSubmit(values: LoginValues) {
    try {
      await login(values.email, values.password);
      queryClient.clear();
      navigate(from, { replace: true });
    } catch (error) {
      toast({
        variant: "destructive",
        title: strings.errors.title,
        description: errorMessage(error),
      });
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4">
        <Brand />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-border p-6 sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight">
              {strings.auth.loginTitle}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {strings.auth.loginSubtitle}
            </p>

            <form
              className="mt-6 space-y-4"
              onSubmit={form.handleSubmit(onSubmit)}
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="email">{strings.auth.email}</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder={strings.auth.emailPlaceholder}
                  {...form.register("email")}
                />
                {form.formState.errors.email ? (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.email.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">{strings.auth.password}</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={strings.auth.passwordPlaceholder}
                  {...form.register("password")}
                />
                {form.formState.errors.password ? (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.password.message}
                  </p>
                ) : null}
              </div>

              <Button
                type="submit"
                className="h-11 w-full rounded-full"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? (
                  <>
                    <Spinner className="h-4 w-4 text-primary-foreground" />
                    {strings.auth.loggingIn}
                  </>
                ) : (
                  strings.auth.login
                )}
              </Button>
            </form>

            {configQuery.data?.registration_enabled ? (
              <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-sm">
                <span className="text-muted-foreground">
                  {strings.auth.noAccount}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRegisterOpen(true)}
                >
                  {strings.auth.register}
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </main>

      <RegisterDialog
        open={registerOpen}
        onOpenChange={setRegisterOpen}
        onSuccess={() => {
          setRegisterOpen(false);
          queryClient.clear();
          navigate(from, { replace: true });
        }}
      />
    </div>
  );
}

function RegisterDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const { toast } = useToast();
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", password: "", inviteCode: "" },
  });

  async function onSubmit(values: RegisterValues) {
    try {
      await register(values.email, values.password, values.inviteCode);
      form.reset();
      onSuccess();
    } catch (error) {
      toast({
        variant: "destructive",
        title: strings.errors.title,
        description: errorMessage(error),
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{strings.auth.registerTitle}</DialogTitle>
          <DialogDescription>{strings.auth.registerSubtitle}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="register-email">{strings.auth.email}</Label>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              {...form.register("email")}
            />
            {form.formState.errors.email ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.email.message}
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="register-password">{strings.auth.password}</Label>
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              {...form.register("password")}
            />
            {form.formState.errors.password ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.password.message}
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="register-invite">{strings.auth.inviteCode}</Label>
            <Input
              id="register-invite"
              placeholder={strings.auth.invitePlaceholder}
              {...form.register("inviteCode")}
            />
            {form.formState.errors.inviteCode ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.inviteCode.message}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-full px-6"
            >
              {form.formState.isSubmitting
                ? strings.auth.registering
                : strings.auth.registerSubmit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
