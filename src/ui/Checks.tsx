import { MAX_CAPSULES, useFormula, useResult } from '../store/useFormula'
import type { Alert } from '../engine/types'
import { useMemo } from 'react'
import { autoFit } from '../engine/autofit'
import { checkFormula } from '../engine/checkFormula'
import { Score } from './Score'

const ICON = {
  error: <path d="M8 4.5v4M8 11h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  warn: <path d="M8 5v3.5M8 11h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  info: <path d="M5.5 8.2l1.7 1.7 3.4-3.6" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
}
const LABEL = { error: 'Error', warn: 'Warning', info: 'Good to know' }
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function SourceLink({ alert }: { alert: Alert }) {
  if (!alert.source) return null
  return (
    <a className="src" href={alert.source.url} target="_blank" rel="noopener noreferrer">
      {alert.source.label} <span aria-hidden>↗</span>
    </a>
  )
}

function Issue({ alert }: { alert: Alert }) {
  const pulseIds = useFormula((s) => s.pulseIds)
  const setCapsules = useFormula((s) => s.setCapsules)
  const fit = useFormula((s) => s.fit)
  const { capsulesNeeded } = useResult()
  const fixTo = Math.min(MAX_CAPSULES, capsulesNeeded)
  return (
    <li className={`issue ${alert.level}`}>
      <button className="issue-main" onClick={() => pulseIds(alert.ids)} data-testid="alert"
        aria-label={`${LABEL[alert.level]}: ${alert.title}. ${alert.msg} Tap to highlight the ingredients involved.`}>
        <span className="issue-icon" aria-hidden>
          <svg viewBox="0 0 16 16" width="14" height="14">{ICON[alert.level]}</svg>
        </span>
        <span className="issue-body">
          <strong>{alert.title}</strong>
          <span>{alert.msg}</span>
          {alert.fix && <span className="issue-fix">{alert.fix}</span>}
        </span>
      </button>
      {alert.kind === 'capacity' && (
        <div className="issue-actions">
          <button className="issue-action" onClick={() => setCapsules(fixTo)} data-testid="use-capsules" title={`Keep every dose, take ${fixTo} capsules a day`}>
            Split into {fixTo}/day
          </button>
          <button className="issue-action ghost" onClick={fit} data-testid="fix" title="Trim the doses furthest above their Daily Value until the powder fits exactly">
            Fix amounts
          </button>
        </div>
      )}
      <SourceLink alert={alert} />
    </li>
  )
}

function Note({ alert }: { alert: Alert }) {
  const pulseIds = useFormula((s) => s.pulseIds)
  return (
    <li>
      <button className="note" onClick={() => pulseIds(alert.ids)} data-testid="alert" aria-label={`Good to know: ${alert.title}. ${alert.msg}`}>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>{ICON.info}</svg>
        <span>
          <strong>{alert.title}</strong>
          {sentence(alert.msg.replace(/^Good pairing:\s*/i, ''))}
        </span>
      </button>
      <SourceLink alert={alert} />
    </li>
  )
}

/** Under-filled capsule: say how much room is left and offer to fill it with what's most needed. */
function Room() {
  const items = useFormula((s) => s.items)
  const capsules = useFormula((s) => s.capsules)
  const fit = useFormula((s) => s.fit)
  const { fill, capacityMg, totalMg } = useResult()
  const gain = useMemo(() => checkFormula(autoFit(items, capsules), capsules).fill - fill, [items, capsules, fill])
  if (fill >= 0.99 || fill <= 0 || gain < 0.01) return null
  return (
    <div className="room">
      <span>
        <b>{Math.round(fill * 100)}% full</b> · {Math.round(capacityMg - totalMg)} mg of room
      </span>
      <button className="issue-action ghost" onClick={fit} data-testid="fix" title="Add more of whatever is furthest below its Daily Value, without crossing any limit">
        Fix to 100%
      </button>
    </div>
  )
}

/** Score + every check in one panel: problems first and loud, good-to-know quiet underneath. */
export function Checks({ showScore = true }: { showScore?: boolean }) {
  const { alerts } = useResult()
  const issues = alerts.filter((a) => a.level !== 'info')
  const notes = alerts.filter((a) => a.level === 'info')
  return (
    <section className="tile checks" aria-label="Checks">
      {showScore ? (
        <header className="checks-head">
          <Score />
        </header>
      ) : (
        <h2 className="checks-title">Checks</h2>
      )}
      {issues.length > 0 ? (
        <ul className="issues">
          {issues.map((a) => <Issue key={a.key} alert={a} />)}
        </ul>
      ) : (
        <p className="all-clear">No interactions or limits triggered.</p>
      )}
      {notes.length > 0 && (
        <ul className="notes" aria-label="Good to know">
          {notes.map((a) => <Note key={a.key} alert={a} />)}
        </ul>
      )}
      <Room />
    </section>
  )
}
