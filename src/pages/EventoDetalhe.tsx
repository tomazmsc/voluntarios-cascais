import { useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { Evento, Inscricao, Tarefa } from '../lib/types'
import { ESTADO_INSCRICAO_COR, ESTADO_INSCRICAO_LABEL, dataCompleta, eventoJaPassou, partesData, podeCancelarPelaApp } from '../lib/format'
import { descarregarICS } from '../lib/ics'
import { Badge, Botao, Cartao, Spinner, TituloSeccao, toast } from '../components/ui'

const ESTADOS_ATIVOS = ['inscrito', 'pendente_aprovacao', 'suplente', 'presenca_confirmada']

export default function EventoDetalhe() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['evento', id, profile?.id],
    enabled: !!id && !!profile,
    queryFn: async () => {
      const [eventoRes, tarefasRes, minhasRes] = await Promise.all([
        supabase.from('eventos_publico').select('*').eq('id', id!).single(),
        supabase.from('tarefas_publico').select('*').eq('evento_id', id!).order('criado_em'),
        supabase
          .from('inscricoes')
          .select('*')
          .eq('voluntario_id', profile!.id)
          .eq('evento_id', id!)
          .neq('estado', 'cancelado'),
      ])
      if (eventoRes.error) throw eventoRes.error
      return {
        evento: eventoRes.data as Evento,
        tarefas: (tarefasRes.data ?? []) as Tarefa[],
        minhas: (minhasRes.data ?? []) as Inscricao[],
      }
    },
  })

  const invalidar = () => {
    queryClient.invalidateQueries({ queryKey: ['evento', id] })
    queryClient.invalidateQueries({ queryKey: ['eventos-proximos'] })
    queryClient.invalidateQueries({ queryKey: ['minhas-inscricoes'] })
  }

  const inscrever = useMutation({
    mutationFn: async (tarefaId: string | null) => {
      const { data: estado, error } = await supabase.rpc('inscrever', {
        p_evento_id: id,
        p_tarefa_id: tarefaId,
      })
      if (error) throw error
      return estado as string
    },
    onSuccess: (estado) => {
      invalidar()
      if (estado === 'suplente') toast('Ficaste inscrito como suplente. Se abrir uma vaga, contamos contigo!')
      else if (estado === 'pendente_aprovacao') toast('Pedido registado! A segunda tarefa precisa de aprovação de um Head ou Admin.')
      else toast('Inscrição confirmada. Obrigado por ajudares! 💪')
    },
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  const cancelar = useMutation({
    mutationFn: async (inscricaoId: string) => {
      const { error } = await supabase.rpc('cancelar_inscricao', { p_inscricao_id: inscricaoId })
      if (error) throw error
    },
    onSuccess: () => {
      invalidar()
      toast('Inscrição cancelada.')
    },
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  if (isLoading || !data) return <Spinner />
  const { evento, tarefas, minhas } = data
  const { hora } = partesData(evento.data)
  const passou = eventoJaPassou(evento.data)
  const cancelavel = podeCancelarPelaApp(evento.data)
  const inscricaoGeral = minhas.find((i) => i.tarefa_id === null)
  const minhasTarefas = minhas.filter((i) => i.tarefa_id !== null)
  const temTarefa = minhasTarefas.some((i) => ESTADOS_ATIVOS.includes(i.estado))
  const aTrabalhar = inscrever.isPending || cancelar.isPending

  function rotuloBotao(tarefa: Tarefa) {
    if (evento.estado === 'fechado' || (tarefa.vagas_restantes ?? 0) <= 0) return 'Inscrever como suplente'
    return 'Quero ser voluntário'
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho do evento */}
      <div className="overflow-hidden rounded-2xl bg-verde text-white">
        <div className="p-5">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {evento.estado === 'fechado' && <Badge className="bg-white/15 text-dourado">Fechado — só suplentes</Badge>}
            {passou && <Badge className="bg-white/15 text-white/70">Evento já decorrido</Badge>}
          </div>
          <h1 className="font-display text-2xl uppercase leading-tight">{evento.titulo}</h1>
          <p className="mt-2 text-sm capitalize text-white/80">{dataCompleta(evento.data)}</p>
          <p className="text-sm text-white/80">
            {hora} · {evento.local}
          </p>
        </div>
        {!passou && (
          <button
            onClick={() => descarregarICS(evento, minhasTarefas[0]?.tarefa?.titulo)}
            className="flex w-full items-center justify-center gap-2 border-t border-white/10 bg-white/5 py-3 text-sm font-semibold text-dourado active:bg-white/10"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /><line x1="12" y1="14" x2="12" y2="18" /><line x1="10" y1="16" x2="14" y2="16" />
            </svg>
            Adicionar ao calendário (lembretes incluídos)
          </button>
        )}
      </div>

      {evento.descricao && <p className="whitespace-pre-wrap text-sm leading-relaxed text-tinta/80">{evento.descricao}</p>}

      {/* Inscrição geral */}
      {!passou && (
        <Cartao>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-bold">Dia inteiro (geral)</h3>
              <p className="text-sm text-tinta/60">Inscreve-te para ajudar no que for preciso, sem tarefa fixa.</p>
            </div>
            {inscricaoGeral ? (
              <Badge className={ESTADO_INSCRICAO_COR[inscricaoGeral.estado]}>{ESTADO_INSCRICAO_LABEL[inscricaoGeral.estado]}</Badge>
            ) : (
              <Botao variante="contorno" disabled={aTrabalhar} onClick={() => inscrever.mutate(null)} className="shrink-0">
                Inscrever
              </Botao>
            )}
          </div>
          {inscricaoGeral && inscricaoGeral.estado !== 'presenca_confirmada' && (
            <BotaoCancelar
              cancelavel={cancelavel}
              aTrabalhar={aTrabalhar}
              onCancelar={() => cancelar.mutate(inscricaoGeral.id)}
            />
          )}
        </Cartao>
      )}

      {/* Tarefas */}
      <div className="space-y-3">
        <TituloSeccao>Tarefas</TituloSeccao>
        {tarefas.length === 0 && <p className="text-sm text-tinta/50">Ainda não há tarefas definidas para este evento.</p>}
        {tarefas.map((tarefa) => {
          const minha = minhasTarefas.find((i) => i.tarefa_id === tarefa.id)
          const restantes = tarefa.vagas_restantes ?? 0
          const seriaSegunda = !minha && temTarefa && evento.estado === 'aberto' && restantes > 0
          return (
            <Cartao key={tarefa.id}>
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-bold">{tarefa.titulo}</h3>
                <span className="shrink-0 rounded-lg bg-dourado/20 px-2 py-1 text-xs font-bold text-tinta">
                  {tarefa.pontos} {tarefa.pontos === 1 ? 'ponto' : 'pontos'}
                </span>
              </div>
              {tarefa.descricao && <p className="mt-1 whitespace-pre-wrap text-sm text-tinta/70">{tarefa.descricao}</p>}
              <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-tinta/50">
                {restantes > 0 ? `${restantes} de ${tarefa.vagas} vagas livres` : 'Sem vagas — entra como suplente'}
              </p>
              {!passou && (
                <div className="mt-3">
                  {minha ? (
                    <div className="flex items-center justify-between gap-2">
                      <Badge className={ESTADO_INSCRICAO_COR[minha.estado]}>{ESTADO_INSCRICAO_LABEL[minha.estado]}</Badge>
                      {minha.estado !== 'presenca_confirmada' && (
                        <BotaoCancelar cancelavel={cancelavel} aTrabalhar={aTrabalhar} onCancelar={() => cancelar.mutate(minha.id)} compacto />
                      )}
                    </div>
                  ) : (
                    <>
                      <Botao
                        variante={restantes > 0 && evento.estado === 'aberto' ? 'primario' : 'contorno'}
                        disabled={aTrabalhar}
                        onClick={() => inscrever.mutate(tarefa.id)}
                        className="w-full"
                      >
                        {rotuloBotao(tarefa)}
                      </Botao>
                      {seriaSegunda && (
                        <p className="mt-1.5 text-center text-xs text-tinta/50">
                          Já tens uma tarefa neste evento — esta inscrição fica sujeita a aprovação.
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
            </Cartao>
          )
        })}
      </div>
    </div>
  )
}

function BotaoCancelar({
  cancelavel,
  aTrabalhar,
  onCancelar,
  compacto = false,
}: {
  cancelavel: boolean
  aTrabalhar: boolean
  onCancelar: () => void
  compacto?: boolean
}) {
  if (!cancelavel) {
    return (
      <p className={`text-xs text-tinta/50 ${compacto ? '' : 'mt-3'}`}>
        Faltam menos de 48h — para cancelar, fala com um Head ou Admin.
      </p>
    )
  }
  return (
    <button
      onClick={onCancelar}
      disabled={aTrabalhar}
      className={`text-xs font-semibold text-vermelho underline disabled:opacity-40 ${compacto ? '' : 'mt-3'}`}
    >
      Cancelar inscrição
    </button>
  )
}
