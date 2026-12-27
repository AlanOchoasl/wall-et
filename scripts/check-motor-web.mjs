#!/usr/bin/env node
// Corre los mismos casos en el motor nativo y en el del navegador, y falla si
// alguna respuesta difiere. Requiere `npm run web:motor` antes.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const motor = new URL("../src/web/motor/", import.meta.url);
const web = await import(new URL("wall_et_motor_web.js", motor));
await web.default({ module_or_path: readFileSync(new URL("wall_et_motor_web_bg.wasm", motor)) });

const year = String(new Date().getFullYear());
const month = `${year}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
const service = { name: "Internet", totalCost: "24214,83", currencyCode: "ARS", sharedPeopleCount: 3, category: "Hogar", billingDay: 10 };
const caucion = { month, currencyCode: "ARS", capital: "1000000", tna: "24", termDays: "30", taxes: null };
const card = { issuer: "Banco de prueba", lastFour: "1234", network: "visa", expiry: "01/35", alias: "prueba.alias", cbu: null, color: "violet" };
const expense = { kind: "expense", amount: "12345,67", currencyCode: "ARS", date: `${month}-05`, category: "Comida", description: "Ñandú", cardId: null };

/** `$n` se reemplaza por el `id` que devolvió el caso n, en cada motor. */
const cases = [
  ["get_app_status", {}],
  ["create_service", { input: service }],
  ["create_service", { input: { ...service, name: "Nube", totalCost: "9,99", currencyCode: "USD", sharedPeopleCount: 7 } }],
  ["create_service", { input: { ...service, totalCost: "-1" } }],
  ["update_service", { id: "$1", input: { ...service, name: "Fibra", totalCost: "30000,01" } }],
  ["freeze_service", { id: "$2" }],
  ["list_frozen_services", {}],
  ["reactivate_service", { id: "$2" }],
  ["list_active_services", {}],
  ["get_service_totals", {}],
  ["get_service_overview", {}],
  ["create_investment", { input: caucion }],
  ["create_investment", { input: { ...caucion, currencyCode: "USD", capital: "1500,55", tna: "3,75", termDays: "7", taxes: "0,12" } }],
  ["update_investment", { id: "$11", input: { capital: "1234567,89", tna: "31,25", termDays: "34", taxes: null } }],
  ["preview_investment", { input: { ...caucion, tna: "0" } }],
  ["preview_investment", { id: "$11", input: caucion }],
  ["get_fee_rates", { currencyCode: "ARS" }],
  ["get_fee_rates", { currencyCode: "EUR" }],
  ["list_investments_by_month", { month }],
  ["get_monthly_summary", { month }],
  ["get_annual_summary", { year }],
  ["get_annual_summary", { year: "no" }],
  ["export_annual_summary", { year }],
  ["split_expenses", { payments: [{ name: "Ana", amount: "10000" }, { name: "Beto", amount: "0" }, { name: "Caro", amount: "3333,33" }] }],
  ["create_debit_card", { input: card }],
  ["update_debit_card", { id: "$24", input: { ...card, network: "mastercard" } }],
  ["list_debit_cards", {}],
  ["create_movement", { input: { ...expense, cardId: "$24" } }],
  ["create_movement", { input: { ...expense, kind: "income", amount: "850000,55", category: "Sueldo" } }],
  ["update_movement", { id: "$27", input: { ...expense, amount: "0,01", cardId: "$24" } }],
  ["get_movements_month", { month }],
  ["get_movements_month", { month, hidden: ["Sueldo"] }],
  ["delete_debit_card", { id: "$24" }],
  ["delete_movement", { id: "$28" }],
  ["get_movements_month", { month }],
  ["delete_service", { id: "$1", confirmed: false }],
  ["delete_service", { id: "$1", confirmed: true }],
  ["delete_investment", { id: "$11" }],
  ["clear_annual_investments", { year }],
  ["get_annual_summary", { year }],
  ["get_theme", {}],
  ["set_theme", { value: "light" }],
  ["get_theme", {}],
  ["set_theme", { value: "sepia" }],
  ["set_sound_enabled", { enabled: false }],
  ["get_sound_enabled", {}],
  ["set_fee_rates", { currencyCode: "ARS", rates: { commission: "2", marketFee: "0,05", vat: "21" } }],
  ["iol_status", {}],
];

const cargo = ["--quiet", "--manifest-path", join(root, "src-tauri/Cargo.toml"), "-p", "wall-et-motor-web", "--example", "nativo"];
execFileSync("cargo", ["build", ...cargo], { stdio: "inherit" });
const folder = mkdtempSync(join(tmpdir(), "motor-web-"));
const native = spawn("cargo", ["run", ...cargo, "--", join(folder, "casos.sqlite3")], { stdio: ["pipe", "pipe", "inherit"] });
const lines = createInterface({ input: native.stdout })[Symbol.asyncIterator]();

function runWeb(command, args) {
  try {
    if (command === "export_annual_summary") {
      const file = web.annual_summary_pdf(args.year);
      return { ok: JSON.stringify([file.name, file.bytes.length]) };
    }
    return { ok: web.invoke(command, JSON.stringify(args)) };
  } catch (error) {
    return { error: String(error) };
  }
}

/** El PDF cambia unos bytes en cada corrida, aun con el mismo motor: se compara el nombre y el tamaño aproximado. */
function similarFile(expected, actual) {
  if (!expected.ok || !actual.ok) return false;
  const [[name, size], [webName, webSize]] = [expected, actual].map((answer) => JSON.parse(answer.ok));
  return name === webName && Math.abs(size - webSize) < size * 0.02;
}

/** Los identificadores y las marcas de hora cambian siempre. */
const clean = (answer) =>
  JSON.stringify(answer)
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f-]{21}/g, "ID")
    .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "FECHA");
const idOf = (answer) => { try { const value = JSON.parse(answer.ok); return value.id ?? value.investment?.id ?? value.record?.id; } catch { return undefined; } };
const fill = (args, ids) => JSON.parse(JSON.stringify(args).replace(/"\$(\d+)"/g, (_, n) => JSON.stringify(ids[n] ?? "sin-id")));

const ids = { native: [], web: [] };
let failures = 0;
let accepted = 0;
for (const [index, [command, args]] of cases.entries()) {
  native.stdin.write(`${JSON.stringify([command, fill(args, ids.native)])}\n`);
  const expected = JSON.parse((await lines.next()).value);
  const actual = runWeb(command, fill(args, ids.web));
  ids.native[index] = idOf(expected);
  ids.web[index] = idOf(actual);
  if ("ok" in expected) accepted += 1;
  const file = command === "export_annual_summary" && "ok" in expected;
  if (file ? !similarFile(expected, actual) : clean(expected) !== clean(actual)) {
    failures += 1;
    console.error(`DISTINTO ${index} ${command}\n  escritorio: ${clean(expected)}\n  web:        ${clean(actual)}`);
  }
  if (process.argv.includes("--detalle")) console.log(index, command, clean(expected).slice(0, 160));
}
native.stdin.end();
await new Promise((resolve) => native.on("close", resolve));
rmSync(folder, { recursive: true });
console.log(`${cases.length - failures} de ${cases.length} iguales (${accepted} aceptados, ${cases.length - accepted} rechazados).`);
process.exit(failures ? 1 : 0);
