import type { Evento } from './types'

function dtUtc(d: Date) {
  return d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}

function escapar(texto: string) {
  return texto.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/**
 * Gera e descarrega um ficheiro .ics do evento com alarmes
 * a 1 semana, 3 dias e 1 dia antes.
 */
export function descarregarICS(evento: Evento, notaTarefa?: string) {
  const inicio = new Date(evento.data)
  const fim = new Date(inicio.getTime() + 4 * 60 * 60 * 1000)
  const descricao = [evento.descricao, notaTarefa ? `A tua tarefa: ${notaTarefa}` : '']
    .filter(Boolean)
    .join('\n\n')

  const alarmes = ['-P1W', '-P3D', '-P1D'].flatMap((trigger) => [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapar(`Voluntariado: ${evento.titulo}`)}`,
    `TRIGGER:${trigger}`,
    'END:VALARM',
  ])

  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cascais Rugby//Voluntarios//PT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${evento.id}@voluntarios-cascais`,
    `DTSTAMP:${dtUtc(new Date())}`,
    `DTSTART:${dtUtc(inicio)}`,
    `DTEND:${dtUtc(fim)}`,
    `SUMMARY:${escapar(`Voluntariado: ${evento.titulo}`)}`,
    `LOCATION:${escapar(evento.local)}`,
    `DESCRIPTION:${escapar(descricao)}`,
    ...alarmes,
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  const blob = new Blob([linhas.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${evento.titulo.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
