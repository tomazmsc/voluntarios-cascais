import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { Resgate } from '../../lib/types'
import { ESTADO_RESGATE_COR, ESTADO_RESGATE_LABEL, dataHora } from '../../lib/format'
import { Badge, Botao, Cartao, Spinner, TituloSeccao, Vazio, toast } from '../../components/ui'

export default function GestaoResgates() {
  const queryClient = useQueryClient()

  const { data: resgates, isLoading } = useQuery({
    queryKey: ['gestao-resgates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('resgates')
        .select('*, premio:premios(titulo, custo_pontos), voluntario:profiles(nome, email)')
        .order('criado_em', { ascending: false })
      if (error) throw error
      return (data ?? []) as Resgate[]
    },
  })

  const rpc = useMutation({
    mutationFn: async ({ fn, args }: { fn: string; args: Record<string, unknown> }) => {
      const { error } = await supabase.rpc(fn, args)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gestao-resgates'] }),
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  if (isLoading || !resgates) return <Spinner />

  const pedidos = resgates.filter((r) => r.estado === 'pedido')
  const aprovados = resgates.filter((r) => r.estado === 'aprovado')
  const restantes = resgates.filter((r) => r.estado === 'levantado' || r.estado === 'rejeitado')

  function CartaoResgate({ resgate }: { resgate: Resgate }) {
    return (
      <Cartao className="py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-bold">{resgate.premio?.titulo}</p>
            <p className="text-sm text-tinta/70">{resgate.voluntario?.nome || resgate.voluntario?.email}</p>
            <p className="text-xs text-tinta/50">
              {dataHora(resgate.criado_em)} · {resgate.premio?.custo_pontos} pts
            </p>
          </div>
          <Badge className={`shrink-0 ${ESTADO_RESGATE_COR[resgate.estado]}`}>{ESTADO_RESGATE_LABEL[resgate.estado]}</Badge>
        </div>
        {resgate.codigo_voucher && (
          <p className="mt-2 text-sm">
            Voucher: <span className="font-display tracking-widest text-verde">{resgate.codigo_voucher}</span>
          </p>
        )}
        <div className="mt-3 flex gap-2">
          {resgate.estado === 'pedido' && (
            <>
              <Botao
                variante="sucesso"
                className="flex-1 px-3 py-2 text-xs"
                disabled={rpc.isPending}
                onClick={() => rpc.mutate({ fn: 'decidir_resgate', args: { p_resgate_id: resgate.id, p_aprovar: true } })}
              >
                Aprovar (gera voucher)
              </Botao>
              <Botao
                variante="perigo"
                className="flex-1 px-3 py-2 text-xs"
                disabled={rpc.isPending}
                onClick={() => rpc.mutate({ fn: 'decidir_resgate', args: { p_resgate_id: resgate.id, p_aprovar: false } })}
              >
                Rejeitar (devolve pontos)
              </Botao>
            </>
          )}
          {resgate.estado === 'aprovado' && (
            <Botao
              className="flex-1 px-3 py-2 text-xs"
              disabled={rpc.isPending}
              onClick={() => rpc.mutate({ fn: 'marcar_levantado', args: { p_resgate_id: resgate.id } })}
            >
              Marcar como levantado
            </Botao>
          )}
        </div>
      </Cartao>
    )
  }

  return (
    <div className="space-y-4">
      <TituloSeccao>Pedidos por aprovar ({pedidos.length})</TituloSeccao>
      {pedidos.length === 0 && <Vazio>Sem pedidos pendentes.</Vazio>}
      {pedidos.map((r) => (
        <CartaoResgate key={r.id} resgate={r} />
      ))}

      {aprovados.length > 0 && (
        <>
          <TituloSeccao className="pt-2">Por levantar ({aprovados.length})</TituloSeccao>
          {aprovados.map((r) => (
            <CartaoResgate key={r.id} resgate={r} />
          ))}
        </>
      )}

      {restantes.length > 0 && (
        <>
          <h3 className="pt-2 text-xs font-bold uppercase tracking-widest text-tinta/40">Histórico</h3>
          <div className="space-y-2 opacity-80">
            {restantes.map((r) => (
              <CartaoResgate key={r.id} resgate={r} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
