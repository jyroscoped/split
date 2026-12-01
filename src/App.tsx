import { Suspense } from 'react'
import { Scene } from './three/Scene'
import { useFormula, useResult } from './store/useFormula'
import { useIsMobile } from './hooks'
import { SUPPLEMENT_BY_ID } from './engine/checkFormula'
import { formatFormulaNo } from './engine/label'
import { Score } from './ui/Score'
import { IngredientTile, LeaderLine } from './ui/IngredientTile'
import { AlertList } from './ui/AlertTile'
import { AddIngredient } from './ui/AddIngredient'
import { Customize } from './ui/Customize'
import { Intro, SealedPanel, SkipButton } from './ui/Overlays'
import { BottomSheet } from './ui/BottomSheet'
import { Routine } from './ui/Routine'

const DISCLAIMER = 'Educational tool, not medical advice. Talk to a doctor or pharmacist.'

function Ingredients() {
  const items = useFormula((s) => s.items)
  const lastAdded = useFormula((s) => s.lastAdded)
  const { parts } = useResult()
  // top of the list = top of the capsule, so leader lines don't cross
  const ordered = [...items].reverse()
  return (
    <>
      <div className="tile-list">
        {ordered.map((i, n) => (
          <div key={i.id} className="tile-slot" style={{ ['--i' as string]: n }}>
            <IngredientTile id={i.id} dose={i.dose} part={parts.find((p) => p.id === i.id)} isNew={i.id === lastAdded} />
          </div>
        ))}
        {items.length === 0 && (
          <div className="tile empty">
            <strong>Empty capsule</strong>
            <span>Add your first ingredient to start filling it.</span>
          </div>
        )}
      </div>
      <AddIngredient />
    </>
  )
}

function ExplodeToggle() {
  const exploded = useFormula((s) => s.exploded)
  const toggle = useFormula((s) => s.toggleExplode)
  return (
    <button className={`btn ghost explode ${exploded ? 'on' : ''}`} aria-pressed={exploded} onClick={toggle} data-testid="explode">
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden>
        <path d="M10 2v4M10 14v4M4 7h12M4 13h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {exploded ? 'Collapse' : 'Explode'}
    </button>
  )
}

function BottleIt({ block = false }: { block?: boolean }) {
  const setStage = useFormula((s) => s.setStage)
  const n = useFormula((s) => s.items.filter((i) => i.dose > 0).length)
  return (
    <button className={`btn primary ${block ? 'block' : ''}`} disabled={!n} onClick={() => setStage('sealing')} data-testid="bottle-it">
      Bottle it
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden>
        <path d="M5 10h10m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}

function TopBar() {
  const stage = useFormula((s) => s.stage)
  const formulaNo = useFormula((s) => s.formulaNo)
  const mobile = useIsMobile()
  const build = stage === 'build'
  return (
    <header className="topbar">
      <div className="brand">
        <span className="wordmark">SPLIT</span>
        <span className="brand-no">No. {formatFormulaNo(formulaNo)}</span>
      </div>
      {build && <Score compact={mobile} />}
      <div className="top-actions">{build && !mobile && <BottleIt />}</div>
    </header>
  )
}

function MobilePeek() {
  const n = useFormula((s) => s.items.length)
  const { fill, capsules } = useResult()
  return (
    <div className="peek">
      <div>
        <b>{n} ingredient{n === 1 ? '' : 's'}</b>
        <span className={fill > 1 ? 'over' : ''}>
          {Math.round(fill * 100)}% full · {capsules}/day
        </span>
      </div>
      <BottleIt />
    </div>
  )
}

export default function App() {
  const stage = useFormula((s) => s.stage)
  const items = useFormula((s) => s.items)
  const mobile = useIsMobile()
  const build = stage === 'build'

  return (
    <div className={`app stage-${stage} ${mobile ? 'is-mobile' : ''}`}>
      <div className="backdrop" aria-hidden />
      <main className="stage-wrap">
        <Suspense fallback={<div className="loading">Mixing…</div>}>
          <Scene />
        </Suspense>
      </main>
      <svg className="leaders" aria-hidden>
        {items.map((i) => (
          <LeaderLine key={i.id} id={i.id} color={SUPPLEMENT_BY_ID[i.id]?.color ?? '#999'} />
        ))}
      </svg>

      <TopBar />

      {stage === 'closed' && <Intro />}
      {(stage === 'closed' || stage === 'opening' || stage === 'sealing') && <SkipButton />}
      {stage === 'sealed' && <SealedPanel />}

      {build && !mobile && (
        <>
          <aside className="col left" aria-label="Ingredients">
            <h2 className="col-h">Ingredients <span>{items.length}</span></h2>
            <Ingredients />
          </aside>
          <aside className="col right" aria-label="Alerts">
            <h2 className="col-h">Daily routine</h2>
            <Routine />
            <h2 className="col-h">Checks</h2>
            <AlertList />
          </aside>
          <div className="dock">
            <Customize />
            <ExplodeToggle />
          </div>
        </>
      )}

      {build && mobile && (
        <BottomSheet peek={<MobilePeek />}>
          <h2 className="col-h">Ingredients <span>{items.length}</span></h2>
          <Ingredients />
          <h2 className="col-h">Daily routine</h2>
          <Routine />
          <h2 className="col-h">Customize</h2>
          <Customize />
          <ExplodeToggle />
          <h2 className="col-h">All checks</h2>
          <AlertList />
          <p className="disclaimer in-sheet">{DISCLAIMER}</p>
        </BottomSheet>
      )}

      {!(build && mobile) && <footer className="disclaimer">{DISCLAIMER}</footer>}
    </div>
  )
}
