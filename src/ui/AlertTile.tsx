import { MAX_CAPSULES, useFormula, useResult } from '../store/useFormula'
import type { Alert } from '../engine/types'

const ICON = {
  error: <path d="M8 4.5v4M8 11h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  warn: <path d="M8 5v3.5M8 11h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  info: <path d="M5.5 8.2l1.7 1.7 3.4-3.6" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
}
const LABEL = { error: 'Error', warn: 'Warning', info: 'Good to know' }

export function AlertTile({ alert }: { alert: Alert }) {
  const pulseIds = useFormula((s) => s.pulseIds)
  const setCapsules = useFormula((s) => s.setCapsules)
  const { capsulesNeeded } = useResult()
  const fixTo = Math.min(MAX_CAPSULES, capsulesNeeded)
  return (
    <div className="alert-wrap">
    <button className={`tile alert ${alert.level} pop`} onClick={() => pulseIds(alert.ids)} data-testid="alert" aria-label={`${LABEL[alert.level]}: ${alert.title}. ${alert.msg} Tap to highlight the ingredients involved.`}>
      <span className="alert-icon" aria-hidden>
        <svg viewBox="0 0 16 16" width="16" height="16">{ICON[alert.level]}</svg>
      </span>
      <span className="alert-body">
        <span className="alert-level">{LABEL[alert.level]}</span>
        <strong>{alert.title}</strong>
        <span>{alert.msg}</span>
        {alert.fix && <span className="alert-fix">→ {alert.fix}</span>}
      </span>
    </button>
    {alert.kind === 'capacity' && (
      <button className="alert-action" onClick={() => setCapsules(fixTo)} data-testid="use-capsules">
        Use {fixTo} capsules/day
      </button>
    )}
    </div>
  )
}

export function AlertList() {
  const { alerts } = useResult()
  return (
    <div className="alert-list" role="list">
      {alerts.length === 0 && (
        <div className="tile empty">
          <strong>All clear</strong>
          <span>No interactions or limits triggered.</span>
        </div>
      )}
      {alerts.map((a) => (
        <AlertTile key={a.key} alert={a} />
      ))}
    </div>
  )
}

