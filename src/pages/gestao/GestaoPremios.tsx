import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { Premio } from '../../lib/types'
import { Badge, Botao, Campo, CampoTexto, Cartao, Spinner, TituloSeccao, Vazio, toast } from '../../components/ui'

export default function GestaoPremios() {
  const queryClient = useQueryClient()
  const [emEdicao, setEmEdicao] = useState<string | null>(null)
  const [mostrarNovo, setMostrarNovo] = useState(false)

  const { data: premios, isLoading } = useQuery({
    queryKey: ['gestao-premios'],
    queryFn: async () => {
      const { data, error } = await supabase.from('premios').select('*').order('custo_pontos')
      if (error) throw error
      return (data ?? []) as Premio[]
    },
  })

  const aoTerminar = () => {
    setEmEdicao(null)
    setMostrarNovo(false)
    queryClient.invalidateQueries({ queryKey: ['gestao-premios'] })
  }

  if (isLoading || !premios) return <Spinner />

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <TituloSeccao>Prémios</TituloSeccao>
        <Botao variante={mostrarNovo ? 'fantasma' : 'primario'} className="px-3 py-2 text-xs" onClick={() => setMostrarNovo(!mostrarNovo)}>
          {mostrarNovo ? 'Fechar' : '+ Novo prémio'}
        </Botao>
      </div>

      {mostrarNovo && (
        <Cartao>
          <FormPremio aoTerminar={aoTerminar} />
        </Cartao>
      )}

      {premios.length === 0 && !mostrarNovo && <Vazio>Ainda não há prémios. Cria o primeiro!</Vazio>}
      {premios.map((premio) => (
        <Cartao key={premio.id}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {premio.imagem_url && <img src={premio.imagem_url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />}
              <div className="min-w-0">
                <p className="truncate font-bold">{premio.titulo}</p>
                <p className="text-xs text-tinta/50">
                  {premio.custo_pontos} pts · {premio.stock} em stock
                </p>
                {!premio.ativo && <Badge className="mt-1 bg-black/5 text-tinta/50">Inativo</Badge>}
              </div>
            </div>
            <button
              onClick={() => setEmEdicao(emEdicao === premio.id ? null : premio.id)}
              className="shrink-0 text-xs font-semibold text-azul underline"
            >
              {emEdicao === premio.id ? 'Fechar' : 'Editar'}
            </button>
          </div>
          {emEdicao === premio.id && (
            <div className="mt-3 border-t border-black/5 pt-3">
              <FormPremio premio={premio} aoTerminar={aoTerminar} />
            </div>
          )}
        </Cartao>
      ))}
    </div>
  )
}

function FormPremio({ premio, aoTerminar }: { premio?: Premio; aoTerminar: () => void }) {
  const [titulo, setTitulo] = useState(premio?.titulo ?? '')
  const [descricao, setDescricao] = useState(premio?.descricao ?? '')
  const [custo, setCusto] = useState(String(premio?.custo_pontos ?? 5))
  const [stock, setStock] = useState(String(premio?.stock ?? 1))
  const [imagemUrl, setImagemUrl] = useState(premio?.imagem_url ?? '')
  const [ativo, setAtivo] = useState(premio?.ativo ?? true)

  const guardar = useMutation({
    mutationFn: async () => {
      const campos = {
        titulo,
        descricao,
        custo_pontos: Number(custo),
        stock: Number(stock),
        imagem_url: imagemUrl || null,
        ativo,
      }
      const { error } = premio
        ? await supabase.from('premios').update(campos).eq('id', premio.id)
        : await supabase.from('premios').insert(campos)
      if (error) throw error
    },
    onSuccess: () => {
      toast(premio ? 'Prémio atualizado.' : 'Prémio criado.')
      aoTerminar()
    },
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  function submeter(e: FormEvent) {
    e.preventDefault()
    guardar.mutate()
  }

  return (
    <form onSubmit={submeter} className="space-y-3">
      <Campo rotulo="Título" required value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      <CampoTexto rotulo="Descrição" rows={2} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Custo (pontos)" type="number" min={1} required value={custo} onChange={(e) => setCusto(e.target.value)} />
        <Campo rotulo="Stock" type="number" min={0} required value={stock} onChange={(e) => setStock(e.target.value)} />
      </div>
      <Campo rotulo="URL da imagem (opcional)" type="url" value={imagemUrl} onChange={(e) => setImagemUrl(e.target.value)} />
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} className="h-4 w-4 accent-[#164F16]" />
        Visível na galeria de prémios
      </label>
      <Botao type="submit" disabled={guardar.isPending} className="w-full">
        {premio ? 'Guardar' : 'Criar prémio'}
      </Botao>
    </form>
  )
}
