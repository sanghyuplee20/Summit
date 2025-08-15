import { defineConfig } from "cypress";
import dotenv from "dotenv"; // Ensure environment variables are loaded

dotenv.config(); // Load .env file (ensure this runs before accessing process.env)

export default defineConfig({
  e2e: {
    baseUrl: "http://localhost:5173",
    // Use setupNodeEvents again to explicitly pass env vars
    setupNodeEvents(on, config) {
      // It's recommended to load dotenv here as well to be safe
      // Load environment variables from .env file
      config.env = config.env || {};
      // Load env variables from process.env and directly assign to config.env
      config.env.SUPABASE_URL = process.env.VITE_SUPABASE_URL || "";
      config.env.SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_KEY || "";
      config.env.SUPABASE_SERVICE_ROLE_KEY =
        process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || "";
      config.env.VITE_TEST_PASS = process.env.VITE_TEST_PASS || "";
      config.env.VITE_CALLBACK_URL = process.env.VITE_CALLBACK_URL || "";

      // Make sure to return the config object as it might have been modified by plugins.
      return config;
    },
  },
});
