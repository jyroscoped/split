import { MAX_CAPSULES, useFormula, usePlan } from '../store/useFormula'
import { SUPPLEMENT_BY_ID } from '../engine/checkFormula'

/** How many, when, and what for. One line up front, reasons on demand. */
export function Routine() {
  const capsules = useFormula((s) => s.capsules)
  const setCapsules = useFormula((s) => s.setCapsules)
  const pulseIds = useFormula((s) => s.pulseIds)
  const plan = usePlan()
  const count = `${capsules} capsule${capsules === 1 ? '' : 's'}`

  return (
    <section className="tile routine" aria-label="Daily routine" data-testid="routine">
      <div className="routine-top">
        <p className="routine-h">
          Take {count} <em>{plan.timing === 'split' ? 'a day' : plan.phrase}</em>
        </p>
        <div className="stepper" role="group" aria-label="Capsules per day">
          <button aria-label="Fewer capsules per day" disabled={capsules <= 1} onClick={() => setCapsules(capsules - 1)}>−</button>
          <output aria-live="polite" data-testid="capsules">{capsules}</output>
          <button aria-label="More capsules per day" disabled={capsules >= MAX_CAPSULES} onClick={() => setCapsules(capsules + 1)}>+</button>
        </div>
      </div>
      {plan.timing === 'split' && <p className="routine-split">{plan.reasons[0]}</p>}
      {plan.reasons.length > (plan.timing === 'split' ? 1 : 0) && (
        <details className="routine-why">
          <summary>Why this timing</summary>
          <ul>
            {plan.reasons.slice(plan.timing === 'split' ? 1 : 0).map((r) => <li key={r}>{r}</li>)}
          </ul>
        </details>
      )}
      {plan.goals.length > 0 && (
        <ul className="goals" aria-label="Commonly taken for">
          {plan.goals.map((g) => (
            <li key={g.goal}>
              <button onClick={() => pulseIds(g.ids)} title={`Commonly taken for ${g.goal.toLowerCase()}: ${g.ids.map((id) => SUPPLEMENT_BY_ID[id]?.name).join(', ')}`}>
                {g.ids.map((id) => <i key={id} style={{ background: SUPPLEMENT_BY_ID[id]?.color }} />)}
                {g.goal}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
