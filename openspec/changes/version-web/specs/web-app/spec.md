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

### Requirement: Uso en pantallas chicas
Hasta 720 px de ancho, la versión web SHALL mostrar la navegación abajo, las tablas como tarjetas y los formularios a pantalla completa, y MUST NOT requerir desplazamiento horizontal de la página. La ventana de escritorio conserva su aspecto.

#### Scenario: Celular de 375 px
- **WHEN** el usuario recorre las secciones y abre sus formularios
- **THEN** todos los datos y acciones están disponibles sin desplazar la página de costado

### Requirement: Uso sin internet
La versión web SHALL poder instalarse y, después de la primera visita, SHALL abrir y guardar datos sin conexión.

#### Scenario: Abrir sin conexión
- **WHEN** el usuario ya abrió Wall-et una vez y vuelve a abrirla sin internet
- **THEN** ve sus datos y puede registrar otros

### Requirement: Aviso de versión nueva
La versión web SHALL avisar cuando haya una versión nueva y MUST NOT aplicarla con la aplicación abierta hasta que el usuario acepte.

#### Scenario: Actualizar
- **WHEN** el usuario toca "Actualizar" en el aviso
- **THEN** la aplicación se recarga con la versión nueva y conserva los datos
