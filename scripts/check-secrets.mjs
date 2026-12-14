#!/usr/bin/env node
// Frena commits con secretos o datos personales (D-055).
//
// Uso:
//   node scripts/check-secrets.mjs --staged      archivos preparados para el commit (hook)
//   node scripts/check-secrets.mjs --all         todos los archivos versionados
//   node scripts/check-secrets.mjs --files a b   archivos puntuales
//
// Sale con código 1 y explica qué encontró; nunca imprime el valor encontrado.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** Archivos que nunca deben versionarse. */
const FORBIDDEN_FILES = [
  [/(^|\/)\.env(\.(?!example$)[^/]*)?$/i, "archivo de entorno (.env)"],
  [/\.(sqlite3?|db)$/i, "base de datos"],
  [/\.(pem|key|pfx|p12)$/i, "clave o certificado"],
];

/** Contenido con forma de secreto. */
const SECRET_PATTERNS = [
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, "token JWT"],
  [/Bearer\s+[A-Za-z0-9._~+/-]{20,}/, "token Bearer"],
  [/"(access_token|refresh_token)"\s*:\s*"[^"]{20,}"/, "token de acceso o de renovación"],
  [/"password"\s*:\s*"[^"{}]{6,}"/i, "contraseña"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "clave privada"],
];

function git(args) {
  return execFileSync("git", args, { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 });
}

export function findSecrets(path, content) {
  const found = FORBIDDEN_FILES.filter(([pattern]) => pattern.test(path)).map(([, label]) => label);
  if (content && !content.includes("\u0000")) {
    for (const [pattern, label] of SECRET_PATTERNS) {
      if (pattern.test(content)) {
        found.push(label);
      }
    }
  }
  return found;
}

function files(mode, rest) {
  if (mode === "--staged") {
    const names = git(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]).toString("utf8");
    return names
      .split("\u0000")
      .filter(Boolean)
      .map((path) => ({ path, read: () => git(["show", `:${path}`]).toString("utf8") }));
  }
  if (mode === "--all") {
    return git(["ls-files", "-z"])
      .toString("utf8")
      .split("\u0000")
      .filter(Boolean)
      .map((path) => ({ path, read: () => readFileSync(path, "utf8") }));
  }
  if (mode === "--files") {
    return rest.map((path) => ({ path, read: () => readFileSync(path, "utf8") }));
  }
  throw new Error("Usá --staged, --all o --files <archivos>.");
}

const [mode = "--staged", ...rest] = process.argv.slice(2);
const problems = [];
for (const file of files(mode, rest)) {
  let content = "";
  try {
    content = file.read();
  } catch {
    // Archivo borrado o ilegible: solo se revisa el nombre.
  }
  for (const label of findSecrets(file.path.replaceAll("\\", "/"), content)) {
    problems.push(`  ${file.path}: ${label}`);
  }
}

if (problems.length > 0) {
  console.error("Posibles secretos o datos personales; no se hace el commit:");
  console.error(problems.join("\n"));
  console.error("Quitá esos datos. Si es un falso positivo, revisalo antes de forzar el commit.");
  process.exit(1);
}
