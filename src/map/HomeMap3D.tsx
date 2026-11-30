import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Bounds, Html, Line, OrbitControls, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { Point } from '../api/proposed'
import { highlighted, type Scene, type Selection, type Stop } from './model'
import { ROOM_MAP_URL, SHAPE_URL, TEXTURED_URL } from './urls'
import type { Zone } from './roomMap'

// The home in 3D with the same marks as the 2D plan. A 2D point (X, Y) in cm sits at
// (X/100, height, Y/100) here.
//
// Sources: `model` (default) is the map team's model, public/scan/room-map.glb, loaded as it is
// (its own boxes, zones and colours; only turned and moved into the map frame). `scan` is the raw LiDAR shape (public/scan/home-shape.glb, baked into the
// same frame by tools/scan-to-glb.mjs). `photo` is the textured scan, served only by the dev
// server on the owner's computer (C-05).

export type Source = 'model' | 'scan' | 'photo'

const CUT_HEIGHT = 1.8 // m: the raw scan is cut here, like a doll's house
const MARK_HEIGHT = 1.15 // m: devices float here (their real heights are not known)
// Controls at the heights measured on the scan (2026-11-29): wall switches at 126–129 cm, power
// strips on the floor.
const CONTROL_HEIGHT: Record<string, number> = { switch: 1.27, toggle: 1.27, power_strip: 0.03 }
const controlHeight = (kind: string) => CONTROL_HEIGHT[kind] ?? MARK_HEIGHT
// Devices whose height was measured on the scan: the air conditioners at 222 cm.
const DEVICE_HEIGHT: Record<string, number> = { air_conditioner: 2.22 }
const deviceHeight = (type: string) => DEVICE_HEIGHT[type] ?? MARK_HEIGHT
const UNIT_H = 0.3 // m, an air conditioner's body from top to bottom
const ROBOT_SPEED = 0.9 // m/s on screen; display only
const COLORS = { accent: '#2b7ff5', unverified: '#a8670a', high: '#e5484d', control: '#191f28', caution: '#a8670a', route: '#6b7684', robot: '#2b7ff5' } // styles.css tokens

type Props = {
  scene: Scene
  selection?: Selection
  onSelect?: (s: Selection) => void
  robot?: Point
  route?: Stop[]
  label?: string
  source?: Source
  /** Seen from straight above with no rotation: the 2D view of the same model. */
  top?: boolean
  /** Which parts of the model to show, by their floor rectangle in map cm (all when absent). */
  reveal?: (r: Zone) => boolean
  /** A fixed starting view (metres, map frame) instead of framing the whole home: the demo take. */
  view?: { position: [number, number, number]; target: [number, number, number] }
  /** Devices that are on: an air conditioner blows cool air, a light glows (the demo take). */
  on?: string[]
  /** The highlighted switch is being pressed: a ring pulses around it. */
  press?: boolean
}

const at = (p: Point, y = MARK_HEIGHT) => new THREE.Vector3(p.x / 100, y, p.y / 100)

export default function HomeMap3D({ scene, selection = null, onSelect, robot, route = [], label = 'Home map in 3D', source = 'model', top = false, reveal, view, on = [], press = false }: Props) {
  const hl = highlighted(scene, selection)
  const { x: minX, y: minY } = scene.origin
  const center = useMemo(() => new THREE.Vector3((minX + scene.size.w) / 200, 0, (minY + scene.size.h) / 200), [minX, minY, scene.size.w, scene.size.h])
  const span = Math.max(scene.size.w - minX, scene.size.h - minY) / 100
  const orbitTarget = useMemo(() => (view ? new THREE.Vector3(...view.target) : center), [view, center])
  const useModel = source === 'model'
  const pick = (s: Selection) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onSelect?.(selection && s && selection.id === s.id ? null : s)
  }

  return (
    <div className="home-map-3d" role="img" aria-label={label}>
      <Canvas
        key={top ? 'top' : view ? `view-${view.position.join(',')}` : '3d'}
        dpr={[1, 2]}
        camera={top ? { position: [center.x, 60, center.z], fov: 12, near: 1, far: 200, up: [0, 0, -1] } : view ? { position: view.position, fov: 40, near: 0.1, far: 100 } : { position: [center.x + span * 0.12, span * 1.45, center.z + span * 0.6], fov: 40, near: 0.1, far: 100 }}
        gl={{ localClippingEnabled: true, antialias: true }}
        shadows
        onPointerMissed={() => onSelect?.(null)}
      >
        <color attach="background" args={['#ffffff']} />
        <hemisphereLight args={['#ffffff', '#d1d6db', 1.35]} />
        <Sun center={center} span={span} />
        {/* Bounds frames the whole home whatever the screen size, then the resident can orbit */}
        <Bounds fit={!top && !view} clip={!top && !view} margin={1.05}>
          {/* The whole plan's extent, invisible: the framing stays the same while a map is still
              being drawn (the coming-home flow reveals it piece by piece). */}
          <mesh position={[center.x, 0.5, center.z]} visible={false}>
            <boxGeometry args={[(scene.size.w - minX) / 100, 1, (scene.size.h - minY) / 100]} />
          </mesh>
          {useModel ? (
            <Suspense fallback={<Html center><span className="muted">Loading the model…</span></Html>}>
              <RoomMap reveal={reveal} />
            </Suspense>
          ) : (
            <Suspense fallback={<Html center><span className="muted">Loading the scan…</span></Html>}>
              <Scan url={source === 'photo' ? TEXTURED_URL : SHAPE_URL} textured={source === 'photo'} />
            </Suspense>
          )}
        </Bounds>

        {scene.links.map((l) => (
          <Line
            key={l.id}
            points={[at(l.from, controlHeight(scene.controls.find((c) => c.id === l.control)?.kind ?? '')), at(l.to)]}
            color={l.verified ? COLORS.accent : COLORS.unverified}
            lineWidth={hl.has(l.id) ? 5 : 2.5}
            dashed={!l.verified}
            dashSize={0.08}
            gapSize={0.06}
            transparent
            opacity={selection && !hl.has(l.id) ? 0.2 : 0.9}
          />
        ))}

        {scene.devices.map((d) => (
          <group key={d.id} position={d.box ? at({ x: d.box.x + d.box.w / 2, y: d.box.y + d.box.d / 2 }, deviceHeight(d.type)) : at(d.at, deviceHeight(d.type))} onClick={onSelect && pick({ kind: 'device', id: d.id })}>
            {d.box ? (
              <>
                <mesh castShadow>
                  <boxGeometry args={[d.box.w / 100, UNIT_H, d.box.d / 100]} />
                  <meshStandardMaterial
                    color={on.includes(d.id) ? COLORS.accent : hl.has(d.id) ? COLORS.accent : '#f2f4f6'}
                    emissive={on.includes(d.id) ? COLORS.accent : '#000000'}
                    emissiveIntensity={on.includes(d.id) ? 0.6 : 0}
                    transparent
                    opacity={selection && !hl.has(d.id) && !on.includes(d.id) ? 0.4 : 1}
                  />
                </mesh>
                {on.includes(d.id) && <CoolAir w={d.box.w / 100} d={d.box.d / 100} />}
              </>
            ) : on.includes(d.id) ? (
              <Glow />
            ) : (
            <mesh>
              <sphereGeometry args={[hl.has(d.id) ? 0.13 : 0.1, 24, 16]} />
              <meshStandardMaterial color={d.risk === 'high' ? COLORS.high : COLORS.accent} transparent opacity={selection && !hl.has(d.id) ? 0.3 : 1} />
            </mesh>
            )}
            <Html position={[0, 0.22, 0]} center distanceFactor={6} zIndexRange={[10, 0]}>
              <span className={`tag3d${hl.has(d.id) || on.includes(d.id) ? ' on' : ''}`}>{d.name}{on.includes(d.id) && <b className="tag3d-state">On</b>}</span>
            </Html>
          </group>
        ))}

        {scene.controls.map((c) => (
          <mesh key={c.id} position={at(c.at, controlHeight(c.kind))} onClick={onSelect && pick({ kind: 'control', id: c.id })}>
            <boxGeometry args={c.kind === 'power_strip' ? [0.08, 0.05, 0.3] : [0.12, 0.12, 0.12]} />
            <meshStandardMaterial color={c.caution ? COLORS.caution : COLORS.control} transparent opacity={selection && !hl.has(c.id) ? 0.3 : 1} />
          </mesh>
        ))}

        {press && scene.controls.filter((c) => hl.has(c.id)).map((c) => <PressRing key={c.id} at={at(c.at, controlHeight(c.kind))} />)}
        {robot && <Robot to={at(robot, 0)} />}
        {robot && route.filter((s) => !s.done).length > 0 && (
          <RoutePath points={[at(robot, 0.04), ...route.filter((s) => !s.done).map((s) => at(s.at, 0.04))]} />
        )}
        {route.filter((s) => !s.via).map((s) => (
          <Html key={s.n} position={at(s.at, 0.05)} center distanceFactor={6} zIndexRange={[10, 0]}>
            <span className={`stop3d${s.done ? ' done' : ''}`} aria-label={`Visit ${s.n}`}>{s.n}</span>
          </Html>
        ))}

        {top ? <LookDown center={center} w={(scene.size.w - minX) / 100} h={(scene.size.h - minY) / 100} /> : <OrbitControls target={orbitTarget} enablePan={false} minDistance={3} maxDistance={span * 2} maxPolarAngle={Math.PI * 0.45} makeDefault />}
      </Canvas>
    </div>
  )
}

/** Soft daylight from the south-east, aimed at the middle of the home, with shadows. */
function Sun({ center, span }: { center: THREE.Vector3; span: number }) {
  const ref = useRef<THREE.DirectionalLight>(null)
  const { scene } = useThree()
  useEffect(() => {
    const light = ref.current
    if (!light) return
    light.target.position.copy(center)
    scene.add(light.target)
    return () => {
      scene.remove(light.target)
    }
  }, [center, scene])
  return (
    <directionalLight
      ref={ref}
      position={[center.x + 3, 9, center.z + 5]}
      intensity={1.6}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-span}
      shadow-camera-right={span}
      shadow-camera-top={span}
      shadow-camera-bottom={-span}
      shadow-bias={-0.0005}
    />
  )
}

/** The 2D view: straight down at the home, north (map y up) at the top of the screen. */
function LookDown({ center, w, h }: { center: THREE.Vector3; w: number; h: number }) {
  const { camera, size } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    if (!size.width || !size.height) return
    cam.fov = 12 // narrow and high above: close to a true plan view
    const half = THREE.MathUtils.degToRad(cam.fov / 2)
    const fitH = (h * 1.2) / 2 / Math.tan(half)
    const fitW = (w * 1.2) / 2 / Math.tan(half) / (size.width / size.height)
    cam.up.set(0, 0, -1)
    cam.position.set(center.x, Math.max(fitH, fitW), center.z)
    cam.near = 1
    cam.far = 200
    cam.lookAt(center)
    cam.updateProjectionMatrix()
  }, [camera, center, w, h, size.width, size.height])
  return null
}

/** room_map.glb as the map team made it. Its glTF frame (metres, y up) turns into the map frame
 * with a quarter turn and a shift: map x = 252 + z·100, map y = 767 − x·100. Parts are hidden,
 * not changed, while `reveal` says the robot has not seen them yet. */
function RoomMap({ reveal }: { reveal?: (r: Zone) => boolean }) {
  return ARTIFACT ? <RoomMapModel scene={numbersModel()} reveal={reveal} /> : <RoomMapFile reveal={reveal} />
}

function RoomMapFile({ reveal }: { reveal?: (r: Zone) => boolean }) {
  const { scene } = useGLTF(ROOM_MAP_URL)
  return <RoomMapModel scene={scene} reveal={reveal} />
}

// demo/film artifact build: the same model as plain numbers (tools/artifact-page.mjs puts them in
// the page), because a public artifact takes no model files. Built once, like a loaded glTF.
const ARTIFACT = import.meta.env.VITE_ARTIFACT === 'on'
type NumbersMesh = { name: string; t?: number[]; r?: number[]; s?: number[]; color: number[]; metal: number; rough: number; double: boolean; p: number[]; n: number[] | null; i: number[] | null }
let numbers: THREE.Group | null = null
function numbersModel(): THREE.Group {
  if (numbers) return numbers
  const g = new THREE.Group()
  for (const m of ((globalThis as { __novaRoomMap?: NumbersMesh[] }).__novaRoomMap ?? [])) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3))
    if (m.n) geo.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3))
    else geo.computeVertexNormals()
    if (m.i) geo.setIndex(m.i)
    const [r, gr, b, a] = m.color
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setRGB(r, gr, b, THREE.LinearSRGBColorSpace),
      metalness: m.metal,
      roughness: m.rough,
      side: m.double ? THREE.DoubleSide : THREE.FrontSide,
      transparent: a < 1,
      opacity: a,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.name = m.name
    if (m.t) mesh.position.fromArray(m.t)
    if (m.r) mesh.quaternion.fromArray(m.r)
    if (m.s) mesh.scale.fromArray(m.s)
    g.add(mesh)
  }
  numbers = g
  return g
}

function RoomMapModel({ scene, reveal }: { scene: THREE.Object3D; reveal?: (r: Zone) => boolean }) {
  const root = useMemo(() => scene.clone(true), [scene])
  const rects = useMemo(() => {
    const out = new Map<THREE.Object3D, Zone>()
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return
      const b = new THREE.Box3().setFromObject(o)
      const x1 = 252 + b.min.z * 100
      const x2 = 252 + b.max.z * 100
      const y1 = 767 - b.max.x * 100
      const y2 = 767 - b.min.x * 100
      out.set(o, { x: x1, y: y1, w: x2 - x1, h: y2 - y1 })
    })
    return out
  }, [root])
  useEffect(() => {
    for (const [o, r] of rects) o.visible = !reveal || reveal(r)
  }, [rects, reveal])
  return (
    <group rotation={[0, Math.PI / 2, 0]} position={[2.52, 0, 7.67]}>
      <primitive object={root} />
    </group>
  )
}

/** The scan, with everything above CUT_HEIGHT clipped away. */
function Scan({ url, textured }: { url: string; textured: boolean }) {
  const { scene } = useGLTF(url)
  const model = useMemo(() => {
    const root = scene.clone(true)
    const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), CUT_HEIGHT)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const old = mesh.material as THREE.MeshStandardMaterial
      mesh.material = new THREE.MeshStandardMaterial({
        map: textured ? old.map : null,
        color: textured ? '#ffffff' : '#d1d6db',
        roughness: 1,
        metalness: 0,
        side: THREE.DoubleSide, // the scan is seen from inside the rooms
        clippingPlanes: [cut],
      })
    })
    return root
  }, [scene, textured])
  return <primitive object={model} />
}

/** The robot: a small cart that drives to its spot instead of jumping. */
function Robot({ to }: { to: THREE.Vector3 }) {
  const ref = useRef<THREE.Group>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (ref.current && !ready) {
      ref.current.position.copy(to)
      setReady(true)
    }
  }, [to, ready])
  useFrame((_s, dt) => {
    const g = ref.current
    if (!g) return
    const d = to.clone().sub(g.position)
    const dist = d.length()
    if (dist < 0.005) return
    const step = Math.min(dist, ROBOT_SPEED * dt)
    g.position.addScaledVector(d.normalize(), step)
    g.rotation.y = Math.atan2(d.x, d.z)
  })
  return (
    <group ref={ref} name="robot">
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[0.36, 0.2, 0.46]} />
        <meshStandardMaterial color={COLORS.robot} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.32, 0.12]}>
        <boxGeometry args={[0.08, 0.22, 0.08]} />
        <meshStandardMaterial color="#9cc4fb" />
      </mesh>
    </group>
  )
}

if (import.meta.env.VITE_ARTIFACT !== 'on') useGLTF.preload(SHAPE_URL)

const CHEVRON_EVERY = 0.22 // m between the chevrons of a route
const CHEVRON_SPEED = 0.25 // m/s the chevrons march toward the end; display only
const ROUTE_INK = '#0047e0' // a strong blue that holds on the pale floor; the white rim keeps it readable anywhere

/** A chevron ">" pointing +x, flat on the floor once turned (about 28 cm wide). */
const CHEVRON = (() => {
  const s = new THREE.Shape()
  s.moveTo(-0.1, 0.14)
  s.lineTo(0.07, 0)
  s.lineTo(-0.1, -0.14)
  s.lineTo(-0.17, -0.14)
  s.lineTo(0, 0)
  s.lineTo(-0.17, 0.14)
  s.closePath()
  return new THREE.ShapeGeometry(s)
})()

/** The robot's way as a row of chevrons ">>>" that march slowly from the start to the end, so the
 * direction reads at a glance while the robot itself stays where it is (still with reduced
 * motion). Drawn over the walls, so a wall in the 3D view does not hide it. */
function RoutePath({ points }: { points: THREE.Vector3[] }) {
  const { length, at: pointAt, n } = useMemo(() => {
    const segs = points.slice(1).map((p, i) => ({ a: points[i], b: p, len: points[i].distanceTo(p) }))
    const length = segs.reduce((m, g) => m + g.len, 0)
    const pointAt = (d: number) => {
      let left = d
      for (const g of segs) {
        if (left <= g.len) return { p: g.a.clone().lerp(g.b, g.len ? left / g.len : 0), dir: g.b.clone().sub(g.a).normalize() }
        left -= g.len
      }
      const g = segs[segs.length - 1]
      return { p: g.b.clone(), dir: g.b.clone().sub(g.a).normalize() }
    }
    return { length, at: pointAt, n: Math.max(0, Math.floor((length - 0.2) / CHEVRON_EVERY)) }
  }, [points])
  const refs = useRef<(THREE.Group | null)[]>([])
  const still = useMemo(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, [])
  useFrame(({ clock }) => {
    const shift = still ? 0 : (clock.elapsedTime * CHEVRON_SPEED) % CHEVRON_EVERY
    refs.current.forEach((g, i) => {
      if (!g) return
      const d = 0.12 + i * CHEVRON_EVERY + shift
      const { p, dir } = pointAt(Math.min(d, length - 0.08))
      g.position.copy(p)
      g.rotation.set(0, Math.atan2(-dir.z, dir.x), 0)
      // fade in at the start and out at the end, so the march has no jumps
      const k = Math.min(1, (d - 0.12) / 0.1, (length - 0.08 - d) / 0.1)
      g.children.forEach((m) => (((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0, k)))
    })
  })
  if (points.length < 2) return null
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g }}>
          <mesh geometry={CHEVRON} rotation={[-Math.PI / 2, 0, 0]} scale={1.45} position={[-0.012, 0, 0]} renderOrder={20}>
            <meshBasicMaterial color="#ffffff" transparent depthTest={false} />
          </mesh>
          <mesh geometry={CHEVRON} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} renderOrder={21}>
            <meshBasicMaterial color={ROUTE_INK} transparent depthTest={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}

const still = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Cool air from an air conditioner that is on: pale blue sheets that drift down and fade. */
function CoolAir({ w, d }: { w: number; d: number }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  const calm = useMemo(still, [])
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return
      const k = calm ? 0.35 + i * 0.25 : (clock.elapsedTime * 0.55 + i / 3) % 1
      m.position.y = -UNIT_H / 2 - 0.05 - k * 1.2
      m.scale.set(1 + k * 0.5, 1, 1 + k * 0.8)
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k)
    })
  })
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m }}>
          <boxGeometry args={[w * 1.0, 0.03, d * 1.6]} />
          <meshBasicMaterial color="#4f9bff" transparent depthWrite={false} />
        </mesh>
      ))}
    </>
  )
}

/** A light that is on: a warm bulb with a soft halo that breathes. */
function Glow() {
  const halo = useRef<THREE.Mesh>(null)
  const calm = useMemo(still, [])
  useFrame(({ clock }) => {
    if (!halo.current) return
    const k = calm ? 1 : 1 + 0.12 * Math.sin(clock.elapsedTime * 3)
    halo.current.scale.setScalar(k)
  })
  return (
    <>
      <mesh>
        <sphereGeometry args={[0.15, 24, 16]} />
        <meshStandardMaterial color="#ffd23f" emissive="#ffc400" emissiveIntensity={1.2} />
      </mesh>
      <mesh ref={halo}>
        <sphereGeometry args={[0.55, 24, 16]} />
        <meshBasicMaterial color="#ffd23f" transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </>
  )
}

/** A switch being pressed: a ring that grows and fades around it, again and again. */
function PressRing({ at: p }: { at: THREE.Vector3 }) {
  const ring = useRef<THREE.Mesh>(null)
  const calm = useMemo(still, [])
  useFrame(({ clock }) => {
    if (!ring.current) return
    const k = calm ? 0.5 : (clock.elapsedTime * 1.2) % 1
    ring.current.scale.setScalar(0.7 + k * 1.8)
    ;(ring.current.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k)
  })
  return (
    <mesh ref={ring} position={p} renderOrder={22}>
      <torusGeometry args={[0.22, 0.035, 10, 48]} />
      <meshBasicMaterial color="#0047e0" transparent depthTest={false} />
    </mesh>
  )
}
