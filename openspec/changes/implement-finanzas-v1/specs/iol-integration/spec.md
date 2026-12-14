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
