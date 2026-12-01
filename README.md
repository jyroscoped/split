# SPLIT: custom supplement formula builder

Twist open a 3D bottle, build a one-capsule formula, see every ingredient's share as a powder band inside a glass capsule, then bottle it with a generated label.

**Stack:** Vite + React + TypeScript · three.js + React Three Fiber + drei · GSAP · Zustand · Vitest + Playwright · Vercel

```bash
npm install
npm run dev        # http://localhost:5173  (?lite forces the low-power glass fallback)
npm test           # Vitest: rules engine + label copy (59 tests)
npm run e2e        # Playwright: desktop 1440x900 + Pixel 7, saves screenshots to test-results/screens
npm run build
```

## Layout

| Path | What it is |
| --- | --- |
| `src/data/supplements.json` | 21 supplements: unit, default dose, adult UL, FDA DV, `massFactor` (powder mg per mg nutrient), band color, NIH/ODS source |
| `src/data/interactions.json` | 16 rules: `pair`, `without` (e.g. zinc >= 30 mg with no copper), `single` (with optional `minA`/`aboveA` thresholds) |
| `src/engine/checkFormula.ts` | Pure rules engine: alerts, 0-100 score (-30/error, -10/warning), powder mass, band shares, fill |
| `src/engine/label.ts` | Pure label copy: imprint defaults, Supplement Facts rows (%DV, folate as DFE), FDA disclaimer, 21 CFR 101.17(e) iron warning |
| `src/three/` | Lathe bottle with a 40-ridge cap, canvas-texture label, two-piece capsule, GSAP director, leader lines |
| `src/ui/` | Score gauge, ingredient/alert tiles, add picker, customize dock, mobile bottom sheet |

## Rules engine
- UL: warning at >= 80%, error above 100%
- Capacity: size 000 is about 1,000 mg of powder. Above that is an error with "Split into 2 capsules/day." In the 3D view the cap lifts off the overfilled body.
- Info pairings (C + iron, D + calcium, caffeine + theanine) don't cost points.

## Deploy
Push to GitHub, then import the repo in Vercel. `vercel.json` sets the Vite preset and long-lived caching for hashed assets.

## Notes
- The glass uses `MeshPhysicalMaterial` with `transmission: 0.9`. Weak phones (coarse pointer with 4 or fewer cores or 3 GB or less memory), or a PerformanceMonitor decline, switch to a plain transparent shell.
- `prefers-reduced-motion` jumps every GSAP timeline to its end and turns off auto-rotate and CSS motion.
- Playwright tests make functional assertions and save screenshots. They don't use pixel baselines, because software-rendered WebGL isn't deterministic.

Educational tool, not medical advice. Talk to a doctor or pharmacist.
