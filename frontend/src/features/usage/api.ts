import { useQuery } from "@tanstack/react-query";

import { apiJson } from "@/lib/apiClient";
import type { Me } from "@/types/api";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiJson<Me>("/me"),
    staleTime: 30_000,
  });
}
