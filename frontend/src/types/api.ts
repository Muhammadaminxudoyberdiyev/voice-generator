export interface Voice {
  name: string;
  locale: string;
  gender: string;
}

export interface Me {
  id: string;
  email: string;
  role: "user" | "admin";
  is_active: boolean;
  daily_char_limit: number;
  used_today: number;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface RegisterConfig {
  registration_enabled: boolean;
}

export interface AppErrorBody {
  error: {
    code: string;
    message: string;
    details: Record<string, unknown>;
  };
}

export interface AdminUser {
  id: string;
  email: string;
  role: "user" | "admin";
  is_active: boolean;
  daily_char_limit: number | null;
  created_at: string;
}

export interface AdminUserList {
  items: AdminUser[];
  total: number;
  limit: number;
  offset: number;
}

export interface DailyStat {
  date: string;
  requests: number;
  chars: number;
}

export interface VoiceStat {
  voice: string;
  requests: number;
  chars: number;
}

export interface TopUserStat {
  user_id: string;
  email: string;
  requests: number;
  chars: number;
}

export interface AdminStats {
  days: number;
  daily: DailyStat[];
  top_voices: VoiceStat[];
  top_users: TopUserStat[];
}
