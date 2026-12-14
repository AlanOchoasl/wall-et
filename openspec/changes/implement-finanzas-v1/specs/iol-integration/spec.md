## ADDED Requirements

Conexión de solo lectura con InvertirOnline (D-055).

### Requirement: Conexión de solo lectura

El sistema SHALL conectarse a InvertirOnline solo desde el backend y solo para leer el saldo y las tasas de caución. El sistema MUST NOT contener código que envíe órdenes, coloque cauciones, opere fondos o mueva dinero. La ventana MUST NOT poder conectarse a internet.

#### Scenario: Ruta no permitida

- **WHEN** el backend intenta leer una ruta fuera de la lista permitida
- **THEN** la petición se rechaza sin conectarse

### Requirement: Credenciales protegidas

El sistema MUST NOT guardar la contraseña salvo que el usuario elija recordarla, y en ese caso SHALL usar el Administrador de credenciales de Windows. Los tokens SHALL vivir solo en memoria. Ningún error ni registro MUST mostrar credenciales ni tokens.

#### Scenario: Contraseña rechazada

- **WHEN** IOL rechaza el usuario o la contraseña
- **THEN** el sistema muestra el error en la contraseña, la vacía y no guarda nada

#### Scenario: Desconectar

- **WHEN** el usuario elige Desconectar
- **THEN** se cierra la sesión y se borran las credenciales guardadas

### Requirement: Saldo y tasas de mercado

El sistema SHALL mostrar en Inicio el saldo disponible hoy en pesos y dólares y, en el formulario de cauciones, la TNA de mercado de los plazos más cortos, que completa TNA y plazo al elegirla.

#### Scenario: Elegir una tasa

- **WHEN** el usuario toca la tasa de 31,50 % a 1 día
- **THEN** el formulario queda con TNA 31,50 y plazo 1

### Requirement: Repositorio sin secretos

El sistema SHALL impedir commits con tokens, contraseñas, bases de datos, claves o archivos de entorno.

#### Scenario: Commit con un token

- **WHEN** un archivo preparado para el commit contiene un token
- **THEN** el commit se frena e indica el archivo sin mostrar el valor

### Requirement: Datos de IOL identificados

El sistema SHALL marcar con la etiqueta IOL todo dato que venga de InvertirOnline, y MUST NOT sumar las operaciones de IOL a las cauciones cargadas por el usuario.

#### Scenario: Operaciones de caución del mes

- **WHEN** el usuario abre Cauciones con IOL conectado
- **THEN** ve sus colocaciones y liquidaciones del mes con monto neto, comisión, IVA, otros gastos y estado, marcadas como dato de IOL

### Requirement: Aviso de tasa

El sistema SHALL permitir fijar una TNA mínima de colocador en pesos y, mientras la app está abierta, revisar las tasas cada minuto y avisar con una notificación de Windows cuando un plazo la alcance, una sola vez hasta que la tasa baje y vuelva a subir.

#### Scenario: La tasa alcanza el aviso

- **WHEN** la TNA de colocador a 1 día pasa de 35,49 % a 35,50 % con un aviso de 35,50 %
- **THEN** se muestra una notificación y la tasa queda resaltada, y no se repite en la revisión siguiente

### Requirement: Cartera de IOL

El sistema SHALL mostrar en una sección propia las posiciones de la cuenta de IOL valuadas en pesos o en dólar MEP según la valuación que calcula IOL, sin convertir monedas por su cuenta.

#### Scenario: Ver la cartera en dólar MEP

- **WHEN** el usuario elige Dólar MEP en Cartera InvertirOnline
- **THEN** el valor total y las ganancias se muestran en dólares según IOL, junto con la cotización MEP del día que informa IOL

### Requirement: Cauciones reales desde IOL

El sistema SHALL armar cada caución colocada en IOL con su colocación y su liquidación, deducir capital, plazo, TNA, interés bruto y costos reales con aritmética exacta, y ofrecer cargarla en el formulario de caución para que el usuario la revise antes de guardar.

#### Scenario: Cargar una caución real

- **WHEN** IOL informa una colocación de $2.500.000 el 09/12 y una liquidación de $2.549.315,07 el 08/01 con comisión $3.698,63, IVA $776,71 y otros $453,75
- **THEN** se muestra una caución a 30 días con TNA 24,00 % y costos reales de $4.929,09, y "Cargar en diciembre" abre el formulario con esos valores sin guardar nada

### Requirement: Cartera por instrumento

El sistema SHALL agrupar las posiciones de la cartera de IOL por tipo de instrumento, mostrar su distribución en un gráfico de anillo con leyenda y colorear cada ganancia en verde y cada pérdida en rojo según el signo del importe.

#### Scenario: Ver la distribución de la cartera

- **WHEN** IOL informa una caución con peso 82,27 %, tres CEDEARs con 4,26 %, 1,82 % y 4,04 % y un bono con 7,61 %
- **THEN** el anillo y la tabla muestran Cauciones 82,27 %, CEDEARs 10,12 % y Bonos 7,61 %, y la pérdida del CEDEAR con -6.815,45 se ve en rojo
