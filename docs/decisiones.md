# Registro de decisiones — App de Finanzas

Este documento separa decisiones confirmadas, límites de la primera versión y extensiones futuras. Actualizarlo cuando el usuario confirme cambios.

## Decisiones confirmadas

| ID | Tema | Decisión |
|---|---|---|
| D-001 | Plataforma | Aplicación de escritorio inicialmente. |
| D-002 | Ejecución | Funcionamiento local. |
| D-003 | Alcance | Primera versión intermedia y acotada, orientada a establecer una base funcional. |
| D-004 | Moneda inicial (supersedida por D-024) | Trabajar exclusivamente en pesos argentinos (ARS) en la primera versión. |
| D-005 | Conversión de monedas | Queda fuera del alcance actual; se mantiene abierta como posible extensión futura. La coexistencia de ARS y USD en la primera versión no habilita conversión entre ellas. |
| D-006 | Apariencia | Tema oscuro predeterminado y tema claro alternativo. El selector ofrece solo claro/oscuro; la preferencia se persiste localmente y se aplica antes del primer render. Si la preferencia está ausente o es inválida, la aplicación inicia en tema oscuro. |
| D-007 | Servicios compartidos | División siempre en partes iguales. |
| D-008 | Cantidad de personas | El número de personas incluye al usuario. |
| D-009 | Mi parte | Cálculo automático: costo total dividido por cantidad de personas. |
| D-010 | Renovación | No se incluye una columna de renovación anual; la primera versión administra servicios mensuales. |
| D-011 | Totales de servicios | Mostrar el costo completo de los servicios activos y el total correspondiente al usuario. |
| D-012 | Congelar servicios | El servicio congelado se oculta de la tabla activa y deja de participar en los totales, pero sus datos se conservan. |
| D-013 | Duración del congelamiento | Indefinido, hasta que el usuario decida reactivarlo. |
| D-014 | Celdas calculadas | No se sobrescriben resultados; se modifican los datos de origen y se recalcula. |
| D-015 | Actualización de precios | El usuario actualizará los precios manualmente o, cuando esté disponible la integración prevista, mediante OpenCode. No se requiere actualización automática. |
| D-016 | Datos iniciales de inversiones | Los campos de entrada comienzan en cero. El usuario ingresa manualmente los datos, incluyendo TNA, plazo e impuestos. Modificada por D-042: los costos se calculan. |
| D-017 | Fórmula de cauciones | La fórmula definitiva no se define ahora. Se permite un cálculo o dato provisional de demostración para visualizar el flujo, claramente identificado como no definitivo. Supersedida por D-042. |
| D-018 | Gastos de inversiones | Inicialmente se alimentan con el gasto personal de los servicios activos. |
| D-019 | OpenCode — primera etapa | La aplicación tendrá un botón para abrir una terminal externa en el directorio del proyecto; el usuario ejecutará `opencode` manualmente. |
| D-020 | OpenCode — datos financieros | La integración para consultar o modificar datos de la aplicación queda para una etapa posterior y deberá usar operaciones controladas. |
| D-021 | Stack | Tauri 2, React, TypeScript, Vite, Rust y SQLite quedan aprobados. |
| D-022 | Historial | No implementar historial financiero en la primera versión. Mantener abierta la posibilidad de incorporarlo luego sin alterar innecesariamente la arquitectura. |
| D-023 | Representación de la TNA | La TNA se almacena como entero en basis points: 1 bp equivale a 0,01 puntos porcentuales (por ejemplo, 25,50 % = 2550 bp). Es una decisión de representación técnica, no una regla financiera; la conversión desde texto decimal se realiza en el backend sin punto flotante. |
| D-024 | Multidivisa en la primera versión | Se admiten ARS y USD desde v1, sin conversión. Los importes y las entidades correspondientes incorporan la moneda; las operaciones y comparaciones exigen la misma moneda; los totales se informan separadamente por moneda; la arquitectura debe permitir incorporar nuevas monedas. Esta decisión reemplaza la restricción de ARS exclusivo de D-004 y no modifica D-005. |
| D-025 | Renovación anual | La primera versión mantiene únicamente la renovación mensual y no implementa prorrateo anual. La renovación anual queda registrada como funcionalidad futura sin eliminar el requisito original del roadmap; D-010 permanece vigente. |
| D-026 | Mi parte y precisión | Se confirman D-007 y D-009: la parte del usuario se calcula automáticamente en partes iguales como costo total dividido por la cantidad de personas, incluido el usuario. El dominio conserva la fracción exacta sin redondeo anticipado; su presentación se rige por D-028. |
| D-027 | Selección de moneda | Los formularios de servicios e inversiones incluyen un selector explícito ARS/USD, con ARS como valor predeterminado y USD disponible desde v1. La moneda se persiste en cada registro. No existe conversión automática y los cálculos de cobertura requieren monedas compatibles. |
| D-028 | Presentación de importes fraccionarios | Los importes monetarios se representan internamente mediante centavos enteros y las partes individuales se conservan como fracciones exactas. Al mostrarse, todo importe lleva dos decimales y se redondea al centavo más cercano; un medio centavo exacto se redondea hacia arriba. Por ejemplo, ARS 8556,13 entre cuatro personas se presenta como `ARS 2139,03`. Rige en tablas, totales, gastos del mes, rendimientos, déficit y PDF. El redondeo lo hace el backend y es solo visual: los totales, las comparaciones y las demás operaciones usan valores exactos, por lo que un total puede diferir en un centavo de la suma de los importes mostrados. No se persisten resultados derivados ni redondeados. Actualizada el 2026-12-06 por decisión del usuario; antes se mostraba la división (`ARS 100,00 ÷ 3`) y no se permitía redondear. |
| D-029 | Formulario de servicios | La alta y la edición usan un único modal reutilizable. El botón **Nuevo servicio** abre el modal de alta y cada fila activa ofrece una acción **Editar** que abre el modal con los datos del registro correspondiente. Después de guardar correctamente, la pantalla recarga los servicios activos. |
| D-030 | Moneda durante la edición | En el modal de edición, el selector ARS/USD permanece visible pero deshabilitado y conserva la moneda original del servicio. La edición envía los datos de origen sin `currencyCode`; la moneda no se modifica desde esta pantalla. |
| D-031 | Texto y estados de cobertura | La cobertura de la primera versión tiene cuatro resultados: `Cubierto`, `Déficit de: [importe faltante]`, `Gastos en cero` y `Monedas incompatibles`. El déficit muestra el código de moneda y el importe según D-028. `Gastos en cero` se usa cuando no hay gastos activos en ninguna moneda. `Monedas incompatibles` se usa cuando hay gastos no nulos en otra moneda o en ambas monedas; no emite veredicto, no calcula déficit y no convierte ni compara parcialmente los importes. Desde D-042 el resultado se muestra sin sufijos de estado. |
| D-032 | Resumen mensual | El resumen mensual es una consulta puntual y de solo lectura. Usa los servicios activos actuales para derivar los gastos del mes de las inversiones del mes solicitado; no representa una fotografía histórica de los servicios activos en ese mes. No persiste resultados derivados, no impone unicidad de inversión por mes en el resumen, no agrupa inversiones en un total, no convierte monedas y conserva las fracciones exactas en los cálculos según D-028. Los resultados y sus estados se reutilizan de los cálculos existentes; la interfaz no decide validez financiera. La tabla anual de Cauciones y la posibilidad de múltiples inversiones por mes se rigen por D-034; la actualización automática (6.3), verificación (6.4) e historial (11.7) quedan fuera de esta decisión. |
| D-033 | Navegación de fase 7 | La navegación funcional de fase 7 incluye Inicio y dos módulos funcionales: Suscripciones y servicios y Cauciones bursátiles. Inicio es una landing minimalista, no un dashboard financiero; no incluye indicadores, gráficos, actividad reciente ni métricas inventadas/no respaldadas. Dividir gastos queda fuera de fase 7 y en backlog. Las funcionalidades futuras pueden tener presencia visual deshabilitada, sin navegación, interacción, operaciones ni acciones ficticias. El shell mantiene montadas las pantallas funcionales al navegar (keep-alive) y Cauciones refresca datos derivados al regresar cuando corresponda. |
| D-034 | Ejercicio anual de Cauciones | Cauciones se organiza por ejercicio anual enero-diciembre. Al ingresar se selecciona por defecto el año vigente; el usuario puede cambiar de ejercicio. Cada ejercicio conserva sus propias inversiones; cambiar de ejercicio no modifica ni elimina información. La tabla muestra 12 filas, una por mes, en orden cronológico. Cada fila agrupa todas las cauciones del mes; se permiten múltiples inversiones por el mismo mes (la pantalla ofrece el alta solo en meses vacíos, D-043). El alta desde una fila usa el mes de la fila como período fijo. El mes/período no es modificable al editar una inversión; la restricción aplica en UI, contrato, backend, dominio y persistencia. Los cálculos/agregaciones reutilizan lógica financiera existente; la UI no calcula ni persiste derivados. La política de actualización del mes se rige por D-037. |
| D-035 | Exportación PDF de Cauciones | El usuario puede exportar a PDF el estado actual del ejercicio anual en cualquier momento, aunque el ejercicio esté incompleto o sin inversiones. El PDF conserva la estructura de doce bloques mensuales, de enero a diciembre, en orden cronológico, incluidos los meses vacíos; es un resumen anual, no archivado ni historial interno. Exportar no modifica ni elimina datos y puede realizarse varias veces durante el mismo ejercicio. El contenido y las columnas del PDF se rigen por D-038. |
| D-036 | Limpieza de ejercicio en Cauciones | El usuario puede limpiar manualmente la tabla del ejercicio seleccionado. Exportar y limpiar son acciones independientes. La limpieza está disponible aunque el ejercicio no tenga inversiones; requiere confirmación explícita y, al confirmar, elimina definitivamente las inversiones del ejercicio seleccionado en una operación transaccional, sin recuperación ni archivado histórico. Es idempotente: repetirla no falla y el resultado sigue siendo un ejercicio vacío. El backend devuelve la cantidad eliminada; si no había inversiones, la interfaz informa que no había inversiones para eliminar. No hay limpieza automática al finalizar el año. La limpieza afecta exclusivamente el ejercicio seleccionado. |
| D-037 | Inmutabilidad del mes en la edición de inversiones | Política A aprobada: toda solicitud de actualización de una inversión que incluya el campo `month` debe rechazarse explícitamente, incluso cuando el valor enviado coincida con el mes original. La interfaz de edición no ofrece el campo, el contrato no lo acepta en el DTO de actualización y ninguna capa lo aplica ni lo persiste. La única forma de conservar el mes es omitirlo de la solicitud. Esta regla complementa D-034 y D-032. |
| D-038 | Contenido del PDF anual de Cauciones | El PDF del ejercicio seleccionado contiene el encabezado `Wall-et`, el año del ejercicio y doce bloques mensuales en orden cronológico, de enero a diciembre, con los meses vacíos representados. El mes identifica cada bloque y no constituye una columna financiera. Cada bloque contiene exactamente estas siete columnas financieras, en orden: `capital invertido`, `TNA`, `plazo`, `rendimiento bruto`, `gastos mensuales`, `rendimiento neto` y `cobertura de gastos`. Cuando un mes tiene múltiples cauciones, se representan individualmente dentro de ese bloque reutilizando las mismas siete columnas, sin introducir totales, promedios, agregaciones ni indicadores no definidos. Exportar no modifica ni elimina datos, puede repetirse y representa el estado actual del ejercicio; no es archivado ni historial. La limpieza se rige por D-036. |
| D-039 | Dependencias de la exportación PDF | Se aprueban `printpdf` para generar el PDF anual y `rfd` para el diálogo nativo de guardado. Ambas se usan localmente desde el backend Rust, sin servicios remotos ni plugins o capacidades adicionales de Tauri. |
| D-040 | Apertura de terminal (fase 8) | El botón **Abrir terminal** se ubica en el encabezado, junto al selector de tema. Abre Windows PowerShell en una ventana nueva, sin argumentos ni comandos precargados, mediante `start` de Windows con argumentos fijos. El directorio es la raíz del repositorio, fijada al compilar y validada en cada apertura; si el proyecto se mueve, la aplicación informa el error hasta recompilarse. No usa SQLite ni datos financieros. |
| D-041 | Nombre e instalador (fase 10) | La ventana y la aplicación instalada se llaman **Wall-et**. La primera versión se distribuye con un instalador NSIS sin firma, para el usuario actual y sin permisos de administrador. El identificador `com.wallet.finanzas` no cambia, para conservar la ubicación de los datos. |
| D-042 | Costos automáticos de cauciones | Aprobada por el usuario el 2026-12-07; reemplaza a D-017 y a PV-01, PV-02 y PV-03, y modifica D-016: ya no se ingresan impuestos. El usuario carga capital, TNA y plazo, y la aplicación calcula: `interés = capital × TNA × días / 365`; `comisión = capital × comisión anual × días / 365`; `derechos = (capital + interés) × tarifa × días / 90`; IVA sobre la comisión y sobre los derechos; `costos = comisión + derechos + ambos IVA`; `neto = interés − costos`. Se redondea solo al mostrar (D-028), por lo que una línea puede diferir en un centavo de IOL. Caso de referencia, tomado de una operación de IOL: ARS 2.500.000 al 24,5 % a 34 días da costos de 5598,04 y neto de 51.456,75. Antes de guardar, el formulario muestra el desglose con el total a recibir y la TNA neta. Tarifas iniciales: comisión 1,80 % en ARS y 0,40 % en USD, derechos 0,045 % e IVA 21 %; las de USD figuran sin verificar hasta que el usuario las guarde. El botón **Tarifas** permite editar los porcentajes de cada moneda, pero no la fórmula. Cada caución conserva sus tarifas: un cambio rige solo para las nuevas, y editar una anterior la recalcula con las suyas. El costo real puede cargarse a mano; la caución se marca `(ajustada)`. Las cauciones anteriores a esta decisión conservan el importe cargado y se marcan igual; si se pasan a costo calculado, toman las tarifas vigentes. Cada columna muestra un solo resultado, sin rutas definitiva y provisional. Ganancias y la conexión con IOL quedan fuera. |
| D-043 | Una caución por mes y eliminación individual | Aprobada por el usuario el 2026-12-07; modifica D-034. La pantalla ofrece **Agregar caución** solo en los meses vacíos. La restricción es de interfaz: no se impone unicidad en el backend ni en la base, y si un mes ya tiene varias cauciones se muestran todas. Cada caución tiene **Editar** y **Eliminar**. Eliminar pide confirmación con mes, capital, TNA y plazo, y borra definitivamente solo esa caución, sin papelera ni estado "no ejecutada". La tabla no tiene columna Moneda: la moneda se lee en los importes. El selector de moneda del formulario y el PDF no cambian. |

> Nota histórica: D-004 conserva su texto original y quedó supersedida por D-024. D-005 permanece vigente.

## Alcance y extensiones futuras

Los siguientes temas están deliberadamente fuera de la primera versión, no son bloqueos para construir la base inicial:

1. Conversión entre monedas y cotizaciones; incorporación de monedas adicionales a ARS y USD.
2. Renovación anual y prorrateo de servicios anuales.
3. Historial de precios, tasas, inversiones y resultados por período.
4. Impuesto a las Ganancias y conexión con IOL para cauciones.
5. Integración controlada para que OpenCode consulte y modifique datos financieros.
6. Incorporación de otras categorías de gastos.
7. Versión móvil.
8. Módulo Dividir gastos: dominio, persistencia, cálculos, comandos e interfaz funcional; fuera de fase 7.
9. Resumen/Inicio ampliado con métricas o gráficos respaldados por datos reales y requisitos aprobados.
10. Ampliaciones de cauciones (cartera, cotizaciones, gráficos con datos reales).
11. Resumen por WhatsApp u otras integraciones externas, sujetas a decisiones de privacidad, confirmación y alcance.

## Comportamientos provisionales de demostración

Retirados el 2026-12-07: D-042 los reemplaza. Se conservan por trazabilidad.

| ID | Tema | Comportamiento | Estado |
|---|---|---|---|
| PV-01 | Rendimiento bruto provisional | Interés simple: `rendimiento bruto = capital × (TNA / 100) × (plazo en días / 365)`. Base anual de 365 días, sin capitalización. Precisión interna: se conserva la fracción exacta. Persistencia: no se almacenan resultados derivados redondeados. Presentación: se rige por D-028. | Reemplazado por D-042 |
| PV-02 | Impuestos provisionales | El importe de impuestos ingresado manualmente se resta del rendimiento bruto: `rendimiento neto = rendimiento bruto − impuestos`. | Reemplazado por D-042 |
| PV-03 | Cobertura provisional | La cobertura compara el rendimiento neto provisional con los gastos del mes y se identifica visualmente como provisional. | Reemplazado por D-042 |

La representación de resultados fraccionarios y la relación entre importes individuales mostrados y totales quedan definidas en D-028.

## Cuestiones por definir durante futuras iteraciones

- Precisión y redondeo de resultados: definido en D-028.
- Si los gastos mensuales incluirán otras categorías además de servicios.
- Política de confirmación y registro de cambios solicitados por OpenCode cuando exista integración de datos.
- Estrategia de copias de seguridad y recuperación de SQLite.
- Alcance y arquitectura de una eventual versión móvil.

## Criterio de mantenimiento

Una decisión solo pasa a “confirmada” cuando el usuario la aprueba explícitamente. Al cambiar una decisión, actualizar este registro y los documentos afectados. Las extensiones futuras deben permanecer identificadas como tales y no incorporarse silenciosamente al alcance de la primera versión.
