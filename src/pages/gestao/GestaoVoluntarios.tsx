import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import type { Profile } from '../../lib/types'
import { Badge, Cartao, Spinner, TituloSeccao, Vazio, toast } from '../../components/ui'

const TIPO_LABEL: Record<Profile['tipo'], string> = {
  voluntario: 'Voluntário',
  head: 'Head',
  admin: 'Admin',
}

export default function GestaoVoluntarios() {
  const { isAdmin, profile } = useAuth()
  const queryClient = useQueryClient()

  const { data: voluntarios, isLoading } = useQuery({
    queryKey: ['gestao-voluntarios'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('total_pontos', { ascending: false })
      if (error) throw error
      return (data ?? []) as Profile[]
    },
  })

  const mudarTipo = useMutation({
    mutationFn: async ({ id, tipo }: { id: string; tipo: Profile['tipo'] }) => {
      const { error } = await supabase.from('profiles').update({ tipo }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gestao-voluntarios'] })
      toast('Papel atualizado.')
    },
    onError: (e: Error) => toast(e.message, 'erro'),
  })

  if (isLoading || !voluntarios) return <Spinner />

  return (
    <div className="space-y-3">
      <TituloSeccao>Voluntários ({voluntarios.length})</TituloSeccao>
      {voluntarios.length === 0 && <Vazio>Ainda não há voluntários registados.</Vazio>}
      {voluntarios.map((v) => (
        <Cartao key={v.id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="truncate font-bold">
              {v.nome || v.email}
              {v.id === profile?.id && <span className="text-tinta/40"> (tu)</span>}
            </p>
            <p className="truncate text-xs text-tinta/50">{v.email}</p>
            <div className="mt-1 flex items-center gap-2">
              <Badge
                className={
                  v.tipo === 'admin'
                    ? 'bg-vermelho/10 text-vermelho'
                    : v.tipo === 'head'
                      ? 'bg-azul/10 text-azul'
                      : 'bg-black/5 text-tinta/60'
                }
              >
                {TIPO_LABEL[v.tipo]}
              </Badge>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-display text-2xl text-verde">{v.total_pontos}</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-tinta/40">pts</p>
            {isAdmin && v.tipo !== 'admin' && v.id !== profile?.id && (
              <button
                onClick={() => mudarTipo.mutate({ id: v.id, tipo: v.tipo === 'head' ? 'voluntario' : 'head' })}
                disabled={mudarTipo.isPending}
                className="mt-1 text-xs font-semibold text-azul underline disabled:opacity-40"
              >
                {v.tipo === 'head' ? 'Despromover' : 'Promover a Head'}
              </button>
            )}
          </div>
        </Cartao>
      ))}
    </div>
  )
}
