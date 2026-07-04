import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

interface AuthCtx {
  session: Session | null
  profile: Profile | null
  aCarregar: boolean
  isStaff: boolean
  isAdmin: boolean
  refreshProfile: () => Promise<void>
  sair: () => Promise<void>
}

const Ctx = createContext<AuthCtx>({
  session: null,
  profile: null,
  aCarregar: true,
  isStaff: false,
  isAdmin: false,
  refreshProfile: async () => {},
  sair: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [aCarregar, setACarregar] = useState(true)

  const carregarProfile = useCallback(async (userId: string) => {
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).single()
    setProfile((data as Profile) ?? null)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      if (data.session) await carregarProfile(data.session.user.id)
      setACarregar(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      setSession(novaSessao)
      if (novaSessao) {
        // fora do callback para não bloquear o cliente supabase
        setTimeout(() => carregarProfile(novaSessao.user.id), 0)
      } else {
        setProfile(null)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [carregarProfile])

  const refreshProfile = useCallback(async () => {
    if (session) await carregarProfile(session.user.id)
  }, [session, carregarProfile])

  const sair = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const tipo = profile?.tipo
  return (
    <Ctx.Provider
      value={{
        session,
        profile,
        aCarregar,
        isStaff: tipo === 'head' || tipo === 'admin',
        isAdmin: tipo === 'admin',
        refreshProfile,
        sair,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useAuth() {
  return useContext(Ctx)
}
