# Design system — App de Finanzas

> Guía exclusivamente visual para la interfaz. Define identidad visual, jerarquía, composición y apariencia de componentes.
>
> **Este documento no define ni amplía requisitos funcionales.** Las funcionalidades y los comportamientos válidos son únicamente los establecidos en `docs/requisitos.md` y `docs/decisiones.md`. Una acción, control, tarjeta o elemento presente en una referencia visual no debe implementarse como funcionalidad si no está definido allí.
>
> Identidad visual aprobada: **Romer Technical Suite**. Referencia principal: `Design/DarkMode.zip`; referencia secundaria: `Design/Code.zip`. El modo claro es una adaptación completa de la identidad Romer, no una inversión simple. Alcance visual de fase 7: aplicación personal de escritorio, con tema oscuro predeterminado y claro alternativo, organizada alrededor de Inicio (landing minimalista) y dos módulos funcionales: Suscripciones y servicios y Cauciones bursátiles. Dividir gastos queda fuera de fase 7; cualquier presencia visual futura debe mostrarse deshabilitada y sin acciones ficticias.

---

## 1. Principios visuales

1. **Datos primero.** La interfaz debe priorizar importes, tablas y comparaciones; evitar elementos decorativos que compitan con la información financiera.
2. **Técnica y legible.** Usar superficies sólidas, bordes estructurales, grilla/sutileza técnica y jerarquía clara. La legibilidad de tablas y formularios tiene prioridad sobre el efecto.
3. **Identidad Romer.** DarkMode.zip define la base visual: contraste alto, canvas oscuro, acentos funcionales y tipografía técnica. El modo claro conserva la misma estructura y jerarquía.
4. **Dos temas equivalentes.** Tema oscuro y claro deben ofrecer la misma estructura, componentes, funcionalidad e información mostrada. El selector de tema ofrece exclusivamente claro y oscuro. El tema oscuro es el predeterminado; el claro es la alternativa. La preferencia se persiste localmente y se aplica antes del primer render. Si la preferencia está ausente o es inválida, se usa tema oscuro.
5. **Jerarquía clara.** Títulos concisos, etiquetas discretas y cifras con peso visual suficiente.
6. **Consistencia.** Mantener radios, espaciados, estados y patrones de interacción visual uniformes mediante tokens compartidos.
7. **Sobriedad financiera.** Colores semánticos se reservan para estados definidos por requisitos; no usarlos como decoración ni como único indicador.

---

## 2. Paleta de color

### 2.1 Tema oscuro (base Romer)

| Token | Valor orientativo | Uso |
|---|---|---|
| `--canvas` | `#070708` | Fondo principal |
| `--surface-panel` | `#0D0E11` | Sidebar, encabezado, paneles |
| `--surface-card` | `#121316` | Tarjetas, tablas, modales |
| `--border-tech` | `#232426` | Bordes y divisores estructurales |
| `--text-primary` | `#F0F1F2` | Texto y cifras principales |
| `--text-muted` | `#9A9DA3` | Texto secundario |
| `--text-subtle` | `#5A5D64` | Etiquetas técnicas/metadata |
| `--signal-stream` | `#38BDF8` | Foco, navegación activa, acento informativo |
| `--telemetry-teal` | `#2DD4BF` | Acento secundario |
| `--core-action` | `#6366F1` | Acción primaria |
| `--accent-lime` | `#C4FF44` | Resalte puntual (usar con criterio, no decorativo) |
| `--status-optimal` | `#10B981` | Éxito/cobertura positiva |
| `--status-warning` | `#F59E0B` | Advertencia/estado pendiente |
| `--status-critical` | `#EF4444` | Error/déficit/acción destructiva |

### 2.2 Tema claro (adaptación Romer)

| Token | Valor orientativo | Uso |
|---|---|---|
| `--canvas` | `#F3F5F7` | Fondo principal claro |
| `--surface-panel` | `#FFFFFF` | Sidebar, encabezado, paneles |
| `--surface-card` | `#FBFCFD` | Tarjetas, tablas, modales |
| `--border-tech` | `#D6DBE1` | Bordes y divisores estructurales |
| `--text-primary` | `#161A1F` | Texto y cifras principales |
| `--text-muted` | `#4F5965` | Texto secundario |
| `--text-subtle` | `#667180` | Etiquetas técnicas/metadata |
| `--signal-stream` | `#0A84B8` | Foco, navegación activa, acento informativo |
| `--telemetry-teal` | `#0F766E` | Acento secundario |
| `--core-action` | `#4F46E5` | Acción primaria |
| `--accent-lime` | `#4D7C0F` | Resalte puntual con contraste adecuado |
| `--status-optimal` | `#15803D` | Éxito/cobertura positiva |
| `--status-warning` | `#B45309` | Advertencia/estado pendiente |
| `--status-critical` | `#B91C1C` | Error/déficit/acción destructiva |

Los valores claros son orientativos y deben ajustarse durante implementación para cumplir contraste y mantener la identidad Romer. El modo claro conserva superficies, bordes, jerarquía y componentes del modo oscuro.

### 2.3 Colores semánticos

Los colores semánticos se aplican a estados ya definidos por los requisitos, por ejemplo el resultado de cobertura. No crear nuevos estados funcionales por el solo hecho de tener un color disponible.

---

## 3. Superficies y estructura

Receta orientativa:

```css
.surface {
  background: var(--surface-card);
  border: 1px solid var(--border-tech);
  border-radius: 8px;
  box-shadow: none;
}
```

Niveles de superficie:

| Nivel | Uso visual | Tratamiento |
|---|---|---|
| 0 | Fondo de ventana | Canvas sólido, grilla técnica muy sutil opcional |
| 1 | Paneles y sidebar | Superficie panel con borde estructural |
| 2 | Tarjetas, tablas y formularios | Superficie card con borde estructural |
| 3 | Diálogos y menús contextuales necesarios | Superficie sólida, sombra moderada y alto contraste |

Evitar glassmorphism pesado. Si se usa transparencia, debe ser mínima y no comprometer legibilidad, rendimiento ni contraste.

---

## 4. Tipografía y cifras

- UI y números: **Plus Jakarta Sans**. Fallback: `system-ui, -apple-system, "Segoe UI", sans-serif`.
- Etiquetas técnicas, metadata tabular y códigos compactos: **JetBrains Mono**. Fallback: `ui-monospace, SFMono-Regular, Consolas, monospace`.
- Pesos: 400, 500, 600 y 700 según jerarquía.
- Usar `font-variant-numeric: tabular-nums` para importes, porcentajes y cifras alineadas.
- Los importes deben ser fáciles de comparar y mantener alineación consistente en tablas.

| Rol | Familia | Peso | Tamaño / interlineado |
|---|---|---:|---:|
| Título de pantalla | Plus Jakarta Sans | 700 | 30–36px / 1.2 |
| Título de panel | Plus Jakarta Sans | 600 | 18–20px / 1.3 |
| Cifra destacada | Plus Jakarta Sans | 700 | 28–36px / 1.1 |
| Cuerpo | Plus Jakarta Sans | 400–500 | 14–15px / 1.5 |
| Etiqueta de campo | Plus Jakarta Sans / JetBrains Mono según contexto | 500 | 12–13px / 1.4 |
| Encabezado de tabla / metadata | JetBrains Mono | 500 | 11–12px / 1.4 |

Evitar títulos excesivamente grandes que resten espacio útil a las tablas.

---

## 5. Espaciado, radios y grilla

- Unidad base: **4px**.
- Escala: 4, 8, 12, 16, 20, 24, 32 y 40px.
- Padding de paneles: 20–24px.
- Separación entre paneles: 16–20px.
- Radios: 6px (elementos pequeños), 8px (inputs, botones, tarjetas), 999px (píldoras cuando aplique).
- Márgenes laterales de escritorio: 24–32px.
- Aprovechar el ancho de la ventana para las tablas; permitir scroll horizontal antes que comprimir ilegiblemente columnas.
- **Ventana (D-049):** barra superior de 56px con los controles de la ventana a la derecha, de 46px de ancho; cerrar se pone rojo al pasar el mouse. Desde 1600×900px crecen textos, tarjetas y filas de servicios.

La composición debe adaptarse al tamaño de la ventana sin convertir la aplicación de escritorio en una interfaz móvil con navegación o funciones nuevas.

**Celular, solo en la web (D-061), hasta 720px de ancho:**

- Barra inferior fija de 64px con ícono y nombre corto de cada sección. Sonido y tema pasan al encabezado.
- Las filas de las tablas se muestran como tarjetas, con el nombre de cada dato arriba de su valor y las acciones en un renglón propio.
- Formularios a pantalla completa, con las acciones fijas abajo, por encima del teclado. Campos de 16px, para que el iPhone no agrande la página.
- Controles táctiles de 44px. Se respetan los márgenes seguros del teléfono.
- El aviso de versión nueva aparece sobre la barra inferior, con una sola acción: «Actualizar».

---

## 6. Estructura visual de la aplicación

Composición recomendada:

```text
┌──────────────────────────────────────────────────────────────┐
│ Sidebar          Encabezado de sección          Tema         │
├───────────────┬──────────────────────────────────────────────┤
│ Marca         │ Título / contexto                            │
│ Inicio        │                                              │
│ Suscripciones │ Contenido de la sección seleccionada         │
│ Cauciones     │                                              │
│ [Futuro]      │                                              │
└───────────────┴──────────────────────────────────────────────┘
```

- Navegación funcional de fase 7: **Inicio**, **Suscripciones y servicios** y **Cauciones bursátiles**.
- **Inicio** es una landing minimalista: presenta la aplicación y ofrece accesos a los módulos funcionales. No es un dashboard financiero; no incluye indicadores, gráficos, actividad reciente ni métricas inventadas o no respaldadas por datos/requisitos aprobados.
- Las funcionalidades futuras pueden tener presencia visual, pero deben aparecer deshabilitadas, sin navegación, interacción, operaciones ni acciones ficticias. **Dividir gastos** queda fuera de fase 7 y en backlog.
- La acción de tema claro/oscuro corresponde al requisito de apariencia y ofrece solo claro/oscuro. El tema oscuro es predeterminado.
- No hay acción para abrir OpenCode ni una terminal (D-060).
- No agregar buscador global, notificaciones, perfil, espacios/cuentas, reportes, favoritos, dashboard financiero, asset allocation, gráficos históricos ni accesos funcionales no definidos.
- No asumir que un elemento de una referencia visual debe convertirse en una acción funcional.

---

## 7. Navegación

- Sidebar de escritorio de aproximadamente 220–240px (o variante compacta), con borde estructural.
- Marca compacta en la parte superior: el ícono de Wall-et (D-047).
- Ítems funcionales: **Inicio**, **Suscripciones y servicios** y **Cauciones bursátiles**.
- Ítem activo con fondo ligeramente destacado, texto de alto contraste e indicador/acento Romer.
- Los ítems futuros deshabilitados, si se muestran, deben verse claramente no disponibles, no recibir foco operativo ni disparar navegación/acciones.
- Íconos lineales simples, de 18–20px.
- El colapso de la sidebar es opcional y exclusivamente visual; no debe introducir accesos o destinos adicionales.
- Si el espacio disponible es reducido, priorizar la visibilidad del contenido y la legibilidad de las tablas.

---

## 8. Componentes visuales

### 8.1 Botones

| Variante | Apariencia |
|---|---|
| Primario | Fondo `--core-action`, texto de alto contraste, radio 8px, altura 40–44px |
| Secundario | Superficie panel/card con borde estructural y texto principal |
| Ghost | Sin fondo sólido; aparece al hover |
| Destructivo | Tratamiento rojo/critical moderado, reservado para eliminar |
| Icono | Área de 36–40px, icono centrado y tooltip accesible si corresponde |

Los botones solo deben aparecer cuando representen operaciones definidas en los requisitos. El estilo no autoriza a crear acciones adicionales.

### 8.2 Campos y formularios

- Altura orientativa: 42–44px.
- Fondo sólido o de baja transparencia.
- Borde de 1px y radio 10–12px.
- Etiqueta siempre visible; no depender únicamente del placeholder.
- Foco con borde/acento `--signal-stream` y anillo sutil visible.
- Error con borde semántico y mensaje breve junto al campo.
- Alinear etiquetas, campos numéricos y ayudas para facilitar la carga de datos.

### 8.3 Tablas

Las tablas son el componente central de ambos módulos.

- Encabezado diferenciado del cuerpo, con tipografía compacta.
- Filas de 48–56px, separadores sutiles y hover discreto.
- Importes y porcentajes alineados a la derecha.
- Texto descriptivo alineado a la izquierda.
- Cifras con tabular-nums.
- Evitar convertir cada celda en una tarjeta: la comparación horizontal entre columnas debe ser inmediata.
- En ventanas estrechas, conservar la estructura tabular mediante scroll horizontal.

### 8.4 Resúmenes de importes

- Mostrar las cifras principales con tamaño y peso superiores al texto auxiliar.
- Etiqueta descriptiva siempre visible.
- Mostrar el código de moneda (ARS o USD) junto a los importes según el alcance actual; no introducir cotizaciones ni conversión.
- Cuando se presenten dos totales relacionados, darles jerarquía equivalente y diferenciarlos con etiquetas claras.
- No agregar KPIs, porcentajes de variación ni métricas que no estén contemplados en los requisitos.

### 8.5 Indicador de cobertura

- Resultado positivo: verde semántico y texto `Cubierto`.
- Déficit: rojo o ámbar semántico, con `Déficit de: [importe faltante]` legible, con código de moneda y dos decimales (D-028).
- Gastos en cero y monedas incompatibles: texto `Gastos en cero` o `Monedas incompatibles`, sin veredicto ni importe faltante.
- La etiqueta debe acompañar siempre al color; no comunicar el estado únicamente mediante color.

### 8.6 Estado congelado

El estado congelado puede usar un badge neutro o ámbar en la vista donde se consulten los servicios congelados. No mostrar esos servicios dentro de la tabla de activos ni incluirlos en los totales activos.

### 8.7 Estados vacíos

- Icono simple y discreto.
- Mensaje breve que explique qué lista o sección está vacía.
- Si corresponde, mostrar únicamente la acción de creación ya definida para ese módulo.
- Evitar mensajes que prometan funciones todavía no implementadas.

### 8.8 Diálogos y confirmaciones

Cuando una operación definida requiera confirmación, usar un diálogo centrado, de ancho moderado, con título, explicación concreta y acciones claramente diferenciadas. El alta y la edición de servicios comparten la apariencia de un único diálogo centrado, con el título y el estado del selector de moneda que correspondan a cada operación. Este apartado establece solo su apariencia; la necesidad y el momento de confirmar dependen de los requisitos.

---

## 9. Pantallas y aplicación de componentes

Esta sección orienta la composición visual de las funcionalidades existentes. No agrega operaciones ni reglas de negocio.

### 9.1 Inicio

- **InvertirOnline, segunda fase (D-056):** todo dato de IOL lleva una etiqueta mono "IOL" con los colores de selección. El panel de Inicio muestra debajo de cada saldo una línea chica con comprometido, total y plazos, y un botón de campana para el aviso de tasa. La tabla de TNA indica "En vivo · hora" en verde y resalta en verde las tasas que alcanzan el aviso. Cauciones suma una tarjeta-tabla "Tus cauciones en InvertirOnline" con selector de mes. La sección Cartera tiene título, un selector segmentado Pesos / Dólar MEP, dos tarjetas (valor total y dólar MEP) y la tabla de posiciones con ganancias en verde y pérdidas en rojo.
- **Cauciones reales desde IOL (D-057):** dentro de "Tus cauciones en InvertirOnline", cada caución del mes es una tarjeta con borde de selección y datos en fila (etiqueta mono chica arriba, valor en semibold con números tabulares; el interés neto en verde) y un botón secundario compacto "Cargar en (mes)" a la derecha. Sin liquidación, en su lugar va un texto apagado "Falta la liquidación en IOL". El formulario precargado muestra arriba una nota con la etiqueta IOL pidiendo revisar los datos.
- **Cartera por instrumento (D-058):** debajo de las tarjetas, una tarjeta "Distribución de tu cartera" con etiqueta IOL: anillo de 220 px (trazo de 14 px, 18 px al pasar el mouse, separación fina entre porciones, pista en color de borde) con el total o el instrumento señalado en el centro (etiqueta mono chica y valor en semibold), y a la derecha una leyenda de hasta 420 px con cuadradito de color, nombre, cantidad de activos en gris y porcentaje. Colores `--series-0` a `--series-7` en orden fijo. La tabla de posiciones intercala un encabezado por instrumento (fondo de panel, cuadradito de color, nombre y porcentaje en mono gris). Ganancias en verde y pérdidas en rojo.
- **InvertirOnline (D-055):** en Inicio, entre las tres tarjetas y las tarjetas de débito, un panel horizontal con el título, la leyenda en mono "Saldo disponible hoy · solo lectura", los saldos en pesos y dólares, la hora de actualización, un botón de actualizar y **Desconectar**; sin conexión, una invitación y **Conectar**, que abre un modal con usuario, contraseña, la opción de recordar y la aclaración de que la app no puede operar. En el formulario de cauciones, una tabla compacta "TNA de mercado hoy" con plazo, vencimiento y las tasas de colocador y tomador como botones.
- **Movimientos (D-052):** sección con título y **Nuevo movimiento**, tres tarjetas de resumen (ingresos extra, gastos extra y resultado del mes en verde o rojo), selector de mes y lista agrupada por día: encabezado con el día, filas con ícono circular de flecha (verde para ingresos, rojo para gastos), título, categoría y tarjeta en gris y el monto a la derecha (ingresos en verde con "+"). Cada fila tiene un ojito (D-054): oculto, la fila queda atenuada con el monto tachado y un aviso en color de advertencia arriba de la lista dice cuántos hay ocultos, con **Mostrar todos**. En Inicio, **Últimos movimientos** usa la misma lista, sin ojito, con filtro por tarjeta y **Ver todos**, debajo de las tarjetas de débito.
- **Tarjetas de débito (D-051):** debajo de las tres tarjetas, título, flechas para desplazarse y **Agregar tarjeta**. Cada tarjeta mide 320px, con frente del color elegido (empresa y vencimiento arriba, número oculto en mono y red abajo a la derecha) y una subcarta con alias y CBU/CVU, cada uno con botón de copiar, más editar y eliminar.
- **Desde D-050:** título `Wall-et` con una línea de presentación y tres tarjetas en fila (una columna hasta 720px). Cada tarjeta: flecha a la izquierda y título a la derecha arriba, cifra grande centrada y nota al pie con asterisco. Cifra de servicios en verde lima; cauciones y resultado del mes (D-053, reemplaza a la división) en verde o rojo; sin datos o en cero, gris. Al pasar el mouse, borde resaltado y flecha que avanza. Lo que sigue describe la fase 7.

- Landing minimalista, no dashboard financiero.
- Presenta brevemente la aplicación y ofrece accesos claros a **Suscripciones y servicios** y **Cauciones bursátiles**.
- Puede incluir identidad visual Romer, texto introductorio corto y acciones de acceso a módulos funcionales.
- No incluir KPIs, gráficos, actividad reciente, saldos agregados inventados, alertas ni métricas no respaldadas por requisitos/datos aprobados.

### 9.2 Suscripciones y servicios

Prioridad visual:
1. Título **Suscripciones y servicios** (o etiqueta funcional equivalente coherente con navegación).
2. Resumen del costo total de servicios activos.
3. Resumen de **Mi gasto**.
4. Tabla de servicios activos.
5. Acción para agregar un servicio y acciones por fila que correspondan a las operaciones definidas.
6. Acceso visual a la consulta de servicios congelados, sin mezclarlos con los activos.

La tabla debe representar los datos definidos en requisitos: servicio, categoría, cobro, medio de pago, personas que comparten, costo total, mi parte y notas. Las acciones de edición, congelación y eliminación pueden ubicarse en una columna compacta. La acción de alta puede ubicarse junto al título de la sección y la edición puede presentarse como acción por fila del mismo diálogo de formulario.

No incluir controles de reparto desigual ni funcionalidades no definidas. La renovación es un dato/atributo funcional solo si está respaldado por requisitos vigentes; no introducir comportamiento de renovación anual. La parte personal es un valor calculado y debe distinguirse visualmente de los datos editables. El formulario incluye el selector explícito ARS/USD con ARS como valor predeterminado.

### 9.3 Cauciones bursátiles

Prioridad visual:
1. Título **Cauciones bursátiles** y selector de ejercicio anual (año vigente por defecto; selección de otros años sin implicar modificación/eliminación de datos).
2. Tabla anual de 12 filas (enero-diciembre, orden cronológico), una fila por mes; meses vacíos visibles y conservan posición.
3. Cada fila mensual agrupa las cauciones del mes; si hay más de una, se muestran todas. Acciones: **Agregar caución** solo en meses vacíos; **Editar** y **Eliminar** (estilo de peligro, con diálogo de confirmación) en cada caución (D-043).
4. Campos de entrada y resultados calculados claramente diferenciados; resultados derivados solo lectura, con estados vigentes.
5. Acciones manuales independientes: **Exportar PDF** y **Limpiar ejercicio** (esta última con confirmación explícita antes de ejecutar). Exportar genera un resumen anual del estado actual, no archivado/historial.
6. Indicador/estado de cobertura según datos y reglas vigentes.

La tabla debe representar los datos definidos en requisitos: período/mes del ejercicio, capital invertido con su moneda, TNA, plazo en días, impuestos, rendimiento bruto, gastos del mes, rendimiento neto y resultado de cobertura. El PDF anual, cuando se implemente, se organiza en doce bloques mensuales en orden cronológico (enero-diciembre, incluyendo vacíos), con encabezado `Wall-et` y año del ejercicio. El mes identifica cada bloque y no es una columna financiera. Cada bloque contiene exactamente siete columnas, en orden: capital invertido, TNA, plazo, rendimiento bruto, gastos mensuales, rendimiento neto y cobertura de gastos. Si un mes tiene múltiples cauciones, se representan individualmente dentro de ese bloque con esas mismas siete columnas, sin totales, promedios, agregaciones ni indicadores no definidos. Exportar no modifica ni elimina datos y puede repetirse.

El alta se inicia desde el contexto/fila del mes; el mes queda fijo/read-only en el formulario de alta desde fila y no es editable al modificar una inversión existente. En edición, la interfaz no expone el mes y el contrato/backend rechazan explícitamente cualquier actualización que incluya `month`, aunque coincida con el original (D-037). El formulario incluye selector explícito ARS/USD con ARS como valor predeterminado. Los datos ingresados manualmente deben distinguirse de los resultados calculados. El desglose previo al guardado es una lista de solo lectura con etiqueta a la izquierda e importe a la derecha, separada por bordes. Una caución con costo cargado a mano muestra `(ajustada)` junto al importe.

No agregar gráficos históricos, proyecciones, cotizaciones, cartera avanzada, archivado/historial interno, recuperación de registros eliminados ni métricas de inversión no definidas.

### 9.4 Composición vigente (D-044)

Esta sección prevalece sobre las descripciones anteriores de menú, encabezado, selector de tema y tablas.

- **Menú:** panel flotante de 72px con borde y radio de 24px; expandido mide 240px y muestra los nombres. Sección activa en cian. Interruptor de tema al pie.
- **Encabezado:** ruta `WALL-ET // SECCIÓN` y fecha. El título grande va en cada pantalla, con una línea descriptiva.
- **Fondo:** grilla técnica de 32px, muy sutil.
- **Tarjetas:** tres por pantalla, con etiqueta monoespaciada, cifra grande, detalle y un punto de color.
- **Tabla de Cauciones:** TNA en verde lima; plazo, impuestos y gastos en gris claro; capital y bruto destacados; neto y cobertura en verde, o en rojo si son negativos o hay déficit. El mes en curso lleva la marca `Actual`.
- **Distribución de mi gasto (D-045):** barra de 10px por moneda, con separación de 2px y leyenda con nombre y porcentaje. Ocho colores (`--series-0` a `--series-7`) según la posición en la tabla; desde el noveno servicio, gris.
- **Tabla de Servicios:** punto por fila con el mismo color que en la distribución, personas en una etiqueta y "Mi parte" destacada.
- **Acciones de fila:** botones con ícono, nombre accesible y ayuda al pasar el mouse.
- **Dividir gastos (D-046):** formulario y participantes a la izquierda (7/12); totales, posición neta y transferencias a la derecha (5/12). Cuota en verde lima, saldos en verde o rojo con texto, flechas y **Copiar WhatsApp** en cian. Una sola columna hasta 1120px. La edición usa el mismo formulario y resalta la fila.
- **Tema claro:** misma composición, con verdes y cianes más oscuros para mantener el contraste.

### 9.5 Funcionalidades futuras deshabilitadas

- **Dividir gastos** ya no es una funcionalidad futura: rige D-046 y la sección 9.4. Las menciones de este documento a su exclusión describen la fase 7.
- No representar dominios ni flujos de datos inexistentes.
- Otras ampliaciones futuras (cartera/cotizaciones, gráficos con datos reales, WhatsApp, integración avanzada OpenCode, etc.) permanecen en backlog salvo aprobación y especificación.

### 9.6 Acción OpenCode (retirada)

El botón **Abrir terminal** se retiró (D-060). El encabezado muestra solo la ruta, la fecha y los controles de ventana.

---

## 10. Iconografía

- Estilo lineal, trazo aproximado de 1.5–2px.
- Tamaño: 18–20px en navegación y 16–18px en botones.
- Color por defecto: texto secundario; activo: texto principal o púrpura.
- Usar una familia consistente (Lucide o equivalente).
- Los iconos acompañan etiquetas comprensibles; no reemplazan texto en acciones importantes.
- **Ícono de la aplicación (D-047):** W geométrica clara (`#f0f1f2`) con dos luces verde lima (`#c4ff44`) sobre un cuadrado redondeado oscuro (`#121316`). Es igual en ambos temas. Original: `src/assets/wall-et-icon.svg`; los tamaños de `src-tauri/icons/` se generan desde ese archivo con `tauri icon`.
- **Sonidos (D-048):** interruptor con ícono de parlante sobre el del tema, con su mismo aspecto.

---

## 11. Movimiento y estados

- Hover y pressed: 120–180ms, `ease-out`.
- Apertura de diálogos: 180–220ms, fade y escala sutil.
- Cambios de selección: transición breve de color y fondo.
- Evitar animaciones de entrada escalonadas o efectos que retrasen la interacción con tablas.
- Respetar `prefers-reduced-motion`.

El movimiento es decorativo y no debe cambiar reglas ni resultados de negocio.

---

## 12. Accesibilidad y rendimiento

- Contraste mínimo objetivo de 4.5:1 para texto normal.
- Foco visible en todos los controles interactivos.
- No depender solo del color para comunicar estados.
- Etiquetas asociadas a sus campos.
- Tablas con encabezados semánticos.
- Soporte de navegación por teclado.
- Respetar preferencias de movimiento reducido.
- Reducir o desactivar blur en equipos donde afecte el rendimiento.
- Verificar ambos temas en tablas, formularios, diálogos, estados vacíos y mensajes de validación.

---

## 13. Tokens CSS de referencia

Los tokens se pueden adaptar a la estrategia de estilos elegida por el proyecto. Los nombres son orientativos; la implementación debe centralizarlos y evitar hardcodes.

```css
:root {
  --font-ui: "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace;

  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-pill: 999px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
}

[data-theme="dark"] {
  color-scheme: dark;
  --canvas: #070708;
  --surface-panel: #0D0E11;
  --surface-card: #121316;
  --border-tech: #232426;
  --text-primary: #F0F1F2;
  --text-muted: #9A9DA3;
  --text-subtle: #5A5D64;
  --signal-stream: #38BDF8;
  --telemetry-teal: #2DD4BF;
  --core-action: #6366F1;
  --accent-lime: #C4FF44;
  --status-optimal: #10B981;
  --status-warning: #F59E0B;
  --status-critical: #EF4444;
}

[data-theme="light"] {
  color-scheme: light;
  --canvas: #F3F5F7;
  --surface-panel: #FFFFFF;
  --surface-card: #FBFCFD;
  --border-tech: #D6DBE1;
  --text-primary: #161A1F;
  --text-muted: #4F5965;
  --text-subtle: #667180;
  --signal-stream: #0A84B8;
  --telemetry-teal: #0F766E;
  --core-action: #4F46E5;
  --accent-lime: #4D7C0F;
  --status-optimal: #15803D;
  --status-warning: #B45309;
  --status-critical: #B91C1C;
}
```

---

## 14. Reglas rápidas

**Hacer**
- Mantener coherencia entre tema claro y oscuro, con tema oscuro predeterminado.
- Dar prioridad a la lectura y comparación de tablas en los módulos funcionales.
- Usar tokens Romer compartidos para foco, selección y acciones principales.
- Mantener importes alineados y con cifras tabulares.
- Usar superficies sólidas/bordes estructurales con fallback simple.
- Mostrar funcionalidades futuras solo como deshabilitadas, sin acciones ficticias.

**Evitar**
- Convertir Inicio en dashboard financiero o agregar KPIs/gráficos/actividad reciente inventados.
- Implementar Dividir gastos en fase 7 o simular su dominio/UI funcional.
- Agregar botones o controles cuya funcionalidad no esté definida.
- Mostrar servicios congelados como activos o sumarlos a los totales.
- Introducir cotizaciones, conversión de moneda, integración IA o funcionalidades de fase 8 en fase 7.
- Sacrificar contraste por transparencias, blur o efectos decorativos.

---

## 15. Checklist visual

- [ ] Tema oscuro predeterminado, tema claro alternativo, persistencia y aplicación temprana documentadas para implementación posterior.
- [ ] Navegación funcional limitada a Inicio, Suscripciones y servicios y Cauciones bursátiles.
- [ ] Inicio presentado como landing minimalista, sin dashboard financiero.
- [ ] Funcionalidades futuras visibles solo como deshabilitadas y sin acciones ficticias; Dividir gastos fuera de fase 7.
- [ ] Tablas legibles y adaptables al ancho de la ventana.
- [ ] Formularios con etiquetas, foco y validación visual.
- [ ] Totales de servicios claramente diferenciados.
- [ ] Contraste, teclado y movimiento reducido verificados.
- [ ] Ningún elemento visual interpretado como requisito funcional nuevo.

---

## 16. Referencias de Stitch y trazabilidad visual

- **Principal (`Design/DarkMode.zip`)**: `stitch_website_importer/wall_et_romer_technical_suite/DESIGN.md` (tokens/identidad canónica). Pantallas canónicas: `resumen_general_wall_et/` para composición de Inicio/landing (no dashboard), `suscripciones_y_servicios_wall_et/`, `cauciones_burs_tiles_wall_et/`. `dividir_gastos_wall_et/` es referencia visual de backlog/futuro deshabilitado.
- **Secundario (`Design/Code.zip`)**: `stitch_website_importer/design.md`, `code_1.html` (Resumen/Inicio), `code.html` (Suscripciones y servicios), `code_2.html` (Cauciones bursátiles), `code_3.html` (Dividir gastos, backlog). Se usa para apoyo puntual.
- **Variantes sidebar extendida**: referencia de layout alternativo; no agregan funcionalidades ni destinos.
- **Inconsistencias detectadas**: Resumen en Stitch incluye métricas/gráficos tipo dashboard; en fase 7 debe reducirse a landing minimalista. Nomenclatura mixta entre exportaciones; se normaliza a Inicio, Suscripciones y servicios, Cauciones bursátiles. Dividir gastos contiene UI de dominio inexistente; queda deshabilitado/backlog. Posibles controles/íconos decorativos sin requisito deben ignorarse.
- **Concepto inicial**: `Concepto inicial - App de Finanzas.md` no está disponible localmente en el workspace; se usa la descripción funcional aprobada por el usuario y se documenta la limitación.
