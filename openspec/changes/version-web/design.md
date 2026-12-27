## Context

El escritorio usa Tauri, Rust y SQLite. La web reutiliza la interfaz y el motor (D-061).

## Goals / Non-Goals

- Objetivo: una sola implementación de cálculos, reglas, esquema y comandos.
- Fuera de este cambio: cuentas, sincronización e InvertirOnline en la web.

## Decisions

- **Tres paquetes.** `motor` no conoce Tauri ni la red; `motor-web` expone los comandos en JSON; `src-tauri` conserva ventana, diálogos e InvertirOnline.
- **Mismos nombres de comando.** Vite reemplaza `@tauri-apps/api/core` por `src/web/invoke.ts` al compilar con `--mode web`; el resto de la interfaz no distingue el destino.
- **Worker y almacenamiento privado (OPFS).** SQLite necesita acceso sincrónico al disco del navegador, disponible solo en un worker.
- **Una pestaña por vez.** La base admite una sola conexión; el turno se toma con Web Locks.
- **PDF.** El motor lo arma; el escritorio abre el diálogo de guardado y la web lo descarga.

## Risks / Trade-offs

- El motor pesa 5,3 MB (1,7 MB comprimido); unos 1,2 MB son del PDF. Se descarga una vez.
- El navegador puede borrar los datos: la copia de seguridad (D-065) va antes de publicar.
