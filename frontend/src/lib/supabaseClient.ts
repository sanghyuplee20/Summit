import { createClient, SupabaseClient } from "@supabase/supabase-js";

interface WindowWithEnv extends Window {
  env?: Record<string, string>;
  __SUPABASE_CONNECTION_STATE__?: {
    isConnected: boolean;
  };
}

const getEnvVar = (key: string): string => {
  if (typeof process !== "undefined" && process.env && process.env[key]) {
    return process.env[key] as string;
  }

  if (typeof window !== "undefined" && "env" in window) {
    return (window as WindowWithEnv).env?.[key] || "";
  }

  return "";
};

const supabaseUrl = getEnvVar("VITE_SUPABASE_URL") || "http://localhost:54321";
const supabaseKey = getEnvVar("VITE_SUPABASE_KEY") || "test-key";

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing Supabase environment variables");
}

const supabase: SupabaseClient = createClient(supabaseUrl, supabaseKey, {
  // auth: {
  //   debug: false,
  // },
});

// Set connection state in window for testing purposes
if (typeof window !== "undefined") {
  (window as WindowWithEnv).__SUPABASE_CONNECTION_STATE__ = {
    isConnected: true,
  };

  // Add error handler to update connection state
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      (window as WindowWithEnv).__SUPABASE_CONNECTION_STATE__ = {
        isConnected: false,
      };
    } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
      (window as WindowWithEnv).__SUPABASE_CONNECTION_STATE__ = {
        isConnected: true,
      };
    }
  });
}

export default supabase;
