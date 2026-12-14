// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

// Control de secretos del repositorio (D-055). Los ejemplos se arman por partes
// para que este archivo no contenga secretos con su forma completa.
const SCRIPT = "scripts/check-secrets.mjs";
const folder = mkdtempSync(join(tmpdir(), "wall-et-secrets-"));

function check(...args: string[]): { ok: boolean; output: string } {
  try {
    execFileSync("node", [SCRIPT, ...args], { encoding: "utf8", stdio: "pipe" });
    return { ok: true, output: "" };
  } catch (error) {
    const failure = error as { stderr?: string };
    return { ok: false, output: failure.stderr ?? "" };
  }
}

function file(name: string, content: string): string {
  const path = join(folder, name);
  writeFileSync(path, content);
  return path;
}

afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe("control de secretos", () => {
  it("el repositorio no contiene secretos ni bases de datos", () => {
    expect(check("--all")).toEqual({ ok: true, output: "" });
  });

  it("detecta tokens, contraseñas y archivos prohibidos sin mostrar su valor", () => {
    const jwt = ["eyJ", "hbGciOiJIUzI1NiJ9", ".", "eyJzdWIiOiIxMjM0NTY3ODkwIn0", ".", "abcdefghijklmnopqrstuv"].join("");
    const cases = [
      file("respuesta.json", `{"data":{"access_token":"${jwt}"}}`),
      file("pedido.txt", ["Authorization: Bear", "er ", "a".repeat(32)].join("")),
      file("login.json", ["{\"pass", "word\": \"", "mi-clave-real", "\"}"].join("")),
      file("wall-et.sqlite3", "SQLite format 3"),
      file(".env", "IOL_USER=x"),
    ];

    for (const path of cases) {
      const result = check("--files", path);
      expect(result.ok, path).toBe(false);
      expect(result.output).not.toContain("mi-clave-real");
      expect(result.output).not.toContain(jwt);
    }
  });

  it("deja pasar archivos comunes y el ejemplo de entorno", () => {
    expect(check("--files", file("nota.md", "La TNA de hoy es 32,5 %."), file(".env.example", "IOL_USER=")).ok).toBe(
      true,
    );
  });
});
