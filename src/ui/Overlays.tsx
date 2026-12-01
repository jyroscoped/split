import { useEffect, useRef } from 'react'
import { useFormula, useResult } from '../store/useFormula'
import { formatFormulaNo } from '../engine/label'
import { RULES } from '../engine/checkFormula'

const DEG_PER_PX = 2.4
/** Once halfway unscrewed, letting go finishes the twist automatically. */
const AUTO_FINISH = 360

export function Intro() {
  const twist = useFormula((s) => s.twist)
  const setTwist = useFormula((s) => s.setTwist)
  const setStage = useFormula((s) => s.setStage)
  const formulaNo = useFormula((s) => s.formulaNo)
  const drag = useRef<{ x: number; y: number; t: number; v: number } | null>(null)
  const spin = useRef(0)

  const apply = (deg: number) => {
    setTwist(deg)
    if (deg >= 720) setStage('opening')
  }
  const stopSpin = () => cancelAnimationFrame(spin.current)
  useEffect(() => stopSpin, [])

  /** After release, keep turning with the flick's velocity; past 50% it finishes by itself. */
  const coast = (v0: number) => {
    let v = v0 // degrees per ms
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(48, now - last)
      last = now
      const tw = useFormula.getState().twist
      if (tw >= AUTO_FINISH) v = Math.max(v, 0.9)
      else v *= Math.pow(0.995, dt)
      if (v < 0.01 || useFormula.getState().stage !== 'closed') return
      apply(tw + v * dt)
      spin.current = requestAnimationFrame(step)
    }
    spin.current = requestAnimationFrame(step)
  }
  const R = 30
  const C = 2 * Math.PI * R
  const p = twist / 720

  return (
    <>
      <section className="intro" aria-labelledby="intro-h">
        <p className="eyebrow">Custom Formula No. {formatFormulaNo(formulaNo)}</p>
        <h1 id="intro-h">
          Your daily capsule, <em>split</em> down to the milligram.
        </h1>
        <p className="lede">Every dose is checked against NIH upper limits, {RULES.length} interaction rules and the 1,000 mg a size 000 capsule can hold.</p>
      </section>
      <div
        className="twist-zone"
        role="slider"
        tabIndex={0}
        aria-label="Twist the cap to open. Use arrow keys, or press Enter to skip."
        aria-valuemin={0}
        aria-valuemax={720}
        aria-valuenow={Math.round(twist)}
        aria-valuetext={`${Math.round(p * 100)}% open`}
        data-testid="twist-zone"
        onPointerDown={(e) => {
          stopSpin()
          drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), v: 0 }
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          // any direction counts: sideways, up/down or circling the cap
          const deg = Math.hypot(e.clientX - d.x, e.clientY - d.y) * DEG_PER_PX
          const now = performance.now()
          d.v = 0.7 * d.v + 0.3 * (deg / Math.max(1, now - d.t))
          Object.assign(d, { x: e.clientX, y: e.clientY, t: now })
          apply(useFormula.getState().twist + deg)
        }}
        onPointerUp={() => {
          const d = drag.current
          drag.current = null
          if (!d) return
          const idle = performance.now() - d.t > 150 // finger stopped before lifting
          const tw = useFormula.getState().twist
          if (tw >= AUTO_FINISH) coast(0.9)
          else if (!idle && d.v > 0.05) coast(d.v)
        }}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') apply(twist + 90)
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') apply(twist - 90)
          if (e.key === 'Enter' || e.key === ' ') useFormula.getState().skip()
        }}
      />
      <div className="twist-hint" aria-hidden>
        <svg width="72" height="72" viewBox="0 0 72 72">
          <circle cx="36" cy="36" r={R} className="track" />
          <circle cx="36" cy="36" r={R} className="arc" strokeDasharray={C} strokeDashoffset={C * (1 - p)} transform="rotate(-90 36 36)" />
          <path d="M26 36h20m-5-5 5 5-5 5" className="arrow" style={{ transform: `rotate(${twist}deg)`, transformOrigin: '36px 36px' }} />
        </svg>
        <div>
          <b>Drag or flick to twist open</b>
          <span>{Math.round(twist)}° of 720°</span>
        </div>
      </div>
    </>
  )
}

export function SkipButton() {
  const skip = useFormula((s) => s.skip)
  return (
    <button className="skip" onClick={skip} data-testid="skip">
      Tap to skip <span aria-hidden>→</span>
    </button>
  )
}

export function SealedPanel() {
  const formulaNo = useFormula((s) => s.formulaNo)
  const setStage = useFormula((s) => s.setStage)
  const reset = useFormula((s) => s.reset)
  const { score } = useResult()
  return (
    <section className="sealed" aria-live="polite">
      <p className="eyebrow">Bottled · Score {score}/100</p>
      <h2>
        Formula No. {formatFormulaNo(formulaNo)} <em>is sealed.</em>
      </h2>
      <p className="lede">Drag the bottle to read the Supplement Facts on the back.</p>
      <div className="row">
        <button className="btn primary" onClick={() => setStage('opening')}>Reopen formula</button>
        <button className="btn ghost" onClick={reset}>Start over</button>
      </div>
    </section>
  )
}
