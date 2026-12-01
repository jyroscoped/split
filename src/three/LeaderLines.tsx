import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PILL } from './dims'
import { bandAnchors, lineEls, tileEls } from './refs'
import { useFormula } from '../store/useFormula'

const world = new THREE.Vector3()
const right = new THREE.Vector3()
const scale = new THREE.Vector3()

/** Each frame, joins every ingredient tile to the left edge of its band with a thin curve. */
export function LeaderLines({ enabled }: { enabled: boolean }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  useFrame(() => {
    const stage = useFormula.getState().stage
    const show = enabled && stage === 'build'
    right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    for (const [id, line] of lineEls) {
      const anchor = bandAnchors.get(id)
      const tile = tileEls.get(id)
      if (!show || !anchor || !tile) {
        line.path.style.opacity = '0'
        line.dot.style.opacity = '0'
        continue
      }
      anchor.getWorldPosition(world)
      anchor.getWorldScale(scale)
      world.addScaledVector(right, -(PILL.bodyR + 0.03) * scale.x)
      world.project(camera)
      const ex = (world.x * 0.5 + 0.5) * size.width
      const ey = (-world.y * 0.5 + 0.5) * size.height
      const r = tile.getBoundingClientRect()
      const col = tile.parentElement?.getBoundingClientRect()
      const sy = r.top + 30
      const visible = !col || (sy > col.top && sy < col.bottom)
      const sx = r.right
      const dx = Math.max(40, (ex - sx) * 0.5)
      line.path.setAttribute('d', `M${sx},${sy} C${sx + dx},${sy} ${ex - dx},${ey} ${ex},${ey}`)
      line.dot.setAttribute('cx', String(ex))
      line.dot.setAttribute('cy', String(ey))
      const o = visible ? '1' : '0'
      line.path.style.opacity = o
      line.dot.style.opacity = o
    }
  })
  return null
}
