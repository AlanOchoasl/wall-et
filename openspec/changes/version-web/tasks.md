## 1. Viabilidad

- [x] 1.1 Probar el motor y la persistencia en Chrome y en iPhone (rama `spike/motor-web`)

## 2. Motor compartido

- [x] 2.1 Separar `motor` de `src-tauri` sin cambiar comportamiento; mismas pruebas
- [x] 2.2 Crear `motor-web` con todos los comandos salvo InvertirOnline
- [x] 2.3 Conectar la interfaz con el motor web y ocultar lo exclusivo del escritorio
- [x] 2.4 Descargar el PDF en la web
- [x] 2.5 Comparar ambos motores con los mismos casos (`npm run web:check`)

## 3. Celular e instalación

- [ ] 3.1 Navegación inferior y tablas como tarjetas en pantallas chicas
- [ ] 3.2 Formularios adaptados al teléfono
- [ ] 3.3 Instalación, uso sin internet y aviso de versión nueva

## 4. Para cualquier usuario

- [ ] 4.1 Bienvenida y secciones a elección (D-064)
- [ ] 4.2 Inicio adaptable y estados vacíos
- [ ] 4.3 Copia de seguridad (D-065)

## 5. Publicación

- [ ] 5.1 Compilar, probar y publicar en Vercel desde `main` (D-066)
- [ ] 5.2 Guía de instalación y prueba con personas
