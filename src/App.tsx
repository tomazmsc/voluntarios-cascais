import { Route, Routes } from 'react-router-dom'
import { envConfigurado } from './lib/supabase'
import Layout from './components/Layout'
import { RotaAdmin, RotaProtegida, RotaStaff } from './components/Guards'
import Login from './pages/Login'
import Registo from './pages/Registo'
import Eventos from './pages/Eventos'
import EventoDetalhe from './pages/EventoDetalhe'
import Inscricoes from './pages/Inscricoes'
import Pontos from './pages/Pontos'
import Premios from './pages/Premios'
import Alertas from './pages/Alertas'
import Perfil from './pages/Perfil'
import GestaoLayout from './pages/gestao/GestaoLayout'
import GestaoEventos from './pages/gestao/GestaoEventos'
import GestaoEvento from './pages/gestao/GestaoEvento'
import GestaoPremios from './pages/gestao/GestaoPremios'
import GestaoResgates from './pages/gestao/GestaoResgates'
import GestaoVoluntarios from './pages/gestao/GestaoVoluntarios'
import GestaoAlertas from './pages/gestao/GestaoAlertas'

function EcraSetup() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-fundo p-6">
      <div className="max-w-md rounded-2xl bg-white p-6">
        <h1 className="font-display mb-3 text-2xl uppercase text-verde">Configuração em falta</h1>
        <p className="mb-3 text-sm">
          As variáveis de ambiente do Supabase não estão definidas. Copia <code className="rounded bg-black/5 px-1">.env.example</code> para{' '}
          <code className="rounded bg-black/5 px-1">.env</code> e preenche <code className="rounded bg-black/5 px-1">VITE_SUPABASE_URL</code> e{' '}
          <code className="rounded bg-black/5 px-1">VITE_SUPABASE_ANON_KEY</code>.
        </p>
        <p className="text-sm text-tinta/60">Instruções completas no README.md.</p>
      </div>
    </div>
  )
}

export default function App() {
  if (!envConfigurado) return <EcraSetup />

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/registo" element={<Registo />} />

      <Route element={<RotaProtegida />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Eventos />} />
          <Route path="/evento/:id" element={<EventoDetalhe />} />
          <Route path="/inscricoes" element={<Inscricoes />} />
          <Route path="/pontos" element={<Pontos />} />
          <Route path="/premios" element={<Premios />} />
          <Route path="/alertas" element={<Alertas />} />
          <Route path="/perfil" element={<Perfil />} />

          <Route element={<RotaStaff />}>
            <Route path="/gestao" element={<GestaoLayout />}>
              <Route index element={<GestaoEventos />} />
              <Route path="evento/:id" element={<GestaoEvento />} />
              <Route path="voluntarios" element={<GestaoVoluntarios />} />
              <Route path="alertas" element={<GestaoAlertas />} />
              <Route element={<RotaAdmin />}>
                <Route path="premios" element={<GestaoPremios />} />
                <Route path="resgates" element={<GestaoResgates />} />
              </Route>
            </Route>
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}
