import { MAX_CAPSULES, useFormula, usePlan } from '../store/useFormula'
import { SUPPLEMENT_BY_ID } from '../engine/checkFormula'

/** "How many, when, and what for", derived from the formula. Deliberately short. */
export function Routine() {
  const capsules = useFormula((s) => s.capsules)
  const setCapsules = useFormula((s) => s.setCapsules)
  const pulseIds = useFormula((s) => s.pulseIds)
  const plan = usePlan()
  const count = `${capsules} capsule${capsules === 1 ? '' : 's'}`

  return (
    <section className="tile routine" aria-labelledby="routine-h" data-testid="routine">
      <h3 id="routine-h" className="routine-h">
        <span>Take</span> {count} <em>{plan.timing === 'split' ? 'a day' : plan.phrase}</em>
      </h3>

      <div className="stepper-row">
        <span className="stepper-label">Capsules per day</span>
        <div className="stepper" role="group" aria-label="Capsules per day">
          <button aria-label="Fewer capsules per day" disabled={capsules <= 1} onClick={() => setCapsules(capsules - 1)}>−</button>
          <output aria-live="polite" data-testid="capsules">{capsules}</output>
          <button aria-label="More capsules per day" disabled={capsules >= MAX_CAPSULES} onClick={() => setCapsules(capsules + 1)}>+</button>
        </div>
      </div>

      {plan.reasons.length > 0 && (
        <ul className={`routine-why ${plan.timing === 'split' ? 'split' : ''}`}>
          {plan.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}

      {plan.goals.length > 0 && (
        <div className="goals">
          <span className="goals-h">Commonly taken for</span>
          <ul>
            {plan.goals.map((g) => (
              <li key={g.goal}>
                <button onClick={() => pulseIds(g.ids)} title={g.ids.map((id) => SUPPLEMENT_BY_ID[id]?.name).join(', ')}>
                  {g.ids.map((id) => (
                    <i key={id} style={{ background: SUPPLEMENT_BY_ID[id]?.color }} />
                  ))}
                  {g.goal}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
