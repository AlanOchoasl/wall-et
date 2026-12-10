## ADDED Requirements

Tarjetas de débito del usuario, mostradas en Inicio (D-051).

### Requirement: Registrar tarjetas de débito sin el número completo

El sistema SHALL permitir agregar, editar y eliminar tarjetas de débito con empresa, últimos 4 números, red Visa o Mastercard, vencimiento MM/AA, alias y CBU/CVU opcionales y un color de la paleta. El sistema MUST NOT guardar el número completo ni el código de seguridad. Eliminar una tarjeta MUST pedir confirmación.

#### Scenario: Alta de una tarjeta

- **WHEN** el usuario carga Ualá, 0042, Mastercard y 01/28
- **THEN** la tarjeta aparece en Inicio con el número oculto salvo 0042

#### Scenario: Dato inválido

- **WHEN** el usuario ingresa un vencimiento 13/27 o un CBU de menos de 22 números
- **THEN** el sistema muestra el error en ese campo y no guarda la tarjeta

### Requirement: Copiar alias y CBU/CVU

El sistema SHALL permitir copiar el alias y el CBU/CVU de cada tarjeta con un botón.

#### Scenario: Copia del alias

- **WHEN** el usuario elige copiar el alias
- **THEN** el alias queda en el portapapeles
