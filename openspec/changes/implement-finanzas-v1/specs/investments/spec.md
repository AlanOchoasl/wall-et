## Purpose

Permite registrar inversiones en cauciones asociadas a un mes, capturar sus datos de origen, derivar rendimiento y cobertura a partir de las reglas financieras aprobadas y alimentar los gastos del mes desde los servicios activos.

## ADDED Requirements

### Requirement: Registrar una inversión asociada a un mes

El sistema SHALL permitir crear una inversión indicando mes, moneda ARS o USD seleccionable explícitamente, capital invertido, TNA y plazo en días. Los costos se calculan con las tarifas vigentes o, si el usuario lo elige, se cargan a mano (D-042). Antes de guardar, el formulario MUST mostrar el desglose calculado por el backend sin persistir nada. La moneda predeterminada MUST ser ARS y MUST persistirse en cada inversión. No se realizan conversiones entre monedas. Todos los campos numéricos de entrada MUST comenzar en cero al abrir un formulario de alta. La inversión MUST quedar asociada al mes indicado.

En Cauciones bursátiles, el alta se inicia desde una fila/período mensual del ejercicio anual seleccionado. El sistema MUST recibir el mes desde esa fila o período y MUST NOT requerir que el usuario lo ingrese manualmente. El mes enviado por UI/contrato MUST validarse en backend/dominio/persistencia y solo se acepta si es un mes `YYYY-MM` válido. El contrato de alta no incluye un período adicional: `month` es el período de la operación y su correspondencia con la fila la garantiza la UI al fijarlo como solo lectura. El alta MUST estar disponible en todos los meses, incluidos los que ya tienen cauciones.

#### Scenario: Alta exitosa

- **WHEN** el usuario inicia un alta desde la fila de 2026-03, ingresa capital 1000000,00, TNA 30, plazo 30 días y guarda
- **THEN** el sistema crea la inversión asociada a 2026-03 con sus datos de origen

#### Scenario: Formulario de alta con valores iniciales en cero

- **WHEN** el usuario abre el formulario de alta de una inversión
- **THEN** los campos capital, TNA y plazo muestran 0 como valor inicial

#### Scenario: Moneda predeterminada

- **WHEN** el usuario abre el formulario de alta sin cambiar el selector de moneda
- **THEN** el selector muestra ARS y la inversión queda registrada en ARS

#### Scenario: Alta en dólares

- **WHEN** el usuario selecciona USD e ingresa los datos en dólares y guarda
- **THEN** la inversión queda registrada en USD, se muestra con ese código de moneda y no se convierte su importe

#### Scenario: Mes provisto por la fila o período

- **WHEN** el usuario inicia un alta desde una fila mensual
- **THEN** el formulario usa el mes de esa fila, no exige ingreso manual del mes y el sistema persiste la inversión en ese mes

#### Scenario: Mes inválido

- **WHEN** el contrato de alta recibe un mes vacío, con formato inválido o fuera de rango
- **THEN** el sistema rechaza la operación, no persiste cambios e informa el error de validación del campo `month`

### Requirement: Editar datos de origen de una inversión

El sistema SHALL permitir modificar capital, TNA, plazo y costo cargado a mano de una inversión existente. El mes/período de la inversión MUST quedar fijado al crearse y MUST NOT modificarse en edición. Política A (D-037): cualquier solicitud de actualización que incluya el campo `month` MUST rechazarse explícitamente, incluso cuando el valor enviado coincida con el mes original. La interfaz de edición MUST NOT exponer el campo `month`, el contrato de actualización MUST omitirlo y ninguna capa MUST aplicarlo ni persistirlo. Esta restricción MUST aplicarse en UI, contrato, backend, dominio y persistencia. Los valores derivados (rendimiento bruto, gastos del mes, rendimiento neto y cobertura) MUST NOT ser editables y MUST recalcularse al cambiar cualquier dato de origen.

#### Scenario: Edición del capital

- **WHEN** el usuario modifica el capital de una inversión
- **THEN** el sistema guarda el nuevo capital, conserva el mes original y recalcula los resultados derivados

#### Scenario: Intento de editar el mes

- **WHEN** el usuario o un contrato intenta modificar el mes de una inversión existente
- **THEN** el sistema rechaza la operación, conserva la inversión sin cambios y no persiste un mes distinto

#### Scenario: Intento de reenviar el mismo mes

- **WHEN** una solicitud de actualización incluye `month` con el mismo valor que el mes original de la inversión
- **THEN** el sistema rechaza la operación explícitamente por D-037, conserva la inversión sin cambios y no aplica ni persiste el campo `month`

#### Scenario: Solicitud de actualización con mes nulo

- **WHEN** una solicitud de actualización incluye `month` con valor `null`
- **THEN** el sistema la rechaza igual que cualquier otra solicitud que incluya `month`

#### Scenario: Intento de editar un resultado

- **WHEN** el usuario intenta modificar directamente el rendimiento bruto, los gastos del mes, el rendimiento neto o la cobertura
- **THEN** el sistema no acepta el cambio y mantiene el valor derivado

#### Scenario: Edición con datos inválidos

- **WHEN** el usuario intenta guardar una edición con un importe negativo o un plazo no entero
- **THEN** el sistema rechaza la operación, conserva los datos previos y muestra el error correspondiente

### Requirement: Calcular los gastos del mes desde los servicios activos

El sistema SHALL calcular los gastos del mes de cada inversión como la suma de las partes del usuario correspondientes a los servicios activos. Los gastos del mes MUST NOT ser editables y MUST recalcularse cuando se crea, edita, elimina, congela o reactiva un servicio. En la primera versión los gastos del mes MUST incluir únicamente servicios.

#### Scenario: Gastos del mes con servicios activos

- **WHEN** existen servicios activos con partes del usuario de 2500,00 y 3000,00
- **THEN** la inversión muestra gastos del mes igual a 5500,00

#### Scenario: Gastos del mes sin servicios activos

- **WHEN** no existen servicios activos
- **THEN** la inversión muestra gastos del mes igual a 0,00

#### Scenario: Actualización tras congelar un servicio

- **WHEN** el usuario congela un servicio cuya parte es 2500,00
- **THEN** los gastos del mes de las inversiones disminuyen en 2500,00

### Requirement: Derivar el rendimiento bruto

El sistema SHALL calcular el rendimiento bruto a partir del capital invertido, la TNA y el plazo en días, con la fórmula de D-042.

#### Scenario: Recalcular el rendimiento bruto

- **WHEN** el usuario modifica el capital, la TNA o el plazo
- **THEN** el sistema recalcula el rendimiento bruto

### Requirement: Derivar el rendimiento neto

El sistema SHALL calcular el rendimiento neto restando los costos al rendimiento bruto, según D-042. Un costo cargado a mano MUST conservarse como dato de origen y la inversión MUST mostrarse como ajustada.

#### Scenario: Costos calculados

- **WHEN** el usuario guarda una inversión sin cargar el costo a mano
- **THEN** los costos se calculan con las tarifas vigentes, que quedan guardadas en la inversión

#### Scenario: Conservación del costo cargado

- **WHEN** el usuario carga un costo real de 500,00 y guarda la inversión
- **THEN** el sistema conserva 500,00 como dato de origen y lo muestra como ajustado

#### Scenario: Inversión anterior a los costos automáticos

- **WHEN** existe una inversión con impuestos cargados antes de D-042
- **THEN** conserva ese importe sin cambios

### Requirement: Evaluar la cobertura del mes

El sistema SHALL evaluar la cobertura usando los totales de servicios activos separados por moneda y el rendimiento neto de la inversión, sin convertir importes. Cuando no existan gastos activos en ninguna moneda, MUST mostrar "Gastos en cero" y MUST NOT emitir veredicto. Cuando existan gastos no nulos en otra moneda o en ambas monedas, MUST mostrar "Monedas incompatibles" y MUST NOT calcular un déficit, convertir importes ni comparar parcialmente los gastos. Cuando solo existan gastos en la moneda de la inversión, si el rendimiento neto es mayor o igual que los gastos MUST mostrar "Cubierto"; si es menor, MUST mostrar "Déficit de: [importe faltante]" con código de moneda e importe presentado según D-028.

#### Scenario: Cobertura suficiente

- **WHEN** el rendimiento neto disponible es ARS 8000,00 y los gastos del mes son ARS 5500,00
- **THEN** el sistema muestra "Cubierto"

#### Scenario: Cobertura insuficiente

- **WHEN** el rendimiento neto disponible es ARS 4000,00 y los gastos del mes son ARS 5500,00
- **THEN** el sistema muestra "Déficit de: ARS 1500,00"

#### Scenario: Cobertura insuficiente con importe fraccionario

- **WHEN** los gastos del mes son ARS 100,00 compartidos entre tres personas y el rendimiento neto disponible es ARS 0,00
- **THEN** el sistema muestra "Déficit de: ARS 33,33"

#### Scenario: Cobertura con monedas incompatibles

- **WHEN** la inversión está en USD y existen gastos del mes en ARS
- **THEN** el sistema muestra "Monedas incompatibles", no emite veredicto y no calcula un déficit

#### Scenario: Cobertura con gastos en cero

- **WHEN** no existen gastos activos en ninguna moneda
- **THEN** el sistema muestra "Gastos en cero"

### Requirement: Recalcular al cambiar datos de servicios o inversiones

El sistema SHALL recalcular los resultados derivados de una inversión cuando cambien sus datos de origen o los datos que alimentan los gastos del mes. Los resultados mostrados MUST corresponder siempre al estado actual de los datos de origen.

#### Scenario: Cambio en una inversión

- **WHEN** el usuario modifica la TNA de una inversión
- **THEN** los resultados derivados de esa inversión se recalculan y se muestran actualizados

#### Scenario: Cambio en un servicio

- **WHEN** el usuario modifica el costo total de un servicio activo
- **THEN** los gastos del mes y la cobertura de las inversiones se recalculan con el nuevo valor

### Requirement: Consultar el resumen mensual

El sistema SHALL permitir consultar un mes con identificador `YYYY-MM` y devolver una respuesta de solo lectura que contenga el mes validado, los totales de servicios activos separados por moneda, el gasto personal separado por moneda y todas las inversiones registradas en ese mes con sus datos originales y resultados derivados. Los totales de servicios MUST obtenerse una sola vez por consulta y MUST reutilizarse para derivar cada inversión usando su propia moneda. Las inversiones MUST devolverse individualmente, sin agregarse ni imponerse unicidad por mes. El sistema MUST NOT convertir ni sumar importes de monedas distintas, MUST NOT redondear las fracciones usadas en los cálculos y MUST NOT persistir resultados derivados.
El resumen MUST usar los servicios activos actuales y MUST NOT presentarse como una fotografía histórica del mes consultado. Los estados y motivos de los cálculos MUST conservarse sin que la interfaz decida su validez.

#### Scenario: Resumen con servicios e inversión

- **WHEN** se consulta un mes con servicios activos en ARS y USD y una inversión en ARS
- **THEN** el sistema devuelve los totales y gastos personales separados por moneda y la inversión con gastos, rendimientos, cobertura y estados derivados con los servicios activos actuales

#### Scenario: Múltiples inversiones en el mismo mes

- **WHEN** existen dos inversiones registradas en el mes consultado
- **THEN** el sistema devuelve ambas individualmente, sin agregarlas ni rechazarlas por duplicado

#### Scenario: Resumen sin inversiones

- **WHEN** se consulta un mes sin inversiones registradas
- **THEN** el sistema devuelve una colección vacía de inversiones y los totales de servicios activos vigentes

#### Scenario: Resumen sin servicios activos

- **WHEN** se consulta un mes sin servicios activos
- **THEN** el sistema devuelve totales y gastos personales en cero por moneda y calcula las inversiones según las reglas vigentes para gastos en cero

#### Scenario: Mes inválido en el resumen

- **WHEN** se consulta el resumen con un mes que no respeta `YYYY-MM`
- **THEN** el sistema rechaza la consulta e informa el campo `month`

### Requirement: Validar los datos de una inversión

El sistema SHALL validar los datos antes de persistir cualquier alta o edición. El mes MUST ser obligatorio y respetar el formato año-mes. La moneda MUST ser ARS o USD. El capital y el costo cargado a mano MUST ser importes no negativos de hasta dos decimales en la moneda seleccionada. La TNA MUST ingresarse como texto decimal no negativo de hasta dos decimales y convertirse en basis points según D-023. El plazo MUST ser un entero no negativo expresado en días.

#### Scenario: Capital negativo

- **WHEN** el usuario intenta guardar una inversión con capital -1,00
- **THEN** el sistema rechaza la operación e informa que el capital no puede ser negativo

#### Scenario: Plazo no entero

- **WHEN** el usuario intenta guardar una inversión con plazo 30,5 días
- **THEN** el sistema rechaza la operación e informa que el plazo debe ser un número entero de días

#### Scenario: TNA no numérica

- **WHEN** el usuario intenta guardar una inversión con TNA "treinta"
- **THEN** el sistema rechaza la operación e informa que la TNA debe ser un valor numérico

#### Scenario: Conversión de TNA a basis points

- **WHEN** el usuario ingresa TNA "25,50" y guarda la inversión
- **THEN** el sistema persiste 2550 basis points y muestra el valor como 25,50 %, sin usar punto flotante binario

### Requirement: Presentar la tabla anual de Cauciones bursátiles

En la sección Cauciones bursátiles, el sistema SHALL mostrar una tabla de ejercicio anual enero-diciembre con exactamente 12 filas, una por mes, para el ejercicio seleccionado. Cada fila MUST representar el período mensual y agrupar todas las cauciones pertenecientes a ese mes. El backend MUST permitir múltiples inversiones en el mismo mes, pero la interfaz MUST ofrecer el alta solo en los meses sin inversiones (D-043). La fila mensual MUST permitir consultar, editar y eliminar las operaciones de ese mes; el alta iniciada desde la fila usa el mes de la fila como período fijo. Cualquier actualización que incluya `month` MUST rechazarse explícitamente, incluso si coincide con el original (D-037).

Los campos derivados MUST mostrarse de solo lectura. Los cálculos y agregaciones mensuales MUST reutilizar la lógica financiera existente del dominio/aplicación; la interfaz MUST NOT introducir cálculos financieros nuevos ni persistir valores derivados.

#### Scenario: Tabla anual con 12 filas

- **WHEN** el usuario abre Cauciones bursátiles para un ejercicio
- **THEN** la tabla muestra exactamente 12 filas, una por cada mes de enero a diciembre, en orden cronológico

#### Scenario: Mes con múltiples inversiones

- **WHEN** un mes tiene más de una inversión registrada
- **THEN** la fila mensual agrupa todas las inversiones del mes, permite consultarlas y editarlas individualmente, y no rechaza la operación por duplicado de mes

#### Scenario: Alta solo en meses vacíos

- **WHEN** un mes ya tiene una inversión
- **THEN** su fila ofrece editar y eliminar la inversión y no ofrece agregar otra

#### Scenario: Mes sin información

- **WHEN** un mes del ejercicio no tiene inversiones registradas
- **THEN** la fila mensual se muestra vacía/sin datos operativos, conserva su posición en la tabla y no impide exportar o limpiar el ejercicio

#### Scenario: Resultados derivados en la tabla

- **WHEN** la fila mensual muestra inversiones
- **THEN** los resultados derivados se presentan como solo lectura, con un único valor por columna, sin que la interfaz recalcule reglas financieras

### Requirement: Exportar el resumen anual de Cauciones a PDF

El sistema SHALL permitir exportar a PDF el estado actual de la tabla anual de Cauciones bursátiles en cualquier momento. La exportación MUST funcionar aunque el ejercicio esté incompleto o no tenga inversiones. El PDF MUST contener el encabezado `Wall-et`, el año del ejercicio y doce bloques mensuales en orden cronológico, de enero a diciembre, con meses vacíos representados. El mes MUST identificar cada bloque y MUST NOT ser una columna financiera. Cada bloque MUST contener exactamente estas siete columnas financieras, en orden: capital invertido, TNA, plazo, rendimiento bruto, gastos mensuales, rendimiento neto y cobertura de gastos.

Cuando un mes tenga múltiples cauciones, el PDF MUST representarlas individualmente dentro de ese bloque reutilizando esas mismas siete columnas/campos, sin introducir totales, promedios, agregaciones ni indicadores no definidos. La exportación MUST reutilizar datos y cálculos ya existentes, MUST NOT modificar ni eliminar datos, y MUST permitir generar varios PDF durante el mismo ejercicio. El PDF MUST representar un resumen anual del estado actual, no archivado ni historial interno. La UI MUST NOT calcular valores financieros para el PDF.

#### Scenario: Exportación con ejercicio incompleto

- **WHEN** el usuario exporta un ejercicio con 0, 1, varios o 12 meses con información
- **THEN** el sistema genera un PDF con encabezado `Wall-et`, año del ejercicio, 12 bloques mensuales en orden cronológico, el mes como identificador de bloque y exactamente las columnas `capital invertido, TNA, plazo, rendimiento bruto, gastos mensuales, rendimiento neto, cobertura de gastos`, dejando representados los meses sin datos

#### Scenario: Múltiples cauciones en el mismo mes

- **WHEN** un mes del ejercicio contiene múltiples cauciones
- **THEN** el PDF representa cada caución individualmente dentro de ese bloque con las mismas siete columnas, sin totales, promedios, agregaciones ni indicadores no definidos

#### Scenario: Exportación no destructiva

- **WHEN** el usuario exporta el ejercicio anual una o varias veces
- **THEN** los datos persistidos no cambian, no se eliminan registros y no se crea archivado histórico interno

### Requirement: Resumir el ejercicio en tarjetas

El sistema SHALL mostrar interés neto del mes, TNA ponderada por capital y cobertura mensual, calculados en el backend solo con inversiones en pesos (D-044). MUST usar el mes actual o, si no tiene inversiones, el último mes cargado del ejercicio.

#### Scenario: Mes con gastos comparables

- **WHEN** el mes de referencia tiene inversiones en pesos y solo hay gastos en pesos
- **THEN** la tarjeta de cobertura muestra el neto menos los gastos e indica superávit o déficit

#### Scenario: Sin veredicto de cobertura

- **WHEN** no hay gastos o existen gastos en dólares
- **THEN** la tarjeta de cobertura informa el estado sin mostrar importe

### Requirement: Eliminar una inversión

El sistema SHALL permitir eliminar definitivamente una inversión individual (D-043). MUST pedir confirmación mostrando mes, capital, TNA y plazo, y MUST NOT modificar otras inversiones, servicios ni tarifas.

#### Scenario: Eliminación confirmada

- **WHEN** el usuario confirma la eliminación de la única inversión de un mes
- **THEN** el sistema elimina solo esa inversión y el mes vuelve a mostrarse vacío con la opción de alta

#### Scenario: Eliminación cancelada

- **WHEN** el usuario cancela la confirmación
- **THEN** la inversión se conserva sin cambios

#### Scenario: Inversión inexistente

- **WHEN** se solicita eliminar una inversión que no existe
- **THEN** el sistema informa que no se encontró y no modifica datos

### Requirement: Limpiar la tabla anual del ejercicio seleccionado

El sistema SHALL permitir limpiar manualmente la tabla anual del ejercicio seleccionado. La acción de limpiar MUST estar disponible aunque el ejercicio no tenga inversiones, MUST ser independiente de exportar, MUST solicitar confirmación explícita antes de ejecutarse y, al confirmarse, MUST eliminar de forma definitiva las inversiones pertenecientes al ejercicio seleccionado en una operación transaccional. La limpieza MUST ser idempotente: repetirla no debe fallar y el resultado MUST seguir siendo un ejercicio vacío. El backend MUST devolver la cantidad de inversiones eliminadas; cuando no haya inversiones, la interfaz MUST informar que no había inversiones para eliminar. El sistema MUST NOT realizar limpieza automática al finalizar el año y MUST NOT ofrecer recuperación ni archivado histórico interno en esta versión.

La limpieza MUST limitarse estrictamente al ejercicio seleccionado y no debe afectar inversiones de otros ejercicios.

#### Scenario: Confirmación antes de limpiar

- **WHEN** el usuario solicita limpiar el ejercicio seleccionado
- **THEN** el sistema pide confirmación explícita y no elimina datos si el usuario cancela

#### Scenario: Limpieza definitiva del ejercicio

- **WHEN** el usuario confirma la limpieza del ejercicio seleccionado
- **THEN** el sistema elimina definitivamente las inversiones del ejercicio seleccionado, devuelve la cantidad eliminada y la tabla anual queda sin datos operativos en sus 12 filas

#### Scenario: Limpieza de ejercicio sin inversiones

- **WHEN** el usuario confirma la limpieza de un ejercicio que no contiene inversiones
- **THEN** el sistema completa la operación sin error, informa que no había inversiones para eliminar y deja la tabla con sus 12 meses vacíos

#### Scenario: Limpieza idempotente

- **WHEN** el usuario repite la limpieza del mismo ejercicio
- **THEN** la operación vuelve a completarse sin error, no modifica otros ejercicios y el resultado sigue siendo un ejercicio vacío

#### Scenario: Limpieza acotada al ejercicio

- **WHEN** existen inversiones en otros ejercicios
- **THEN** la limpieza elimina solo las del ejercicio seleccionado y conserva intactas las de los demás ejercicios
