import { useEffect, useMemo, useRef, useState } from 'react'
import { SUPPLEMENTS } from '../engine/checkFormula'
import { useFormula } from '../store/useFormula'

export function AddIngredient() {
  const items = useFormula((s) => s.items)
  const add = useFormula((s) => s.add)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  const options = useMemo(() => {
    const have = new Set(items.map((i) => i.id))
    const needle = q.trim().toLowerCase()
    return SUPPLEMENTS.filter((s) => !have.has(s.id) && (!needle || s.name.toLowerCase().includes(needle)))
  }, [items, q])

  useEffect(() => {
    if (!open) return
    input.current?.focus()
    const onDoc = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (id: string) => {
    add(id)
    setQ('')
    setOpen(false)
  }

  return (
    <div className="add" ref={root}>
      <button className="add-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} disabled={options.length === 0 && !q}>
        <span aria-hidden>+</span> Add ingredient
      </button>
      {open && (
        <div className="picker" role="dialog" aria-label="Add an ingredient">
          <input ref={input} className="picker-search" placeholder="Search 21 supplements…" value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && options[0] && pick(options[0].id)} aria-label="Search supplements" />
          <ul role="listbox">
            {options.map((s) => (
              <li key={s.id}>
                <button role="option" aria-selected={false} onClick={() => pick(s.id)} data-testid={`add-${s.id}`}>
                  <i style={{ background: s.color }} />
                  <span>{s.name}</span>
                  <small>{s.ul ? `UL ${s.ul.toLocaleString()} ${s.unit}` : 'No UL'}</small>
                </button>
              </li>
            ))}
            {options.length === 0 && <li className="picker-empty">Nothing left to add.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
