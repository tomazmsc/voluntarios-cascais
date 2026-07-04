import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { Spinner } from './ui'

/** Exige sessão iniciada. */
export function RotaProtegida() {
  const { session, aCarregar } = useAuth()
  if (aCarregar) return <Spinner />
  if (!session) return <Navigate to="/login" replace />
  return <Outlet />
}

/** Exige tipo head ou admin. */
export function RotaStaff() {
  const { profile, aCarregar } = useAuth()
  if (aCarregar || (!profile && aCarregar)) return <Spinner />
  if (!profile) return <Spinner />
  if (profile.tipo !== 'head' && profile.tipo !== 'admin') return <Navigate to="/" replace />
  return <Outlet />
}

/** Exige tipo admin. */
export function RotaAdmin() {
  const { profile } = useAuth()
  if (!profile) return <Spinner />
  if (profile.tipo !== 'admin') return <Navigate to="/gestao" replace />
  return <Outlet />
}
