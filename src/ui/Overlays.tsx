import { useRef } from 'react'
import { useFormula, useResult } from '../store/useFormula'
import { formatFormulaNo } from '../engine/label'

export function Intro() {
  const twist = useFormula((s) => s.twist)
  const setTwist = useFormula((s) => s.setTwist)
  const setStage = useFormula((s) => s.setStage)
  const formulaNo = useFormula((s) => s.formulaNo)
  const drag = useRef<{ x: number; id: number } | null>(null)

  const apply = (deg: number) => {
    setTwist(deg)
    if (deg >= 720) setStage('opening')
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
        <p className="lede">Every dose is checked against NIH upper limits, 16 interaction rules and the 1,000 mg a size 000 capsule can hold.</p>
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
          drag.current = { x: e.clientX, id: e.pointerId }
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const dx = e.clientX - drag.current.x
          drag.current.x = e.clientX
          apply(useFormula.getState().twist + Math.abs(dx) * 1.1)
        }}
        onPointerUp={() => (drag.current = null)}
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
          <b>Drag sideways to twist open</b>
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
