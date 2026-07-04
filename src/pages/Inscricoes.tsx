import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { Inscricao } from '../lib/types'
import { ESTADO_INSCRICAO_COR, ESTADO_INSCRICAO_LABEL, dataHora, eventoJaPassou, podeCancelarPelaApp } from '../lib/format'
import { descarregarICS } from '../lib/ics'
import { Badge, Cartao, Spinner, TituloSeccao, Vazio, toast } from '../components/ui'

export default function Inscricoes() {
  const { profile } = useAuth()
  const queryClient = useQueryClient()

  const { data: inscricoes, isLoading } = useQuery({
    queryKey: ['minhas-inscricoes', profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inscricoes')
        .select('*, tarefa:tarefas(*), evento:eventos(*)')
        .eq('voluntario_id', profile!.id)
        .neq('estado', 'cancelado')
        .order('criado_em', { ascending: false })
      if (error) throw error
      return (data ?? []) as Inscricao[]
    },
  })

  const cancelar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('cancelar_inscricao', { p_inscricao_id: id })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['minhas-inscricoes'] })
      queryClient.invalidateQueries({ queryKey: ['eventos-proximos'] })
      toast('Inscrição cancelada.')
    },
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  if (isLoading || !inscricoes) return <Spinner />

  const proximas = inscricoes.filter((i) => i.evento && !eventoJaPassou(i.evento.data))
  const passadas = inscricoes.filter((i) => i.evento && eventoJaPassou(i.evento.data))

  function CartaoInscricao({ inscricao }: { inscricao: Inscricao }) {
    const evento = inscricao.evento!
    const passou = eventoJaPassou(evento.data)
    const cancelavel = podeCancelarPelaApp(evento.data)
    return (
      <Cartao>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to={`/evento/${evento.id}`} className="font-bold underline-offset-2 hover:underline">
              {evento.titulo}
            </Link>
            <p className="text-sm text-tinta/60">{dataHora(evento.data)}</p>
            <p className="mt-0.5 text-sm font-medium text-tinta/80">
              {inscricao.tarefa ? inscricao.tarefa.titulo : 'Dia inteiro (geral)'}
            </p>
          </div>
          <Badge className={`shrink-0 ${ESTADO_INSCRICAO_COR[inscricao.estado]}`}>
            {ESTADO_INSCRICAO_LABEL[inscricao.estado]}
          </Badge>
        </div>
        {!passou && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              onClick={() => descarregarICS(evento, inscricao.tarefa?.titulo)}
              className="text-xs font-semibold text-azul underline"
            >
              Adicionar ao calendário
            </button>
            {inscricao.estado !== 'presenca_confirmada' &&
              (cancelavel ? (
                <button
                  onClick={() => cancelar.mutate(inscricao.id)}
                  disabled={cancelar.isPending}
                  className="text-xs font-semibold text-vermelho underline disabled:opacity-40"
                >
                  Cancelar
                </button>
              ) : (
                <span className="text-right text-xs text-tinta/50">Menos de 48h — fala com um Head/Admin para cancelar</span>
              ))}
          </div>
        )}
      </Cartao>
    )
  }

  return (
    <div className="space-y-5">
      <TituloSeccao>As minhas inscrições</TituloSeccao>
      {inscricoes.length === 0 && (
        <Vazio>
          Ainda não tens inscrições.{' '}
          <Link to="/" className="font-semibold text-verde underline">
            Vê os próximos eventos
          </Link>
          .
        </Vazio>
      )}
      {proximas.length > 0 && (
        <div className="space-y-3">
          {proximas.map((i) => (
            <CartaoInscricao key={i.id} inscricao={i} />
          ))}
        </div>
      )}
      {passadas.length > 0 && (
        <>
          <h3 className="pt-2 text-xs font-bold uppercase tracking-widest text-tinta/40">Anteriores</h3>
          <div className="space-y-3 opacity-80">
            {passadas.map((i) => (
              <CartaoInscricao key={i.id} inscricao={i} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
