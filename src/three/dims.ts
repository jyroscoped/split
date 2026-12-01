import * as THREE from 'three'

/** Pill (two-piece capsule), local units at build scale 1. Vertical, cap on top. */
export const PILL = {
  bodyR: 0.43,
  bodyBottom: -1.2,
  bodyTop: 0.84,
  capR: 0.455,
  capBottom: 0.25,
  capTop: 1.2,
  innerR: 0.395,
  /** inner floor of the body */
  fillBottom: -1.165,
  /** cap rim: 100% fill reaches here */
  fillTop: 0.25,
  /** visual clamp so overflow never pokes out of the body */
  maxVisualFill: 1.4,
}
export const FILL_LEN = PILL.fillTop - PILL.fillBottom
/** centre of the body's bottom dome */
export const BODY_DOME_Y = PILL.bodyBottom + PILL.bodyR

/** Inner radius of the capsule body at height y (dome at the bottom, straight above). */
export function innerRadius(y: number) {
  const r = PILL.innerR
  const dy = y - BODY_DOME_Y
  if (dy >= 0) return r
  return Math.sqrt(Math.max(0, r * r - dy * dy))
}

/** Lathe profile for a solid powder band between y0 and y1. */
export function bandProfile(y0: number, y1: number, steps = 12) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, y0)]
  for (let i = 0; i <= steps; i++) {
    const y = y0 + ((y1 - y0) * i) / steps
    pts.push(new THREE.Vector2(Math.max(0.001, innerRadius(y)), y))
  }
  pts.push(new THREE.Vector2(0, y1))
  return pts
}

/** Hemisphere-capped tube profile (closed end at `end`, open towards `open`). */
export function shellProfile(r: number, end: number, open: number, steps = 24) {
  const dir = Math.sign(open - end)
  const domeC = end + dir * r
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2)
    pts.push(new THREE.Vector2(Math.max(0.0001, Math.sin(a) * r), domeC - dir * Math.cos(a) * r))
  }
  pts.push(new THREE.Vector2(r, open))
  return dir > 0 ? pts : pts.reverse()
}

/** Bottle: lathe outline (radius, y). */
export const BOTTLE = {
  bodyR: 0.92,
  bottom: -1.3,
  neckR: 0.5,
  neckTop: 1.42,
  capR: 0.565,
  capH: 0.44,
  capY: 1.37, // cap centre when screwed on
  labelR: 0.927,
  labelH: 1.42,
  labelY: -0.28,
}

/** Screw thread on the neck: 2 turns, so 720 degrees of twist lifts the cap 2 x pitch. */
export const THREAD = { turns: 2, pitch: 0.11, r: 0.5, tube: 0.023, y0: 1.165 }

export function bottleProfile() {
  const p: [number, number][] = [
    [0.0, -1.3], [0.7, -1.3], [0.84, -1.285], [0.9, -1.24], [0.918, -1.17],
    [0.92, -1.05], [0.92, 0.62], [0.912, 0.74], [0.88, 0.86], [0.8, 0.97],
    [0.66, 1.06], [0.54, 1.11], [0.5, 1.14], [0.5, 1.42], [0.45, 1.44], [0.43, 1.42], [0.43, 1.0],
  ]
  return p.map(([r, y]) => new THREE.Vector2(r, y))
}

/** Pose of the pill inside the closed bottle and in build mode. */
export const POSE = {
  pillInBottle: { y: 0.15, s: 0.3 },
  pillBuild: { y: 1.9, s: 1 },
  camClosed: new THREE.Vector3(0, 0.75, 6.6),
  targetClosed: new THREE.Vector3(0, 0.05, 0),
  camBuild: new THREE.Vector3(0, 2.25, 7.4),
  targetBuild: new THREE.Vector3(0, 1.9, 0),
  bottleAway: -7.5,
}
