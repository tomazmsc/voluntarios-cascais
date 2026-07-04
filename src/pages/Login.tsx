import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { Botao, Campo } from '../components/ui'

export default function Login() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [erro, setErro] = useState('')
  const [aEnviar, setAEnviar] = useState(false)

  if (session) return <Navigate to="/" replace />

  async function submeter(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setAEnviar(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setAEnviar(false)
    if (error) {
      setErro(error.message === 'Invalid login credentials' ? 'Email ou palavra-passe incorretos.' : error.message)
      return
    }
    navigate('/')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-fundo">
      <div className="bg-verde px-6 pb-10 pt-[calc(env(safe-area-inset-top)+3.5rem)] text-white">
        <img src="/icons/icon-192.png" alt="" className="mb-4 h-14 w-14 rounded-xl" />
        <h1 className="font-display text-3xl uppercase leading-tight">
          Cascais Rugby
          <br />
          <span className="text-dourado">Voluntários</span>
        </h1>
      </div>
      <form onSubmit={submeter} className="mx-auto w-full max-w-sm flex-1 space-y-4 px-6 py-8">
        <Campo rotulo="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Campo rotulo="Palavra-passe" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {erro && <p className="text-sm font-medium text-vermelho">{erro}</p>}
        <Botao type="submit" disabled={aEnviar} className="w-full">
          {aEnviar ? 'A entrar…' : 'Entrar'}
        </Botao>
        <p className="text-center text-sm text-tinta/60">
          Ainda não tens conta?{' '}
          <Link to="/registo" className="font-semibold text-verde underline">
            Regista-te
          </Link>
        </p>
      </form>
    </div>
  )
}
