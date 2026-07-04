import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { Inscricao, Resgate } from '../lib/types'
import { dataCurta, eventoJaPassou } from '../lib/format'
import { Cartao, Spinner, TituloSeccao, Vazio } from '../components/ui'

interface Movimento {
  id: string
  data: string
  descricao: string
  pontos: number
}

export default function Pontos() {
  const { profile } = useAuth()

  const { data, isLoading } = useQuery({
    queryKey: ['pontos', profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const [inscricoesRes, resgatesRes] = await Promise.all([
        supabase
          .from('inscricoes')
          .select('*, tarefa:tarefas(titulo, pontos), evento:eventos(titulo, data)')
          .eq('voluntario_id', profile!.id)
          .neq('estado', 'cancelado'),
        supabase
          .from('resgates')
          .select('*, premio:premios(titulo, custo_pontos)')
          .eq('voluntario_id', profile!.id)
          .neq('estado', 'rejeitado')
          .order('criado_em', { ascending: false }),
      ])
      if (inscricoesRes.error) throw inscricoesRes.error
      if (resgatesRes.error) throw resgatesRes.error
      return {
        inscricoes: (inscricoesRes.data ?? []) as Inscricao[],
        resgates: (resgatesRes.data ?? []) as Resgate[],
      }
    },
  })

  if (isLoading || !data || !profile) return <Spinner />

  const confirmadas = data.inscricoes.filter((i) => i.estado === 'presenca_confirmada')
  const pendentes = data.inscricoes.filter(
    (i) => i.estado !== 'presenca_confirmada' && i.evento && !eventoJaPassou(i.evento.data),
  )
  const pontosPendentes = pendentes.reduce((soma, i) => soma + (i.tarefa?.pontos ?? 1), 0)

  const movimentos: Movimento[] = [
    ...confirmadas.map((i) => ({
      id: `i-${i.id}`,
      data: i.evento?.data ?? i.criado_em,
      descricao: `${i.tarefa?.titulo ?? 'Dia inteiro'} — ${i.evento?.titulo ?? 'Evento'}`,
      pontos: i.pontos_atribuidos,
    })),
    ...data.resgates.map((r) => ({
      id: `r-${r.id}`,
      data: r.criado_em,
      descricao: `Resgate: ${r.premio?.titulo ?? 'Prémio'}`,
      pontos: -(r.premio?.custo_pontos ?? 0),
    })),
  ].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())

  return (
    <div className="space-y-5">
      {/* Placar */}
      <div className="rounded-2xl bg-verde px-6 py-8 text-center text-white">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/60">Os meus pontos</p>
        <p className="font-display mt-2 text-7xl leading-none text-dourado">{profile.total_pontos}</p>
        {pontosPendentes > 0 && (
          <p className="mt-3 text-sm text-white/70">
            + {pontosPendentes} {pontosPendentes === 1 ? 'ponto pendente' : 'pontos pendentes'} de confirmação de presença
          </p>
        )}
      </div>

      <TituloSeccao>Histórico</TituloSeccao>
      {movimentos.length === 0 && <Vazio>Ainda sem movimentos. Inscreve-te num evento para começar a somar!</Vazio>}
      <div className="space-y-2">
        {movimentos.map((m) => (
          <Cartao key={m.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{m.descricao}</p>
              <p className="text-xs text-tinta/50">{dataCurta(m.data)}</p>
            </div>
            <span className={`font-display shrink-0 text-xl ${m.pontos >= 0 ? 'text-verde-vivo' : 'text-vermelho'}`}>
              {m.pontos >= 0 ? `+${m.pontos}` : m.pontos}
            </span>
          </Cartao>
        ))}
      </div>
    </div>
  )
}
