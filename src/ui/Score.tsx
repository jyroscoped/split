import { useEffect, useRef, useState } from 'react'
import { useResult } from '../store/useFormula'

const grade = (s: number) => (s >= 90 ? 'Excellent' : s >= 70 ? 'Good' : s >= 40 ? 'Needs work' : 'Unsafe')
const tone = (s: number) => (s >= 90 ? 'good' : s >= 70 ? 'ok' : s >= 40 ? 'warn' : 'error')

export function Score({ compact = false }: { compact?: boolean }) {
  const { score, alerts } = useResult()
  const [shown, setShown] = useState(score)
  const from = useRef(score)
  useEffect(() => {
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 600)
      const e = 1 - Math.pow(1 - k, 3)
      setShown(Math.round(a + (score - a) * e))
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = score
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [score])

  const R = compact ? 17 : 22
  const C = 2 * Math.PI * R
  const errors = alerts.filter((a) => a.level === 'error').length
  const warns = alerts.filter((a) => a.level === 'warn').length
  return (
    <div className={`score ${tone(score)} ${compact ? 'compact' : ''}`} data-testid="score" aria-live="polite" aria-label={`Formula score ${score} out of 100, ${grade(score)}`}>
      <svg width={R * 2 + 8} height={R * 2 + 8} viewBox={`0 0 ${R * 2 + 8} ${R * 2 + 8}`} aria-hidden>
        <circle cx={R + 4} cy={R + 4} r={R} className="track" />
        <circle cx={R + 4} cy={R + 4} r={R} className="arc" strokeDasharray={C} strokeDashoffset={C * (1 - score / 100)} transform={`rotate(-90 ${R + 4} ${R + 4})`} />
      </svg>
      <div className="score-num">
        <b>{shown}</b>
        <small>/100</small>
      </div>
      {!compact && (
        <div className="score-meta">
          <span className="score-grade">{grade(score)}</span>
          <span className="score-sub">
            {errors} error{errors === 1 ? '' : 's'} · {warns} warning{warns === 1 ? '' : 's'}
          </span>
        </div>
      )}
    </div>
  )
}
