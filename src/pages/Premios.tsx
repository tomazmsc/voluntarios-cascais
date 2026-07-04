import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { Premio, Resgate } from '../lib/types'
import { ESTADO_RESGATE_COR, ESTADO_RESGATE_LABEL, dataCurta } from '../lib/format'
import { Badge, Botao, Cartao, Spinner, TituloSeccao, Vazio, toast } from '../components/ui'

export default function Premios() {
  const { profile, refreshProfile } = useAuth()
  const queryClient = useQueryClient()
  const [confirmar, setConfirmar] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['premios', profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const [premiosRes, resgatesRes] = await Promise.all([
        supabase.from('premios').select('*').eq('ativo', true).order('custo_pontos'),
        supabase
          .from('resgates')
          .select('*, premio:premios(titulo, custo_pontos)')
          .eq('voluntario_id', profile!.id)
          .order('criado_em', { ascending: false }),
      ])
      if (premiosRes.error) throw premiosRes.error
      return {
        premios: (premiosRes.data ?? []) as Premio[],
        resgates: (resgatesRes.data ?? []) as Resgate[],
      }
    },
  })

  const resgatar = useMutation({
    mutationFn: async (premioId: string) => {
      const { error } = await supabase.rpc('resgatar_premio', { p_premio_id: premioId })
      if (error) throw error
    },
    onSuccess: async () => {
      setConfirmar(null)
      await refreshProfile()
      queryClient.invalidateQueries({ queryKey: ['premios'] })
      toast('O teu prémio foi requisitado ao administrador, que o deve aprovar brevemente.')
    },
    onError: (e: Error) => {
      setConfirmar(null)
      toast(e.message, 'erro')
    },
  })

  if (isLoading || !data || !profile) return <Spinner />
  const saldo = profile.total_pontos

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <TituloSeccao>Prémios</TituloSeccao>
        <span className="rounded-full bg-dourado/20 px-3 py-1 text-sm font-bold text-tinta">
          Saldo: <span className="font-display">{saldo}</span> pts
        </span>
      </div>

      {data.premios.length === 0 && <Vazio>Ainda não há prémios disponíveis.</Vazio>}
      <div className="grid grid-cols-2 gap-3">
        {data.premios.map((premio) => {
          const semSaldo = saldo < premio.custo_pontos
          const semStock = premio.stock <= 0
          const emConfirmacao = confirmar === premio.id
          return (
            <Cartao key={premio.id} className="flex flex-col p-3">
              {premio.imagem_url ? (
                <img src={premio.imagem_url} alt={premio.titulo} className="mb-2 aspect-square w-full rounded-xl object-cover" />
              ) : (
                <div className="mb-2 flex aspect-square w-full items-center justify-center rounded-xl bg-verde/5">
                  <svg viewBox="0 0 24 24" className="h-10 w-10 text-verde/30" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 12 20 22 4 22 4 12" /><rect x="2" y="7" width="20" height="5" /><line x1="12" y1="22" x2="12" y2="7" /><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" /><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
                  </svg>
                </div>
              )}
              <h3 className="text-sm font-bold leading-tight">{premio.titulo}</h3>
              {premio.descricao && <p className="mt-0.5 line-clamp-2 text-xs text-tinta/60">{premio.descricao}</p>}
              <div className="mt-auto pt-2">
                <p className="font-display text-lg text-tinta">
                  <span className="text-dourado">◆</span> {premio.custo_pontos} pts
                </p>
                <p className="mb-2 text-[11px] text-tinta/50">{semStock ? 'Esgotado' : `${premio.stock} em stock`}</p>
                {emConfirmacao ? (
                  <div className="flex gap-1.5">
                    <Botao variante="sucesso" className="flex-1 px-2 py-2 text-xs" disabled={resgatar.isPending} onClick={() => resgatar.mutate(premio.id)}>
                      Confirmar
                    </Botao>
                    <Botao variante="fantasma" className="px-2 py-2 text-xs" onClick={() => setConfirmar(null)}>
                      Não
                    </Botao>
                  </div>
                ) : (
                  <Botao className="w-full px-2 py-2 text-xs" disabled={semSaldo || semStock} onClick={() => setConfirmar(premio.id)}>
                    {semStock ? 'Esgotado' : semSaldo ? 'Pontos insuficientes' : 'Resgatar'}
                  </Botao>
                )}
              </div>
            </Cartao>
          )
        })}
      </div>

      {data.resgates.length > 0 && (
        <>
          <TituloSeccao className="pt-2">Os meus resgates</TituloSeccao>
          <div className="space-y-2">
            {data.resgates.map((resgate) => (
              <Cartao key={resgate.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{resgate.premio?.titulo}</p>
                    <p className="text-xs text-tinta/50">
                      {dataCurta(resgate.criado_em)} · {resgate.premio?.custo_pontos} pts
                    </p>
                  </div>
                  <Badge className={`shrink-0 ${ESTADO_RESGATE_COR[resgate.estado]}`}>{ESTADO_RESGATE_LABEL[resgate.estado]}</Badge>
                </div>
                {resgate.estado === 'aprovado' && resgate.codigo_voucher && (
                  <p className="mt-2 rounded-lg bg-verde/5 px-3 py-2 text-center text-sm">
                    Voucher: <span className="font-display tracking-widest text-verde">{resgate.codigo_voucher}</span>
                    <br />
                    <span className="text-xs text-tinta/60">Mostra este código para levantar o teu prémio.</span>
                  </p>
                )}
              </Cartao>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
