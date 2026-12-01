import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BOTTLE, THREAD, bottleProfile } from './dims'
import { refs } from './refs'
import { LABEL_H, LABEL_W, drawLabel, loadFonts } from './textures'
import { useFormula, usePlan, useResult } from '../store/useFormula'
import { buildLabel } from '../engine/label'

const RIDGES = 40

function ridgedCapGeometry() {
  const g = new THREE.CylinderGeometry(BOTTLE.capR, BOTTLE.capR, BOTTLE.capH, RIDGES * 8, 1, true)
  const p = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const a = Math.atan2(v.x, v.z)
    const ridge = Math.pow(0.5 + 0.5 * Math.cos(a * RIDGES), 0.7)
    const r = BOTTLE.capR + 0.018 * ridge
    p.setXYZ(i, Math.sin(a) * r, v.y, Math.cos(a) * r)
  }
  g.computeVertexNormals()
  return g
}

/** Helix around the neck; both ends sink into the neck so the thread doesn't stop abruptly. */
class ThreadCurve extends THREE.Curve<THREE.Vector3> {
  // three's typings mark Curve's constructor protected; re-expose it
  constructor() {
    super()
  }
  getPoint(t: number, out = new THREE.Vector3()) {
    const a = t * THREAD.turns * Math.PI * 2
    const ramp = THREE.MathUtils.smoothstep(Math.min(t, 1 - t), 0, 0.06)
    const r = THREAD.r + THREAD.tube * 0.35 - (1 - ramp) * THREAD.tube * 1.2
    return out.set(Math.sin(a) * r, THREAD.y0 + t * THREAD.turns * THREAD.pitch, Math.cos(a) * r)
  }
}

export function Bottle() {
  const group = useRef<THREE.Group>(null!)
  const cap = useRef<THREE.Group>(null!)
  const items = useFormula((s) => s.items)
  const name = useFormula((s) => s.name)
  const formulaNo = useFormula((s) => s.formulaNo)
  const color = useFormula((s) => s.color)
  const stage = useFormula((s) => s.stage)
  const { parts } = useResult()
  const capsules = useFormula((s) => s.capsules)
  const plan = usePlan()
  const when = plan.timing === 'split' ? undefined : plan.phrase

  const bodyGeo = useMemo(() => new THREE.LatheGeometry(bottleProfile(), 128), [])
  const capGeo = useMemo(() => ridgedCapGeometry(), [])
  const threadGeo = useMemo(() => new THREE.TubeGeometry(new ThreadCurve(), 220, THREAD.tube, 10, false), [])
  // Size the canvas before the texture exists: WebGL2 allocates immutable storage at first upload.
  const canvas = useMemo(() => Object.assign(document.createElement('canvas'), { width: LABEL_W, height: LABEL_H }), [])
  const labelTex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [canvas])

  // Regenerate the label whenever the formula changes (skipped while the bottle is off-screen).
  useEffect(() => {
    if (stage === 'build' || stage === 'opening') return
    let live = true
    loadFonts().then(() => {
      if (!live) return
      drawLabel(canvas, buildLabel({ formulaNo, name, items, capsules, when }), parts, color)
      labelTex.needsUpdate = true
    })
    return () => {
      live = false
    }
  }, [items, name, formulaNo, color, parts, stage, canvas, labelTex, capsules, when])

  useEffect(() => {
    refs.bottle = group.current
    refs.cap = cap.current
    return () => {
      refs.bottle = refs.cap = null
    }
  }, [])

  // While closed, the cap follows the user's twist and climbs the thread by one pitch per turn.
  useFrame((_, dt) => {
    const s = useFormula.getState()
    if (s.stage !== 'closed') return
    const target = THREE.MathUtils.degToRad(s.twist)
    cap.current.rotation.y = THREE.MathUtils.damp(cap.current.rotation.y, target, 14, dt)
    cap.current.position.y = BOTTLE.capY + (cap.current.rotation.y / (Math.PI * 2)) * THREAD.pitch
  })

  return (
    <group ref={group} name="bottle">
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial color="#F7F4EE" roughness={0.38} clearcoat={0.7} clearcoatRoughness={0.25} sheen={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={threadGeo} castShadow>
        <meshPhysicalMaterial color="#F4F1EA" roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.3} />
      </mesh>
      {/* shadowed interior of the neck */}
      <mesh position={[0, 1.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.43, 48]} />
        <meshBasicMaterial color="#2a2622" />
      </mesh>
      <mesh position={[0, BOTTLE.labelY, 0]}>
        <cylinderGeometry args={[BOTTLE.labelR, BOTTLE.labelR, BOTTLE.labelH, 160, 1, true, -Math.PI / 2, Math.PI * 2]} />
        <meshStandardMaterial map={labelTex} roughness={0.72} />
      </mesh>
      <group ref={cap} position={[0, BOTTLE.capY, 0]} name="cap">
        <mesh geometry={capGeo} castShadow>
          <meshPhysicalMaterial color={color} roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.3} />
        </mesh>
        <mesh position={[0, BOTTLE.capH / 2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[BOTTLE.capR + 0.004, 96]} />
          <meshPhysicalMaterial color={color} roughness={0.3} clearcoat={0.8} />
        </mesh>
        <mesh position={[0, BOTTLE.capH / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.3, 0.315, 96]} />
          <meshStandardMaterial color="#000" transparent opacity={0.18} />
        </mesh>
        <mesh position={[0, BOTTLE.capH / 2 - 0.004, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[BOTTLE.capR + 0.006, 0.014, 12, 128]} />
          <meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.6} />
        </mesh>
      </group>
    </group>
  )
}
