# Fuentes locales

Estos recursos se cargan desde el propio proyecto. No se usan CDN ni paquetes NPM de fuentes.

## Plus Jakarta Sans

- Uso: fuente de interfaz (`--font-ui`).
- Archivo: `plus-jakarta-sans/PlusJakartaSans-Variable.woff2`.
- Origen oficial: repositorio `tokotype/PlusJakartaSans`, archivo `fonts/webfonts/PlusJakartaSans[wght].woff2`, commit `6d4ffaf7a0c04a1bc2f31be2f1069e84d2433797`.
- Eje variable verificado: `wght` de 200 a 800; valor predeterminado 400.
- Licencia: SIL Open Font License 1.1, incluida en `plus-jakarta-sans/OFL.txt`.
- Sin modificaciones sobre el archivo descargado.

### Fuentes estáticas para PDF

- Uso: exportación PDF de Cauciones; no sustituyen la fuente WOFF2 de la interfaz.
- Procedencia oficial: repositorio `tokotype/PlusJakartaSans`, commit `18d1cd2f7ea10481919d2f05c1f7064b7307fc26`, rutas `fonts/ttf/PlusJakartaSans-Regular.ttf` y `fonts/ttf/PlusJakartaSans-SemiBold.ttf`.
- Versión declarada por el upstream: Plus Jakarta Sans v2.7.1.
- Licencia: SIL Open Font License 1.1, incluida en `plus-jakarta-sans/OFL.txt`.
- SHA-256 `PlusJakartaSans-Regular.ttf`: `BD6276D4060E3B1EBC45047469E0BB86B08F301BA681CDF1CEB6245EA10478D2`.
- SHA-256 `PlusJakartaSans-SemiBold.ttf`: `65DBCEDB6596A41C30869729EB31CB57D1F5EDFE365684314BBA8A1994EAA4CB`.

## JetBrains Mono NL

- Uso: fuente monoespaciada de interfaz (`--font-mono`), sin ligaduras.
- Archivos:
  - `jetbrains-mono/JetBrainsMonoNL-Regular.woff2`, peso 400.
  - `jetbrains-mono/JetBrainsMonoNL-Medium.woff2`, peso 500.
- Origen oficial: release `JetBrains/JetBrainsMono` `v2.304`, archivo `JetBrainsMono-2.304.zip`, rutas `fonts/ttf/JetBrainsMonoNL-Regular.ttf` y `fonts/ttf/JetBrainsMonoNL-Medium.ttf`, commit `02bb50b082dad9ef8a0f33ac393839202b760223`.
- Conversión: TTF oficial a WOFF2 con FontTools, sin alterar contornos ni funciones tipográficas.
- Licencia: SIL Open Font License 1.1, incluida en `jetbrains-mono/OFL.txt`.
