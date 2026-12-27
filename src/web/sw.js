/*
 * Guarda los archivos de la aplicación para abrirla sin internet. No guarda
 * datos del usuario: esos viven en el almacenamiento del motor.
 * `vite.config.ts` completa la versión y la lista de archivos al compilar.
 */
const CACHE = "wall-et-__VERSION__";
const FILES = __FILES__;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("wall-et-") && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      ),
  );
});

// La versión nueva espera a que el usuario toque "Actualizar".
self.addEventListener("message", (event) => {
  if (event.data === "actualizar") {
    void self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) {
    return;
  }
  const key = request.mode === "navigate" ? "/" : request;
  event.respondWith(
    caches
      .open(CACHE)
      // Cada archivo guardado es único por su nombre: `Vary` no aporta nada acá.
      .then((cache) => cache.match(key, { ignoreVary: true }))
      .then((found) => found ?? fetch(request)),
  );
});
