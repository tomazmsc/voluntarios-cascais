import { NavLink, Outlet, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'

function IconeCalendario() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}
function IconeLista() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  )
}
function IconePontos() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="6" /><path d="M15.5 13.5L17 22l-5-3-5 3 1.5-8.5" />
    </svg>
  )
}
function IconePremio() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 12 20 22 4 22 4 12" /><rect x="2" y="7" width="20" height="5" /><line x1="12" y1="22" x2="12" y2="7" /><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" /><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
    </svg>
  )
}
function IconeSino() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  )
}

const ITENS = [
  { para: '/', rotulo: 'Eventos', icone: <IconeCalendario /> },
  { para: '/inscricoes', rotulo: 'Inscrições', icone: <IconeLista /> },
  { para: '/pontos', rotulo: 'Pontos', icone: <IconePontos /> },
  { para: '/premios', rotulo: 'Prémios', icone: <IconePremio /> },
  { para: '/alertas', rotulo: 'Alertas', icone: <IconeSino /> },
]

export default function Layout() {
  const { profile, isStaff } = useAuth()

  const { data: porLer } = useQuery({
    queryKey: ['por-ler', profile?.id],
    enabled: !!profile,
    refetchInterval: 60_000,
    queryFn: async () => {
      const [notif, alertas] = await Promise.all([
        supabase
          .from('notificacoes')
          .select('id', { count: 'exact', head: true })
          .eq('voluntario_id', profile!.id)
          .eq('lida', false),
        supabase
          .from('alertas_leituras')
          .select('id', { count: 'exact', head: true })
          .eq('voluntario_id', profile!.id)
          .eq('lida', false),
      ])
      return (notif.count ?? 0) + (alertas.count ?? 0)
    },
  })

  return (
    <div className="min-h-dvh bg-fundo">
      <header className="sticky top-0 z-40 bg-verde pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/icons/icon-192.png" alt="" className="h-9 w-9 rounded-lg" />
            <div className="leading-tight">
              <div className="font-display text-base uppercase tracking-wide">Cascais Rugby</div>
              <div className="text-[11px] font-medium uppercase tracking-widest text-white/70">Voluntários</div>
            </div>
          </Link>
          <div className="flex items-center gap-1">
            {isStaff && (
              <Link to="/gestao" className="rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wide text-dourado" aria-label="Painel de gestão">
                Gestão
              </Link>
            )}
            <Link to="/perfil" className="rounded-lg p-2" aria-label="O meu perfil">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
              </svg>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pb-28 pt-4">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-2xl">
          {ITENS.map((item) => (
            <NavLink
              key={item.para}
              to={item.para}
              end={item.para === '/'}
              className={({ isActive }) =>
                `relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold ${
                  isActive ? 'text-verde' : 'text-tinta/40'
                }`
              }
            >
              {item.rotulo === 'Alertas' && (porLer ?? 0) > 0 && (
                <span className="absolute right-1/2 top-1 min-w-4 -translate-y-0 translate-x-4 rounded-full bg-vermelho px-1 text-center text-[9px] font-bold leading-4 text-white">
                  {porLer}
                </span>
              )}
              {item.icone}
              {item.rotulo}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
