// STOCK Watch service worker: shows price-alert notifications sent by the server
// (Web Push), so alerts arrive even when the page is closed. It caches nothing.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data && event.data.text() }; }
  const url = typeof d.url === "string" && d.url.startsWith("/") ? d.url : "/";
  event.waitUntil((async () => {
    // Tell open STOCK Watch tabs, so they mark the alert as triggered right away
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    tabs.forEach((c) => c.postMessage({ type: "alert-fired", tag: d.tag }));
    await self.registration.showNotification(d.title || "STOCK Watch", {
      body: d.body || "", tag: d.tag || undefined, renotify: !!d.tag,
      icon: "/icon-192.png", badge: "/favicon-32.png", data: { url },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const tab = tabs.find((c) => new URL(c.url).origin === self.location.origin);
    if (tab) { await tab.focus(); tab.postMessage({ type: "open", url }); return; }
    await self.clients.openWindow(url);
  })());
});
