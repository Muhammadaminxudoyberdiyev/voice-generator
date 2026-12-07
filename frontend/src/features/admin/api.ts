import { useQuery } from "@tanstack/react-query";

import { apiJson } from "@/lib/apiClient";
import type { AdminStats, AdminUser, AdminUserList } from "@/types/api";

export interface AdminUserCreateInput {
  email: string;
  password: string;
  role: "user" | "admin";
  daily_char_limit: number | null;
}

export interface AdminUserChanges {
  is_active?: boolean;
  daily_char_limit?: number | null;
  role?: "user" | "admin";
  password?: string;
}

export function useAdminUsers(query: string, limit: number, offset: number) {
  return useQuery({
    queryKey: ["admin", "users", query, limit, offset],
    queryFn: () => {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
      });
      if (query.trim()) {
        params.set("q", query.trim());
      }
      return apiJson<AdminUserList>(`/admin/users?${params.toString()}`);
    },
    placeholderData: (previous) => previous,
  });
}

export function useAdminStats(days: number) {
  return useQuery({
    queryKey: ["admin", "stats", days],
    queryFn: () => apiJson<AdminStats>(`/admin/stats?days=${days}`),
    placeholderData: (previous) => previous,
  });
}

export function createAdminUser(input: AdminUserCreateInput) {
  return apiJson<AdminUser>("/admin/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAdminUser(userId: string, changes: AdminUserChanges) {
  return apiJson<AdminUser>(`/admin/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}
