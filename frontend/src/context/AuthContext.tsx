import { useEffect, useState, useRef, ReactNode } from "react";
import { Session } from "@supabase/supabase-js";
import supabase from "../lib/supabaseClient";
import { AuthContext } from "./AuthContextDefinition";

const backendUrl = process.env["VITE_API_URL"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const hasSentSession = useRef(false); // save-token only once

  useEffect(() => {
    // Check existing session
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    // Subscribe to onAuthStateChange
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);

      if (event === "SIGNED_IN" && newSession && !hasSentSession.current) {
        hasSentSession.current = true;
        sendSessionToBackend(newSession);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Helper function to call your backend
  const sendSessionToBackend = async (session: Session) => {
    try {
      // for initial google_token_expiry update
      const info = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${session.provider_token}`,
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

      let expires_at: number | undefined;
      if (info?.expires_in) {
        // expires_in is seconds from *now*
        expires_at = Date.now() + Number(info.expires_in) * 1000;
      } else if (info?.exp) {
        // exp is absolute epoch-seconds
        expires_at = Number(info.exp) * 1000;
      }

      const response = await fetch(`${backendUrl}/save-token/`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`, // Supabase JWT for DRF
        },
        body: JSON.stringify({
          provider_token: session.provider_token, // the Google token
          refresh_token: session.refresh_token,
          supabase_uid: session.user?.id,
          expires_at,
        }),
      });
      await response.json();
    } catch (error) {
      console.error("Error sending session to backend:", error);
    }
  };

  // signInWithGoogle method
  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${import.meta.env.VITE_CALLBACK_URL}`,
          scopes:
            "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar",
        },
      });
      if (error) console.error("Google Auth Error:", error);
    } finally {
      setLoading(false);
    }
  };

  // signOut method
  const signOut = async () => {
    setLoading(true);
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error("Error signing out:", error);
    } finally {
      setLoading(false);
    }
  };

  const value = {
    session,
    loading,
    signInWithGoogle,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
