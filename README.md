# Wall-et

Aplicación personal de finanzas, de escritorio y funcionamiento local, para Windows.

## Estado

Primera versión funcional (0.1.0): administra servicios mensuales compartidos y cauciones bursátiles en ARS o USD, sin conversión entre monedas. También divide gastos entre personas.

## Instalación y uso

1. Generar el instalador con `npm install` y `npm run desktop:build` (ver [Desarrollo](#desarrollo)). El primer build descarga NSIS.
2. Ejecutar `src-tauri/target/release/bundle/nsis/Wall-et_0.1.0_x64-setup.exe`. Se instala para el usuario actual, sin permisos de administrador.
3. Abrir **Wall-et** desde el menú Inicio.

El instalador no está firmado, por lo que Windows puede mostrar un aviso de SmartScreen.

## Datos

- La base está en `%APPDATA%\com.wallet.finanzas\wall-et.sqlite3`, fuera del repositorio.
- La aplicación instalada y `npm run desktop:dev` usan **la misma base**: lo que se modifica en una aparece en la otra.
- No hay copias de seguridad automáticas. Para respaldar, cerrar Wall-et y copiar ese archivo.
- El desinstalador ofrece borrar los datos de la aplicación. Para conservarlos, no marcar esa opción.

## Stack aprobado

- Tauri 2
- React
- TypeScript
- Vite
- Rust
- SQLite

## Alcance de la primera versión

- Servicios mensuales: alta, edición, eliminación, congelación y reactivación.
- Gastos compartidos en partes iguales, con "Mi parte" calculada automáticamente. Los importes se muestran redondeados al centavo; los cálculos internos son exactos.
- Categoría, día de cobro y últimos 4 dígitos de la tarjeta de cada servicio, opcionales.
- Totales de servicios activos separados por ARS y USD, próximo cobro y distribución del gasto.
- Tabla anual con una caución por mes, que se puede editar o eliminar individualmente.
- Cálculo automático de los costos de cada caución, con desglose y tarifas editables.
- Comparación entre el rendimiento de cada caución y los gastos del mes.
- Exportación del ejercicio anual a PDF y limpieza del ejercicio.
- Tema claro y oscuro.
- Botón para abrir una terminal externa en el directorio del proyecto.

## Límites conocidos

- Los costos se calculan con la fórmula deducida de una operación de IOL (D-042). Las tarifas de USD están sin verificar y no se incluye Ganancias. No son asesoramiento financiero.
- Los gastos del mes usan los servicios activos actuales, incluso al consultar meses anteriores.
- Las cauciones eliminadas no se pueden recuperar.
- Dividir gastos no guarda datos: lo cargado se pierde al cerrar la aplicación.
- El botón **Abrir terminal** usa la ruta del proyecto fijada al compilar. Si la carpeta se mueve, hay que volver a generar el instalador.

## Extensiones futuras, fuera de esta primera versión

- Conversión entre monedas.
- Historial de valores y resultados financieros.
- Impuesto a las Ganancias y conexión con IOL.
- Integración controlada para que OpenCode consulte y modifique datos de la aplicación.
- Posible versión móvil.

## Documentación

- [`AGENTS.md`](AGENTS.md): instrucciones para agentes de IA.
- [`docs/requisitos.md`](docs/requisitos.md): alcance y comportamiento esperado.
- [`docs/arquitectura.md`](docs/arquitectura.md): arquitectura y stack aprobados.
- [`docs/decisiones.md`](docs/decisiones.md): decisiones confirmadas, límites y cuestiones pendientes.
- [`design.md`](design.md): guía exclusivamente visual.
- [`openspec/`](openspec/): planificación y tareas de la primera versión.

## Desarrollo

### Requisitos del entorno

- Node.js 20 o superior y npm.
- Rust estable con el toolchain MSVC (`rustup`).
- Visual Studio Build Tools con las herramientas de C++.
- WebView2 (incluido en Windows 10/11 actualizado).
- CLI de Tauri instalada como dependencia del proyecto (`@tauri-apps/cli`).

Versiones verificadas en el entorno de desarrollo:

| Herramienta | Versión |
|---|---|
| Node.js | 24.18.0 |
| npm | 11.16.0 |
| rustc / cargo | 1.100.0 |
| Tauri CLI | 2.12.6 |
| WebView2 | 158.0.4370.33 |
| Visual Studio Build Tools 2022 | 17.14.45 |

### Instalación

```powershell
npm install
```

### Comandos

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo de la interfaz en `http://localhost:1420` |
| `npm run desktop:dev` | Abre la aplicación de escritorio Tauri en modo desarrollo |
| `npm run desktop:build` | Genera el instalador de Windows (NSIS) |
| `npm run build` | Verifica tipos y genera el build de la interfaz |
| `npm run typecheck` | Verificación de tipos de TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Pruebas de la interfaz con Vitest |
| `npm run rust:fmt` | Aplica rustfmt |
| `npm run rust:fmt:check` | Verifica el formato de Rust |
| `npm run rust:lint` | Clippy con advertencias como errores |
| `npm run rust:test` | Pruebas de Rust |
| `npm run check` | Ejecuta todas las verificaciones anteriores |

### Estructura

```text
src/                  Interfaz React + TypeScript
├── app/              Shell y navegación
├── features/         Módulos servicios, inversiones y división de gastos
├── shared/           Cliente de comandos y utilidades de presentación
└── test/             Configuración de pruebas
src-tauri/            Aplicación Tauri y backend Rust
└── src/
    ├── domain/       Entidades, validaciones y reglas de negocio
    ├── application/  Casos de uso
    ├── infrastructure/ Persistencia y procesos externos
    └── commands/     Comandos Tauri
```

## Criterio de desarrollo

Construir primero una base pequeña, funcional y mantenible. No implementar extensiones futuras ni asumir reglas financieras que todavía no fueron definidas.
