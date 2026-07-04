import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { Evento } from '../../lib/types'
import { dataHora, eventoJaPassou } from '../../lib/format'
import { Badge, Botao, Campo, CampoTexto, Cartao, Spinner, TituloSeccao, Vazio, toast } from '../../components/ui'

export default function GestaoEventos() {
  const queryClient = useQueryClient()
  const [mostrarForm, setMostrarForm] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [dataEvento, setDataEvento] = useState('')
  const [local, setLocal] = useState('')
  const [descricao, setDescricao] = useState('')

  const { data: eventos, isLoading } = useQuery({
    queryKey: ['gestao-eventos'],
    queryFn: async () => {
      const { data, error } = await supabase.from('eventos_publico').select('*').order('data', { ascending: false })
      if (error) throw error
      return (data ?? []) as Evento[]
    },
  })

  const criar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('eventos').insert({
        titulo,
        data: new Date(dataEvento).toISOString(),
        local,
        descricao,
      })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gestao-eventos'] })
      setMostrarForm(false)
      setTitulo('')
      setDataEvento('')
      setLocal('')
      setDescricao('')
      toast('Evento criado.')
    },
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  function submeter(e: FormEvent) {
    e.preventDefault()
    criar.mutate()
  }

  if (isLoading || !eventos) return <Spinner />

  const futuros = eventos.filter((e) => !eventoJaPassou(e.data))
  const passados = eventos.filter((e) => eventoJaPassou(e.data))

  function LinhaEvento({ evento }: { evento: Evento }) {
    return (
      <Link to={`/gestao/evento/${evento.id}`} className="block">
        <Cartao className="flex items-center justify-between gap-3 py-3 active:bg-black/[.02]">
          <div className="min-w-0">
            <p className="truncate font-bold">{evento.titulo}</p>
            <p className="text-sm text-tinta/60">
              {dataHora(evento.data)} · {evento.local}
            </p>
          </div>
          <Badge className={evento.estado === 'aberto' ? 'bg-verde-vivo/15 text-verde-vivo' : 'bg-azul/10 text-azul'}>
            {evento.estado === 'aberto' ? 'Aberto' : 'Fechado'}
          </Badge>
        </Cartao>
      </Link>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <TituloSeccao>Eventos</TituloSeccao>
        <Botao variante={mostrarForm ? 'fantasma' : 'primario'} className="px-3 py-2 text-xs" onClick={() => setMostrarForm(!mostrarForm)}>
          {mostrarForm ? 'Fechar' : '+ Novo evento'}
        </Botao>
      </div>

      {mostrarForm && (
        <Cartao>
          <form onSubmit={submeter} className="space-y-3">
            <Campo rotulo="Título" required value={titulo} onChange={(e) => setTitulo(e.target.value)} />
            <Campo rotulo="Data e hora" type="datetime-local" required value={dataEvento} onChange={(e) => setDataEvento(e.target.value)} />
            <Campo rotulo="Local" required value={local} onChange={(e) => setLocal(e.target.value)} />
            <CampoTexto rotulo="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
            <Botao type="submit" disabled={criar.isPending} className="w-full">
              Criar evento
            </Botao>
          </form>
        </Cartao>
      )}

      {eventos.length === 0 && <Vazio>Ainda não há eventos. Cria o primeiro!</Vazio>}
      <div className="space-y-2">
        {futuros.map((e) => (
          <LinhaEvento key={e.id} evento={e} />
        ))}
      </div>
      {passados.length > 0 && (
        <>
          <h3 className="pt-2 text-xs font-bold uppercase tracking-widest text-tinta/40">Anteriores</h3>
          <div className="space-y-2 opacity-80">
            {passados.map((e) => (
              <LinhaEvento key={e.id} evento={e} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
