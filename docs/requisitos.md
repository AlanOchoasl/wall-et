# Requisitos — App de Finanzas Personales

**Versión:** 0.2
**Estado:** Base de la primera versión aprobada
**Tipo:** Aplicación personal de escritorio, local y extensible.

## 1. Objetivo

Desarrollar una aplicación de escritorio para administrar gastos recurrentes y visualizar una comparación entre los gastos personales y el rendimiento de inversiones en cauciones.

La primera versión debe proporcionar una base funcional y clara sobre la cual incorporar mejoras gradualmente. No busca resolver desde el inicio todos los escenarios financieros.

## 2. Alcance de la primera versión

- Aplicación personal de escritorio.
- Funcionamiento local.
- Alcance inicial intermedio, priorizando las funciones esenciales.
- Monedas de trabajo: pesos argentinos (ARS) y dólares estadounidenses (USD), sin conversión entre ellas.
- Tema oscuro predeterminado y tema claro alternativo, con preferencia persistida localmente y aplicación antes del primer render; preferencia ausente o inválida resuelve a tema oscuro.
- Navegación de fase 7: pantalla de Inicio (landing minimalista, no dashboard financiero) y dos módulos funcionales: Suscripciones y servicios y Cauciones bursátiles.
- Gestión de servicios mensuales.
- Gestión básica de inversiones en cauciones con datos ingresados manualmente.
- Botón para abrir una terminal externa en el directorio del proyecto y ejecutar OpenCode (fase 8 según alcance vigente).
- Calculadora para dividir gastos entre personas, sin guardar datos (D-046, posterior a la fase 7).
- Diseño preparado para poder ampliar el producto más adelante, sin implementar ahora conversión de monedas ni gestión histórica. D-024 admite ARS y USD desde v1; la conversión sigue fuera de alcance.

## 3. Requisitos funcionales

### RF-01 — Gestión de servicios

La aplicación permitirá administrar gastos recurrentes mediante una tabla.

#### Datos de un servicio

- Nombre del servicio.
- Costo total en ARS o USD, con selector explícito y valor predeterminado ARS.
- Moneda del servicio (ARS o USD).
- Cantidad de personas que comparten el gasto.
- Mi parte (calculada).
- Categoría, día de cobro mensual (1 a 31) y últimos 4 dígitos de la tarjeta, todos opcionales (D-045). No se guarda el número completo de la tarjeta.
- Notas.
- Estado (activo o congelado).

Las tablas de activos y congelados no tienen columnas Moneda ni Estado (D-045).

Todos los servicios de la primera versión serán mensuales. No se incluye una columna de renovación anual; la renovación anual queda registrada como funcionalidad futura.

#### Reglas de cálculo

- La cantidad de personas incluye al usuario.
- La división es siempre en partes iguales.
- Fórmula: `Mi parte = Costo total / Cantidad de personas`, en la moneda del servicio.
- La cantidad de personas debe ser un entero mayor o igual a 1.
- `Mi parte` es un resultado calculado, no un campo editable.
- Para modificar el resultado se cambian el costo total o la cantidad de personas; luego se recalcula automáticamente.

#### Operaciones

- Agregar un servicio.
- Editar sus datos de origen y notas.
- Eliminar un servicio.
- Congelar un servicio sin eliminar sus datos.
- Consultar servicios congelados.
- Reactivar un servicio conservando sus datos anteriores.

Un servicio congelado:
- deja de mostrarse en la tabla de servicios activos;
- deja de participar en los totales;
- conserva sus datos;
- permanece congelado indefinidamente hasta que el usuario decida reactivarlo.

#### Totales

Mostrar por separado:
1. **Costo total de servicios:** suma de los costos completos de los servicios activos.
2. **Mi gasto:** suma de las partes correspondientes al usuario en los servicios activos.

Los importes se expresan en ARS o USD; cada servicio conserva su moneda y los totales se calculan separadamente por moneda.

También se muestran (D-045):
- **Próximo cobro:** día, servicios activos que se cobran y mi parte de cada uno.
- **Distribución de mi gasto:** porcentaje de mi parte que representa cada servicio activo, por moneda.

### RF-02 — Gestión de inversiones

La aplicación permitirá cargar inversiones en cauciones y visualizar un resultado comparativo con los gastos.

Las inversiones se organizan por ejercicio anual (enero-diciembre). Al ingresar a Cauciones bursátiles, el sistema selecciona por defecto el año vigente; el usuario puede cambiar a otros ejercicios. Cada ejercicio conserva sus propias inversiones; cambiar de ejercicio no modifica ni elimina información.

La tabla anual muestra exactamente 12 filas, una por mes, en orden cronológico. Cada fila representa el período mensual y puede agrupar múltiples inversiones/cauciones de ese mes. Las filas sin información se muestran vacías y conservan su posición.

La consulta anual devuelve los doce meses agrupados, incluidos los meses vacíos, y obtiene los servicios activos una sola vez para reutilizar la derivación financiera existente; no realiza doce consultas mensuales independientes ni persiste resultados derivados.

#### Datos de la tabla

- Mes/período del ejercicio (fila mensual fija).
- Capital invertido, con su moneda. No hay columna Moneda (D-043).
- TNA.
- Plazo en días.
- Impuestos (total de costos, calculado o cargado a mano).
- Rendimiento bruto (calculado).
- Gastos del mes.
- Rendimiento neto (calculado).
- Resultado de cobertura (calculado).

#### Ingreso de datos

- Los campos de entrada comienzan en cero.
- El usuario ingresa capital, TNA y plazo; los costos se calculan con las tarifas guardadas (D-042).
- Puede cargar a mano el costo real de una caución, que queda marcada como `(ajustada)`.
- No se precargan tasas ni plazos.
- La moneda se selecciona explícitamente (ARS o USD, con ARS como valor predeterminado); no se convierte automáticamente entre ARS y USD.
- El alta se ofrece solo en los meses sin cauciones (D-043) y se inicia desde la fila del mes correspondiente; el mes queda fijo al período de esa fila y no se ingresa manualmente.
- En edición, el mes/período no es modificable. La restricción aplica en UI, contrato, backend, dominio y persistencia.
- Los resultados calculados no se editan directamente: se modifican los datos de origen.

#### Tarjetas del ejercicio

Sobre la tabla se muestran interés neto del mes, TNA ponderada y cobertura mensual, calculados por el backend solo con cauciones en pesos según D-044.

#### Costos y tarifas

La fórmula, las tarifas iniciales y el caso de referencia están en D-042.

- Antes de guardar, el formulario muestra interés bruto, comisión, derechos, IVA de cada uno, total de costos, interés neto, total a recibir y TNA neta.
- El botón `Tarifas`, en la pantalla de Cauciones y en el formulario de alta, permite editar comisión, derechos e IVA por moneda. Al guardarlas desde el formulario, el desglose se recalcula.
- Las tarifas nuevas rigen solo para las cauciones siguientes; cada caución conserva las suyas.
- Las tarifas de USD se muestran como sin verificar hasta que el usuario las guarde.

#### Exportación PDF

El sistema permite exportar a PDF el estado actual de la tabla anual en cualquier momento, aunque el ejercicio esté incompleto o no tenga inversiones. El PDF contiene el encabezado `Wall-et`, el año del ejercicio y doce bloques mensuales en orden cronológico, de enero a diciembre, con los meses vacíos representados. El mes identifica cada bloque y no es una columna financiera. Cada bloque contiene exactamente estas siete columnas financieras, en orden: capital invertido, TNA, plazo, rendimiento bruto, gastos mensuales, rendimiento neto y cobertura de gastos.

Cuando un mes tiene múltiples cauciones, cada una se presenta individualmente dentro de ese bloque con esas mismas siete columnas, sin totales, promedios, agregaciones ni indicadores no definidos. El PDF reutiliza los datos y resultados derivados existentes; la interfaz no calcula valores para el documento. Exportar no modifica ni elimina datos y puede realizarse varias veces durante el mismo ejercicio. El PDF es un resumen anual del estado actual, no un archivado ni un historial interno.

#### Eliminación de una caución

Cada caución se puede eliminar individualmente. El sistema pide confirmación mostrando mes, capital, TNA y plazo; al confirmar, la elimina definitivamente sin afectar las demás cauciones, los servicios ni las tarifas. Si era la única del mes, el mes queda vacío y vuelve a ofrecer el alta (D-043).

#### Limpieza del ejercicio

El sistema permite limpiar manualmente la tabla del ejercicio seleccionado. Exportar y limpiar son acciones independientes. La limpieza está disponible aunque el ejercicio no tenga inversiones y solicita confirmación explícita; al confirmar, elimina definitivamente las inversiones del ejercicio seleccionado en una operación transaccional, sin recuperación ni archivado histórico. Es idempotente: repetirla no falla y el resultado sigue siendo un ejercicio vacío. El backend devuelve la cantidad eliminada; si no había inversiones, la interfaz informa que no había inversiones para eliminar. No hay limpieza automática al finalizar el año. La limpieza afecta exclusivamente el ejercicio seleccionado.

#### Cobertura

Comparar el rendimiento neto mostrado con los gastos del mes aplicando D-031. La evaluación usa los totales de servicios activos separados por moneda y no convierte importes:
- Si no hay gastos activos en ninguna moneda: `Gastos en cero`.
- Si hay gastos no nulos en otra moneda o en ambas monedas: `Monedas incompatibles`, sin veredicto ni déficit.
- Si solo hay gastos en la moneda de la inversión y el rendimiento alcanza o supera los gastos: `Cubierto`.
- Si no alcanza: `Déficit de: [importe faltante]`, con código de moneda e importe presentado según D-028.

La cobertura usa el rendimiento neto calculado según D-042.

### RF-03 — Relación entre servicios e inversiones

- El gasto personal de servicios activos alimenta inicialmente el dato `Gastos del mes` de las inversiones.
- Los cambios en servicios activos actualizan los totales.
- Los resultados de cobertura se actualizan cuando cambian los gastos o los datos de inversión.
- En esta primera versión, `Gastos del mes` considera los servicios administrados por el módulo Servicios. La incorporación de otras categorías de gastos podrá evaluarse posteriormente.
- La inversión y los gastos comparados deben compartir moneda; no se convierten importes.

#### Resumen mensual

El sistema debe permitir consultar un mes mediante su identificador `YYYY-MM` y devolver, en una sola respuesta de solo lectura:

- el mes solicitado, validado con las reglas existentes;
- los totales de servicios activos y el gasto personal, separados por ARS y USD, calculados con fracciones exactas, presentados según D-028 y excluyendo servicios congelados;
- todas las inversiones registradas en ese mes, individualmente, sin agregarlas ni imponer unicidad por fila mensual; la tabla anual permite múltiples inversiones por mes;
- para cada inversión, sus datos originales, moneda, capital, TNA, plazo, impuestos, gastos del mes, rendimiento bruto, rendimiento neto, costos y cobertura.

Los totales de servicios se obtienen una sola vez por consulta y se reutilizan para derivar todas las inversiones. No se suman importes de monedas distintas, no se realizan conversiones, no se redondean las fracciones usadas en los cálculos y no se persisten resultados derivados.

El resumen utiliza los servicios activos actuales. No constituye una fotografía histórica de los servicios que estaban activos durante el mes consultado; esta limitación debe entenderse así cada vez que se consulte o interprete el resumen. No se implementa historial financiero ni almacenamiento de instantáneas.

La consulta debe funcionar incluso cuando no existan inversiones o servicios activos.

### RF-04 — Apertura de OpenCode

La aplicación incluirá un botón para abrir una terminal externa ubicada en el directorio del proyecto.

Flujo esperado:
1. El usuario presiona el botón.
2. Se abre la terminal del sistema en la carpeta del proyecto.
3. El usuario ejecuta manualmente `opencode`.
4. El usuario interactúa con OpenCode desde esa terminal.

Este botón no representa una integración de chat dentro de la aplicación ni concede por sí mismo acceso estructurado a los datos financieros de la aplicación.

La posibilidad de que OpenCode consulte o modifique servicios e inversiones mediante operaciones controladas queda reservada para una etapa posterior.

### RF-05 — Apariencia y navegación

- Ofrecer tema oscuro predeterminado y tema claro alternativo.
- Permitir solo las opciones claro y oscuro.
- Persistir la preferencia de tema localmente.
- Aplicar el tema antes del primer render, evitando parpadeos.
- Si no existe preferencia o la preferencia es inválida, iniciar con tema oscuro.
- Ofrecer sonidos breves al usar el menú, cambiar de sección y guardar servicios o cauciones, con un interruptor persistido (D-048).
- Adaptar el contenido al ancho de la ventana, integrar los controles de la ventana en la barra superior y alternar la pantalla completa con F11 (D-049).
- Mantener legibilidad de tablas, formularios, totales e indicadores en ambos temas.
- La navegación funcional de fase 7 incluye Inicio, Suscripciones y servicios y Cauciones bursátiles.
- Inicio es una landing minimalista: presenta la aplicación y ofrece accesos a los módulos funcionales; no es dashboard financiero ni incluye indicadores, gráficos, actividad reciente o métricas inventadas/no respaldadas.
- La sección Movimientos registra ingresos y gastos extra con monto, moneda, fecha, categoría, descripción y tarjeta opcionales, y muestra por mes los totales y el resultado del mes en pesos: cauciones + ingresos extra − mi parte de servicios − gastos extra (D-052). Inicio muestra los últimos movimientos del mes actual con filtro por tarjeta. Desde D-054, un movimiento se puede ocultar temporalmente para simular el resultado del mes sin él; no se guarda ni afecta Inicio.
- Desde D-056, el panel de IOL suma comprometido, total y disponible a 24, 48 y 72 horas; la tabla de TNA se actualiza cada minuto; el usuario puede fijar un aviso de TNA mínima con notificación de Windows; Cauciones muestra las operaciones de caución del mes en IOL; y la sección Cartera InvertirOnline muestra las posiciones en pesos o en dólar MEP según la valuación de IOL. Todo dato de IOL lleva la etiqueta IOL.
- Desde D-057, "Tus cauciones en InvertirOnline" arma cada caución colocada en el mes con su liquidación: capital, plazo, TNA deducida del interés real, interés bruto, costos reales e interés neto. El botón "Cargar en (mes)" abre el formulario de caución con esos valores para revisarlos antes de guardar; no se guarda nada automáticamente.
- Desde D-058, Cartera InvertirOnline muestra la ganancia en verde y la pérdida en rojo, un gráfico de anillo con la distribución por tipo de instrumento y la tabla de posiciones dividida por instrumento con el porcentaje de cada grupo.
- Desde D-055, Inicio muestra el saldo disponible hoy de InvertirOnline y el formulario de cauciones ofrece la TNA de mercado por plazo, con una conexión de solo lectura que el usuario activa con su usuario y contraseña de IOL y puede desconectar.
- Inicio muestra debajo las tarjetas de débito del usuario, con los últimos 4 números, red, vencimiento, alias y CBU/CVU copiables (D-051).
- Desde D-050, los accesos de Inicio son tres tarjetas que resumen cada sección con datos reales: mi parte de servicios, el resultado de cauciones del mes de referencia y, desde D-053, el resultado del mes actual de Movimientos en lugar de la división en curso.
- Las funcionalidades futuras pueden tener presencia visual deshabilitada, sin navegación, interacción, operaciones ni acciones ficticias.

### RF-06 — Dividir gastos

Reglas completas en D-046.

- Agregar, editar y eliminar pagos con persona, monto en pesos y concepto opcional; hasta 20 personas.
- Mostrar total, cantidad de personas, cuota, saldo de cada persona y la menor cantidad de transferencias posible.
- Copiar el resumen al portapapeles para pegarlo en un chat.
- Vaciar la división con confirmación.
- No guardar la división ni usarla en Servicios o Cauciones.

## 4. Requisitos no funcionales

- **Localidad:** las funciones principales deben operar localmente, sin depender de conexión permanente a Internet.
- **Persistencia:** conservar los datos entre ejecuciones mediante SQLite.
- **Integridad:** centralizar reglas y cálculos.
- **Mantenibilidad:** separar interfaz, aplicación, dominio y persistencia.
- **Usabilidad:** tablas legibles, edición sencilla y navegación clara.
- **Seguridad:** validar entradas y operaciones locales.
- **Extensibilidad:** permitir incorporar más adelante historial, conversión de monedas e integración avanzada sin imponer complejidad innecesaria a la primera versión.

## 5. Fuera del alcance de la primera versión

- Conversión entre monedas y cotizaciones.
- Historial de precios, tasas, inversiones y resultados por períodos.
- Impuesto a las Ganancias en cauciones.
- Sincronización en la nube.
- Conexión automática con bancos o plataformas financieras.
- Importación automática de movimientos bancarios.
- Editor de fórmulas de estilo Excel.
- División desigual de gastos compartidos.
- Guardar divisiones de gastos o dividirlas en otra moneda (D-046).
- Dashboard financiero, KPIs/gráficos/actividad reciente inventados en Inicio.
- Chat de IA embebido.
- Integración avanzada para que OpenCode modifique datos financieros mediante una API local.
- Aplicación móvil terminada.

## 6. Extensiones futuras contempladas

Aunque no se implementan ahora, el diseño debe evitar bloquear:
1. Conversión entre ARS y USD, cotizaciones y visualización de monedas adicionales.
2. Renovación anual y prorrateo de servicios anuales.
3. Historial de cambios para que actualizar un precio o parámetro no altere la información de períodos anteriores.
4. Impuesto a las Ganancias y conexión con IOL para cauciones.
5. Operaciones controladas para que OpenCode consulte y modifique datos de la aplicación.
6. Incorporación de otros tipos de gastos.
7. Guardado de las divisiones de gastos.
8. Resumen/Inicio ampliado con métricas o gráficos solo cuando estén respaldados por datos reales y requisitos aprobados.
9. Ampliaciones de cauciones (cartera, cotizaciones, gráficos con datos reales) sujetas a nuevas decisiones.
10. Resumen por WhatsApp u otras integraciones externas, sujetas a decisiones de privacidad, confirmación y alcance.

## 7. Cuestiones para definir durante futuras iteraciones

- Fórmula de rendimiento de cauciones, base anual y convención de días.
- Precisión y redondeo de los resultados: definido en D-028.
- Política de confirmación y registro de modificaciones solicitadas por OpenCode.
- Estrategia de copias de seguridad y recuperación de SQLite.
- Alcance de una futura versión móvil.
