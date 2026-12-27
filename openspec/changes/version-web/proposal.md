## Why

Otras personas quieren usar Wall-et en su PC y en su celular sin instalar un ejecutable. El plan aprobado está en `docs/plan-web.md` (D-061 a D-066).

## What Changes

- El motor en Rust pasa a una biblioteca compartida por el escritorio y la web.
- Se agrega una versión web que guarda los datos en el navegador.
- InvertirOnline queda solo en el escritorio.

## Capabilities

### New Capabilities

- `web-app`: Wall-et en el navegador, con el mismo motor y los datos en el dispositivo.

### Modified Capabilities

Ninguna. El comportamiento del escritorio no cambia.

## Impact

- `src-tauri/` pasa a ser un workspace con `crates/motor` y `crates/motor-web`.
- La interfaz suma `src/web/` y `src/shared/platform.ts`.
- Compilar la web requiere herramientas de WebAssembly; el escritorio no.
