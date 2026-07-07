const CACHE_NAME = "fgs-app-shell-v1"
const APP_SHELL = ["/", "/manifest.json", "/images/logo.png"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined),
  )
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
    ),
  )
  self.clients.claim()
})

self.addEventListener("fetch", (event) => {
  const request = event.request

  if (request.method !== "GET") return

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (request.mode === "navigate") {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put("/", copy)).catch(() => undefined)
        }

        return response
      })
      .catch(() => {
        if (request.mode === "navigate") {
          return caches.match("/")
        }

        return caches.match(request)
      }),
  )
})
