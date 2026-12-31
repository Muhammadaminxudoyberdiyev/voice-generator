import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { AppLayout } from "@/app/AppLayout";
import {
  preloadLimitsPage,
  preloadLoginPage,
  preloadStatsPage,
  preloadUsersPage,
  preloadVoicesPage,
} from "@/app/preload";
import { PageLoader } from "@/components/ui/spinner";
import { RequireAdmin } from "@/features/auth/RequireAdmin";
import { RequireAuth } from "@/features/auth/RequireAuth";
import { TtsPage } from "@/features/tts/TtsPage";

const LoginPage = lazy(() =>
  preloadLoginPage().then((module) => ({ default: module.LoginPage })),
);
const VoicesPage = lazy(preloadVoicesPage);
const UsersPage = lazy(preloadUsersPage);
const StatsPage = lazy(preloadStatsPage);
const LimitsPage = lazy(preloadLimitsPage);

export function AppRouter() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route path="/" element={<TtsPage />} />
          <Route path="/voices" element={<VoicesPage />} />
          <Route
            path="/admin"
            element={<Navigate to="/admin/users" replace />}
          />
          <Route
            path="/admin/users"
            element={
              <RequireAdmin>
                <UsersPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/stats"
            element={
              <RequireAdmin>
                <StatsPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/limits"
            element={
              <RequireAdmin>
                <LimitsPage />
              </RequireAdmin>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
