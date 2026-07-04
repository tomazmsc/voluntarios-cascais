import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { ativarPush, ehIOS, estaInstaladaComoApp, estadoPush, type EstadoPush } from '../lib/push'
import { Botao, Campo, Cartao, Spinner, TituloSeccao, toast } from '../components/ui'

export default function Perfil() {
  const { profile, refreshProfile, sair, isStaff } = useAuth()
  const [nome, setNome] = useState(profile?.nome ?? '')
  const [aGuardar, setAGuardar] = useState(false)
  const [push, setPush] = useState<EstadoPush>('indisponivel')

  useEffect(() => {
    setNome(profile?.nome ?? '')
  }, [profile?.nome])

  useEffect(() => {
    estadoPush().then(setPush)
  }, [])

  if (!profile) return <Spinner />

  async function guardarNome(e: FormEvent) {
    e.preventDefault()
    setAGuardar(true)
    const { error } = await supabase.from('profiles').update({ nome }).eq('id', profile!.id)
    setAGuardar(false)
    if (error) toast(error.message, 'erro')
    else {
      await refreshProfile()
      toast('Nome atualizado.')
    }
  }

  async function ligarPush() {
    try {
      const resultado = await ativarPush(profile!.id)
      setPush(resultado)
      if (resultado === 'ativo') toast('Notificações push ativas neste dispositivo! 🔔')
      else if (resultado === 'negado') toast('Permissão de notificações recusada no navegador.', 'erro')
    } catch (e) {
      toast((e as Error).message, 'erro')
    }
  }

  const mostrarDicaIOS = ehIOS() && !estaInstaladaComoApp()

  return (
    <div className="space-y-5">
      <TituloSeccao>O meu perfil</TituloSeccao>

      <Cartao>
        <form onSubmit={guardarNome} className="space-y-3">
          <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
          <p className="text-xs text-tinta/50">{profile.email}</p>
          <Botao type="submit" variante="contorno" disabled={aGuardar || nome === profile.nome}>
            Guardar
          </Botao>
        </form>
      </Cartao>

      <Cartao>
        <h3 className="font-bold">Notificações push</h3>
        <p className="mt-1 text-sm text-tinta/60">
          Recebe alertas e lembretes diretamente no telemóvel, mesmo com a app fechada.
        </p>
        {mostrarDicaIOS && (
          <p className="mt-2 rounded-lg bg-azul/10 px-3 py-2 text-xs text-azul">
            📱 No iPhone/iPad, as notificações só funcionam com a app instalada: em Safari toca em{' '}
            <strong>Partilhar → Adicionar ao ecrã principal</strong> e abre a app a partir daí.
          </p>
        )}
        <div className="mt-3">
          {push === 'ativo' && <p className="text-sm font-semibold text-verde-vivo">✓ Ativas neste dispositivo</p>}
          {push === 'negado' && (
            <p className="text-sm text-vermelho">Bloqueadas nas definições do navegador. Ativa-as lá e volta a tentar.</p>
          )}
          {push === 'indisponivel' && !mostrarDicaIOS && (
            <p className="text-sm text-tinta/50">Este navegador não suporta notificações push.</p>
          )}
          {(push === 'inativo' || (push === 'indisponivel' && mostrarDicaIOS)) && (
            <Botao onClick={ligarPush} disabled={push === 'indisponivel'}>
              Ativar notificações
            </Botao>
          )}
        </div>
      </Cartao>

      {isStaff && (
        <Cartao>
          <h3 className="font-bold">Gestão</h3>
          <p className="mt-1 text-sm text-tinta/60">Tens acesso ao painel de gestão do clube.</p>
          <Link to="/gestao" className="mt-2 inline-block font-semibold text-verde underline">
            Abrir painel de gestão →
          </Link>
        </Cartao>
      )}

      <Botao variante="perigo" onClick={sair} className="w-full">
        Terminar sessão
      </Botao>

      <p className="pb-4 text-center text-xs text-tinta/40">
        Voluntários · Dramático e Sportivo de Cascais
      </p>
    </div>
  )
}
