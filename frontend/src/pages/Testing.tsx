import React from "react";
import supabase from "../lib/supabaseClient";

const Testing: React.FC = () => {
  const signInWithEmail = async () => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: "test_user1@test.com",
      password: import.meta.env.VITE_TEST_PASS || "test_password",
    });
    if (error) {
      console.error("Email sign in error:", error);
    }
    return data;
  };

  return (
    <div>
      <button onClick={signInWithEmail}>Sign In With Test Credentials</button>
    </div>
  );
};

export default Testing;
