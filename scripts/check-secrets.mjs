#!/usr/bin/env node
// Frena commits con secretos o datos personales (D-055).
//
// Uso:
//   node scripts/check-secrets.mjs --staged      archivos preparados para el commit (hook)
//   node scripts/check-secrets.mjs --all         todos los archivos versionados
//   node scripts/check-secrets.mjs --files a b   archivos puntuales
//   node scripts/check-secrets.mjs --author      solo el autor del próximo commit
//
// Datos personales: se leen de la configuración local de Git, nunca del
// repositorio. Son el email global (`git config --global user.email`) y cada
// valor de `git config --add wallet.personal "<dato>"` (nombre, otro email...).
// En el modo --staged el autor del commit debe usar el email privado de GitHub.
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

function gitValues(args) {
  try {
    return git(args).toString("utf8").split(/\r?\n/);
  } catch {
    return [];
  }
}

const PRIVATE_EMAIL = /@users\.noreply\.github\.com$/i;

/** Datos personales a buscar: la variable WALLET_PERSONAL_DATA (pruebas) o la configuración local. */
function personalData() {
  const values =
    process.env.WALLET_PERSONAL_DATA !== undefined
      ? process.env.WALLET_PERSONAL_DATA.split("\n")
      : [
          ...gitValues(["config", "--global", "--get", "user.email"]).filter((email) => !PRIVATE_EMAIL.test(email)),
          ...gitValues(["config", "--get-all", "wallet.personal"]),
        ];
  return [...new Set(values.map((value) => value.trim().toLowerCase()).filter((value) => value.length >= 4))];
}

/** El autor y quien hace el commit deben usar el email privado de GitHub. */
function authorProblems() {
  const problems = [];
  for (const [variable, label] of [
    ["GIT_AUTHOR_IDENT", "autor"],
    ["GIT_COMMITTER_IDENT", "quien hace el commit"],
  ]) {
    const email = /<([^>]*)>/.exec(gitValues(["var", variable])[0] ?? "")?.[1] ?? "";
    if (!PRIVATE_EMAIL.test(email)) {
      problems.push(`  email del ${label}: no es el email privado de GitHub (...@users.noreply.github.com)`);
    }
  }
  return problems;
}

const PERSONAL = personalData();

export function findSecrets(path, content) {
  const found = FORBIDDEN_FILES.filter(([pattern]) => pattern.test(path)).map(([, label]) => label);
  if (content && !content.includes("\u0000")) {
    for (const [pattern, label] of SECRET_PATTERNS) {
      if (pattern.test(content)) {
        found.push(label);
      }
    }
    const lower = content.toLowerCase();
    if (PERSONAL.some((value) => lower.includes(value))) {
      found.push("dato personal (email o nombre)");
    }
  }
  if (PERSONAL.some((value) => path.toLowerCase().includes(value))) {
    found.push("dato personal en el nombre del archivo");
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
  if (mode === "--author") {
    return [];
  }
  if (mode === "--files") {
    return rest.map((path) => ({ path, read: () => readFileSync(path, "utf8") }));
  }
  throw new Error("Usá --staged, --all o --files <archivos>.");
}

const [mode = "--staged", ...rest] = process.argv.slice(2);
const problems = mode === "--staged" || mode === "--author" ? authorProblems() : [];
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
