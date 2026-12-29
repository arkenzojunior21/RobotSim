import { useEffect, useRef, useState } from "react"
import * as T from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import type { Recorder, Sample } from "./record"
import { robotModel } from "./robot"
import { soccerModel } from "./soccerModel"

// Render the recorded poses in an isolated scene. Scrubbing must never
// advance the live physics world or move a machine in the next round.
export function Review3D({ record, sample }: { record: Recorder; sample: Sample }) {
  const el = useRef<HTMLDivElement>(null)
  const apply = useRef<(s: Sample) => void>(() => {})
  const [failed, fail] = useState(false)
  useEffect(() => {
    const host = el.current
    if (!host) return
    let renderer: T.WebGLRenderer
    try {
      renderer = new T.WebGLRenderer({ antialias: false })
    } catch {
      fail(true)
      return
    }
    host.append(renderer.domElement)
    const scene = new T.Scene(),
      width = record.span,
      depth = record.depth
    scene.background = new T.Color("#0e182d")
    const camera = new T.PerspectiveCamera(41, 1, 0.005, 24)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.maxPolarAngle = Math.PI * 0.49
    controls.minDistance = width * 0.17
    controls.maxDistance = width * 3
    const sun = new T.DirectionalLight(0xffffff, 2.6)
    sun.position.set(1, 3, 2)
    scene.add(sun, new T.HemisphereLight(0xf2faff, 0xa4b1d3, 2.2))
    const sumo = !!record.profiles
    function shape(geometry: T.BufferGeometry, color: string, x = 0, y = 0, z = 0) {
      const m = new T.Mesh(geometry, new T.MeshStandardMaterial({ color }))
      m.position.set(x, y, z)
      scene.add(m)
      return m
    }
    if (sumo) {
      shape(new T.CylinderGeometry(width / 2, width / 2, 0.035, 96), "#293343", 0, -0.0175)
      shape(new T.RingGeometry(width * 0.47, width * 0.5, 96), "#fff", 0, 0.0005).rotation.x = -Math.PI / 2
    } else {
      shape(new T.BoxGeometry(width, 0.04, depth), "#117750", 0, -0.02)
      shape(new T.RingGeometry(0.38, 0.4, 48), "white", 0, 0.001).rotation.x = -Math.PI / 2
      for (const sign of [-1, 1]) {
        shape(new T.BoxGeometry(0.15, 0.01, 0.35), sign < 0 ? "#356aff" : "#9146ed", sign * 1.575)
        for (const z of [-0.18, 0.18]) shape(new T.BoxGeometry(0.02, 0.2, 0.02), "white", sign * 1.5, 0.1, z)
      }
    }
    const models = sample.xy.map((_, i) => {
      if (record.profiles) {
        const { group, wheels } = robotModel(record.profiles[i], i)
        scene.add(group)
        return (a: number[]) => {
          group.position.set(a[0], a[1], a[2])
          group.quaternion.fromArray(a, 3)
          wheels.forEach((ws, j) => ws.forEach((w) => (w.rotation.x = -a[7 + j])))
        }
      }
      if (i === sample.xy.length - 1) {
        const ball = shape(new T.SphereGeometry(0.0325, 24, 16), "#eeff53")
        return (a: number[]) => {
          ball.position.set(a[0], 0.0325, a[2])
        }
      }
      const { root } = soccerModel(i, record.chassis[i])
      scene.add(root)
      return (a: number[]) => {
        root.position.set(a[0], 0, a[2])
        root.quaternion.fromArray(a, 3)
      }
    })
    const draw = () => renderer.render(scene, camera)
    apply.current = (s) => {
      s.poses?.forEach((a, i) => models[i]?.(a))
      draw()
    }
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host
      if (!h || !w) return
      camera.aspect = w / h
      camera.position.set(0, width * 1.2, width * 0.82).multiplyScalar(Math.max(1, 1.15 / camera.aspect))
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
      controls.update()
      draw()
    })
    controls.addEventListener("change", draw)
    resize.observe(host)
    return () => {
      resize.disconnect()
      controls.dispose()
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          for (const m of [o.material].flat()) {
            m.map?.dispose()
            m.dispose()
          }
        }
      })
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [record])
  useEffect(() => apply.current(sample), [sample])
  return failed ? (
    <p>3D tidak tersedia. Gunakan peta.</p>
  ) : (
    <div className="review-3d" ref={el} style={{ height: "min(40vh,320px)" }} />
  )
}
