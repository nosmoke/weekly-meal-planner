/* v2.0.0: התראות בטלפון (DESIGN §5.9). נטען לתוך ה-service worker של האפליקציה
   (workbox importScripts). השרת שולח הודעת data בלבד, וכאן מציגים אותה. */
self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = {}
  }
  const data = payload.data || {}
  const title = data.title || 'מתכנן ארוחות שבועי'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      tag: data.tag,
      lang: 'he',
      dir: 'rtl',
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      data: { link: data.link || self.registration.scope },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const link = (event.notification.data && event.notification.data.link) || self.registration.scope
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => w.url.startsWith(self.registration.scope))
      if (open) return open.focus()
      return self.clients.openWindow(link)
    }),
  )
})
