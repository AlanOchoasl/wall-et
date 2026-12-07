## Purpose

Define las reglas transversales de cálculo que garantizan que todos los resultados financieros se obtengan de una única fuente, se recalculen de forma determinista y nunca se editen directamente.

## ADDED Requirements

### Requirement: Centralizar los cálculos en una única fuente

Todo resultado financiero SHALL obtenerse de una única implementación autoritativa de las reglas de negocio. La interfaz MUST NOT calcular por su cuenta la parte del usuario, los totales, los gastos del mes, el rendimiento bruto, el rendimiento neto ni la cobertura; MUST limitarse a mostrar los valores recibidos. Cualquier operación externa futura MUST utilizar la misma implementación.

#### Scenario: La interfaz muestra valores calculados

- **WHEN** la interfaz necesita mostrar la parte del usuario de un servicio
- **THEN** muestra el valor provisto por la capa de cálculo y no lo recalcula a partir de los campos de la tabla

#### Scenario: Consistencia entre consumidores

- **WHEN** dos consumidores distintos consultan la misma operación sobre los mismos datos
- **THEN** ambos obtienen el mismo resultado

#### Scenario: Cambio de regla en un solo lugar

- **WHEN** se modifica una regla de cálculo aprobada
- **THEN** el cambio se aplica en un único punto y todos los resultados afectados se actualizan de forma consistente

### Requirement: Impedir la edición directa de resultados

El sistema SHALL tratar como derivados todos los valores calculados: parte del usuario, costo total de servicios activos, gasto personal, gastos del mes, rendimiento bruto, rendimiento neto y cobertura. Un resultado derivado MUST NOT persistirse como valor editable ni aceptar modificaciones directas; para cambiarlo MUST modificarse su dato de origen y recalcular.

#### Scenario: Resultado derivado no editable

- **WHEN** el usuario intenta escribir directamente sobre un resultado derivado
- **THEN** el sistema rechaza el cambio y mantiene el valor calculado

#### Scenario: Cambio mediante datos de origen

- **WHEN** el usuario necesita un resultado distinto
- **THEN** modifica el dato de origen correspondiente y el sistema recalcula el resultado

### Requirement: Recalcular de forma determinista

El sistema SHALL producir el mismo resultado para los mismos datos de origen y las mismas reglas aprobadas. El recálculo MUST ejecutarse ante cualquier cambio de datos de origen y MUST NOT depender del orden de visualización ni del estado de la interfaz.

#### Scenario: Determinismo

- **WHEN** se calcula dos veces un resultado con los mismos datos de origen y reglas
- **THEN** se obtiene exactamente el mismo valor

#### Scenario: Recálculo tras cada cambio

- **WHEN** cambia un dato de origen que alimenta un resultado derivado
- **THEN** el resultado derivado se recalcula antes de mostrarse

### Requirement: Comparar únicamente importes de la misma moneda

El sistema SHALL comparar y sumar importes solo cuando estén expresados en la misma moneda. En la primera versión los importes pueden estar en ARS o USD. El sistema MUST NOT convertir monedas, sumar importes de monedas distintas ni comparar una inversión con gastos de otra moneda; los totales MUST calcularse por moneda. Para el ejercicio anual de Cauciones, cualquier agrupación por mes con múltiples inversiones MUST reutilizar estos mismos cálculos por inversión/moneda sin introducir totales, promedios ni agregados nuevos no aprobados.

#### Scenario: Agrupación mensual en tabla anual

- **WHEN** un mes contiene múltiples inversiones en la misma moneda
- **THEN** la lógica financiera existente se reutiliza por inversión, no se imponen unicidad ni agregaciones nuevas no aprobadas, y no se persisten valores derivados

#### Scenario: Suma de totales por moneda

- **WHEN** el sistema suma los costos de servicios activos
- **THEN** suma únicamente importes de la misma moneda y expresa cada total en esa moneda

#### Scenario: Comparación de cobertura

- **WHEN** el sistema compara el rendimiento neto con los gastos del mes
- **THEN** usa los totales de gastos de la moneda de la inversión y verifica que no existan gastos no nulos en otras monedas antes de emitir un resultado de cobertura

#### Scenario: Intento de comparar monedas distintas

- **WHEN** el dominio recibe un rendimiento neto cuya moneda no coincide con la moneda de los gastos compatibles de la inversión
- **THEN** rechaza la comparación con un error de moneda y no emite un resultado de cobertura

### Requirement: Representar importes monetarios con precisión exacta

El sistema SHALL almacenar y operar los importes monetarios sin pérdida de precisión por punto flotante binario. Los importes de origen MUST conservarse exactamente como fueron ingresados, con hasta dos decimales para ARS y USD. Durante la fase 3, la precisión interna MUST conservar las fracciones exactas sin redondeo anticipado y la persistencia MUST NOT almacenar importes derivados redondeados. La presentación se rige por D-028: dos decimales, redondeados al centavo más cercano con los medios hacia arriba, sin afectar los cálculos.

#### Scenario: Conservación exacta de un importe

- **WHEN** el usuario ingresa 10000,10
- **THEN** el sistema conserva y muestra 10000,10 sin variación

#### Scenario: División con resultado no entero

- **WHEN** el usuario divide un costo total de 8556,13 entre 4 personas
- **THEN** el sistema muestra 2139,03, redondeado al centavo más cercano según D-028, y conserva la fracción exacta para los cálculos

#### Scenario: Operaciones sucesivas

- **WHEN** el sistema realiza varias operaciones sobre importes en ARS o USD sin mezclar monedas
- **THEN** no acumula errores de representación binaria

### Requirement: Definir la fórmula de rendimiento de cauciones

El sistema SHALL calcular el rendimiento bruto como interés simple con base 365: `capital × TNA × días / 365` (D-042). MUST presentar un único resultado.

#### Scenario: Caso de referencia del interés

- **WHEN** una caución tiene capital ARS 2500000,00, TNA 24,50 y plazo de 34 días
- **THEN** el rendimiento bruto mostrado es 57054,79

### Requirement: Administrar las tarifas de cauciones

El sistema SHALL guardar por moneda la comisión anual, los derechos cada 90 días y el IVA, como porcentajes de 0 a 100 con hasta cuatro decimales. El usuario MUST poder editarlos sin modificar la fórmula. Cada caución MUST conservar las tarifas con las que se creó.

#### Scenario: Cambio de tarifas

- **WHEN** el usuario guarda una comisión distinta
- **THEN** las cauciones nuevas usan la nueva y las existentes no cambian

#### Scenario: Edición de una caución anterior al cambio

- **WHEN** el usuario modifica el capital, la TNA o el plazo de una caución creada con otras tarifas
- **THEN** los costos se recalculan con las tarifas originales de esa caución

#### Scenario: Tarifas iniciales de USD

- **WHEN** el usuario abre las tarifas de USD sin haberlas guardado nunca
- **THEN** se muestran como sin verificar

### Requirement: Calcular los costos de la caución

El sistema SHALL calcular la comisión sobre el capital (`× días / 365`), los derechos sobre el capital más el interés (`× días / 90`) y el IVA sobre ambos, y restar el total del rendimiento bruto. La suma MUST ser exacta y redondearse solo al mostrarse (D-028). Si el usuario carga el costo real, MUST usarse ese importe en lugar del calculado.

#### Scenario: Caso de referencia de los costos

- **WHEN** una caución de ARS 2500000,00 al 24,50 por 34 días usa las tarifas iniciales de ARS
- **THEN** los costos son 5598,04, el rendimiento neto 51456,75, el total a recibir 2551456,75 y la TNA neta 22,10

#### Scenario: Costo cargado a mano

- **WHEN** el usuario carga un costo real de 5598,05
- **THEN** el rendimiento neto resta ese importe y la caución se marca como ajustada

### Requirement: Mostrar un único resultado

El sistema SHALL mostrar un solo valor para costos, rendimiento bruto, rendimiento neto y cobertura, sin rutas definitiva y provisional ni sufijos de estado.

#### Scenario: Tabla de cauciones

- **WHEN** la tabla muestra una caución
- **THEN** cada columna calculada contiene un único resultado
