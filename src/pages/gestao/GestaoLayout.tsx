import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'

export default function GestaoLayout() {
  const { isAdmin } = useAuth()

  const separadores = [
    { para: '/gestao', rotulo: 'Eventos', fim: true },
    { para: '/gestao/voluntarios', rotulo: 'Voluntários' },
    { para: '/gestao/alertas', rotulo: 'Alertas' },
    ...(isAdmin
      ? [
          { para: '/gestao/premios', rotulo: 'Prémios' },
          { para: '/gestao/resgates', rotulo: 'Resgates' },
        ]
      : []),
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="rounded-md bg-verde px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-dourado">
          Gestão
        </span>
      </div>
      <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1">
        {separadores.map((s) => (
          <NavLink
            key={s.para}
            to={s.para}
            end={s.fim}
            className={({ isActive }) =>
              `shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                isActive ? 'bg-verde text-white' : 'bg-white text-tinta/60'
              }`
            }
          >
            {s.rotulo}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  )
}
