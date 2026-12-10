## Purpose

Define las preferencias visuales y la estructura de navegación de la aplicación, con Inicio (landing minimalista) y dos módulos funcionales (Suscripciones y servicios, Cauciones bursátiles), tema oscuro predeterminado con alternativa clara persistente, identidad visual Romer Technical Suite compartida y presentación legible de tablas y formularios.

## ADDED Requirements

### Requirement: Ofrecer tema claro y oscuro

El sistema SHALL permitir elegir entre tema claro y tema oscuro. El selector de tema MUST ofrecer exclusivamente esas dos opciones. El tema elegido MUST aplicarse a toda la interfaz mediante tokens visuales compartidos y MUST persistir entre ejecuciones. Si no existe una preferencia guardada o la preferencia guardada es inválida, el sistema MUST iniciar con el tema oscuro.

#### Scenario: Cambio de tema

- **WHEN** el usuario selecciona el tema claro
- **THEN** toda la interfaz cambia al tema claro de inmediato

#### Scenario: Persistencia del tema

- **WHEN** el usuario elige un tema, cierra y vuelve a abrir la aplicación
- **THEN** la aplicación inicia con el tema elegido

#### Scenario: Sin preferencia guardada o inválida

- **WHEN** la aplicación se ejecuta sin preferencia de tema o con una preferencia inválida
- **THEN** inicia con el tema oscuro

#### Scenario: Opciones de tema limitadas

- **WHEN** el usuario abre el selector de tema
- **THEN** ve únicamente las opciones claro y oscuro

### Requirement: Definir navegación funcional de fase 7

La navegación principal SHALL ofrecer Inicio y dos módulos funcionales: Suscripciones y servicios y Cauciones bursátiles. Inicio MUST ser una landing minimalista que presente la aplicación y ofrezca accesos a los módulos funcionales; MUST NOT ser un dashboard financiero ni incorporar indicadores, gráficos, actividad reciente o métricas inventadas/no respaldadas por datos y requisitos aprobados. El sistema MUST NOT agregar buscadores, notificaciones, gráficos históricos, reportes, integración con IA ni módulos funcionales adicionales en fase 7. Después de la fase 7, la navegación y los accesos de Inicio suman Dividir gastos (D-046), y los accesos de Inicio pasan a ser tarjetas que resumen cada sección con datos reales del backend (D-050).

El shell de navegación MUST mantener montadas las pantallas funcionales al cambiar de sección (keep-alive), preservando estado local visible cuando no haya una invalidación explícita. Al regresar a Cauciones bursátiles, el sistema MUST refrescar su resumen/datos derivados para reflejar cambios realizados en Servicios; este refresco no debe recalcular reglas financieras en UI.

#### Scenario: Secciones funcionales disponibles

- **WHEN** el usuario observa la navegación principal
- **THEN** ve Inicio, Suscripciones y servicios y Cauciones bursátiles como secciones funcionales

#### Scenario: Acceso a Inicio

- **WHEN** el usuario selecciona Inicio
- **THEN** el sistema muestra una landing minimalista con presentación de la aplicación y accesos a Suscripciones y servicios y Cauciones bursátiles

#### Scenario: Tarjetas de Inicio

- **WHEN** el usuario abre Inicio con servicios activos y cauciones cargadas
- **THEN** ve tres tarjetas con su parte de los servicios, el resultado de cauciones del mes de referencia en verde o rojo y la división en curso
- **AND** al elegir una tarjeta, la aplicación abre esa sección

#### Scenario: Acceso a servicios

- **WHEN** el usuario selecciona Suscripciones y servicios
- **THEN** el sistema muestra la tabla de servicios activos, la vista de congelados y los totales

#### Scenario: Acceso a inversiones

- **WHEN** el usuario selecciona Cauciones bursátiles
- **THEN** el sistema muestra la tabla anual de Cauciones bursátiles del ejercicio seleccionado, con sus filas mensuales, datos de origen y resultados derivados

#### Scenario: Navegación keep-alive y refresco al regresar

- **WHEN** el usuario modifica servicios y luego regresa a Cauciones bursátiles sin recargar la aplicación
- **THEN** la pantalla de Cauciones bursátiles vuelve a consultar/refrescar sus datos necesarios y muestra gastos/cobertura coherentes con el estado actual de servicios, manteniendo la navegación entre secciones sin desmontar el shell

### Requirement: Tratar funcionalidades futuras como deshabilitadas

Las funcionalidades futuras MAY tener presencia visual en la aplicación, pero MUST aparecer deshabilitadas. MUST NOT permitir navegación, interacción, operaciones ni acciones ficticias.

#### Scenario: Presencia visual deshabilitada

- **WHEN** una funcionalidad futura aparece en la interfaz
- **THEN** se muestra deshabilitada, sin navegación, sin interacción y sin acciones ficticias

### Requirement: Aplicar el tema antes del primer render

El sistema SHALL determinar y aplicar el tema antes del primer render de la interfaz. MUST evitar parpadeos de tema. Si no existe preferencia válida, MUST aplicar el tema oscuro.

#### Scenario: Tema aplicado antes del render

- **WHEN** la aplicación inicia con una preferencia de tema válida
- **THEN** la interfaz se renderiza directamente con ese tema sin parpadeo visible

#### Scenario: Preferencia ausente o inválida al iniciar

- **WHEN** la aplicación inicia sin preferencia válida
- **THEN** la interfaz se renderiza con tema oscuro sin parpadeo visible

### Requirement: Presentar tablas y formularios legibles

El sistema SHALL mostrar tablas con encabezados que identifiquen cada columna y formularios con etiqueta visible por campo. Los mensajes de validación MUST mostrarse asociados al campo que los origina. La información MUST ser legible tanto en tema claro como en tema oscuro. La identidad visual Romer MUST conservar la misma estructura, jerarquía de información y funcionalidad entre ambos temas.

#### Scenario: Tabla con encabezados

- **WHEN** el usuario abre la tabla de servicios o de inversiones
- **THEN** cada columna muestra un encabezado que identifica su contenido

#### Scenario: Error asociado al campo

- **WHEN** el usuario ingresa un valor inválido en un campo
- **THEN** el mensaje de validación aparece junto a ese campo

#### Scenario: Legibilidad en ambos temas

- **WHEN** el usuario cambia entre tema claro y oscuro
- **THEN** el texto, los encabezados y los mensajes de validación siguen siendo legibles en ambos temas

### Requirement: Ofrecer sonidos de interfaz

El sistema SHALL reproducir un sonido breve al abrir o cerrar el menú, al cambiar de sección y al guardar un servicio o una caución (D-048). MUST permitir desactivarlos y MUST conservar esa preferencia. Un fallo de audio MUST NOT interrumpir la acción.

#### Scenario: Sonido al guardar

- **WHEN** el usuario guarda una caución y la operación termina bien
- **THEN** el sistema reproduce el sonido de confirmación

#### Scenario: Sonidos desactivados

- **WHEN** el usuario desactiva los sonidos, cierra y vuelve a abrir la aplicación
- **THEN** ninguna acción produce sonido hasta que los active

### Requirement: Controlar la ventana desde la aplicación

El sistema SHALL adaptar el contenido al ancho de la ventana y SHALL ofrecer minimizar, maximizar o restaurar y cerrar desde su barra superior (D-049). F11 MUST alternar la pantalla completa.

#### Scenario: Pantalla completa

- **WHEN** el usuario presiona F11
- **THEN** la aplicación ocupa toda la pantalla y oculta la barra superior
- **AND** al presionar F11 otra vez vuelve al estado anterior

### Requirement: Persistir las preferencias localmente

El sistema SHALL guardar las preferencias de la aplicación de forma local y MUST recuperarlas al iniciar. La pérdida o ausencia de una preferencia MUST NOT impedir el funcionamiento de la aplicación ni afectar los datos financieros.

#### Scenario: Recuperación de preferencias

- **WHEN** la aplicación inicia con preferencias guardadas
- **THEN** aplica las preferencias recuperadas antes de mostrar las secciones

#### Scenario: Preferencia ausente o dañada

- **WHEN** una preferencia no existe o no puede interpretarse
- **THEN** el sistema usa el valor inicial correspondiente y continúa funcionando
