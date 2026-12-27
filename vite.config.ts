import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig(({ mode }) => {
  const web = mode === "web";
  // La web cambia el puente de Tauri por el motor en el navegador (D-061).
  const alias: Record<string, string> = web
    ? {
        "@tauri-apps/api/core": path("./src/web/invoke.ts"),
        "wall-et-motor-web": path("./src/web/motor/wall_et_motor_web.js"),
      }
    : {};

  return {
    plugins: [react()],
    clearScreen: false,
    resolve: { alias },
    worker: { format: "es" },
    server: {
      port: web ? 1421 : 1420,
      strictPort: true,
      watch: {
        ignored: ["**/src-tauri/**"],
      },
    },
    build: web
      ? { target: ["chrome108", "firefox111", "safari16.4"], outDir: "dist-web" }
      : { target: "chrome105" },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: "./src/test/setup.ts",
      css: true,
      include: ["src/**/*.{test,spec}.{ts,tsx}"],
    },
  };
});
