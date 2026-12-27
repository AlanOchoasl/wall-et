import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

const WEB_PUBLIC = path("./src/web/public");

/** Vuelve instalable la versión web; el escritorio no incluye nada de esto. */
function installableWeb(): Plugin {
  return {
    name: "wall-et-installable-web",
    enforce: "post",
    transformIndexHtml: {
      order: "pre",
      handler: (html) => ({
        html: html.replace("initial-scale=1.0", "initial-scale=1.0, viewport-fit=cover"),
        tags: [
          { tag: "link", attrs: { rel: "manifest", href: "/manifest.webmanifest" } },
          { tag: "link", attrs: { rel: "apple-touch-icon", href: "/apple-touch-icon.png" } },
          { tag: "meta", attrs: { name: "apple-mobile-web-app-title", content: "Wall-et" } },
          { tag: "meta", attrs: { name: "theme-color", content: "#0d0e11" } },
          { tag: "script", attrs: { type: "module", src: "/src/web/install.ts" } },
        ],
      }),
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const files = Object.keys(bundle).filter((file) => file !== "index.html");
        const template = readFileSync(path("./src/web/sw.js"), "utf8");
        const version = createHash("sha256").update(template);
        for (const file of Object.values(bundle)) {
          version.update(file.fileName).update(file.type === "asset" ? file.source : file.code);
        }
        const shared = readdirSync(WEB_PUBLIC);
        for (const file of shared) {
          version.update(readFileSync(`${WEB_PUBLIC}/${file}`));
        }
        const list = ["/", ...[...files, ...shared].map((file) => `/${file}`)];
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: template
            .replace("__VERSION__", version.digest("hex").slice(0, 12))
            .replace("__FILES__", JSON.stringify(list, null, 2)),
        });
      },
    },
  };
}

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
    plugins: web ? [react(), installableWeb()] : [react()],
    publicDir: web ? WEB_PUBLIC : false,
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
