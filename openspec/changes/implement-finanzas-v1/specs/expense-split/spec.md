## Purpose

Calculadora para dividir gastos en pesos entre personas, independiente de servicios e inversiones (D-046).

## ADDED Requirements

### Requirement: Dividir pagos en partes iguales

El sistema SHALL dividir el total de los pagos en partes iguales entre hasta 20 personas. MUST sumar los pagos con el mismo nombre sin distinguir mayúsculas, y MUST incluir a quienes pagaron cero. Los saldos MUST sumar cero: los centavos sobrantes se asignan a los primeros de la lista. El cálculo MUST realizarse en el backend.

#### Scenario: Centavos sobrantes

- **WHEN** se dividen 100,00 pesos entre tres personas
- **THEN** a la primera le corresponden 33,34 y a las otras dos 33,33

#### Scenario: Pago repetido

- **WHEN** se agrega un pago de una persona ya registrada
- **THEN** el monto se suma en la misma fila y se juntan los conceptos

#### Scenario: Monto inválido

- **WHEN** el monto es negativo o no es un importe válido
- **THEN** el sistema informa el error, conserva lo escrito y no cambia la división

### Requirement: Calcular el mínimo de transferencias

El sistema SHALL mostrar la menor cantidad de transferencias que deja todos los saldos en cero.

#### Scenario: El pago del mayor deudor al mayor acreedor no es óptimo

- **WHEN** los saldos son 500, 400, 300, -700 y -500
- **THEN** el sistema propone tres transferencias

### Requirement: No guardar la división

El sistema MUST NOT persistir la división ni usarla en servicios o inversiones. SHALL conservarla al cambiar de sección mientras la aplicación esté abierta. Vaciarla MUST requerir confirmación.

#### Scenario: Cambio de sección

- **WHEN** el usuario va a otra sección y vuelve
- **THEN** la división sigue cargada

### Requirement: Copiar el resumen

El sistema SHALL copiar al portapapeles un resumen con total, cuota, pagos y transferencias. MUST NOT enviarlo a ningún servicio.

#### Scenario: Resumen copiado

- **WHEN** el usuario presiona Copiar WhatsApp
- **THEN** el texto queda en el portapapeles y la interfaz lo informa
