import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function getEnvVar(key: string): string | undefined {
  if (typeof import.meta !== "undefined" && import.meta.env && import.meta.env[key]) {
    return import.meta.env[key];
  }
  if (typeof process !== "undefined" && process.env && process.env[key]) {
    return process.env[key];
  }
  return undefined;
}

function cleanUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  let trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  return trimmed.replace(/\/+$/, "");
}

const rawUrl =
  getEnvVar("VITE_SUPABASE_URL") ||
  getEnvVar("NEXT_PUBLIC_SUPABASE_URL");

const rawKey =
  getEnvVar("VITE_SUPABASE_PUBLISHABLE_KEY") ||
  getEnvVar("VITE_SUPABASE_ANON_KEY") ||
  getEnvVar("NEXT_PUBLIC_SUPABASE_ANON_KEY") ||
  getEnvVar("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");

export const supabaseUrl = cleanUrl(rawUrl);
export const supabasePublishableKey = rawKey?.trim();

export const supabase: SupabaseClient | null =
  supabaseUrl && supabasePublishableKey
    ? createClient(supabaseUrl, supabasePublishableKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: "pkce",
        },
      })
    : null;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabase);
}

export type ConnectionDiagnostic = {
  reachable: boolean;
  status?: number;
  error?: string;
  advice: string;
};

export async function testSupabaseConnection(): Promise<ConnectionDiagnostic> {
  if (!supabaseUrl || !supabasePublishableKey) {
    return {
      reachable: false,
      error: "Missing credentials",
      advice: "Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in environment variables.",
    };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      method: "GET",
      headers: {
        apikey: supabasePublishableKey,
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (response.ok) {
      return {
        reachable: true,
        status: response.status,
        advice: "Supabase Auth endpoint is reachable and responsive.",
      };
    }

    return {
      reachable: false,
      status: response.status,
      error: `HTTP ${response.status}: ${response.statusText}`,
      advice:
        response.status === 401 || response.status === 403
          ? "Invalid publishable/anon key. Check VITE_SUPABASE_PUBLISHABLE_KEY."
          : `Unexpected response from Supabase Auth (${response.status}). Verify project health in Supabase dashboard.`,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const isTimeout = message.includes("abort") || message.includes("timeout");
    return {
      reachable: false,
      error: isTimeout ? "Connection timed out after 6s" : message,
      advice:
        "Failed to reach Supabase Auth. Likely causes: 1) The project is paused or deleted. 2) Hostname resolution failed. 3) Cross-origin request was blocked by browser CORS policy. 4) The client is offline.",
    };
  }
}
