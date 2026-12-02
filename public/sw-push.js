/* Generic push handler. Never place exchange assignments, names, messages or phone data in a push payload. */
self.addEventListener('push', (event) => {
  let data = { title: 'SantaLink', body: 'Tienes una actualización. Abre SantaLink para verla.', url: '/' }
  try { data = { ...data, ...event.data.json() } } catch { /* Keep generic fallback. */ }
  event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: '/pwa-192x192.png', badge: '/pwa-64x64.png', data: { url: data.url || '/' }, tag: 'santalink-update', renotify: false }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => windows[0] ? windows[0].focus() : clients.openWindow(event.notification.data.url)))
})
