import { useRef, useState, type ReactNode } from 'react'

/** Mobile sheet: peeks at the bottom, swipe (or tap) the handle to expand. */
export function BottomSheet({ peek, children }: { peek: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [drag, setDrag] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ y: number; t: number } | null>(null)

  return (
    <section className={`sheet ${open ? 'open' : ''} ${dragging ? 'dragging' : ''}`} style={{ ['--drag' as string]: `${drag}px` }} aria-label="Formula editor" data-testid="sheet">
      <div
        className="sheet-grab"
        onPointerDown={(e) => {
          // let real buttons in the peek (e.g. "Bottle it") receive their click
          if ((e.target as HTMLElement).closest('button:not(.sheet-handle)')) return
          start.current = { y: e.clientY, t: performance.now() }
          setDragging(true)
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => start.current && setDrag(e.clientY - start.current.y)}
        onPointerUp={(e) => {
          if (!start.current) return
          const dy = e.clientY - start.current.y
          const v = dy / Math.max(1, performance.now() - start.current.t)
          start.current = null
          setDragging(false)
          setDrag(0)
          if (Math.abs(dy) < 6) setOpen((o) => !o)
          else if (dy < -50 || v < -0.4) setOpen(true)
          else if (dy > 50 || v > 0.4) setOpen(false)
        }}
      >
        <button className="sheet-handle" aria-expanded={open} aria-label={open ? 'Collapse formula editor' : 'Expand formula editor'} onClick={(e) => e.detail === 0 && setOpen((o) => !o)} />
        {peek}
      </div>
      <div className="sheet-body" inert={!open}>{children}</div>
    </section>
  )
}
