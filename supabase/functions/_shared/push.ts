// Envio de Web Push partilhado pelas funções send-push e lembretes.
import webpush from 'npm:web-push@3.6.7'
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2'

export interface PayloadPush {
  title: string
  body: string
  url?: string
}

export function configurarVapid() {
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!publicKey || !privateKey) {
    throw new Error('VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY não configuradas (supabase secrets set ...)')
  }
  webpush.setVapidDetails('mailto:tom@rame-rame.pt', publicKey, privateKey)
}

/**
 * Envia push a uma lista de voluntários (ou a todos, se userIds for null).
 * Subscrições expiradas (404/410) são removidas.
 */
export async function enviarPush(
  admin: SupabaseClient,
  userIds: string[] | null,
  payload: PayloadPush,
): Promise<{ enviados: number; falhados: number }> {
  let query = admin.from('push_subscriptions').select('*')
  if (userIds) query = query.in('voluntario_id', userIds)
  const { data: subs, error } = await query
  if (error) throw error

  let enviados = 0
  let falhados = 0

  await Promise.all(
    (subs ?? []).map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          JSON.stringify(payload),
        )
        enviados++
      } catch (e) {
        falhados++
        const status = (e as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          await admin.from('push_subscriptions').delete().eq('id', sub.id)
        }
      }
    }),
  )

  return { enviados, falhados }
}
