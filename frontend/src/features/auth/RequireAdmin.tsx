import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

import { PageLoader } from "@/components/ui/spinner";
import { useMe } from "@/features/usage/api";

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { data, isLoading, isError } = useMe();

  if (isLoading) {
    return <PageLoader />;
  }

  if (isError || data?.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
