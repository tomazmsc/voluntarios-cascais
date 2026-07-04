import type { EstadoInscricao, EstadoResgate } from './types'

export const ESTADO_INSCRICAO_LABEL: Record<EstadoInscricao, string> = {
  inscrito: 'Inscrito',
  pendente_aprovacao: 'Aguarda aprovação',
  suplente: 'Suplente',
  presenca_confirmada: 'Presença confirmada',
  cancelado: 'Cancelado',
}

export const ESTADO_INSCRICAO_COR: Record<EstadoInscricao, string> = {
  inscrito: 'bg-verde/10 text-verde',
  pendente_aprovacao: 'bg-dourado/20 text-tinta',
  suplente: 'bg-azul/10 text-azul',
  presenca_confirmada: 'bg-verde-vivo/15 text-verde-vivo',
  cancelado: 'bg-black/5 text-tinta/50',
}

export const ESTADO_RESGATE_LABEL: Record<EstadoResgate, string> = {
  pedido: 'Aguarda aprovação',
  aprovado: 'Aprovado — por levantar',
  levantado: 'Levantado',
  rejeitado: 'Rejeitado',
}

export const ESTADO_RESGATE_COR: Record<EstadoResgate, string> = {
  pedido: 'bg-dourado/20 text-tinta',
  aprovado: 'bg-verde-vivo/15 text-verde-vivo',
  levantado: 'bg-black/5 text-tinta/60',
  rejeitado: 'bg-vermelho/10 text-vermelho',
}

const MESES_CURTOS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']

export function partesData(iso: string) {
  const d = new Date(iso)
  return {
    dia: String(d.getDate()).padStart(2, '0'),
    mes: MESES_CURTOS[d.getMonth()],
    hora: d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
  }
}

export function dataCompleta(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function dataCurta(iso: string) {
  return new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function dataHora(iso: string) {
  const d = new Date(iso)
  return `${dataCurta(iso)} · ${d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}`
}

/** Cancelamento pela app só é permitido até 48 horas antes do evento. */
export function podeCancelarPelaApp(dataEvento: string) {
  return new Date(dataEvento).getTime() - Date.now() > 48 * 60 * 60 * 1000
}

export function eventoJaPassou(dataEvento: string) {
  return new Date(dataEvento).getTime() < Date.now()
}

/** Para inputs datetime-local (hora local, sem timezone). */
export function paraInputDateTime(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
