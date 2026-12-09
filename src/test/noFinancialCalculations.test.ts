// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

// Los cálculos financieros viven solo en el dominio Rust. Esta lista reúne las
// únicas operaciones aritméticas admitidas en la interfaz: años, meses, días, foco,
// columnas, contadores de recarga, lectura de la cantidad de personas y tiempos de audio.
const ALLOWED = new Set([
  "COLUMN_COUNT - 2",
  "Math.max(current + 1, Number.isNaN(selected) ? current : selected)",
  "Math.min(current - 5, Number.isNaN(selected) ? current : selected)",
  "Number(monthNumber)",
  "Number(monthNumber) - 1",
  "Number(normalized)",
  "Number(values.billingDay)",
  "Number(year)",
  "Number.parseInt(currentYear(), 10)",
  "Number.parseInt(selectedYear, 10)",
  "audio.currentTime + delay",
  "current + 1",
  "current - 5",
  "day + 1",
  "focusable.length - 1",
  "label.charAt(0).toUpperCase() + label.slice(1)",
  "start + ATTACK_SECONDS",
  "start + NOTE_SECONDS",
  "token + 1",
  "value + 1",
  "year -= 1",
]);

const ARITHMETIC_OPERATOR = /^(?:\+|-|\*|\/|%|\*\*)=?$/;
const NUMERIC_CALL =
  /^(?:BigInt|Number|parseInt|parseFloat|Number\.parse\w+|Math\.\w+)$|\.(?:reduce|reduceRight|toFixed|toPrecision)$/;

function findArithmetic(fileName: string, code: string): string[] {
  const source = ts.createSourceFile(
    fileName,
    code,
    ts.ScriptTarget.Latest,
    true,
  );
  const found: string[] = [];

  function visit(node: ts.Node) {
    if (
      (ts.isBinaryExpression(node) &&
        ARITHMETIC_OPERATOR.test(node.operatorToken.getText(source))) ||
      (ts.isCallExpression(node) &&
        NUMERIC_CALL.test(node.expression.getText(source)))
    ) {
      found.push(node.getText(source));
    }

    ts.forEachChild(node, visit);
  }

  visit(source);
  return found;
}

describe("fuente única de cálculos", () => {
  it("detecta operaciones aritméticas", () => {
    expect(
      findArithmetic("ejemplo.ts", "const parte = BigInt(costo) / personas;"),
    ).toEqual(["BigInt(costo) / personas", "BigInt(costo)"]);
  });

  it("la interfaz no contiene cálculos financieros", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      .map((file) => join("src", file));
    const unexpected = files.flatMap((file) =>
      findArithmetic(file, readFileSync(file, "utf8"))
        .filter((expression) => !ALLOWED.has(expression))
        .map((expression) => `${file}: ${expression}`),
    );

    expect(files.length).toBeGreaterThan(0);
    expect(unexpected).toEqual([]);
  });
});
