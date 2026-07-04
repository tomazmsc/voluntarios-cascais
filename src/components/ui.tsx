import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'

/* ---------- Botões ---------- */

type Variante = 'primario' | 'sucesso' | 'perigo' | 'contorno' | 'fantasma'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-verde text-white active:bg-verde/90',
  sucesso: 'bg-verde-vivo text-white active:bg-verde-vivo/90',
  perigo: 'bg-vermelho text-white active:bg-vermelho/90',
  contorno: 'border-2 border-verde text-verde bg-transparent active:bg-verde/5',
  fantasma: 'text-verde bg-transparent active:bg-verde/5',
}

export function Botao({
  variante = 'primario',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      className={`rounded-xl px-4 py-3 text-sm font-semibold transition-transform active:scale-[.98] disabled:opacity-40 disabled:pointer-events-none ${VARIANTES[variante]} ${className}`}
      {...props}
    />
  )
}

/* ---------- Cartão ---------- */

export function Cartao({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white border border-black/5 p-4 ${className}`}>{children}</div>
}

/* ---------- Título de secção ---------- */

export function TituloSeccao({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`font-display text-lg uppercase tracking-wide text-verde ${className}`}>{children}</h2>
  )
}

/* ---------- Badge ---------- */

export function Badge({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>
      {children}
    </span>
  )
}

/* ---------- Campos de formulário ---------- */

export function Campo({
  rotulo,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { rotulo: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-tinta/60">{rotulo}</span>
      <input
        className={`w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 outline-none focus:border-verde ${className}`}
        {...props}
      />
    </label>
  )
}

export function CampoTexto({
  rotulo,
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { rotulo: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-tinta/60">{rotulo}</span>
      <textarea
        className={`w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 outline-none focus:border-verde ${className}`}
        rows={4}
        {...props}
      />
    </label>
  )
}

/* ---------- Estados vazios / spinner ---------- */

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-sm text-tinta/50">{children}</p>
}

export function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-verde/20 border-t-verde" />
    </div>
  )
}

/* ---------- Toasts (mini-sistema global) ---------- */

interface Toast {
  id: number
  mensagem: string
  tipo: 'ok' | 'erro'
}

export function toast(mensagem: string, tipo: 'ok' | 'erro' = 'ok') {
  window.dispatchEvent(new CustomEvent('app-toast', { detail: { mensagem, tipo } }))
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    let contador = 0
    const ouvir = (e: Event) => {
      const { mensagem, tipo } = (e as CustomEvent).detail
      const id = ++contador
      setToasts((t) => [...t, { id, mensagem, tipo }])
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
    }
    window.addEventListener('app-toast', ouvir)
    return () => window.removeEventListener('app-toast', ouvir)
  }, [])

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto w-full max-w-sm rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
            t.tipo === 'ok' ? 'bg-verde' : 'bg-vermelho'
          }`}
        >
          {t.mensagem}
        </div>
      ))}
    </div>
  )
}
