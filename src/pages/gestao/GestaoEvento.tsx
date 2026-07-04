import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { Evento, Inscricao, Tarefa } from '../../lib/types'
import { ESTADO_INSCRICAO_COR, ESTADO_INSCRICAO_LABEL, paraInputDateTime } from '../../lib/format'
import { Badge, Botao, Campo, CampoTexto, Cartao, Spinner, TituloSeccao, toast } from '../../components/ui'

export default function GestaoEvento() {
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['gestao-evento', id],
    enabled: !!id,
    queryFn: async () => {
      const [eventoRes, tarefasRes, inscricoesRes] = await Promise.all([
        supabase.from('eventos').select('*').eq('id', id!).single(),
        supabase.from('tarefas_publico').select('*').eq('evento_id', id!).order('criado_em'),
        supabase
          .from('inscricoes')
          .select('*, voluntario:profiles(id, nome, email), tarefa:tarefas(id, titulo)')
          .eq('evento_id', id!)
          .neq('estado', 'cancelado')
          .order('criado_em'),
      ])
      if (eventoRes.error) throw eventoRes.error
      if (inscricoesRes.error) throw inscricoesRes.error
      return {
        evento: eventoRes.data as Evento,
        tarefas: (tarefasRes.data ?? []) as Tarefa[],
        inscricoes: (inscricoesRes.data ?? []) as Inscricao[],
      }
    },
  })

  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['gestao-evento', id] })

  const rpc = useMutation({
    mutationFn: async ({ fn, args }: { fn: string; args: Record<string, unknown> }) => {
      const { error } = await supabase.rpc(fn, args)
      if (error) throw error
    },
    onSuccess: invalidar,
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  if (isLoading || !data) return <Spinner />
  const { evento, tarefas, inscricoes } = data

  const pendentes = inscricoes.filter((i) => i.estado === 'pendente_aprovacao')
  const geral = inscricoes.filter((i) => i.tarefa_id === null)

  function LinhaInscrito({ inscricao }: { inscricao: Inscricao }) {
    const aTrabalhar = rpc.isPending
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 py-2.5 first:border-t-0">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{inscricao.voluntario?.nome || inscricao.voluntario?.email}</p>
          <Badge className={`mt-0.5 ${ESTADO_INSCRICAO_COR[inscricao.estado]}`}>{ESTADO_INSCRICAO_LABEL[inscricao.estado]}</Badge>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          {inscricao.estado === 'pendente_aprovacao' && (
            <>
              <Botao variante="sucesso" className="px-2.5 py-1.5 text-xs" disabled={aTrabalhar} onClick={() => rpc.mutate({ fn: 'aprovar_inscricao', args: { p_inscricao_id: inscricao.id, p_aprovar: true } })}>
                Aprovar
              </Botao>
              <Botao variante="perigo" className="px-2.5 py-1.5 text-xs" disabled={aTrabalhar} onClick={() => rpc.mutate({ fn: 'aprovar_inscricao', args: { p_inscricao_id: inscricao.id, p_aprovar: false } })}>
                Rejeitar
              </Botao>
            </>
          )}
          {(inscricao.estado === 'inscrito' || inscricao.estado === 'suplente') && (
            <Botao variante="sucesso" className="px-2.5 py-1.5 text-xs" disabled={aTrabalhar} onClick={() => rpc.mutate({ fn: 'confirmar_presenca', args: { p_inscricao_id: inscricao.id, p_confirmar: true } })}>
              ✓ Presença
            </Botao>
          )}
          {inscricao.estado === 'presenca_confirmada' && (
            <Botao variante="contorno" className="px-2.5 py-1.5 text-xs" disabled={aTrabalhar} onClick={() => rpc.mutate({ fn: 'confirmar_presenca', args: { p_inscricao_id: inscricao.id, p_confirmar: false } })}>
              Desmarcar
            </Botao>
          )}
          {inscricao.estado !== 'presenca_confirmada' && (
            <Botao variante="fantasma" className="px-2.5 py-1.5 text-xs text-vermelho" disabled={aTrabalhar} onClick={() => rpc.mutate({ fn: 'cancelar_inscricao', args: { p_inscricao_id: inscricao.id } })}>
              Cancelar
            </Botao>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <FormEvento evento={evento} aoGuardar={invalidar} />

      {pendentes.length > 0 && (
        <Cartao className="border-l-4 border-l-dourado">
          <TituloSeccao className="mb-1 text-base">Pedidos de 2.ª tarefa</TituloSeccao>
          <p className="mb-1 text-xs text-tinta/60">Estes voluntários já têm uma tarefa neste evento e pedem outra.</p>
          {pendentes.map((i) => (
            <div key={i.id}>
              <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-tinta/50">{i.tarefa?.titulo}</p>
              <LinhaInscrito inscricao={i} />
            </div>
          ))}
        </Cartao>
      )}

      <SeccaoTarefas eventoId={evento.id} tarefas={tarefas} inscricoes={inscricoes} LinhaInscrito={LinhaInscrito} aoMudar={invalidar} />

      <Cartao>
        <h3 className="mb-1 font-bold">Dia inteiro (geral)</h3>
        {geral.length === 0 && <p className="py-2 text-sm text-tinta/50">Sem inscrições gerais.</p>}
        {geral.map((i) => (
          <LinhaInscrito key={i.id} inscricao={i} />
        ))}
      </Cartao>
    </div>
  )
}

/* ---------- Editar evento ---------- */

function FormEvento({ evento, aoGuardar }: { evento: Evento; aoGuardar: () => void }) {
  const [aberto, setAberto] = useState(false)
  const [titulo, setTitulo] = useState(evento.titulo)
  const [dataEvento, setDataEvento] = useState(paraInputDateTime(evento.data))
  const [local, setLocal] = useState(evento.local)
  const [descricao, setDescricao] = useState(evento.descricao ?? '')

  const guardar = useMutation({
    mutationFn: async (campos: Partial<Evento>) => {
      const { error } = await supabase.from('eventos').update(campos).eq('id', evento.id)
      if (error) throw error
    },
    onSuccess: () => {
      aoGuardar()
      toast('Evento atualizado.')
    },
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  function submeter(e: FormEvent) {
    e.preventDefault()
    guardar.mutate({ titulo, data: new Date(dataEvento).toISOString(), local, descricao })
    setAberto(false)
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-verde text-white">
      <div className="flex items-start justify-between gap-2 p-4">
        <div>
          <h1 className="font-display text-xl uppercase leading-tight">{evento.titulo}</h1>
          <p className="mt-1 text-sm text-white/70">
            {new Date(evento.data).toLocaleString('pt-PT', { dateStyle: 'medium', timeStyle: 'short' })} · {evento.local}
          </p>
        </div>
        <Badge className={evento.estado === 'aberto' ? 'bg-verde-vivo text-white' : 'bg-white/15 text-dourado'}>
          {evento.estado === 'aberto' ? 'Aberto' : 'Fechado'}
        </Badge>
      </div>
      <div className="flex border-t border-white/10">
        <button onClick={() => setAberto(!aberto)} className="flex-1 py-2.5 text-sm font-semibold text-white/90 active:bg-white/10">
          {aberto ? 'Fechar edição' : 'Editar'}
        </button>
        <button
          onClick={() => guardar.mutate({ estado: evento.estado === 'aberto' ? 'fechado' : 'aberto' })}
          disabled={guardar.isPending}
          className="flex-1 border-l border-white/10 py-2.5 text-sm font-semibold text-dourado active:bg-white/10"
        >
          {evento.estado === 'aberto' ? 'Fechar inscrições' : 'Reabrir inscrições'}
        </button>
      </div>
      {aberto && (
        <form onSubmit={submeter} className="space-y-3 bg-white p-4 text-tinta">
          <Campo rotulo="Título" required value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          <Campo rotulo="Data e hora" type="datetime-local" required value={dataEvento} onChange={(e) => setDataEvento(e.target.value)} />
          <Campo rotulo="Local" required value={local} onChange={(e) => setLocal(e.target.value)} />
          <CampoTexto rotulo="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          <Botao type="submit" disabled={guardar.isPending} className="w-full">
            Guardar alterações
          </Botao>
        </form>
      )}
    </div>
  )
}

/* ---------- Tarefas ---------- */

function SeccaoTarefas({
  eventoId,
  tarefas,
  inscricoes,
  LinhaInscrito,
  aoMudar,
}: {
  eventoId: string
  tarefas: Tarefa[]
  inscricoes: Inscricao[]
  LinhaInscrito: (props: { inscricao: Inscricao }) => JSX.Element
  aoMudar: () => void
}) {
  const [mostrarNova, setMostrarNova] = useState(false)
  const [emEdicao, setEmEdicao] = useState<string | null>(null)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <TituloSeccao>Tarefas e inscritos</TituloSeccao>
        <Botao variante={mostrarNova ? 'fantasma' : 'primario'} className="px-3 py-2 text-xs" onClick={() => setMostrarNova(!mostrarNova)}>
          {mostrarNova ? 'Fechar' : '+ Nova tarefa'}
        </Botao>
      </div>

      {mostrarNova && (
        <Cartao>
          <FormTarefa
            eventoId={eventoId}
            aoTerminar={() => {
              setMostrarNova(false)
              aoMudar()
            }}
          />
        </Cartao>
      )}

      {tarefas.length === 0 && !mostrarNova && <p className="text-sm text-tinta/50">Ainda não há tarefas. Cria a primeira!</p>}

      {tarefas.map((tarefa) => {
        const inscritosDaTarefa = inscricoes.filter((i) => i.tarefa_id === tarefa.id && i.estado !== 'pendente_aprovacao')
        return (
          <Cartao key={tarefa.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold">{tarefa.titulo}</h3>
                <p className="text-xs text-tinta/50">
                  {tarefa.vagas_restantes ?? 0} de {tarefa.vagas} vagas livres · {tarefa.pontos} {tarefa.pontos === 1 ? 'ponto' : 'pontos'}
                </p>
              </div>
              <button
                onClick={() => setEmEdicao(emEdicao === tarefa.id ? null : tarefa.id)}
                className="shrink-0 text-xs font-semibold text-azul underline"
              >
                {emEdicao === tarefa.id ? 'Fechar' : 'Editar'}
              </button>
            </div>

            {emEdicao === tarefa.id && (
              <div className="mt-3 border-t border-black/5 pt-3">
                <FormTarefa
                  eventoId={eventoId}
                  tarefa={tarefa}
                  aoTerminar={() => {
                    setEmEdicao(null)
                    aoMudar()
                  }}
                />
              </div>
            )}

            <div className="mt-2">
              {inscritosDaTarefa.length === 0 ? (
                <p className="py-2 text-sm text-tinta/40">Sem inscritos.</p>
              ) : (
                inscritosDaTarefa.map((i) => <LinhaInscrito key={i.id} inscricao={i} />)
              )}
            </div>
          </Cartao>
        )
      })}
    </div>
  )
}

function FormTarefa({ eventoId, tarefa, aoTerminar }: { eventoId: string; tarefa?: Tarefa; aoTerminar: () => void }) {
  const [titulo, setTitulo] = useState(tarefa?.titulo ?? '')
  const [descricao, setDescricao] = useState(tarefa?.descricao ?? '')
  const [vagas, setVagas] = useState(String(tarefa?.vagas ?? 2))
  const [pontos, setPontos] = useState(String(tarefa?.pontos ?? 1))

  const guardar = useMutation({
    mutationFn: async () => {
      const campos = { titulo, descricao, vagas: Number(vagas), pontos: Number(pontos) }
      if (tarefa) {
        const { error } = await supabase.from('tarefas').update(campos).eq('id', tarefa.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('tarefas').insert({ ...campos, evento_id: eventoId })
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast(tarefa ? 'Tarefa atualizada.' : 'Tarefa criada.')
      aoTerminar()
    },
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  const apagar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('tarefas').delete().eq('id', tarefa!.id)
      if (error) throw error
    },
    onSuccess: () => {
      toast('Tarefa apagada.')
      aoTerminar()
    },
    onError: () => toast('Não foi possível apagar — a tarefa já tem inscrições.', 'erro'),
  })

  function submeter(e: FormEvent) {
    e.preventDefault()
    guardar.mutate()
  }

  return (
    <form onSubmit={submeter} className="space-y-3">
      <Campo rotulo="Título" required value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      <CampoTexto rotulo="Descrição (o que envolve esta tarefa)" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Vagas" type="number" min={1} required value={vagas} onChange={(e) => setVagas(e.target.value)} />
        <Campo rotulo="Pontos" type="number" min={0} required value={pontos} onChange={(e) => setPontos(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <Botao type="submit" disabled={guardar.isPending} className="flex-1">
          {tarefa ? 'Guardar' : 'Criar tarefa'}
        </Botao>
        {tarefa && (
          <Botao type="button" variante="perigo" disabled={apagar.isPending} onClick={() => apagar.mutate()}>
            Apagar
          </Botao>
        )}
      </div>
    </form>
  )
}
