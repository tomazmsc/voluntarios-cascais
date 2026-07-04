// Lembretes agendados: corre 1x por dia (via pg_cron — ver supabase/cron.sql).
// Para cada evento a 7, 3 e 1 dias de distância, cria notificações in-app
// (deduplicadas por 'referencia') e envia push aos inscritos.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { configurarVapid, enviarPush } from '../_shared/push.ts'

const OFFSETS = [7, 3, 1]
const ESTADOS_ATIVOS = ['inscrito', 'pendente_aprovacao', 'suplente', 'presenca_confirmada']

Deno.serve(async (req) => {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const auth = req.headers.get('Authorization') ?? ''
  if (auth !== `Bearer ${serviceKey}`) {
    return new Response(JSON.stringify({ error: 'Sem permissão' }), { status: 401 })
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey)
  let pushConfigurado = true
  try {
    configurarVapid()
  } catch {
    pushConfigurado = false // sem VAPID ainda: cria na mesma as notificações in-app
  }

  const resultados: Record<string, number> = {}

  for (const offset of OFFSETS) {
    const inicio = new Date()
    inicio.setDate(inicio.getDate() + offset)
    inicio.setHours(0, 0, 0, 0)
    const fim = new Date(inicio)
    fim.setDate(fim.getDate() + 1)

    const { data: eventos, error } = await admin
      .from('eventos')
      .select('id, titulo, data, local')
      .gte('data', inicio.toISOString())
      .lt('data', fim.toISOString())
    if (error) throw error

    for (const evento of eventos ?? []) {
      const { data: inscricoes } = await admin
        .from('inscricoes')
        .select('voluntario_id')
        .eq('evento_id', evento.id)
        .in('estado', ESTADOS_ATIVOS)

      const voluntarios = [...new Set((inscricoes ?? []).map((i) => i.voluntario_id))]
      if (voluntarios.length === 0) continue

      const referencia = `lembrete:${offset}:${evento.id}`
      const quando = offset === 1 ? 'É amanhã!' : `Faltam ${offset} dias.`
      const mensagem = `${quando} "${evento.titulo}" — ${new Date(evento.data).toLocaleDateString('pt-PT')}${evento.local ? ` em ${evento.local}` : ''}. Contamos contigo! 💪`

      // dedupe: só notifica quem ainda não recebeu este lembrete
      const { data: jaNotificados } = await admin
        .from('notificacoes')
        .select('voluntario_id')
        .eq('referencia', referencia)
      const jaTem = new Set((jaNotificados ?? []).map((n) => n.voluntario_id))
      const novos = voluntarios.filter((v) => !jaTem.has(v))
      if (novos.length === 0) continue

      const { error: erroInsert } = await admin.from('notificacoes').insert(
        novos.map((v) => ({
          voluntario_id: v,
          tipo: 'lembrete',
          mensagem,
          referencia,
          agendada_para: new Date().toISOString(),
        })),
      )
      if (erroInsert) throw erroInsert

      if (pushConfigurado) {
        await enviarPush(admin, novos, {
          title: `Cascais Rugby — ${quando}`,
          body: mensagem,
          url: `/evento/${evento.id}`,
        })
      }

      resultados[referencia] = novos.length
    }
  }

  return new Response(JSON.stringify({ ok: true, lembretes: resultados }), {
    headers: { 'Content-Type': 'application/json' },
  })
})
