/**
 * La web usa el mismo código que el escritorio, sin la ventana propia ni
 * InvertirOnline (D-061, D-063). Se define al compilar con `--mode web`.
 */
export const IS_WEB = import.meta.env.MODE === "web";
