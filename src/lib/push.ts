import { supabase } from './supabase'

function urlBase64ParaUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(b64)
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

export function pushSuportado() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export function estaInstaladaComoApp() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
}

export function ehIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

export type EstadoPush = 'ativo' | 'negado' | 'indisponivel' | 'inativo'

export async function estadoPush(): Promise<EstadoPush> {
  if (!pushSuportado()) return 'indisponivel'
  if (Notification.permission === 'denied') return 'negado'
  if (Notification.permission !== 'granted') return 'inativo'
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  return sub ? 'ativo' : 'inativo'
}

/** Pede permissão, subscreve e guarda a subscrição no Supabase. */
export async function ativarPush(voluntarioId: string): Promise<EstadoPush> {
  if (!pushSuportado()) return 'indisponivel'
  const permissao = await Notification.requestPermission()
  if (permissao !== 'granted') return permissao === 'denied' ? 'negado' : 'inativo'

  const chave = import.meta.env.VITE_VAPID_PUBLIC_KEY
  if (!chave) throw new Error('VITE_VAPID_PUBLIC_KEY não está configurada no .env')

  const reg = await navigator.serviceWorker.ready
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ParaUint8Array(chave) as unknown as BufferSource,
    }))

  const json = sub.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      voluntario_id: voluntarioId,
      endpoint: sub.endpoint,
      keys: { auth: json.keys?.auth, p256dh: json.keys?.p256dh },
    },
    { onConflict: 'endpoint' },
  )
  if (error) throw error
  return 'ativo'
}
