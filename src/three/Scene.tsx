import { Canvas } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls, PerformanceMonitor, AdaptiveDpr } from '@react-three/drei'
import { useEffect, useRef, useState } from 'react'
import { Bottle } from './Bottle'
import { Pill } from './Pill'
import { Director } from './Director'
import { LeaderLines } from './LeaderLines'
import { POSE } from './dims'
import { useFormula } from '../store/useFormula'
import { isWeakDevice, useIsMobile, useReducedMotion } from '../hooks'

function Controls() {
  const stage = useFormula((s) => s.stage)
  const reduced = useReducedMotion()
  const [idle, setIdle] = useState(true)
  const timer = useRef<number>(0)
  const interactive = stage === 'build' || stage === 'sealed'
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <OrbitControls
      makeDefault
      enabled={interactive}
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={3.2}
      maxDistance={11}
      minPolarAngle={0.35}
      maxPolarAngle={Math.PI - 0.6}
      autoRotate={interactive && idle && !reduced}
      autoRotateSpeed={stage === 'sealed' ? 1.4 : 0.55}
      onStart={() => {
        clearTimeout(timer.current)
        setIdle(false)
      }}
      onEnd={() => {
        timer.current = window.setTimeout(() => setIdle(true), 3500)
      }}
    />
  )
}

export function Scene() {
  const lite = useFormula((s) => s.lowQuality)
  const setLowQuality = useFormula((s) => s.setLowQuality)
  const mobile = useIsMobile()

  useEffect(() => {
    if (isWeakDevice()) setLowQuality(true)
  }, [setLowQuality])

  return (
    <Canvas
      className="scene"
      dpr={[1, 2]}
      shadows="percentage"
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      camera={{ position: POSE.camClosed.toArray(), fov: 30, near: 0.1, far: 60 }}
      aria-label="3D view of your supplement bottle and capsule"
    >
      <PerformanceMonitor onDecline={() => setLowQuality(true)} flipflops={2} />
      <AdaptiveDpr pixelated={false} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3.5, 6, 4]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <directionalLight position={[-4, 2, -3]} intensity={0.5} color="#ffe9d2" />
      <Environment resolution={lite ? 64 : 256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 5, -4]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[-5, 1, 1]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} color="#fff3e4" />
        <Lightformer form="rect" intensity={1.1} position={[5, 1, 1]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[2.5, 3, 6]} scale={[2.5, 5, 1]} />
        <Lightformer form="rect" intensity={0.6} position={[0, -4, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} color="#efe7da" />
      </Environment>
      <Bottle />
      <Pill />
      <ContactShadows position={[0, -1.31, 0]} opacity={0.42} scale={7} blur={2.6} far={3.5} resolution={lite ? 256 : 512} color="#3a2a18" />
      <Controls />
      <Director />
      <LeaderLines enabled={!mobile} />
    </Canvas>
  )
}
