import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import type { Alerta, AlertaLeitura } from '../../lib/types'
import { dataHora } from '../../lib/format'
import { Botao, CampoTexto, Cartao, Spinner, TituloSeccao, Vazio, toast } from '../../components/ui'

export default function GestaoAlertas() {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const [mensagem, setMensagem] = useState('')
  const [expandido, setExpandido] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['gestao-alertas'],
    queryFn: async () => {
      const [alertasRes, leiturasRes] = await Promise.all([
        supabase.from('alertas_publico').select('*').order('criado_em', { ascending: false }),
        supabase.from('alertas_leituras').select('*, voluntario:profiles(nome, email)'),
      ])
      if (alertasRes.error) throw alertasRes.error
      if (leiturasRes.error) throw leiturasRes.error
      return {
        alertas: (alertasRes.data ?? []) as Alerta[],
        leituras: (leiturasRes.data ?? []) as AlertaLeitura[],
      }
    },
  })

  const enviar = useMutation({
    mutationFn: async () => {
      const { data: alerta, error } = await supabase
        .from('alertas')
        .insert({ autor_id: profile!.id, mensagem })
        .select()
        .single()
      if (error) throw error

      // Push é "melhor esforço": se falhar, o alerta in-app já foi criado.
      try {
        await supabase.functions.invoke('send-push', {
          body: { title: 'Cascais Rugby — Alerta', body: mensagem, url: '/alertas' },
        })
      } catch {
        // sem push configurado ainda — o centro de alertas cobre
      }
      return alerta
    },
    onSuccess: () => {
      setMensagem('')
      queryClient.invalidateQueries({ queryKey: ['gestao-alertas'] })
      toast('Alerta enviado a todos os voluntários. 📣')
    },
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  function submeter(e: FormEvent) {
    e.preventDefault()
    if (mensagem.trim()) enviar.mutate()
  }

  if (isLoading || !data) return <Spinner />

  return (
    <div className="space-y-4">
      <TituloSeccao>Enviar alerta</TituloSeccao>
      <Cartao>
        <form onSubmit={submeter} className="space-y-3">
          <CampoTexto
            rotulo="Mensagem para todos os voluntários"
            required
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            placeholder="Ex.: O evento de sábado começa às 9h em vez das 10h!"
          />
          <p className="text-xs text-tinta/50">
            Vai aparecer no centro de alertas de todos e ser enviado por push a quem tem notificações ativas.
          </p>
          <Botao type="submit" disabled={enviar.isPending || !mensagem.trim()} className="w-full">
            {enviar.isPending ? 'A enviar…' : 'Enviar a todos'}
          </Botao>
        </form>
      </Cartao>

      <TituloSeccao className="pt-2">Alertas enviados</TituloSeccao>
      {data.alertas.length === 0 && <Vazio>Ainda não foram enviados alertas.</Vazio>}
      {data.alertas.map((alerta) => {
        const leituras = data.leituras.filter((l) => l.alerta_id === alerta.id)
        const lidos = leituras.filter((l) => l.lida)
        const aberto = expandido === alerta.id
        return (
          <Cartao key={alerta.id}>
            <p className="whitespace-pre-wrap text-sm">{alerta.mensagem}</p>
            <p className="mt-2 text-xs text-tinta/50">
              {alerta.autor_nome} · {dataHora(alerta.criado_em)}
            </p>
            <button
              onClick={() => setExpandido(aberto ? null : alerta.id)}
              className="mt-2 text-xs font-semibold text-azul underline"
            >
              {lidos.length}/{leituras.length} leram {aberto ? '▲' : '▼'}
            </button>
            {aberto && (
              <ul className="mt-2 space-y-1 border-t border-black/5 pt-2">
                {leituras
                  .sort((a, b) => Number(b.lida) - Number(a.lida))
                  .map((l) => (
                    <li key={l.id} className="flex items-center justify-between text-xs">
                      <span>{l.voluntario?.nome || l.voluntario?.email}</span>
                      {l.lida ? (
                        <span className="font-semibold text-verde-vivo">
                          ✓ {l.lida_em ? dataHora(l.lida_em) : 'lido'}
                        </span>
                      ) : (
                        <span className="text-tinta/40">por ler</span>
                      )}
                    </li>
                  ))}
              </ul>
            )}
          </Cartao>
        )
      })}
    </div>
  )
}
