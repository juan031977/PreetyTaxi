// ============================================
// Click & Go Taxi - Service Worker unificado CORREGIDO
// Cache PWA + FCM (segundo plano) + click notificacion
// GUARDAR COMO: sw.js  (UN SOLO archivo, borra el firebase-messaging-sw.js viejo)
// ============================================
const CACHE_NAME = "clickgotaxi-v11"; // Subelo a v12, v13... cada vez que cambies algo

const urlsToCache = [
  "/PreetyTaxi/",
  "/PreetyTaxi/index.html",
  "/PreetyTaxi/pedir_taxi.html",
  "/PreetyTaxi/panel_trabajo.html",
  "/PreetyTaxi/login_pasajero.html",
  "/PreetyTaxi/login_conductor.html",
  "/PreetyTaxi/registro_pasajero.html",
  "/PreetyTaxi/registro_conductor.html",
  "/PreetyTaxi/manifest.json",
  "/PreetyTaxi/icon-192.png",
  "/PreetyTaxi/icon-512.png"
  // badge.png lo quite de aqui: si no existe, no rompe el SW. Si SI lo tienes, agregalo de nuevo.
];

function noCachear(url) {
  const u = url.toString();
  return (
    u.includes("firebaseio.com") ||
    u.includes("googleapis.com") ||
    u.includes("gstatic.com") ||
    u.includes("google.com/maps") ||
    u.includes("firebasestorage.googleapis.com") ||
    u.includes("fcm.googleapis.com") ||
    u.includes("chrome-extension://")
  );
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        urlsToCache.map((url) => cache.add(url).catch((err) => console.warn("[SW] No se pudo cachear:", url)))
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(
      names.map((name) => { if (name !== CACHE_NAME) return caches.delete(name); })
    )).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (noCachear(event.request.url)) return;
  event.respondWith(
    fetch(event.request).then((networkResponse) => {
      if (networkResponse && networkResponse.status === 200 && networkResponse.type === "basic") {
        const clone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
      }
      return networkResponse;
    }).catch(() => caches.match(event.request).then((cached) => cached || caches.match("/PreetyTaxi/index.html")))
  );
});

// ---------- FCM ----------
try {
  importScripts("https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js");
  importScripts("https://www.gstatic.com/firebasejs/8.10.1/firebase-messaging.js");
  firebase.initializeApp({
    apiKey: "AIzaSyD1c5lxn2ehGS_Wo5Htbkwi0gUcdpauiMg",
    databaseURL: "https://preetytaxiapp-default-rtdb.firebaseio.com",
    projectId: "preetytaxiapp",
    messagingSenderId: "1083536462057",
    // ⚠️ CAMBIA ESTE AppId POR EL REAL de Firebase Console > Ajustes > Tus apps > App ID
    // El que tenias "1a2b3c4d5e6f" era de ejemplo y por eso Firebase no te reconocia.
    appId: "1:1083536462057:web:PON_AQUI_TU_APPID_REAL"
  });
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage(function (payload) {
    const title = (payload.notification && payload.notification.title) || (payload.data && payload.data.title) || "🚕 ¡Nuevo viaje disponible!";
    const body = (payload.notification && payload.notification.body) || (payload.data && payload.data.body) || "Un pasajero está esperando";
    const options = {
      body: body,
      icon: "/PreetyTaxi/icon-192.png",
      badge: "/PreetyTaxi/icon-192.png",
      vibrate: [200, 100, 200, 100, 200],
      requireInteraction: true,
      tag: "viaje-nuevo",
      renotify: true,
      data: { url: (payload.data && payload.data.url) || "/PreetyTaxi/panel_trabajo.html", viajeId: (payload.data && payload.data.viajeId) || "" }
    };
    return self.registration.showNotification(title, options);
  });
} catch (e) { console.log("[SW] FCM no se pudo cargar:", e); }

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const urlToOpen = (event.notification.data && event.notification.data.url) || "/PreetyTaxi/panel_trabajo.html";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (let i = 0; i < windowClients.length; i++) {
        if (windowClients[i].url.indexOf("panel_trabajo") !== -1 && "focus" in windowClients[i]) return windowClients[i].focus();
      }
      if (clients.openWindow) return clients.openWindow(urlToOpen);
    })
  );
});
