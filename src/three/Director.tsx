import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { BOTTLE, POSE, THREAD } from './dims'
import { refs } from './refs'
import { useFormula } from '../store/useFormula'
import { prefersReducedMotion } from '../hooks'

/** Pull the camera back along its view direction until `minWidth` world units fit across the screen. */
function fit(cam: THREE.Vector3, target: THREE.Vector3, minWidth: number, aspect: number, fov: number) {
  const dir = cam.clone().sub(target)
  const need = minWidth / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect)
  return target.clone().add(dir.setLength(Math.max(dir.length(), need)))
}

/** Stage poses adapted to the viewport (portrait phones need a longer lens distance). */
function poses(aspect: number, fov: number) {
  const portrait = aspect < 0.8
  // on phones the intro copy sits on top, so aim higher to drop the bottle lower in frame
  const targetClosed = POSE.targetClosed.clone().add(new THREE.Vector3(0, portrait ? 0.75 : 0, 0))
  const camClosed = fit(POSE.camClosed.clone().add(new THREE.Vector3(0, portrait ? 0.75 : 0, 0)), targetClosed, 2.7, aspect, fov)
  const targetSealed = POSE.targetClosed.clone().add(new THREE.Vector3(0, portrait ? -0.55 : 0.1, 0))
  const camSealed = fit(POSE.camClosed.clone().add(new THREE.Vector3(0, 0.2, 0)), targetSealed, 2.7, aspect, fov)
  const camBuild = fit(POSE.camBuild, POSE.targetBuild, 1.7, aspect, fov)
  // wide shot while the day's capsules line up over the open bottle and drop in
  const targetPour = new THREE.Vector3(0, 0.75, 0)
  const camPour = fit(new THREE.Vector3(0, 1.5, 8.6), targetPour, 3.0, aspect, fov)
  return { camClosed, targetClosed, camSealed, targetSealed, camBuild, targetBuild: POSE.targetBuild, camPour, targetPour }
}

/** Runs the cinematic GSAP timelines between stages. */
export function Director() {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null
  const stage = useFormula((s) => s.stage)
  const skipRequested = useFormula((s) => s.skipRequested)
  const setStage = useFormula((s) => s.setStage)
  const size = useThree((s) => s.size)
  const tl = useRef<gsap.core.Timeline | null>(null)
  const prevStage = useRef(stage)
  /** extra capsules (copies of the built pill) shown while bottling */
  const extras = useRef<THREE.Object3D[]>([])
  const clearExtras = () => {
    for (const e of extras.current) e.removeFromParent()
    extras.current = []
  }
  useEffect(() => clearExtras, [])
  const target = useRef(POSE.targetClosed.clone())
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 30
  const P = poses(size.width / Math.max(1, size.height), fov)

  const look = () => {
    if (controls) {
      controls.target.copy(target.current)
      controls.update()
    } else camera.lookAt(target.current)
  }

  // initial pose, and re-fit on resize while the camera isn't user-controlled
  useEffect(() => {
    const s = useFormula.getState().stage
    if (tl.current?.isActive()) return
    if (s === 'closed') {
      camera.position.copy(P.camClosed)
      target.current.copy(P.targetClosed)
    } else if (s === 'sealed') {
      camera.position.copy(P.camSealed)
      target.current.copy(P.targetSealed)
    } else return
    look()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, size.width, size.height])

  useEffect(() => {
    const { bottle, cap, pill } = refs
    if (!bottle || !cap || !pill) return
    const finish = () => {
      if (prefersReducedMotion()) tl.current?.progress(1)
    }

    if (stage === 'opening') {
      tl.current?.kill()
      const t = gsap.timeline({ defaults: { overwrite: 'auto' }, onUpdate: look, onComplete: () => setStage('build') })
      t.to(cap.position, { y: BOTTLE.capY + THREAD.turns * THREAD.pitch + 0.22, duration: 0.35, ease: 'power2.out' })
        .to(cap.position, { x: 4.8, y: 5, z: -1, duration: 0.75, ease: 'power3.in' }, '>-0.05')
        .to(cap.rotation, { z: -2.6, x: 1.1, y: cap.rotation.y + 3, duration: 0.75, ease: 'power3.in' }, '<')
        // the cap is parented to the bottle, which drops below the pill: hide it once it's gone
        .set(cap, { visible: false })
        .set(pill, { visible: true }, 0.25)
        .fromTo(pill.position, { y: POSE.pillInBottle.y }, { y: 1.75, duration: 0.65, ease: 'power2.out' }, 0.3)
        .fromTo(pill.rotation, { y: 0 }, { y: Math.PI * 2, duration: 1.6, ease: 'power2.inOut' }, 0.3)
        .to(bottle.position, { y: POSE.bottleAway, duration: 0.95, ease: 'power3.in' }, 0.8)
        .to(pill.scale, { x: 1, y: 1, z: 1, duration: 1.1, ease: 'power3.inOut' }, 0.85)
        .to(pill.position, { y: POSE.pillBuild.y, duration: 1.1, ease: 'power3.inOut' }, 0.85)
        .to(camera.position, { x: P.camBuild.x, y: P.camBuild.y, z: P.camBuild.z, duration: 1.4, ease: 'power3.inOut' }, 0.6)
        .to(target.current, { x: 0, y: POSE.targetBuild.y, z: 0, duration: 1.4, ease: 'power3.inOut' }, 0.6)
      tl.current = t
      finish()
    }

    // Back to the intro (logo click): bottle up, cap on, pill inside, camera home.
    if (stage === 'closed' && prevStage.current !== 'closed') {
      tl.current?.kill()
      clearExtras()
      const away = bottle.position.y < -0.5
      const t = gsap.timeline({ defaults: { overwrite: 'auto' }, onUpdate: look })
      t.set(pill, { visible: false }, 0)
        .set(pill.position, { x: 0, y: POSE.pillInBottle.y, z: 0 }, 0)
        .set(pill.rotation, { x: 0, y: 0, z: 0 }, 0)
        .set(pill.scale, { x: POSE.pillInBottle.s, y: POSE.pillInBottle.s, z: POSE.pillInBottle.s }, 0)
        .set(cap, { visible: true }, 0)
        .set(cap.position, { x: 0, y: BOTTLE.capY, z: 0 }, 0)
        .set(cap.rotation, { x: 0, y: 0, z: 0 }, 0)
        .set(bottle.rotation, { y: 0 }, 0)
        .fromTo(bottle.position, { y: away ? POSE.bottleAway : bottle.position.y }, { y: 0, duration: away ? 0.9 : 0.01, ease: 'power3.out' }, 0)
        .to(camera.position, { x: P.camClosed.x, y: P.camClosed.y, z: P.camClosed.z, duration: 1.1, ease: 'power3.inOut' }, 0)
        .to(target.current, { x: P.targetClosed.x, y: P.targetClosed.y, z: P.targetClosed.z, duration: 1.1, ease: 'power3.inOut' }, 0)
      tl.current = t
      finish()
    }

    if (stage === 'sealing') {
      tl.current?.kill()
      clearExtras()
      const capY = BOTTLE.capY
      const s = POSE.pillInBottle.s
      const count = Math.max(1, useFormula.getState().capsules)
      const LINE_Y = 2.3
      const GAP = 0.36

      // One pill per daily capsule: the built pill plus copies sharing its geometry and materials.
      const pills: THREE.Object3D[] = [pill]
      for (let k = 1; k < count; k++) {
        const c = pill.clone()
        // a copy taken mid-explode would keep the spread; collapse it
        const asm = c.getObjectByName('assembly')
        asm?.position.set(0, 0, 0)
        asm?.scale.setScalar(1)
        asm?.traverse((o) => {
          if (o.name.startsWith('band-')) o.position.y = 0
        })
        c.getObjectByName('pill-cap')?.position.set(0, 0, 0)
        c.visible = false
        c.position.set(0, LINE_Y, 0)
        c.rotation.set(0, 0, 0)
        c.scale.setScalar(0.001)
        pill.parent?.add(c)
        pills.push(c)
        extras.current.push(c)
      }
      // centre first, then alternating right/left
      const slotX = (k: number) => (k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * GAP)

      const t = gsap.timeline({
        defaults: { overwrite: 'auto' },
        onUpdate: look,
        onComplete: () => {
          clearExtras()
          useFormula.getState().setTwist(0)
          setStage('sealed')
        },
      })
      t.to(pill.rotation, { x: 0, y: 0, z: 0, duration: 0.6, ease: 'power2.out' }, 0)
        .to(pill.scale, { x: s, y: s, z: s, duration: 0.8, ease: 'power3.inOut' }, 0)
        .to(pill.position, { x: 0, y: LINE_Y, duration: 0.8, ease: 'power3.inOut' }, 0)
        .fromTo(bottle.position, { y: POSE.bottleAway }, { y: 0, duration: 0.95, ease: 'power3.out' }, 0.3)
        .to(camera.position, { x: P.camPour.x, y: P.camPour.y, z: P.camPour.z, duration: 1.3, ease: 'power3.inOut' }, 0)
        .to(target.current, { x: 0, y: P.targetPour.y, z: 0, duration: 1.3, ease: 'power3.inOut' }, 0)

      // the rest of the day's capsules pop in beside it
      pills.slice(1).forEach((c, i) => {
        const k = i + 1
        t.set(c, { visible: true }, 0.55 + i * 0.07)
          .set(c.position, { x: slotX(k), y: LINE_Y, z: 0 }, 0.55 + i * 0.07)
          .set(c.rotation, { z: (k % 2 ? -1 : 1) * 0.12 }, 0.55 + i * 0.07)
          .to(c.scale, { x: s, y: s, z: s, duration: 0.5, ease: 'back.out(2)' }, 0.55 + i * 0.07)
      })

      // drop them in one at a time
      const DROP0 = 1.3
      const STEP = count > 3 ? 0.3 : 0.38
      pills.forEach((c, k) => {
        const at = DROP0 + k * STEP
        t.to(c.position, { x: 0, y: 2.05, duration: 0.18, ease: 'power1.out' }, at)
          .to(c.rotation, { z: 0, duration: 0.18 }, at)
          .to(c.position, { y: POSE.pillInBottle.y, duration: 0.42, ease: 'power2.in' }, at + 0.18)
          .set(c, { visible: false }, at + 0.6)
      })

      const capAt = DROP0 + (count - 1) * STEP + 0.5
      t.set(cap.position, { x: 0, y: capY + 2.4, z: 0 }, capAt)
        .set(cap.rotation, { x: 0, y: Math.PI * 4, z: 0 }, capAt)
        .set(cap, { visible: true }, capAt)
        .to(cap.position, { y: capY + THREAD.turns * THREAD.pitch, duration: 0.5, ease: 'power2.out' }, capAt + 0.05)
        // rotation and height share an ease so the cap tracks the thread as it screws down
        .to(cap.rotation, { y: 0, duration: 1.2, ease: 'power2.inOut' }, capAt + 0.5)
        .to(cap.position, { y: capY, duration: 1.2, ease: 'power2.inOut' }, capAt + 0.5)
        .to(camera.position, { x: P.camSealed.x, y: P.camSealed.y, z: P.camSealed.z, duration: 1.3, ease: 'power3.inOut' }, capAt + 0.3)
        .to(target.current, { x: 0, y: P.targetSealed.y, z: 0, duration: 1.3, ease: 'power3.inOut' }, capAt + 0.3)
        // settle "click"
        .to(bottle.rotation, { y: 0.06, duration: 0.08, yoyo: true, repeat: 1 }, capAt + 1.7)
      tl.current = t
      finish()
    }
    prevStage.current = stage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  // "Tap to skip": jump the running timeline to its end, or skip the twist entirely.
  useEffect(() => {
    if (!skipRequested) return
    const s = useFormula.getState().stage
    if (s === 'closed') setStage('opening')
    else tl.current?.progress(1)
    // when we just started opening, finish it on the next tick
    if (s === 'closed') requestAnimationFrame(() => tl.current?.progress(1))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipRequested])

  return null
}

