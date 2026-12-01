import { useEffect, useRef, useState } from 'react'
import { SUPPLEMENT_BY_ID } from '../engine/checkFormula'
import { lineEls, tileEls } from '../three/refs'
import { useFormula } from '../store/useFormula'
import type { Part } from '../engine/types'

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(1))

export function IngredientTile({ id, dose, part, isNew }: { id: string; dose: number; part?: Part; isNew: boolean }) {
  const s = SUPPLEMENT_BY_ID[id]
  const ref = useRef<HTMLElement>(null)
  const setDose = useFormula((st) => st.setDose)
  const remove = useFormula((st) => st.remove)
  const pulseIds = useFormula((st) => st.pulseIds)
  // draft text only while the user is typing; otherwise mirror the store
  const [draft, setDraft] = useState<string | null>(null)
  const text = draft ?? String(dose)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    tileEls.set(id, el)
    return () => {
      tileEls.delete(id)
    }
  }, [id])

  if (!s) return null
  const ratio = s.ul ? dose / s.ul : null
  const state = ratio == null ? 'none' : ratio > 1 ? 'error' : ratio >= 0.8 ? 'warn' : 'ok'
  const commit = (v: string) => {
    const n = parseFloat(v)
    if (Number.isFinite(n)) setDose(id, n)
    setDraft(null)
  }
  const sliderId = `dose-${id}`

  return (
    <article ref={ref} className={`tile ing ${isNew ? 'pop' : ''}`} data-testid={`tile-${id}`} style={{ ['--band' as string]: s.color }}>
      <header>
        <button className="swatch-dot" aria-label={`Highlight ${s.name} in the capsule`} onClick={() => pulseIds([id])} />
        <div className="ing-title">
          <h3>{s.name}</h3>
          <p>{s.form}</p>
        </div>
        <button className="icon-btn" aria-label={`Remove ${s.name}`} onClick={() => remove(id)}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </header>
      <div className="dose-row">
        <label className="sr-only" htmlFor={sliderId}>{`${s.name} dose (${s.unit})`}</label>
        <input id={sliderId} type="range" min={s.min} max={s.max} step={s.step} value={Math.min(dose, s.max)} onChange={(e) => setDose(id, parseFloat(e.target.value))}
          style={{ ['--p' as string]: `${(Math.min(dose, s.max) / s.max) * 100}%` }} />
        <div className="dose-input">
          <input type="number" inputMode="decimal" aria-label={`${s.name} dose in ${s.unit}`} min={0} step={s.step} value={text}
            onChange={(e) => setDraft(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commit((e.target as HTMLInputElement).value)} />
          <span>{s.unit}</span>
        </div>
      </div>
      <div className={`ul ${state}`}>
        <div className="ul-bar" aria-hidden>
          <i style={{ width: `${Math.min(ratio ?? 0, 1.25) / 1.25 * 100}%` }} />
          <em style={{ left: '64%' }} />
          <em style={{ left: '80%' }} />
        </div>
        <div className="ul-meta">
          <span>{ratio == null ? 'No upper limit set' : `${Math.round(ratio * 100)}% of UL (${fmt(s.ul!)} ${s.unit})`}</span>
          {part && <span className="mono">{Math.round(part.mg)} mg · {Math.round(part.share * 100)}%</span>}
        </div>
      </div>
    </article>
  )
}

/** SVG leader line for one ingredient; LeaderLines in the canvas updates it every frame. */
export function LeaderLine({ id, color }: { id: string; color: string }) {
  const path = useRef<SVGPathElement>(null)
  const dot = useRef<SVGCircleElement>(null)
  useEffect(() => {
    if (!path.current || !dot.current) return
    lineEls.set(id, { path: path.current, dot: dot.current })
    return () => {
      lineEls.delete(id)
    }
  }, [id])
  return (
    <g>
      <path ref={path} className="leader" style={{ opacity: 0 }} />
      <circle ref={dot} r={4} className="leader-dot" style={{ opacity: 0, fill: color }} />
    </g>
  )
}
