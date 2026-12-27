# Plan: Wall-et para cualquier usuario, en la web y en el celular

**Estado: aprobado por el usuario el 2026-12-26.** Las decisiones D-061 a D-066 están en `docs/decisiones.md`. La etapa 1 se superó el 2026-12-26 (rama `spike/motor-web`). Las tareas y su estado están en `openspec/changes/version-web`.

## 1. Objetivo

Que cualquier persona controle sus finanzas con Wall-et desde el celular o la PC, sin instalar un ejecutable, y que la aplicación de escritorio actual siga funcionando igual.

### Qué se entrega

- Una web instalable (PWA) publicada en Vercel, que también funciona sin internet.
- Los datos guardados en el dispositivo de cada persona. En las etapas 1 a 5 no hay cuentas ni servidor con datos.
- Una bienvenida y secciones a elección, para que cada uno vea solo lo que usa.
- Más adelante, funciones de control del mes y sincronización cifrada entre dispositivos.

### Qué queda afuera

- InvertirOnline en la web. Su servidor rechazó una consulta de prueba con origen de navegador, y pasarla por un servidor propio le daría acceso a las cuentas. Sigue solo en escritorio.
- Conexión con bancos o billeteras, conversión de monedas y publicación en tiendas de aplicaciones.

## 2. Punto de partida

| Hecho comprobado en el código | Consecuencia |
|---|---|
| La interfaz llama al motor desde un solo archivo, `src/shared/commands.ts` | Alcanza con elegir ahí entre escritorio y web |
| Solo `src/shared/appWindow.ts` controla la ventana | En la web se reemplaza por una versión vacía |
| `rusqlite` 0.43 incluye soporte para WebAssembly | El motor en Rust y SQLite podrían correr en el navegador; falta probarlo |
| Los registros usan UUID y guardan `updated_at` | Sirve de base para sincronizar |
| Eliminar borra la fila definitivamente | Para sincronizar hay que registrar también lo eliminado |
| `domain` no usa Tauri ni SQLite; `application` recibe la conexión | La lógica se reutiliza; se adaptan los comandos |
| PDF, credenciales, notificaciones e IOL dependen de Windows | Quedan fuera del motor web o se reemplazan |

## 3. Arquitectura propuesta

```
Interfaz React (una sola, responsive)
        │  commands.ts elige el destino
        ├── Escritorio: Tauri → motor en Rust → archivo SQLite
        └── Web: Web Worker → motor en Rust (WebAssembly) → SQLite en el
                 almacenamiento privado del navegador
```

- **Un solo motor.** Se separa en una biblioteca compartida (`domain`, `application` y repositorios). Escritorio y web son dos entradas finas. Los cálculos no se reescriben en TypeScript.
- **Un solo esquema.** Las mismas migraciones en ambos destinos.
- **Capacidades.** El motor informa qué puede hacer cada versión, y la interfaz oculta lo que no está (por ejemplo, IOL en la web).

## 4. Etapas

Cada etapa va en su rama, se valida completa y se integra a `main` solo con autorización. No se empieza una sin cerrar la anterior.

### Etapa 1 — Prueba de viabilidad

Rama descartable, sin publicar y sin tocar la aplicación actual.

1. Compilar el dominio y un repositorio a WebAssembly.
2. Crear, leer y borrar un movimiento desde un navegador, y comprobar que sigue ahí al cerrarlo y abrirlo.
3. Probarlo en Chrome o Edge, y en Safari de iPhone. Para el iPhone hace falta una dirección HTTPS de prueba, con datos inventados.
4. Medir tamaño de descarga y tiempo de arranque, y revisar qué pasa con dos pestañas abiertas.

**Sigue si:** los datos persisten en los dos navegadores, los cálculos dan igual que en escritorio y abre en menos de 3 segundos en un celular.
**Si no:** se detiene y se elige entre otra forma de guardar los datos o un motor en servidor, que cambiaría la decisión de privacidad.

### Etapa 2 — Motor compartido

1. Separar la biblioteca compartida sin cambiar comportamiento.
2. Agregar la entrada web con los comandos de servicios, movimientos, tarjetas, cauciones, división y preferencias.
3. Conectar `commands.ts` con ambos destinos.
4. En la web, descargar el PDF en lugar de abrir el diálogo de Windows.

**Aceptación:** pasan todas las pruebas actuales; un mismo conjunto de casos da resultados idénticos en escritorio y web; una base de escritorio existente abre sin cambios.

### Etapa 3 — Celular e instalación

1. Barra de navegación inferior en pantallas chicas, y menú lateral en las grandes.
2. Tablas convertidas en tarjetas: servicios, cauciones y movimientos.
3. Formularios a pantalla completa, con teclado numérico para montos y botones cómodos para el dedo.
4. Ícono, nombre, pantalla completa, uso sin internet y aviso de versión nueva.

**Aceptación:** todas las tareas se completan a 375 px de ancho sin desplazamiento horizontal, en ambos temas; la app instalada abre sin conexión; el escritorio no cambia de aspecto.

**Resultado (2026-12-26):** cumplida. El usuario la probó instalada en su iPhone, también en modo avión, y confirmó que funciona.

### Etapa 4 — Para cualquier usuario

1. **Bienvenida:** nombre opcional y elección de secciones. Se puede saltear.
2. **Secciones a elección:** Movimientos siempre visible; Suscripciones, Cauciones, Cartera y Dividir gastos se activan o se ocultan desde Ajustes. Ocultar no borra datos. Quien ya usa la aplicación conserva todo visible.
3. **Inicio adaptable:** muestra solo tarjetas de las secciones activas.
4. **Estados vacíos:** cada sección explica para qué sirve y ofrece el primer paso.
5. **Copia de seguridad:** exportar e importar un archivo, con contraseña opcional. Al importar se valida, se muestra qué contiene y se pide confirmación antes de reemplazar. Recordatorio si pasó mucho tiempo sin copia.

**Aceptación:** una persona nueva registra su primer gasto sin ayuda; un archivo exportado en la PC se restaura en el celular con los mismos totales; un archivo dañado no modifica nada.

### Etapa 5 — Publicación

1. Compilar y probar en GitHub Actions, y publicar en Vercel solo desde `main`.
2. Vista previa separada de la versión real, siempre con datos inventados.
3. Cabeceras de seguridad estrictas, sin analítica ni servicios de terceros.
4. Guía corta para instalarla en iPhone, Android y PC, y para hacer copias.
5. Prueba con dos o tres personas durante dos semanas. Sus comentarios ordenan la etapa 6.

**Aceptación:** la dirección pública abre vacía para quien entra por primera vez; no sale ningún dato del dispositivo (comprobado en las conexiones de red); actualizar la versión conserva los datos.

### Etapa 6 — Control del mes

Orden sugerido, a confirmar con los comentarios de la etapa 5. Cada punto es una decisión propia.

1. Ingresos y gastos que se repiten, como el sueldo.
2. Presupuesto por categoría, con aviso al acercarse al límite.
3. Gráficos por categoría y comparación con meses anteriores.
4. Tarjetas de crédito y cuotas, con lo comprometido de los próximos meses.
5. Metas de ahorro.

### Etapa 7 — Sincronización cifrada (opcional)

1. Registrar las eliminaciones y definir qué gana si se edita lo mismo en dos dispositivos.
2. Cuentas y base en Neon (plan gratuito), con funciones en Vercel.
3. Cifrado en el dispositivo con una clave que no llega al servidor, y código de recuperación para guardar.
4. Alta de un dispositivo nuevo, cierre de sesión y eliminación total de la cuenta.
5. Revisión de seguridad antes de habilitarla.

**Aceptación:** los cambios sin conexión se combinan sin pérdidas; en la base solo hay contenido cifrado; un usuario no puede obtener datos de otro.

**Previsión desde la etapa 2:** mantener UUID y `updated_at` en toda tabla nueva. No se agrega nada más por adelantado.

## 5. Riesgos

| Riesgo | Qué se hace |
|---|---|
| El navegador borra los datos o se pierde el teléfono | Pedir almacenamiento persistente, recomendar instalarla, copia de seguridad y recordatorio (etapa 4, antes de publicar) |
| Safari de iPhone se comporta distinto | Se prueba en la etapa 1, antes de invertir en el resto |
| Dos pestañas abiertas a la vez | Permitir una sola activa y avisar en la otra |
| Una versión nueva daña datos guardados | Las mismas migraciones probadas y copia interna antes de migrar |
| Alguien usa el dispositivo desbloqueado | Avisar que los datos quedan accesibles; un bloqueo con PIN requeriría otra decisión |
| Se olvida la clave de sincronización | Código de recuperación; sin él no se pueden recuperar los datos |
| Cambian los planes gratuitos | La web es estática y se puede mudar; el almacenamiento queda aislado en un módulo |

## 6. Costos

- **Etapas 1 a 5:** sin costo previsto. El plan gratuito de Vercel es para uso personal y no comercial. Una dirección propia es opcional y paga.
- **Etapa 7:** el plan gratuito de Neon alcanza de sobra por volumen (1 GB por proyecto, consultado el 2026-12-26).

## 7. Decisiones aprobadas

| ID | Decisión | Resolución |
|---|---|---|
| D-061 | Versión web instalable, además del escritorio | Sí, con un solo motor en Rust |
| D-062 | Dónde viven los datos | En cada dispositivo; sincronización cifrada después |
| D-063 | InvertirOnline en la web | No; solo en escritorio |
| D-064 | Secciones a elección | Sí; Movimientos siempre visible |
| D-065 | Copia de seguridad | Archivo exportable, con contraseña opcional |
| D-066 | Publicación en Vercel | Sí, como excepción acotada a la regla de no usar servicios remotos: solo entrega la aplicación y no recibe datos |

D-061 y D-062 amplían el alcance de la primera versión y cambian reglas de `AGENTS.md`. Las reglas ya están actualizadas.
