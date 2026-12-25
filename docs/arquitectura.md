# Arquitectura inicial — App de Finanzas

**Versión:** 0.2  
**Estado:** Stack y dirección arquitectónica aprobados para la primera versión.

## 1. Objetivos arquitectónicos

- Aplicación de escritorio local.
- Base simple para un proyecto personal de alcance intermedio.
- Separación clara entre interfaz, casos de uso, reglas de dominio y persistencia.
- Cálculos centralizados y reutilizables.
- Posibilidad de ampliar la aplicación gradualmente.
- Mantener abierta la evolución futura hacia historial, conversión entre ARS y USD e integración avanzada con OpenCode, sin implementar esas funciones ahora; ARS y USD están disponibles desde v1 sin conversión.

## 2. Stack tecnológico aprobado

| Capa | Tecnología | Función |
|---|---|---|
| Contenedor de escritorio | Tauri 2 | Empaquetar y ejecutar la aplicación |
| Interfaz | React | Componentes y pantallas |
| Lenguaje de interfaz | TypeScript | Tipado estático |
| Desarrollo frontend | Vite | Servidor de desarrollo y build |
| Backend local | Rust | Casos de uso, validaciones y dominio |
| Base de datos | SQLite | Persistencia local |

Este stack está confirmado por el usuario y debe utilizarse como base de implementación.

## 3. Arquitectura lógica

### Presentación

Responsable de:
- Navegación.
- Tabla y formularios de servicios.
- Tabla y formularios de inversiones.
- Totales e indicadores.
- Preferencias visuales y tema.
- Acción para abrir una terminal externa en el directorio del proyecto.

La presentación no debe contener fórmulas financieras ni reglas de negocio críticas. El shell de navegación mantiene montadas las secciones funcionales para preservar estado de navegación; al regresar a Cauciones, la presentación solicita refresco de datos derivados necesarios, sin recalcular reglas financieras en UI.

### Aplicación

Coordina los casos de uso:
- Crear, editar, eliminar, congelar y reactivar servicios.
- Consultar totales de servicios.
- Consultar la distribución de mi gasto, el próximo cobro y las categorías usadas (`get_service_overview`, D-045), sin persistir resultados.
- Crear y modificar inversiones.
- Consultar rendimiento, costos y cobertura, y el desglose previo al guardado.
- Consultar y modificar las tarifas de cauciones.
- Consultar un resumen mensual de servicios e inversiones sin persistir resultados derivados.
- Consultar el ejercicio anual de Cauciones (enero-diciembre, 12 meses) agrupando múltiples inversiones por mes, sin persistir resultados derivados y reutilizando la derivación financiera existente.
- Calcular para las tarjetas del ejercicio la TNA ponderada, y por mes el neto y su diferencia con los gastos, solo en pesos (D-044). La interfaz elige qué mes mostrar, sin calcular.
- Exportar el estado actual del ejercicio anual de Cauciones a PDF (encabezado `Wall-et`, año, doce bloques mensuales con meses vacíos; el mes identifica el bloque y no es columna; siete columnas financieras: capital invertido, TNA, plazo, rendimiento bruto, gastos mensuales, rendimiento neto y cobertura de gastos), sin modificar ni eliminar datos; múltiples cauciones por mes se listan individualmente en ese bloque.
- Eliminar una caución por identificador (`delete_investment`), tras la confirmación en la interfaz; si no existe, devuelve `not_found` (D-043).
- Limpiar manualmente las inversiones del ejercicio anual seleccionado, con confirmación explícita, alcance limitado a ese año, operación idempotente y devolución de la cantidad eliminada; si no hay inversiones, informa que no había inversiones para eliminar.
- Dividir gastos entre personas (`split_expenses`, D-046). El comando no usa SQLite: recibe todos los pagos y devuelve participantes, saldos y transferencias. La interfaz conserva el resultado en memoria.
- Tarjetas de débito (`list_debit_cards`, `create_debit_card`, `update_debit_card`, `delete_debit_card`, D-051). La tabla `debit_card` (migración 4) guarda solo los últimos 4 números; validación en `domain/debit_card`.
- Movimientos (`get_movements_month` con `hidden` opcional para simular sin ciertos movimientos, D-054; `create_movement`, `update_movement`, `delete_movement`, D-052). La tabla `movement` (migración 5) guarda el monto en centavos y la tarjeta con `ON DELETE SET NULL`; validación y resultado del mes en `domain/movement`, resumen mensual en `application/movements`.
- InvertirOnline, solo lectura (`iol_status`, `iol_connect`, `iol_disconnect`, `iol_balances`, `iol_repo_rates`, D-055). `infrastructure/iol_http` habla HTTPS con `ureq` y solo permite el token y una lista cerrada de lecturas; `infrastructure/iol_credentials` usa el Administrador de credenciales de Windows (`keyring`); `application/iol` maneja la sesión en memoria (renovación del token y reintento ante 401); `domain/iol` convierte los números de IOL a fracciones exactas. Los comandos corren fuera del hilo principal. La ventana tiene CSP con `connect-src` limitado al IPC.
- InvertirOnline, segunda fase (`iol_portfolio`, `iol_repo_activities`, `get_iol_rate_alert`, `set_iol_rate_alert`, `iol_check_rate_alert`, D-056). `application/iol_data` lee la cartera, el historial (cotización MEP) y las actividades, y maneja el aviso de tasa (preferencias `iol_rate_alert_enabled` e `iol_rate_alert_threshold`; memoria de plazos ya avisados en `AppState`). La notificación la envía el backend con `tauri-plugin-notification`. En la interfaz, `RateAlertWatcher` pide la revisión cada minuto.
- Cauciones reales desde IOL (`iol_repo_cauciones`, D-057). `application/iol_data` lee las actividades desde el inicio del mes hasta 400 días después, empareja colocación y liquidación y calcula plazo, interés, TNA y costos con `domain::iol::Decimal` e `implied_tna` (sin punto flotante). Devuelve también un borrador con los textos del formulario; la interfaz solo lo pasa a `InvestmentFormModal` (prop `draft`) y el guardado usa los comandos de inversiones de siempre.
- Cartera por instrumento (D-058). `iol_portfolio` devuelve `groups` en lugar de una lista plana: `application/iol_data::group_positions` agrupa por tipo, suma los pesos con `domain::iol::Decimal`, ordena de mayor a menor, junta el excedente en "Otros" y calcula el inicio y el largo de cada arco sobre 100. Cada posición trae `trend` ("gain"/"loss") según el signo de la ganancia. La interfaz dibuja el anillo con esos valores, sin cálculos.
- Apertura de terminal (D-040, D-059). `infrastructure/terminal` valida el directorio y PowerShell, y los abre con `ShellExecuteW` (`windows-sys`), sin argumentos, sin consola intermedia y sin heredar la entrada ni la salida de la aplicación.
- Abrir una terminal externa desde la aplicación.

### Dominio

Contiene entidades, validaciones y reglas financieras:
- División igualitaria de servicios.
- Cálculo de rendimiento y costos de cauciones (D-042).
- Comparación de cobertura a partir de totales separados por moneda, con estados explícitos para gastos en cero y monedas incompatibles.
- Reparto de gastos y mínimo de transferencias (`domain/expense_split`, D-046).
- Validación de importes y cantidades.

La fórmula de cauciones vive en `domain/calculations` y las tarifas en `domain/fee_rates`, como enteros en partes por millón. La vista previa usa la misma función que los listados y no persiste nada.

### Persistencia

Responsable de:
- Guardar y recuperar servicios e inversiones.
- Gestionar migraciones del esquema SQLite.
- Mantener integridad y consistencia de los datos.

### Integraciones y procesos externos

La primera versión solo necesita poder abrir una terminal externa en el directorio del proyecto para que el usuario ejecute OpenCode manualmente.

No se requiere todavía un adaptador que permita a OpenCode consultar o modificar los datos financieros de la aplicación.

## 4. Flujo de operaciones

**Interfaz:** React → comandos/casos de uso locales → dominio → repositorios → SQLite.

**Apertura de OpenCode:** interfaz Tauri → apertura de terminal externa en el directorio del proyecto → el usuario ejecuta `opencode`.

Abrir OpenCode desde la carpeta del proyecto le permite trabajar sobre los archivos del repositorio según los permisos y herramientas que tenga configurados. Esto no equivale a una API de la aplicación ni le otorga automáticamente acceso estructurado a la base de datos en uso.

Si en una etapa futura se habilitan operaciones sobre datos financieros, deberán exponerse mediante una interfaz local controlada que reutilice los casos de uso y validaciones de la aplicación.

## 5. Modelo de datos conceptual

### Service

- `id`
- `name`
- `total_cost`
- `currency_code` (ARS o USD)
- `shared_people_count`
- `notes`
- `category`, `billing_day` (1 a 31) y `card_last_four` (cuatro dígitos, como texto); opcionales, agregados por la migración 3 (D-045)
- `status` (active/frozen)
- `created_at`
- `updated_at`

`my_share` se calcula a partir de `total_cost / shared_people_count` en la moneda del servicio; no es un valor editable independiente. El dominio conserva la fracción exacta sin redondeo anticipado.

La congelación es indefinida hasta que el usuario reactive el servicio. Los datos del servicio congelado se conservan.

### Investment

- `id`
- `month`
- `capital`
- `currency_code` (ARS o USD)
- `tna_basis_points`
- `term_days`
- `taxes` (costo cargado a mano; sin uso cuando el costo es calculado)
- `costs_mode` (manual/automatic)
- `commission_ppm`, `market_fee_ppm`, `vat_ppm` (tarifas propias; nulas en cauciones anteriores a D-042)
- `created_at`
- `updated_at`

Los campos de entrada comienzan en cero. La TNA persistida se expresa como entero en basis points en `tna_basis_points` (D-023); la conversión desde texto decimal se realiza en dominio. Los resultados de rendimiento y cobertura se calculan y no se editan directamente. La capa de aplicación obtiene una sola vez los totales de servicios activos por moneda y los entrega al dominio, que evalúa la cobertura sin reparar el cálculo en la interfaz. El resumen mensual reutiliza esa misma derivación para todas las inversiones del mes consultado; usa los servicios activos actuales y no constituye un snapshot histórico.

El ejercicio anual de Cauciones (enero-diciembre) agrupa inversiones por mes; se permiten múltiples inversiones por mes y no se impone unicidad; la interfaz ofrece el alta solo en meses vacíos (D-043). El alta fija el `month` desde el contexto/fila mensual; la edición no permite modificar `month` (política A, D-037): cualquier payload de actualización que incluya `month` se rechaza explícitamente aunque sea igual al original. Esta inmutabilidad debe imponerse en UI, contrato/DTO, comando, caso de uso, dominio y persistencia/repositorio (omitir `month` en actualizaciones). La consulta anual es independiente del resumen mensual: devuelve 12 meses en orden cronológico, con meses vacíos cuando corresponda, obtiene los servicios activos una sola vez, reutiliza la derivación financiera existente, no ejecuta doce consultas mensuales y no persiste derivados ni snapshots.

La exportación PDF y la limpieza son operaciones independientes. El modelo del documento PDF debe separarse del renderizador: el modelo representa el encabezado `Wall-et`, el año y doce bloques mensuales en orden cronológico con vacíos; el mes identifica el bloque y no es columna; cada bloque contiene exactamente siete columnas financieras (capital invertido, TNA, plazo, rendimiento bruto, gastos mensuales, rendimiento neto y cobertura de gastos). El renderizador solo serializa ese modelo y no decide reglas financieras. La exportación no muta datos; múltiples cauciones por mes se representan individualmente sin totales/agregados ni indicadores no definidos. La limpieza elimina definitivamente, tras confirmación explícita, solo inversiones del ejercicio seleccionado, dentro de una operación transaccional acotada por año; está disponible aunque el ejercicio esté vacío, es idempotente, devuelve la cantidad eliminada e informa cuando no había inversiones. No existe archivado, recuperación ni limpieza automática.

### FeeRate

Una fila por moneda con las tarifas vigentes para cauciones nuevas (`commission_ppm`, `market_fee_ppm`, `vat_ppm`) y `verified`. La migración 2 la crea y siembra los valores iniciales.

### AppSettings

Preferencias de la aplicación, por ejemplo:
- Tema visual (claro/oscuro).
- Sonidos activados o desactivados (D-048).
- Configuración general de interfaz.

### Historial y auditoría

No se implementa un historial financiero en la primera versión. Se debe evitar una estructura que impida incorporarlo posteriormente, por ejemplo mediante registros por período o instantáneas cuando esa necesidad se defina.

No es necesario construir ahora un sistema completo de auditoría o ChangeLog salvo que una necesidad concreta de la primera versión lo justifique.

## 6. Consideraciones de datos y dinero

- Los importes de la primera versión se expresan en ARS o USD; cada importe y entidad monetaria conserva su moneda.
- No se convierten monedas ni se suman o comparan importes de monedas distintas; los totales se calculan separadamente por moneda.
- Mantener el diseño desacoplado para incorporar monedas adicionales y, en el futuro, conversiones y cotizaciones.
- Utilizar tipos numéricos adecuados para importes monetarios; evitar cálculos financieros con punto flotante binario sin una estrategia explícita de precisión.
- Definir y aplicar validaciones de datos en el backend.
- Usar migraciones versionadas para cambios en el esquema.

## 7. Apertura de terminal y OpenCode

La primera versión debe ofrecer una acción visible para abrir una terminal externa en la carpeta del proyecto.

Requisitos de comportamiento:
- Abrir la terminal del sistema operativo.
- Establecer como directorio de trabajo la carpeta raíz del repositorio/proyecto.
- No ejecutar automáticamente instrucciones de OpenCode; el usuario escribirá `opencode`.
- Manejar de forma clara los casos en que no pueda abrirse una terminal.

La implementación concreta deberá respetar las capacidades y permisos de Tauri 2 y funcionar en el sistema operativo objetivo del usuario.

La futura integración de OpenCode con los datos de la aplicación queda fuera del alcance actual.

## 8. Estructura de carpetas sugerida

```text
app-finanzas/
├── AGENTS.md
├── README.md
├── docs/
│   ├── requisitos.md
│   ├── arquitectura.md
│   └── decisiones.md
├── src/                 # Interfaz React + TypeScript
├── src-tauri/           # Aplicación Tauri y backend Rust
└── ...
```

La estructura podrá ajustarse a las convenciones de Tauri y Vite al crear el proyecto, manteniendo la separación lógica definida.

## 9. Decisiones técnicas para futuras iteraciones

- Estrategia de backups y recuperación del archivo SQLite.
- Modelo de historial/instantáneas por período.
- Cotizaciones y conversión entre monedas; soporte de monedas adicionales.
- Adaptador local seguro para operaciones de OpenCode sobre datos financieros.
- Evaluación de una futura aplicación móvil.
