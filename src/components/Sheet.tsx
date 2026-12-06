import { useEffect, useRef, type ReactNode } from 'react'

/** Ein Blatt, das von unten hochfährt. Escape oder × schließt es. */
export function Sheet({ label, onClose, children, foot, hero }: {
  label: string
  onClose: () => void
  children: ReactNode
  foot?: ReactNode
  hero?: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const t = window.setTimeout(() => {
      const el = ref.current?.querySelector<HTMLElement>('[autofocus]') ?? ref.current?.querySelector<HTMLElement>('.close')
      el?.focus()
    }, 320)
    return () => { document.removeEventListener('keydown', onKey); window.clearTimeout(t) }
  }, [onClose])

  return (
    <section className="sheet" role="dialog" aria-modal="true" aria-label={label} ref={ref}>
      <button className="close" onClick={onClose} aria-label="Schließen">×</button>
      <div className="body">
        {hero}
        <div className="pad">{children}</div>
      </div>
      {foot && <div className="foot">{foot}</div>}
    </section>
  )
}

export function Stepper({ label, value, onChange, min = 1, max = 50 }: {
  label: string; value: number; onChange: (n: number) => void; min?: number; max?: number
}) {
  return (
    <div className="stepper">
      <span className="lbl">{label}</span>
      <div className="ctl">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Eine Portion weniger">−</button>
        <output aria-live="polite">{value}</output>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Eine Portion mehr">+</button>
      </div>
    </div>
  )
}
