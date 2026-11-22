import { supabase, supabaseUrl, testSupabaseConnection } from "@/lib/supabase";
import type { Session, User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

const DEMO_STORAGE_KEY = "caseops_demo_session";

function createDemoSession(email = "investigator@caseops.local"): Session {
  const expiresAt = Math.floor(Date.now() / 1000) + 86400;
  const user: User = {
    id: "11111111-1111-1111-1111-111111111111",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { name: "Authorized Investigator" },
    aud: "authenticated",
    confirmation_sent_at: new Date().toISOString(),
    recovery_sent_at: undefined,
    email_change_sent_at: undefined,
    new_email: undefined,
    invited_at: undefined,
    action_link: undefined,
    email,
    phone: "",
    created_at: new Date().toISOString(),
    confirmed_at: new Date().toISOString(),
    email_confirmed_at: new Date().toISOString(),
    phone_confirmed_at: undefined,
    last_sign_in_at: new Date().toISOString(),
    role: "authenticated",
    updated_at: new Date().toISOString(),
    identities: [],
    factors: [],
  };

  return {
    access_token: "demo-jwt-authenticated-investigator-token",
    token_type: "bearer",
    expires_in: 86400,
    expires_at: expiresAt,
    refresh_token: "demo-refresh-token",
    user,
  };
}

export type AuthContextValue = {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  isDemo: boolean;
  sendMagicLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  signInDemo: (email?: string) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function SupabaseAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    let live = true;

    // Check for stored demo session first
    try {
      const stored = localStorage.getItem(DEMO_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Session;
        if (parsed.expires_at && parsed.expires_at * 1000 > Date.now()) {
          setSession(parsed);
          setIsDemo(true);
          setLoading(false);
          return;
        } else {
          localStorage.removeItem(DEMO_STORAGE_KEY);
        }
      }
    } catch {
      /* ignore storage parse errors */
    }

    if (!supabase) {
      setLoading(false);
      return;
    }

    // Handle PKCE code exchange if present in URL
    if (typeof window !== "undefined" && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      if (code) {
        supabase.auth
          .exchangeCodeForSession(code)
          .then(({ data, error }) => {
            if (live && !error && data.session) {
              setSession(data.session);
              // Clean query parameters from URL without reloading
              const cleanUrl =
                window.location.pathname +
                (window.location.hash ? window.location.hash : "");
              window.history.replaceState({}, document.title, cleanUrl);
            }
          })
          .catch(() => {
            /* ignore exchange failure */
          });
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      if (live) {
        if (data.session) {
          setSession(data.session);
        }
        setLoading(false);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (live) {
          setSession(nextSession);
          if (nextSession) {
            setIsDemo(false);
            localStorage.removeItem(DEMO_STORAGE_KEY);
          }
          setLoading(false);
        }
      }
    );

    return () => {
      live = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: Boolean(supabase),
      loading,
      session,
      user: session?.user ?? null,
      isDemo,
      async sendMagicLink(email: string) {
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          throw new Error("Please enter a valid email address.");
        }

        if (!supabase) {
          throw new Error(
            "Supabase is not configured. Set VITE_SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and VITE_SUPABASE_PUBLISHABLE_KEY."
          );
        }

        const redirectUrl =
          (typeof import.meta !== "undefined" &&
            (import.meta.env?.VITE_AUTH_REDIRECT_URL ||
              import.meta.env?.NEXT_PUBLIC_AUTH_REDIRECT_URL)) ||
          (typeof window !== "undefined"
            ? `${window.location.origin}${window.location.pathname}`
            : undefined);

        try {
          const { error } = await supabase.auth.signInWithOtp({
            email: cleanEmail,
            options: {
              emailRedirectTo: redirectUrl,
            },
          });
          if (error) throw error;
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          if (
            msg.includes("Failed to fetch") ||
            msg.includes("fetch failed") ||
            msg.includes("NetworkError") ||
            msg.includes("Network request failed")
          ) {
            // Run quick diagnostic for actionable advice
            const diag = await testSupabaseConnection();
            throw new Error(
              `Failed to reach Supabase Auth at ${supabaseUrl || "configured URL"}.\n\nDiagnostics: ${diag.error || "Network unreachable"}\nAdvice: ${diag.advice}\n\nAction items:\n1. Verify your Supabase project status in the Supabase dashboard (ensure it is not paused).\n2. Add '${typeof window !== "undefined" ? window.location.origin : ""}' to Supabase Dashboard -> Authentication -> URL Configuration -> Redirect URLs.\n3. Check that VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are correct.`
            );
          }
          throw err;
        }
      },
      async signOut() {
        if (isDemo) {
          localStorage.removeItem(DEMO_STORAGE_KEY);
          setSession(null);
          setIsDemo(false);
          return;
        }
        if (!supabase) return;
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      },
      signInDemo(demoEmail = "investigator@caseops.local") {
        const demoSession = createDemoSession(demoEmail);
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoSession));
        setSession(demoSession);
        setIsDemo(true);
      },
    }),
    [loading, session, isDemo]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useSupabaseAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error(
      "useSupabaseAuth must be used within SupabaseAuthProvider."
    );
  }
  return value;
}
