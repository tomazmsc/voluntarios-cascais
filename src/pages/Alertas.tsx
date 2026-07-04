import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { Alerta, AlertaLeitura, Notificacao } from '../lib/types'
import { dataHora } from '../lib/format'
import { Botao, Cartao, Spinner, TituloSeccao, Vazio } from '../components/ui'

type Separador = 'alertas' | 'notificacoes'

export default function Alertas() {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const [separador, setSeparador] = useState<Separador>('alertas')

  const { data, isLoading } = useQuery({
    queryKey: ['alertas-e-notificacoes', profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const [alertasRes, leiturasRes, notifRes] = await Promise.all([
        supabase.from('alertas_publico').select('*').order('criado_em', { ascending: false }),
        supabase.from('alertas_leituras').select('*').eq('voluntario_id', profile!.id),
        supabase
          .from('notificacoes')
          .select('*')
          .eq('voluntario_id', profile!.id)
          .order('criado_em', { ascending: false })
          .limit(50),
      ])
      if (alertasRes.error) throw alertasRes.error
      return {
        alertas: (alertasRes.data ?? []) as Alerta[],
        leituras: (leiturasRes.data ?? []) as AlertaLeitura[],
        notificacoes: (notifRes.data ?? []) as Notificacao[],
      }
    },
  })

  const marcarAlertaLido = useMutation({
    mutationFn: async (alertaId: string) => {
      const { error } = await supabase
        .from('alertas_leituras')
        .update({ lida: true, lida_em: new Date().toISOString() })
        .eq('alerta_id', alertaId)
        .eq('voluntario_id', profile!.id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alertas-e-notificacoes'] })
      queryClient.invalidateQueries({ queryKey: ['por-ler'] })
    },
  })

  // Ao abrir o separador de notificações, marca-as todas como lidas.
  const haNotifPorLer = data?.notificacoes.some((n) => !n.lida) ?? false
  useEffect(() => {
    if (separador !== 'notificacoes' || !profile || !haNotifPorLer) return
    supabase
      .from('notificacoes')
      .update({ lida: true })
      .eq('voluntario_id', profile.id)
      .eq('lida', false)
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ['alertas-e-notificacoes'] })
        queryClient.invalidateQueries({ queryKey: ['por-ler'] })
      })
  }, [separador, profile, haNotifPorLer, queryClient])

  if (isLoading || !data) return <Spinner />

  const lidaPorAlerta = new Map(data.leituras.map((l) => [l.alerta_id, l.lida]))
  const alertasPorLer = data.alertas.filter((a) => lidaPorAlerta.get(a.id) === false).length
  const notifPorLer = data.notificacoes.filter((n) => !n.lida).length

  return (
    <div className="space-y-4">
      <div className="flex rounded-xl bg-black/5 p-1">
        {(
          [
            ['alertas', `Alertas${alertasPorLer > 0 ? ` (${alertasPorLer})` : ''}`],
            ['notificacoes', `Notificações${notifPorLer > 0 ? ` (${notifPorLer})` : ''}`],
          ] as [Separador, string][]
        ).map(([chave, rotulo]) => (
          <button
            key={chave}
            onClick={() => setSeparador(chave)}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
              separador === chave ? 'bg-white text-verde shadow-sm' : 'text-tinta/50'
            }`}
          >
            {rotulo}
          </button>
        ))}
      </div>

      {separador === 'alertas' ? (
        <div className="space-y-3">
          <TituloSeccao>Centro de alertas</TituloSeccao>
          {data.alertas.length === 0 && <Vazio>Sem alertas por agora.</Vazio>}
          {data.alertas.map((alerta) => {
            const lido = lidaPorAlerta.get(alerta.id) !== false
            return (
              <Cartao key={alerta.id} className={lido ? 'opacity-75' : 'border-l-4 border-l-vermelho'}>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{alerta.mensagem}</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <p className="text-xs text-tinta/50">
                    {alerta.autor_nome ?? 'Equipa'} · {dataHora(alerta.criado_em)}
                  </p>
                  {!lido && (
                    <Botao
                      variante="contorno"
                      className="px-3 py-1.5 text-xs"
                      disabled={marcarAlertaLido.isPending}
                      onClick={() => marcarAlertaLido.mutate(alerta.id)}
                    >
                      Marcar como lido
                    </Botao>
                  )}
                </div>
              </Cartao>
            )
          })}
        </div>
      ) : (
        <div className="space-y-2">
          <TituloSeccao>Notificações</TituloSeccao>
          {data.notificacoes.length === 0 && <Vazio>Sem notificações.</Vazio>}
          {data.notificacoes.map((n) => (
            <Cartao key={n.id} className={`py-3 ${n.lida ? 'opacity-70' : ''}`}>
              <p className="text-sm">{n.mensagem}</p>
              <p className="mt-1 text-xs text-tinta/50">{dataHora(n.criado_em)}</p>
            </Cartao>
          ))}
        </div>
      )}
    </div>
  )
}
