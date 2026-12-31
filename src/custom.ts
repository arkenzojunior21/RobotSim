import { tint } from "./livery"
import * as T from "three"
import { players, type MotorProfile } from "./config"
import { layout } from "./simulation"

// Only read static triangle positions. Never fetch buffers, textures or extensions.
export function decodeHull(data: ArrayBuffer) {
  const view = new DataView(data)
  const u = (i: number) => view.getUint32(i, true)
  function check(ok: unknown) {
    if (!ok) throw Error("GLB tidak didukung")
  }
  check(
    data.byteLength <= 1024 * 1024 &&
      u(0) === 0x46546c67 &&
      u(4) === 2 &&
      u(8) === data.byteLength &&
      u(16) === 0x4e4f534a,
  )
  const bin = 28 + u(12)
  check(u(bin - 4) === 0x004e4942 && bin + u(bin - 8) === data.byteLength)
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, u(12))))
  check(
    doc.asset.version === "2.0" &&
      doc.buffers.length === 1 &&
      !doc.buffers[0].uri &&
      !doc.images?.length &&
      !doc.animations?.length &&
      !doc.skins?.length &&
      !doc.extensionsRequired?.length &&
      doc.nodes.length <= 128,
  )
  const size = doc.buffers[0].byteLength
  check(Number.isInteger(size) && size <= data.byteLength - bin)
  function reader(id: number, indices = false) {
    const a = doc.accessors[id],
      b = doc.bufferViews[a.bufferView]
    check(
      !a.sparse &&
        !b.extensions &&
        b.buffer === 0 &&
        !a.normalized &&
        Number.isInteger(a.count) &&
        a.count > 0 &&
        a.count <= 180000,
    )
    check(
      indices
        ? a.type === "SCALAR" && [5121, 5123, 5125].includes(a.componentType)
        : a.type === "VEC3" && a.componentType === 5126,
    )
    const width = indices ? (a.componentType === 5121 ? 1 : a.componentType === 5123 ? 2 : 4) : 12
    const stride = b.byteStride ?? width,
      base = b.byteOffset ?? 0,
      start = a.byteOffset ?? 0
    check(
      [stride, base, start, b.byteLength].every((v) => Number.isSafeInteger(v) && v >= 0) &&
        stride >= width &&
        base + b.byteLength <= size &&
        start + stride * (a.count - 1) + width <= b.byteLength,
    )
    return {
      count: a.count,
      at: (i: number) => {
        check(i < a.count)
        return bin + base + start + i * stride
      },
      width,
    }
  }
  const seen = new Set<number>(),
    values: number[] = [],
    point = new T.Vector3()
  function visit(id: number, parent: T.Matrix4) {
    check(Number.isInteger(id) && !seen.has(id) && seen.size < 128)
    seen.add(id)
    const n = doc.nodes[id]
    for (const [v, length] of [
      [n.matrix, 16],
      [n.translation, 3],
      [n.rotation, 4],
      [n.scale, 3],
    ])
      if (v !== undefined) check(Array.isArray(v) && v.length === length && v.every(Number.isFinite))
    const m = n.matrix
      ? new T.Matrix4().fromArray(n.matrix)
      : new T.Matrix4().compose(
          new T.Vector3().fromArray(n.translation ?? [0, 0, 0]),
          new T.Quaternion().fromArray(n.rotation ?? [0, 0, 0, 1]),
          new T.Vector3().fromArray(n.scale ?? [1, 1, 1]),
        )
    m.premultiply(parent)
    if (n.mesh !== undefined)
      for (const p of doc.meshes[n.mesh].primitives) {
        check((p.mode ?? 4) === 4 && !p.targets && !p.extensions)
        const pos = reader(p.attributes.POSITION),
          idx = p.indices === undefined ? null : reader(p.indices, true)
        const count = idx?.count ?? pos.count
        check(count % 3 === 0 && values.length + count * 3 <= 540000)
        for (let i = 0; i < count; i++) {
          const j = idx
            ? idx.width === 1
              ? view.getUint8(idx.at(i))
              : idx.width === 2
                ? view.getUint16(idx.at(i), true)
                : u(idx.at(i))
            : i
          const at = pos.at(j)
          point
            .set(view.getFloat32(at, true), view.getFloat32(at + 4, true), view.getFloat32(at + 8, true))
            .applyMatrix4(m)
          check(point.lengthSq() < 1e16)
          values.push(point.x, point.y, point.z)
        }
      }
    for (const child of n.children ?? []) visit(child, m)
  }
  for (const root of doc.scenes[doc.scene ?? 0].nodes) visit(root, new T.Matrix4())
  const g = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(values, 3))
  g.computeBoundingBox()
  check(
    g
      .boundingBox!.getSize(point)
      .toArray()
      .every((d) => d > 1e-8),
  )
  return g
}

type Hull = { id: string; name: string; bytes: string }
const key = "robotsim.hulls"
export function library(): Hull[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? "[]")
    if (Array.isArray(list))
      return list
        .slice(0, 3)
        .filter((h) => typeof h?.id === "string" && typeof h.name === "string" && typeof h.bytes === "string")
  } catch {}
  return []
}
// Cache only CPU position arrays. Each render owns its disposable GPU geometry.
const positions = new Map<string, Float32Array>()
export function removeHull(id: string) {
  positions.delete(id)
  localStorage.setItem(key, JSON.stringify(library().filter((h) => h.id !== id)))
}
export async function importHull(file: File) {
  if (file.size > 1048576) throw Error("Maksimum 1 MiB per bodi.")
  const buffer = await file.arrayBuffer()
  try {
    decodeHull(buffer).dispose()
  } catch {
    throw Error("Gunakan GLB 2.0 statis, tanpa tekstur atau kompresi, maksimal 60.000 segitiga.")
  }
  const list = library()
  if (list.length >= 3) throw Error("Hapus satu bodi dahulu. Maksimum tiga bodi lokal.")
  const bytes = new Uint8Array(buffer)
  let s = ""
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192))
  const hull = { id: crypto.randomUUID(), name: file.name.slice(0, 60), bytes: btoa(s) }
  try {
    localStorage.setItem(key, JSON.stringify([...list, hull]))
  } catch {
    throw Error("Penyimpanan browser penuh.")
  }
  return hull.id
}

export function customModel(p: MotorProfile, index: number) {
  const hull = library().find((h) => h.id === p.visual)
  if (!hull) return null
  const g = new T.BufferGeometry()
  try {
    let array = positions.get(hull.id)
    if (!array) {
      const original = decodeHull(Uint8Array.from(atob(hull.bytes), (c) => c.charCodeAt(0)).buffer)
      array = new Float32Array(original.getAttribute("position").array)
      if (positions.size >= 3) positions.clear()
      positions.set(hull.id, array)
      original.dispose()
    }
    g.setAttribute("position", new T.Float32BufferAttribute(array, 3))
  } catch {
    return null
  }
  const { width: w, length: l, height: h, blade, tire, radius, axleX, wheelZ } = layout(p)
  const rot = p.orientation ?? 0,
    turn = Math.PI / 2
  g.rotateX((rot & 3) * turn)
    .rotateZ(((rot >> 2) & 3) * turn)
    .rotateY(((rot >> 4) & 3) * turn)
  if (rot & 64) g.scale(-1, 1, 1)
  g.center()
  const d = g.boundingBox!.getSize(new T.Vector3()),
    front = blade[1][0],
    bottom = (p.clearance ?? 3) / 1000
  g.scale((2 * axleX - tire) / d.x, (h - bottom) / d.y, (l / 2 - front) / d.z)
  g.translate(0, (bottom + h) / 2, (front + l / 2) / 2)
  g.computeVertexNormals()
  const group = new T.Group(),
    wheels: [T.Group[], T.Group[]] = [[], []]
  const metal = (color: string) =>
    new T.MeshStandardMaterial({ color, side: T.DoubleSide, metalness: 0.35, roughness: 0.46 })
  group.add(new T.Mesh(g, tint(metal(p.paint ?? players[index].color), "paint")))
  const shape = new T.Shape(blade.map(([z, y]) => new T.Vector2(z, y)))
  group.add(
    new T.Mesh(
      new T.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false }).rotateY(-turn).translate(w / 2, 0, 0),
      metal("#c6ccd3"),
    ),
  )
  for (const [i, side] of [-1, 1].entries())
    for (const z of wheelZ) {
      const wheel = new T.Group()
      wheel.position.set(side * axleX, radius, z)
      wheel.add(
        new T.Mesh(
          new T.CylinderGeometry(radius, radius, tire, 32).rotateZ(turn),
          tint(metal(p.tireColor ?? "#15161b"), "tireColor"),
        ),
      )
      wheel.add(
        new T.Mesh(
          new T.CylinderGeometry(radius * 0.68, radius * 0.68, tire + 0.001, 24).rotateZ(turn),
          tint(metal(p.rimColor ?? "#bbc0cc"), "rimColor"),
        ),
      )
      const pin = new T.Mesh(new T.BoxGeometry(0.002, 0.003, radius * 0.4), metal(players[index].color))
      pin.position.set(side * (tire / 2 + 0.001), 0, radius * 0.32)
      wheel.add(pin)
      group.add(wheel)
      wheels[i].push(wheel)
    }
  return { group, wheels }
}
