const APP_SHELL_CACHE = "gapshap-app-shell-v2";
const MENU_IMAGE_CACHE = "gapshap-menu-images-v1";
const ACTIVE_CACHES = new Set([APP_SHELL_CACHE, MENU_IMAGE_CACHE]);
const APP_SHELL = [
  "/",
  "/index.html",
  "/site.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-512-maskable.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(APP_SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((cacheName) => cacheName.startsWith("gapshap-") && !ACTIVE_CACHES.has(cacheName))
          .map((cacheName) => caches.delete(cacheName))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "CACHE_MENU_IMAGES" || !Array.isArray(event.data.urls)) return;

  event.waitUntil((async () => {
    const imageUrls = new Set(
      event.data.urls.filter((value) => {
        try {
          const url = new URL(value);
          return url.protocol === "https:" && url.hostname === "res.cloudinary.com";
        } catch {
          return false;
        }
      })
    );
    const cache = await caches.open(MENU_IMAGE_CACHE);
    const uncachedUrls = [];

    for (const url of imageUrls) {
      if (!(await cache.match(url))) uncachedUrls.push(url);
    }

    for (let index = 0; index < uncachedUrls.length; index += 4) {
      await Promise.all(uncachedUrls.slice(index, index + 4).map(async (url) => {
        try {
          const response = await fetch(url, { mode: "no-cors" });
          if (response.ok || response.type === "opaque") await cache.put(url, response);
        } catch {
          // Keep the menu usable if an image cannot be cached.
        }
      }));
    }

    const cachedRequests = await cache.keys();
    await Promise.all(
      cachedRequests
        .filter((request) => !imageUrls.has(request.url))
        .map((request) => cache.delete(request))
    );
  })());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data?.json() || {};
  } catch {
    payload = { body: event.data?.text() || "Your order status has changed." };
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || "Gapshap Cafe order update", {
      body: payload.body || "Your order status has changed.",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: payload.orderId ? `gapshap-order-${payload.orderId}` : "gapshap-order-update",
      data: { url: payload.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || "/", self.location.origin).toString();

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const appClient = clients.find((client) => new URL(client.url).origin === self.location.origin);
      if (appClient) {
        return appClient.navigate(targetUrl).then((client) => client?.focus() || appClient.focus());
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const requestUrl = new URL(request.url);

  if (request.method !== "GET") return;

  if (
    request.destination === "image" &&
    requestUrl.protocol === "https:" &&
    requestUrl.hostname === "res.cloudinary.com"
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(MENU_IMAGE_CACHE);
      const cachedImage = await cache.match(request);
      if (cachedImage) return cachedImage;

      try {
        const response = await fetch(request);
        if (response.ok || response.type === "opaque") {
          await cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      } catch {
        return Response.error();
      }
    })());
    return;
  }

  if (requestUrl.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedPage = await caches.match("/index.html");
        return cachedPage || Response.error();
      })
    );
    return;
  }

  if (!["script", "style", "image", "font"].includes(request.destination)) return;

  event.respondWith(
    caches.open(APP_SHELL_CACHE).then(async (cache) => {
      const cachedAsset = await cache.match(request);
      const networkResponse = fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone());
        return response;
      }).catch(() => cachedAsset || Response.error());

      return cachedAsset || networkResponse;
    })
  );
});