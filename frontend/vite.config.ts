import path from "path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "inject-env",
        transformIndexHtml() {
          return [
            {
              tag: "script",
              children: `window.env = ${JSON.stringify({
                VITE_SUPABASE_URL: env.VITE_SUPABASE_URL,
                VITE_SUPABASE_KEY: env.VITE_SUPABASE_KEY,
              })}`,
              injectTo: "head",
            },
          ];
        },
      },
    ],
    define: {
      "process.env": {
        VITE_SUPABASE_URL: env.VITE_SUPABASE_URL,
        VITE_SUPABASE_KEY: env.VITE_SUPABASE_KEY,
        VITE_API_URL: env.VITE_API_URL,
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
