## ADDED Requirements

### Requirement: Mismo motor en escritorio y web
La versión web SHALL usar el mismo motor que el escritorio y MUST dar los mismos resultados y errores para cada comando compartido.

#### Scenario: Comparación de comandos
- **WHEN** se ejecutan los mismos casos en ambos motores
- **THEN** las respuestas son iguales, salvo identificadores y marcas de hora

### Requirement: Datos en el dispositivo
La versión web SHALL guardar los datos en el almacenamiento privado del navegador y MUST NOT enviarlos a un servidor.

#### Scenario: Volver a abrir
- **WHEN** el usuario carga datos, cierra la página y la vuelve a abrir
- **THEN** encuentra los mismos datos

### Requirement: Una pestaña activa
La versión web SHALL permitir una sola pestaña activa y SHALL avisar en las demás.

#### Scenario: Segunda pestaña
- **WHEN** Wall-et ya está abierta en otra pestaña
- **THEN** la segunda lo informa y continúa sola cuando la primera se cierra

### Requirement: Funciones exclusivas del escritorio
La versión web MUST NOT mostrar InvertirOnline ni los controles de la ventana.

#### Scenario: Navegación en la web
- **WHEN** el usuario abre la versión web
- **THEN** no ve la sección Cartera, las tasas ni las cauciones de InvertirOnline
