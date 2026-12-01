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
  return { camClosed, targetClosed, camSealed, targetSealed, camBuild, targetBuild: POSE.targetBuild }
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

    if (stage === 'sealing') {
      tl.current?.kill()
      const capY = BOTTLE.capY
      const t = gsap.timeline({
        defaults: { overwrite: 'auto' },
        onUpdate: look,
        onComplete: () => {
          useFormula.getState().setTwist(0)
          setStage('sealed')
        },
      })
      t.to(pill.rotation, { y: 0, duration: 0.6, ease: 'power2.out' }, 0)
        .to(pill.scale, { x: POSE.pillInBottle.s, y: POSE.pillInBottle.s, z: POSE.pillInBottle.s, duration: 0.8, ease: 'power3.inOut' }, 0)
        .to(pill.position, { y: 2.45, duration: 0.8, ease: 'power3.inOut' }, 0)
        .fromTo(bottle.position, { y: POSE.bottleAway }, { y: 0, duration: 0.95, ease: 'power3.out' }, 0.3)
        .to(camera.position, { x: P.camSealed.x, y: P.camSealed.y, z: P.camSealed.z, duration: 1.4, ease: 'power3.inOut' }, 0)
        .to(target.current, { x: 0, y: P.targetSealed.y, z: 0, duration: 1.4, ease: 'power3.inOut' }, 0)
        .to(pill.position, { y: POSE.pillInBottle.y, duration: 0.55, ease: 'power2.in' }, 1.05)
        .set(pill, { visible: false }, 1.6)
        .set(cap.position, { x: 0, y: capY + 2.4, z: 0 }, 1.1)
        .set(cap.rotation, { x: 0, y: Math.PI * 4, z: 0 }, 1.1)
        .set(cap, { visible: true }, 1.1)
        .to(cap.position, { y: capY + THREAD.turns * THREAD.pitch, duration: 0.5, ease: 'power2.out' }, 1.15)
        // rotation and height share an ease so the cap tracks the thread as it screws down
        .to(cap.rotation, { y: 0, duration: 1.2, ease: 'power2.inOut' }, 1.6)
        .to(cap.position, { y: capY, duration: 1.2, ease: 'power2.inOut' }, 1.6)
        // settle "click"
        .to(bottle.rotation, { y: 0.06, duration: 0.08, yoyo: true, repeat: 1 }, 2.75)
      tl.current = t
      finish()
    }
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

