// Envia uma push notification. Só heads/admins podem chamar.
// Body: { title: string, body: string, url?: string, user_ids?: string[] }
// Sem user_ids envia a todas as subscrições (broadcast de alerta).
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { configurarVapid, enviarPush } from '../_shared/push.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    // valida o utilizador que chama e verifica se é head/admin
    const cliente = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const {
      data: { user },
    } = await cliente.auth.getUser()
    if (!user) {
      return new Response(JSON.stringify({ error: 'Sessão inválida' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const admin = createClient(supabaseUrl, serviceKey)
    const { data: perfil } = await admin.from('profiles').select('tipo').eq('id', user.id).single()
    if (!perfil || (perfil.tipo !== 'head' && perfil.tipo !== 'admin')) {
      return new Response(JSON.stringify({ error: 'Sem permissão' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { title, body, url, user_ids } = await req.json()
    if (!title || !body) {
      return new Response(JSON.stringify({ error: 'title e body são obrigatórios' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    configurarVapid()
    const resultado = await enviarPush(admin, user_ids ?? null, { title, body, url })

    return new Response(JSON.stringify(resultado), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
