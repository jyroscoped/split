import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import gsap from 'gsap'
import { FILL_LEN, PILL, POSE, bandProfile, shellProfile } from './dims'
import { bandAnchors, refs } from './refs'
import { drawImprint, loadFonts, powderNoise } from './textures'
import { useFormula, useImprint, useResult } from '../store/useFormula'
import { SUPPLEMENT_BY_ID } from '../engine/checkFormula'
import { useIsMobile } from '../hooks'
import type { Alert } from '../engine/types'

const EXPLODE_GAP = 0.2
const EXPLODE_CAP = 0.4
const explode = { t: 0 }

interface BandProps { id: string; y0: number; y1: number; index: number }

function Band({ id, y0, y1, index }: BandProps) {
  const mesh = useRef<THREE.Mesh>(null!)
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  const anchor = useRef<THREE.Object3D>(null!)
  const cur = useRef({ y0, y1: y0 }) // grows in from zero height
  const color = SUPPLEMENT_BY_ID[id]?.color ?? '#999'
  const pulse = useFormula((s) => s.pulse)

  useEffect(() => {
    bandAnchors.set(id, anchor.current)
    return () => {
      bandAnchors.delete(id)
    }
  }, [id])

  useEffect(() => {
    if (!pulse.ids.includes(id) || !mat.current) return
    const tl = gsap.timeline()
    tl.fromTo(mat.current, { emissiveIntensity: 0.9 }, { emissiveIntensity: 0, duration: 0.55, repeat: 2, ease: 'sine.inOut' })
    tl.fromTo(mesh.current.scale, { x: 1.12, z: 1.12 }, { x: 1, z: 1, duration: 0.55, repeat: 2, ease: 'sine.inOut' }, 0)
    return () => {
      tl.kill()
    }
  }, [pulse, id])

  useFrame((_, dt) => {
    const c = cur.current
    const n0 = THREE.MathUtils.damp(c.y0, y0, 10, dt)
    const n1 = THREE.MathUtils.damp(c.y1, y1, 10, dt)
    if (Math.abs(n0 - c.y0) > 1e-4 || Math.abs(n1 - c.y1) > 1e-4 || !mesh.current.geometry.attributes.position) {
      c.y0 = n0
      c.y1 = n1
      const old = mesh.current.geometry
      mesh.current.geometry = new THREE.LatheGeometry(bandProfile(n0, Math.max(n0 + 0.002, n1)), 56)
      old.dispose()
    }
    const off = explode.t * index * EXPLODE_GAP
    mesh.current.position.y = off
    anchor.current.position.y = (c.y0 + c.y1) / 2 + off
  })

  return (
    <>
      <mesh ref={mesh} castShadow name={`band-${id}`}>
        <meshStandardMaterial ref={mat} color={color} emissive={color} emissiveIntensity={0} roughness={0.92} bumpMap={powderNoise()} bumpScale={1.5} />
      </mesh>
      <object3D ref={anchor} />
    </>
  )
}

function GlassMaterial({ lite }: { lite: boolean }) {
  return lite ? (
    <meshPhysicalMaterial color="#ffffff" transparent opacity={0.2} roughness={0.08} clearcoat={1} depthWrite={false} side={THREE.DoubleSide} />
  ) : (
    <meshPhysicalMaterial
      color="#ffffff"
      transmission={0.9}
      thickness={0.18}
      roughness={0.04}
      ior={1.48}
      clearcoat={1}
      clearcoatRoughness={0.04}
      attenuationColor="#f6efe2"
      attenuationDistance={3}
      specularIntensity={1}
      transparent
    />
  )
}

function MobileChips({ alerts }: { alerts: Alert[] }) {
  const pulseIds = useFormula((s) => s.pulseIds)
  const shown = alerts.slice(0, 4)
  if (!shown.length) return null
  return (
    <Html position={[0, PILL.capTop + 0.32, 0]} center zIndexRange={[20, 10]}>
      <div className="chips" role="list" aria-label="Alerts">
        {shown.map((a) => (
          <button key={a.key} role="listitem" className={`chip ${a.level}`} onClick={() => pulseIds(a.ids)}>
            <span className="chip-dot" />
            {a.title}
          </button>
        ))}
        {alerts.length > shown.length && <span className="chip more">+{alerts.length - shown.length}</span>}
      </div>
    </Html>
  )
}

export function Pill() {
  const group = useRef<THREE.Group>(null!)
  const cap = useRef<THREE.Group>(null!)
  const body = useRef<THREE.Mesh>(null!)
  const capMat = useRef<THREE.MeshPhysicalMaterial>(null!)
  const fillTag = useRef<THREE.Group>(null!)
  const assembly = useRef<THREE.Group>(null!)
  const color = useFormula((s) => s.color)
  const stage = useFormula((s) => s.stage)
  const exploded = useFormula((s) => s.exploded)
  const lite = useFormula((s) => s.lowQuality)
  const imprint = useImprint()
  const { parts, fill, totalMg, alerts, capsules } = useResult()
  const mobile = useIsMobile()

  const bodyGeo = useMemo(() => new THREE.LatheGeometry(shellProfile(PILL.bodyR, PILL.bodyBottom, PILL.bodyTop), 96), [])
  const capGeo = useMemo(() => new THREE.LatheGeometry(shellProfile(PILL.capR, PILL.capTop, PILL.capBottom), 96), [])
  const imprintCanvas = useMemo(() => Object.assign(document.createElement('canvas'), { width: 1024, height: 512 }), [])
  const imprintTex = useMemo(() => {
    const t = new THREE.CanvasTexture(imprintCanvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [imprintCanvas])

  useEffect(() => {
    let live = true
    loadFonts().then(() => {
      if (!live) return
      drawImprint(imprintCanvas, imprint, color)
      imprintTex.needsUpdate = true
    })
    return () => {
      live = false
    }
  }, [imprint, color, imprintCanvas, imprintTex])

  useEffect(() => {
    refs.pill = group.current
    return () => {
      refs.pill = null
    }
  }, [])

  // Band layout: width (height, here) = share of weight, total = fill level.
  const visualFill = Math.min(fill, PILL.maxVisualFill)
  const bands = useMemo(() => {
    const out: BandProps[] = []
    for (const [index, p] of parts.entries()) {
      const y0 = out.at(-1)?.y1 ?? PILL.fillBottom
      out.push({ id: p.id, y0, y1: y0 + p.share * visualFill * FILL_LEN, index })
    }
    return out
  }, [parts, visualFill])
  const fillTop = PILL.fillBottom + visualFill * FILL_LEN

  useFrame((_, dt) => {
    explode.t = THREE.MathUtils.damp(explode.t, exploded && stage === 'build' ? 1 : 0, 6, dt)
    const overflowLift = Math.max(0, visualFill - 1) * FILL_LEN
    const full = Math.max(1, bands.length) * EXPLODE_GAP + EXPLODE_CAP
    const spread = explode.t * full
    // keep the exploded stack centred and in frame
    const k = 1 - explode.t * 0.26
    assembly.current.scale.setScalar(k)
    assembly.current.position.y = (-spread / 2) * k
    cap.current.position.y = THREE.MathUtils.damp(cap.current.position.y, overflowLift + spread, 8, dt)
    cap.current.rotation.z = explode.t * 0.12
    const m = body.current.material as THREE.MeshPhysicalMaterial
    m.opacity = (lite ? 0.2 : 1) * (1 - explode.t * 0.75)
    fillTag.current.position.y = THREE.MathUtils.damp(fillTag.current.position.y, fillTop, 8, dt)
  })

  const pct = Math.round(fill * 100)
  return (
    <group ref={group} name="pill" visible={false} position={[0, POSE.pillInBottle.y, 0]} scale={POSE.pillInBottle.s}>
      <group ref={assembly} name="assembly">
      <mesh ref={body} geometry={bodyGeo} renderOrder={2}>
        <GlassMaterial lite={lite} />
      </mesh>
      {bands.map((b) => (
        <Band key={b.id} {...b} />
      ))}
      <group ref={cap} name="pill-cap">
        <mesh geometry={capGeo} castShadow>
          <meshPhysicalMaterial ref={capMat} color={color} roughness={0.28} clearcoat={1} clearcoatRoughness={0.12} side={THREE.DoubleSide} />
        </mesh>
        {/* imprint printed on the front of the cap */}
        <mesh position={[0, (PILL.capBottom + PILL.capTop - PILL.capR) / 2 + 0.03, 0]}>
          <cylinderGeometry args={[PILL.capR + 0.002, PILL.capR + 0.002, 0.34, 64, 1, true, -0.85, 1.7]} />
          <meshStandardMaterial map={imprintTex} transparent roughness={0.5} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
        <mesh position={[0, PILL.capBottom, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[PILL.capR - 0.004, 0.008, 8, 96]} />
          <meshPhysicalMaterial color={color} roughness={0.3} clearcoat={1} />
        </mesh>
      </group>
      <group ref={fillTag} position={[0, fillTop, 0]}>
        {stage === 'build' && !mobile && (
          <Html position={[PILL.bodyR + 0.12, 0, 0]} zIndexRange={[15, 5]} className="fill-tag-wrap">
            <div className={`fill-tag ${fill > 1 ? 'over' : ''}`} data-testid="fill-tag">
              <span className="fill-line" />
              <b>{pct}%</b> full · {Math.round(totalMg / capsules).toLocaleString()} mg{capsules > 1 && ` · 1 of ${capsules}/day`}
            </div>
          </Html>
        )}
      </group>
      </group>
      {stage === 'build' && mobile && <MobileChips alerts={alerts} />}
    </group>
  )
}
