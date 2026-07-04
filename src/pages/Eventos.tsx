import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { Evento, Inscricao } from '../lib/types'
import { partesData } from '../lib/format'
import { Badge, Spinner, TituloSeccao, Vazio } from '../components/ui'

export default function Eventos() {
  const { profile } = useAuth()

  const { data, isLoading } = useQuery({
    queryKey: ['eventos-proximos', profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const desde = new Date()
      desde.setHours(0, 0, 0, 0)
      const [eventosRes, inscricoesRes] = await Promise.all([
        supabase.from('eventos_publico').select('*').gte('data', desde.toISOString()).order('data'),
        supabase
          .from('inscricoes')
          .select('id, evento_id, estado')
          .eq('voluntario_id', profile!.id)
          .neq('estado', 'cancelado'),
      ])
      if (eventosRes.error) throw eventosRes.error
      return {
        eventos: (eventosRes.data ?? []) as Evento[],
        inscricoes: (inscricoesRes.data ?? []) as Pick<Inscricao, 'id' | 'evento_id' | 'estado'>[],
      }
    },
  })

  if (isLoading || !data) return <Spinner />

  const { eventos, inscricoes } = data

  return (
    <div className="space-y-4">
      <TituloSeccao>Próximos eventos</TituloSeccao>
      {eventos.length === 0 && <Vazio>Não há eventos agendados. Volta em breve!</Vazio>}
      <div className="space-y-3">
        {eventos.map((evento) => {
          const { dia, mes, hora } = partesData(evento.data)
          const minhas = inscricoes.filter((i) => i.evento_id === evento.id)
          const inscrito = minhas.length > 0
          const porPreencher = (evento.total_vagas ?? 0) - (evento.vagas_ocupadas ?? 0)
          return (
            <Link
              key={evento.id}
              to={`/evento/${evento.id}`}
              className="flex items-stretch gap-3 rounded-2xl border border-black/5 bg-white p-3 active:bg-black/[.02]"
            >
              <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-verde py-2 text-white">
                <span className="font-display text-2xl leading-none">{dia}</span>
                <span className="text-[10px] font-bold tracking-widest text-dourado">{mes}</span>
              </div>
              <div className="min-w-0 flex-1 py-1">
                <h3 className="truncate font-bold">{evento.titulo}</h3>
                <p className="truncate text-sm text-tinta/60">
                  {hora} · {evento.local}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {evento.estado === 'fechado' && <Badge className="bg-azul/10 text-azul">Fechado — só suplentes</Badge>}
                  {inscrito ? (
                    <Badge className="bg-verde/10 text-verde">Inscrito ✓</Badge>
                  ) : porPreencher > 0 ? (
                    <Badge className="bg-dourado/20 text-tinta">
                      {porPreencher} {porPreencher === 1 ? 'vaga' : 'vagas'} por preencher
                    </Badge>
                  ) : (
                    <Badge className="bg-black/5 text-tinta/50">Completo</Badge>
                  )}
                </div>
              </div>
              <div className="flex items-center text-tinta/30">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
