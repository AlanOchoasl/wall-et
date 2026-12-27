#!/usr/bin/env node
// Compila el motor para el navegador en `src/web/motor/` (no se versiona).
//
// Necesita el destino `wasm32-unknown-unknown` de Rust, wasi-sdk (clang) y
// wasm-bindgen 0.2.130. Los busca en WASM_TOOLS o, si no está definida, en
// `~/wasm-tools`, con las carpetas `wasi-sdk` y `wasm-bindgen`.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const tools = process.env.WASM_TOOLS ?? join(homedir(), "wasm-tools");
const exe = process.platform === "win32" ? ".exe" : "";
const clang = join(tools, "wasi-sdk", "bin", `clang${exe}`);
const archiver = join(tools, "wasi-sdk", "bin", `llvm-ar${exe}`);
const bindgen = join(tools, "wasm-bindgen", `wasm-bindgen${exe}`);

for (const tool of [clang, archiver, bindgen]) {
  if (!existsSync(tool)) {
    console.error(`Falta ${tool}. Ver "Versión web" en README.md.`);
    process.exit(1);
  }
}

const target = "wasm32-unknown-unknown";
execFileSync(
  "cargo",
  ["build", "--profile", "web", "--lib", "-p", "wall-et-motor-web", "--target", target],
  {
    cwd: join(root, "src-tauri"),
    stdio: "inherit",
    env: { ...process.env, CC_wasm32_unknown_unknown: clang, AR_wasm32_unknown_unknown: archiver },
  },
);
execFileSync(
  bindgen,
  [
    "--target", "web", "--remove-name-section", "--remove-producers-section",
    "--out-dir", join(root, "src", "web", "motor"),
    join(root, "src-tauri", "target", target, "web", "wall_et_motor_web.wasm"),
  ],
  { stdio: "inherit" },
);
