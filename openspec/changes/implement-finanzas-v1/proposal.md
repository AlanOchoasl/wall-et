> Actualización 2026-12-07: D-042 reemplazó el cálculo provisional y la ruta definitiva pendiente. Las menciones a PV-01 a PV-03, estados y rutas de este documento son históricas.

## Why

El proyecto cuenta con requisitos, arquitectura y decisiones en etapa de definición, pero no tiene una especificación ejecutable ni una implementación. Se necesita una propuesta OpenSpec que traduzca lo aprobado a comportamientos verificables y a un plan de tareas, para que la primera versión pueda implementarse sin reinterpretar los documentos de origen.

## What Changes

- Se especifica la primera versión funcional de la aplicación de escritorio: servicios recurrentes mensuales en ARS o USD, sin conversión, e inversiones en cauciones.
- Se define el comportamiento observable de cinco capacidades: servicios, inversiones, cálculos financieros, preferencias/navegación y lanzador de terminal para OpenCode.
- Se documenta el diseño técnico con el stack indicado como aprobado para esta propuesta: Tauri 2, React, TypeScript, Vite, Rust y SQLite.
- Se produce un plan de tareas por fases, con dependencias, criterios de aceptación y trazabilidad a requisitos.
- Se especifica un cálculo provisional de demostración aprobado (PV-01 a PV-03), explícitamente etiquetado y aislado de la ruta definitiva; sin inventar reglas financieras.
- Se separan explícitamente las tareas bloqueadas por decisiones financieras pendientes (fórmula definitiva, convención de días y tratamiento impositivo definitivo).
- Se fijan D-037 (rechazo explícito de `month` en cualquier actualización de inversión, incluso si coincide) y D-038 (contenido exacto del PDF anual de Cauciones y representación de múltiples cauciones por mes), eliminando ambigüedad de política de actualización de mes.
- Se reconcilia la fase 7 para contemplar Inicio (landing minimalista, no dashboard financiero) y dos módulos funcionales: Suscripciones y servicios y Cauciones bursátiles. Dividir gastos queda fuera de fase 7 y en backlog; cualquier presencia visual futura debe estar deshabilitada y sin acciones ficticias.
- No se implementa código en este cambio: solo se generan artefactos de planificación.

## Capabilities

### New Capabilities

- `services`: alta, edición, eliminación, congelación y reactivación de servicios mensuales; cálculo de la parte del usuario; totales de servicios activos.
- `investments`: registro mensual de inversiones en cauciones, con datos de origen manuales, resultados derivados y estado de cobertura.
- `financial-calculations`: reglas transversales de cálculo, centralización, no edición de resultados, recálculo y precisión monetaria.
- `application-settings`: preferencias visuales (tema oscuro predeterminado, tema claro alternativo), persistencia local, aplicación antes del primer render, navegación con Inicio y dos módulos funcionales (Suscripciones y servicios, Cauciones bursátiles), identidad visual Romer Technical Suite compartida entre temas y legibilidad de tablas y formularios.
- `opencode-launcher`: apertura de terminal retirada (D-060); se conservan los límites: sin chat integrado, sin abrir programas externos y sin acceso a los datos financieros.
- `iol-integration`: conexión de solo lectura con InvertirOnline (D-055).
- `movements`: ingresos y gastos extra y resultado del mes (D-052).
- `debit-cards`: tarjetas de débito en Inicio, solo con los últimos 4 números (D-051).
- `expense-split`: calculadora para dividir gastos entre personas, sin persistencia; agregada después de la fase 7 (D-046).

Justificación de la separación: cada capacidad tiene un dueño de comportamiento distinto. Los totales y la parte del usuario pertenecen a `services`; los gastos del mes y la cobertura pertenecen a `investments`; las reglas que afectan a ambas (no editar resultados, recálculo, moneda y precisión) se concentran en `financial-calculations` para evitar duplicación. La navegación y el tema se agrupan en `application-settings` porque son presentación y no generan requisitos funcionales nuevos. Dividir gastos queda fuera de fase 7 y se registra como backlog; no constituye capacidad funcional de esta fase.

## Impact

- Documentación: se agregan artefactos OpenSpec y se actualizan `docs/requisitos.md`, `docs/decisiones.md`, `docs/arquitectura.md`, `AGENTS.md` y `design.md` según D-023 a D-027.
- Alcance funcional: ARS y USD admitidos desde v1 sin conversión (D-024/D-027); se excluyen conversión entre monedas, servicios anuales, historial, backups, reportes, gráficos, buscadores, notificaciones y acceso de OpenCode a los datos. Fase 7 contempla Inicio (landing minimalista) y dos módulos funcionales; Dividir gastos queda en backlog y cualquier presencia visual futura debe estar deshabilitada y sin acciones ficticias.
- Técnico (cuando se implemente): proyecto Tauri 2 + React + TypeScript + Vite, backend Rust, base SQLite local con migraciones.
- Riesgo principal: varias tareas de cálculo quedan bloqueadas hasta que se aprueben las decisiones financieras pendientes; la reconciliación visual debe evitar convertir referencias de Stitch en funcionalidades no aprobadas.

## Contradicciones, vacíos y supuestos detectados

Los documentos v0.2 del repositorio (`requisitos`, `decisiones`, `arquitectura`, `design.md`) son la base de esta propuesta y no contradicen el pedido. Se registran estas observaciones:

1. **Cálculo provisional con fórmula aprobada.** D-017 permitía un cálculo de demostración sin definir su fórmula. El usuario aprobó PV-01 a PV-03: interés simple con base 365, impuestos como importe absoluto y cobertura comparativa. El módulo provisional queda separado de la ruta definitiva, que sigue devolviendo `no_disponible` hasta que se apruebe la fórmula real.
2. **Modelo de datos y moneda.** `docs/arquitectura.md` §5 modelaba `total_cost_ars` sin campo de moneda. D-024 reemplazó la restricción ARS exclusivo de D-004: la primera versión admite ARS y USD sin conversión, con selector explícito (D-027), moneda persistida en cada registro y totales separados por moneda. El esquema ya prevé `currency_code`, por lo que no se requiere una nueva migración.
3. **D-015 y OpenCode.** `docs/decisiones.md` D-015 menciona que el usuario podrá actualizar precios mediante OpenCode cuando exista la integración. Esa integración está fuera del alcance (D-020); esta propuesta no la especifica.
4. **Diseño visual.** `design.md` adopta la identidad Romer Technical Suite (`Design/DarkMode.zip` como referencia principal, `Design/Code.zip` secundaria), con modo claro como adaptación completa, tipografía Plus Jakarta Sans/JetBrains Mono y tokens compartidos. Se toma exclusivamente como guía visual; no genera requisitos funcionales. La navegación de fase 7 contempla Inicio (landing minimalista, no dashboard financiero) y dos módulos funcionales: Suscripciones y servicios y Cauciones bursátiles. Dividir gastos y otras ampliaciones visuales quedan en backlog o como presencia visual futura deshabilitada, sin acciones ficticias. El botón de OpenCode se representa como apertura de terminal externa.
5. **Concepto inicial.** El archivo `Concepto inicial - App de Finanzas.md` no está disponible localmente en el workspace al momento de la reconciliación 7.0; se utiliza la descripción funcional aprobada por el usuario y se documenta esta limitación.
6. **Supuestos menores** (a confirmar, sin impacto estructural): importes no negativos con hasta dos decimales; confirmación explícita antes de eliminar un servicio; tema oscuro como valor inicial si no hay preferencia guardada o la preferencia es inválida. Múltiples inversiones por mes están permitidas en la tabla anual de Cauciones (D-034), 11.8 está superada y la política de `month` en actualización está cerrada por D-037 (rechazo explícito si se incluye, incluso igual).
