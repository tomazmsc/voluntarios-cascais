import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { Botao, Campo } from '../components/ui'

export default function Registo() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [erro, setErro] = useState('')
  const [confirmarEmail, setConfirmarEmail] = useState(false)
  const [aEnviar, setAEnviar] = useState(false)

  if (session) return <Navigate to="/" replace />

  async function submeter(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setAEnviar(true)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { nome } },
    })
    setAEnviar(false)
    if (error) {
      setErro(error.message)
      return
    }
    // Se a confirmação de email estiver ativa no Supabase, não há sessão imediata.
    if (!data.session) {
      setConfirmarEmail(true)
      return
    }
    navigate('/')
  }

  if (confirmarEmail) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-fundo p-6">
        <div className="max-w-sm rounded-2xl bg-white p-6 text-center">
          <h1 className="font-display mb-2 text-2xl uppercase text-verde">Verifica o teu email</h1>
          <p className="text-sm text-tinta/70">
            Enviámos-te um link de confirmação para <strong>{email}</strong>. Abre-o e volta aqui para entrar.
          </p>
          <Link to="/login" className="mt-4 inline-block font-semibold text-verde underline">
            Ir para o login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-fundo">
      <div className="bg-verde px-6 pb-8 pt-[calc(env(safe-area-inset-top)+3rem)] text-white">
        <h1 className="font-display text-3xl uppercase">Criar conta</h1>
        <p className="mt-1 text-sm text-white/70">Junta-te aos voluntários do Cascais Rugby.</p>
      </div>
      <form onSubmit={submeter} className="mx-auto w-full max-w-sm flex-1 space-y-4 px-6 py-8">
        <Campo rotulo="Nome" required autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        <Campo rotulo="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Campo rotulo="Palavra-passe" type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {erro && <p className="text-sm font-medium text-vermelho">{erro}</p>}
        <Botao type="submit" disabled={aEnviar} className="w-full">
          {aEnviar ? 'A criar…' : 'Criar conta'}
        </Botao>
        <p className="text-center text-sm text-tinta/60">
          Já tens conta?{' '}
          <Link to="/login" className="font-semibold text-verde underline">
            Entrar
          </Link>
        </p>
      </form>
    </div>
  )
}
