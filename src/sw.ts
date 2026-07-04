/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'

declare let self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> }

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

self.addEventListener('push', (event) => {
  let dados: { title?: string; body?: string; url?: string } = {}
  try {
    dados = event.data?.json() ?? {}
  } catch {
    dados = { body: event.data?.text() ?? '' }
  }
  event.waitUntil(
    self.registration.showNotification(dados.title ?? 'Cascais Rugby', {
      body: dados.body ?? '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { url: dados.url ?? '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url: string = event.notification.data?.url ?? '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      const aberta = janelas.find((j) => 'focus' in j)
      if (aberta) {
        aberta.navigate(url)
        return aberta.focus()
      }
      return self.clients.openWindow(url)
    }),
  )
})
