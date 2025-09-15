// Service Worker for Comforter App
// Addresses PWA installability requirements from Lighthouse audit

const CACHE_NAME = "comforter-v1";
const STATIC_CACHE_NAME = "comforter-static-v1";
const DYNAMIC_CACHE_NAME = "comforter-dynamic-v1";

// Core assets to cache for offline functionality
const STATIC_ASSETS = [
  "/",
  "/static/js/bundle.js",
  "/static/css/main.css",
  "/assets/images/optimized/logo-256.webp",
  "/assets/images/optimized/logo-128.webp",
  "/assets/images/optimized/icon-192x192.png",
  "/assets/images/optimized/icon-512x512.png",
  "/manifest.json",
];

// API endpoints to cache
const API_CACHE_URLS = ["/api/devotionals", "/api/prayers", "/api/verses"];

// Install event - cache static assets
self.addEventListener("install", (event) => {
  console.log("[ServiceWorker] Install");

  event.waitUntil(
    caches
      .open(STATIC_CACHE_NAME)
      .then((cache) => {
        console.log("[ServiceWorker] Pre-caching offline page");
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        return self.skipWaiting();
      })
  );
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  console.log("[ServiceWorker] Activate");

  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (
              cacheName !== STATIC_CACHE_NAME &&
              cacheName !== DYNAMIC_CACHE_NAME &&
              cacheName !== CACHE_NAME
            ) {
              console.log("[ServiceWorker] Removing old cache", cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        return self.clients.claim();
      })
  );
});

// Fetch event - implement caching strategies
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests
  if (url.origin !== location.origin) {
    return;
  }

  // Handle API requests with network-first strategy
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Only cache successful responses
          if (response.status === 200) {
            const responseClone = response.clone();
            caches.open(DYNAMIC_CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          // Return cached version if network fails
          return caches.match(request);
        })
    );
    return;
  }

  // Handle static assets with cache-first strategy
  if (
    request.destination === "image" ||
    request.destination === "script" ||
    request.destination === "style"
  ) {
    event.respondWith(
      caches.match(request).then((response) => {
        if (response) {
          return response;
        }

        return fetch(request).then((fetchResponse) => {
          const responseClone = fetchResponse.clone();
          caches.open(STATIC_CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
          return fetchResponse;
        });
      })
    );
    return;
  }

  // Handle navigation requests with network-first, fallback to cache
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const responseClone = response.clone();
          caches.open(DYNAMIC_CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
          return response;
        })
        .catch(() => {
          return caches.match(request).then((response) => {
            if (response) {
              return response;
            }
            // Return offline page as fallback
            return caches.match("/");
          });
        })
    );
    return;
  }

  // Default: try network first, fallback to cache
  event.respondWith(
    fetch(request).catch(() => {
      return caches.match(request);
    })
  );
});

// Background sync for offline actions
self.addEventListener("sync", (event) => {
  console.log("[ServiceWorker] Background sync", event.tag);

  if (event.tag === "background-sync") {
    event.waitUntil(doBackgroundSync());
  }
});

// Push notifications support
self.addEventListener("push", (event) => {
  console.log("[ServiceWorker] Push received");

  const options = {
    body: event.data ? event.data.text() : "New devotional available!",
    icon: "/assets/images/optimized/icon-192x192.png",
    badge: "/assets/images/optimized/icon-72x72.png",
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1,
    },
    actions: [
      {
        action: "explore",
        title: "Read Now",
        icon: "/assets/images/optimized/icon-128x128.png",
      },
      {
        action: "close",
        title: "Close",
        icon: "/assets/images/optimized/icon-128x128.png",
      },
    ],
  };

  event.waitUntil(self.registration.showNotification("Comforter App", options));
});

// Notification click handler
self.addEventListener("notificationclick", (event) => {
  console.log("[ServiceWorker] Notification click received");

  event.notification.close();

  if (event.action === "explore") {
    event.waitUntil(clients.openWindow("/devotionals"));
  }
});

// Helper function for background sync
async function doBackgroundSync() {
  try {
    // Sync any pending data when connection is restored
    console.log("[ServiceWorker] Performing background sync");

    // You can add specific sync logic here
    // For example, sync offline prayer requests, bookmarks, etc.

    return Promise.resolve();
  } catch (error) {
    console.error("[ServiceWorker] Background sync failed:", error);
    throw error;
  }
}
