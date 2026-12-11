## ADDED Requirements

Ingresos y gastos extra fuera de servicios y cauciones (D-052).

### Requirement: Registrar movimientos

El sistema SHALL permitir agregar, editar y eliminar movimientos con tipo ingreso o gasto, monto positivo en ARS o USD, fecha, categoría y descripción opcionales y una tarjeta de débito opcional. Eliminar un movimiento MUST pedir confirmación.

#### Scenario: Gasto en efectivo

- **WHEN** el usuario registra un gasto de $3.500,50 sin tarjeta
- **THEN** el movimiento aparece en el mes de su fecha como "Efectivo / sin tarjeta"

#### Scenario: Monto inválido

- **WHEN** el usuario ingresa un monto cero o negativo
- **THEN** el sistema muestra el error en el monto y no guarda el movimiento

### Requirement: Resultado del mes

El sistema SHALL calcular en el backend, para el mes elegido, el resultado en pesos como neto de cauciones + ingresos extra − mi parte de servicios activos − gastos extra. Los movimientos en dólares MUST NOT entrar en ese resultado.

#### Scenario: Mes con ingresos y gastos

- **WHEN** el mes tiene ingresos extra de $50.000 y gastos extra de $3.500,50, sin cauciones ni servicios
- **THEN** el resultado del mes es +$46.499,50

### Requirement: Últimos movimientos en Inicio

El sistema SHALL mostrar en Inicio los últimos movimientos del mes actual, con filtro por tarjeta.

#### Scenario: Filtro por tarjeta

- **WHEN** el usuario elige una tarjeta en el filtro
- **THEN** solo se muestran los movimientos de esa tarjeta

### Requirement: Resultado del mes en Inicio

La tercera tarjeta de Inicio SHALL mostrar el resultado del mes actual de Movimientos y llevar a esa sección (D-053).

#### Scenario: Mes con déficit

- **WHEN** el resultado del mes actual es negativo
- **THEN** Inicio lo muestra en rojo con la nota de déficit
