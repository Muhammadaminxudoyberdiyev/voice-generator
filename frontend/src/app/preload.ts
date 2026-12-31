// Sahifa chunk'larini oldindan yuklash uchun.
// Bu SPA o'tishlarini tez qiladi va yuklanish miltillashini kamaytiradi.

export const preloadLoginPage = () => import("@/features/auth/LoginPage");
export const preloadVoicesPage = () => import("@/features/tts/VoicesPage");
export const preloadUsersPage = () => import("@/features/admin/UsersPage");
export const preloadStatsPage = () => import("@/features/admin/StatsPage");
export const preloadLimitsPage = () => import("@/features/admin/LimitsPage");
