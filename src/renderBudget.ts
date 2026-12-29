import * as T from "three"
import { display, graphics } from "./preferences"

// Share identical unmodified primitives within one scene lifetime. Modified geometry
// (translations, cutters, custom UVs) must keep its own vertex buffers.
export function poolPrimitives(group: T.Object3D) {
  const pool = new Map<string, T.BufferGeometry>()
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const g = o.geometry
    if (
      !["BoxGeometry", "CylinderGeometry"].includes(g.type) ||
      g.index?.version !== 0 ||
      Object.values(g.attributes).some((a) => (a as T.BufferAttribute).version !== 0)
    )
      return
    const key = g.type + JSON.stringify(g.parameters)
    const first = pool.get(key)
    if (first && g !== first) {
      g.dispose()
      o.geometry = first
    } else pool.set(key, g)
  })
}
export function stageQuality(renderer: T.WebGLRenderer) {
  const q = graphics()
  if (display().quality !== "Otomatis") return q
  const max = renderer.capabilities.maxTextureSize
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  if (max <= 4096 || (memory && memory <= 4)) return { ...q, ratio: 1, shadows: false }
  // Cap the extra fill cost on very wide displays.
  const area = innerWidth * innerHeight
  return { ...q, ratio: Math.max(0.75, Math.min(q.ratio, Math.sqrt(3600000 / Math.max(1, area)))) }
}
