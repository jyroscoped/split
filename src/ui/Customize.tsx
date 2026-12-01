import { SWATCHES, useFormula, useImprint } from '../store/useFormula'


export function Customize() {
  const color = useFormula((s) => s.color)
  const setColor = useFormula((s) => s.setColor)
  const imprint = useFormula((s) => s.imprint)
  const setImprint = useFormula((s) => s.setImprint)
  const name = useFormula((s) => s.name)
  const setName = useFormula((s) => s.setName)
  const shown = useImprint()
  const custom = !SWATCHES.includes(color)

  return (
    <div className="customize">
      <fieldset className="swatches">
        <legend className="sr-only">Cap colour</legend>
        {SWATCHES.map((c) => (
          <button key={c} className={`swatch ${c === color ? 'on' : ''}`} style={{ background: c }} aria-label={`Cap colour ${c}`} aria-pressed={c === color} onClick={() => setColor(c)} />
        ))}
        <label className={`swatch custom ${custom ? 'on' : ''}`} style={custom ? { background: color } : undefined} title="Custom colour">
          <span className="sr-only">Custom cap colour</span>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
      </fieldset>
      <label className="field">
        <span className="sr-only">Imprint, up to 4 characters</span>
        <input value={imprint} placeholder={shown} onChange={(e) => setImprint(e.target.value)} data-testid="imprint" title="Imprint (up to 4 characters)" />
      </label>
      <label className="field">
        <span className="sr-only">Name on the label</span>
        <input value={name} maxLength={24} placeholder="Name on label" onChange={(e) => setName(e.target.value)} data-testid="name" />
      </label>
    </div>
  )
}
