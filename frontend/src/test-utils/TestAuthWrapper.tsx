import React, { ReactNode } from "react";
import { AuthContext, AuthContextType } from "@/context/AuthContextDefinition";
import { Session } from "@supabase/supabase-js";
import { NotificationsProvider } from "@/context/NotificationsContext";

interface TestAuthWrapper {
  children: ReactNode;
  session: Session | null;
}

export function TestAuthWrapper({ children, session }: TestAuthWrapper) {
  const contextValue: AuthContextType = {
    session,
    loading: false,
    signInWithGoogle: async () => {
      // some sign in testing
    },
    signOut: async () => {
      // some sign out testing
    },
  };

  return (
    <AuthContext.Provider value={contextValue}>
      <NotificationsProvider>{children}</NotificationsProvider>
    </AuthContext.Provider>
  );
}
