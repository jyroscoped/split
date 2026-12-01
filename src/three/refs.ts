import type * as THREE from 'three'

/** Imperative handles shared by the director, the meshes and the leader-line overlay. */
export const refs: {
  bottle: THREE.Group | null
  cap: THREE.Group | null
  pill: THREE.Group | null
} = { bottle: null, cap: null, pill: null }

/** Band centre (on the pill axis) per ingredient id. */
export const bandAnchors = new Map<string, THREE.Object3D>()
/** DOM tile per ingredient id (desktop column). */
export const tileEls = new Map<string, HTMLElement>()
/** SVG leader line per ingredient id. */
export const lineEls = new Map<string, { path: SVGPathElement; dot: SVGCircleElement }>()
