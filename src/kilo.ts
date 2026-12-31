import { tint } from "./livery"
import {finish} from "./finish"
import { badge } from "./badge"
import { bladeOutline } from "./blade"
import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { paint } from "./venue"

// Millimetres, with the blade facing -Z. Both shells fit the same drivetrain.
export function kiloBody(parent: T.Group, black: boolean, radius: number, axle: number, angle: number,color?:string, settings = {}) {
  const root = new T.Group()
  parent.add(root)
  root.scale.setScalar(0.001)
  const mat = (color: string, metalness = 0.18, roughness = 0.55) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const skin = tint(mat(color??(black ? "#17181c" : "#d5d2c9"), black ? 0.42 : 0.06), "paint")
  const dark = mat("#0b0e12"),
    inner = mat("#23272b"),
    silver = mat("#bfc5c6", 0.75, 0.3),
    green = mat("#09644a"),
    gold = mat("#c49c48", 0.6),
    red = mat("#ae1420")
  finish(silver)
  function mesh(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) {
    const part = new T.Mesh(g, m)
    part.position.set(x, y, z)
    part.castShadow = part.receiveShadow = true
    root.add(part)
    return part
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, m: T.Material, r = 0) {
    return mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
  }
  function bolt(x: number, y: number, z: number) {
    mesh(new T.CylinderGeometry(2.2, 2.2, 1.4, 16), silver, x, y, z)
    box(x, y + 0.71, z, 2.5, 0.2, 0.6, inner).rotation.y = 0.6
  }
  function rect(x: number, y: number, w: number, h: number, r = 1) {
    const s = new T.Shape()
    s.moveTo(x + r, y)
    s.lineTo(x + w - r, y)
    s.quadraticCurveTo(x + w, y, x + w, y + r)
    s.lineTo(x + w, y + h - r)
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    s.lineTo(x + r, y + h)
    s.quadraticCurveTo(x, y + h, x, y + h - r)
    s.lineTo(x, y + r)
    s.quadraticCurveTo(x, y, x + r, y)
    return s
  }
  function panel(s: T.Shape, depth: number, x: number, y: number, z: number) {
    return mesh(
      new T.ExtrudeGeometry(s, {
        depth,
        bevelSegments: 2,
        bevelThickness: 0.26,
        bevelSize: 0.24,
        curveSegments: 4,
      }),
      skin,
      x,
      y,
      z,
    )
  }
  // Folded nose with through-cut vents and recessed baffles.
  function face(y: number, z: number, endY: number, endZ: number, vents = false) {
    const len = Math.hypot(endY - y, endZ - z)
    const plate = rect(-74.6, 0, 149.2, len, 0.7)
    if (vents)
      for (const x of [-47, 0, 47]) {
        plate.holes.push(rect(x - 17, 4, 34, 16))
        box(x, y + 8, z + 11, 45, 20, 1.5, dark).rotation.x = Math.atan2(endZ - z, endY - y)
      }
    panel(plate, 1.7, 0, y, z).rotation.x = Math.atan2(endZ - z, endY - y)
  }
  const [, , [joint, top], [fold, foldY], [tip, tipY]] = bladeOutline("1 kg", angle,settings).map(([z, y]) => [
    z * 1000,
    y * 1000,
  ])
  face(tipY, tip, foldY, fold)
  face(foldY, fold, top, joint, black)
  face(top, joint, 75, joint)
  badge(root, 78, 0, 61, joint-.31, 0, false, skin)
  box(0, 10, 22, 94, 7, 100, inner, 1)
  box(0, 32, 69, 94, 52, 5, skin, 2)
  box(0, 50, 59, 93, 12, 16, inner, 1)
  if (black) box(0, 62, 63, 94, 14, 6, dark, 1)
  box(0, 65, 70, 146, 17, 5, skin, 2)
  for (const sign of [-1, 1]) {
    const wall = new T.Shape()
    wall.moveTo(fold, foldY)
    wall.lineTo(joint, top)
    wall.lineTo(joint, 74)
    wall.lineTo(68, 74)
    wall.quadraticCurveTo(72, 74, 72, 70)
    const clearance = Math.min(71, radius * 2 + 2)
    wall.lineTo(72, radius)
    wall.absarc(axle, radius, radius + 1.5, 0, Math.PI, false)
    wall.lineTo(axle - radius - 2, 7)
    wall.closePath()
    panel(wall, 2.6, sign * 73.2 + 1.3, 0, 0).rotation.y = -Math.PI / 2
    box(sign * 46, 32, 32, 3, 48, 70, inner)
    box(sign * 59, clearance, 36, 26, 2, 68, skin, 1)
  }

  // Motor drivers, radio board and power wiring are visible through the top.
  box(0, 51, 26, 90, 4, 73, dark, 2)
  box(-23, 56, 25, 39, 2, 60, green)
  box(21, 59, 26, 32, 2, 52, inner)
  box(21, 62, 20, 20, 4, 23, silver, 1)
  box(21, 64.2, 19, 12, 0.5, 10, inner)

  for (const x of [7, 35]) for (let z = 4; z < 49; z += 4) box(x, 60, z, 2, 2, 2, gold)
  for (let i = 0; i < 5; i++) {
    box(-37 + i * 7, 60, 8, 6.8, 7, 8, green, 0.5)
    mesh(new T.CylinderGeometry(1.8, 1.8, 0.6, 10), silver, -37 + i * 7, 63.5, 8)
    box(-37 + i * 7, 64, 8, 2, 0.35, 0.5, dark)
    box(-37 + i * 7, 58, 23, 5, 2, 9, dark)
  }

  for (const x of [-30, -13]) {
    mesh(new T.CylinderGeometry(5, 5, 11, 16), inner, x, 62, 42)
    mesh(new T.CylinderGeometry(4.7, 4.7, 0.7, 16), silver, x, 67.6, 42)
  }
  const led = mat("#f32a30")
  led.emissive.set("#ed1624")
  box(20, 61, 38, 3, 2, 2, led)
  for (const [i, m] of [red, dark, gold].entries()) {
    const path = new T.CatmullRomCurve3([
      new T.Vector3(30, 42, 55),
      new T.Vector3(27, 65, 51 + i * 3),
      new T.Vector3(1, 69, 50 + i * 3),
      new T.Vector3(-4, 60, 32 + i * 3),
    ])
    mesh(new T.TubeGeometry(path, 24, 1.2, 6), m, 0, 0, 0)
  }
  if (black) {
    const lid = rect(-74, -14, 148, 86, 3)
    lid.holes.push(rect(-47, -6, 42, 61, 5), rect(4, -6, 37, 61, 5))
    panel(lid, 2, 0, 74, 0).rotation.x = Math.PI / 2
    // A flexible fabric loop, recessed anchors and visible woven edges.
    const cloth = mat("#22252c", 0, 0.94)
    cloth.side = T.DoubleSide
    cloth.map = paint(128, 128, (g) => {
      g.fillStyle = "#aaa"
      g.fillRect(0, 0, 128, 128)
      g.fillStyle = "#eee"
      for (let y = 0; y < 128; y += 2) for (let x = y % 4; x < 128; x += 4) g.fillRect(x, y, 2, 1)
    })
    const curve = new T.CatmullRomCurve3(
      [
        [-66, 75, 26],
        [-51, 77, 26],
        [-47, 101, 26],
        [-32, 127, 26],
        [0, 136, 26],
        [32, 127, 26],
        [47, 101, 26],
        [51, 77, 26],
        [66, 75, 26],
      ].map((v) => new T.Vector3(...v)),
    )
    const ribbon = new T.PlaneGeometry(1, 1, 48, 1)
    const pos = ribbon.attributes.position
    for (let i = 0; i <= 48; i++) {
      const p = curve.getPointAt(i / 48)
      pos.setXYZ(i, p.x, p.y, p.z - 10)
      pos.setXYZ(i + 49, p.x, p.y, p.z + 10)
    }
    ribbon.computeVertexNormals()
    mesh(ribbon, cloth, 0, 0, 0)
    for (const side of [-1, 1]) {
      box(side * 60, 75, 26, 16, 2, 21, inner, 1)
      for (const z of [-6, 63]) bolt(side * 66, 74.6, z)
    }
  } else {
    box(0, 63, 66, 140, 19, 2, dark, 1)
    const screen = mat("#33bfff")
    screen.emissive.set("#007bce")
    for (let i = 0; i < 4; i++) box(-39 + 5 * i, 64, 64.8, 4, 1 + i, 0.6, screen)
    mesh(new T.CylinderGeometry(6, 6, 3, 28), silver, 55, radius * 2 + 4, 54)
    box(55, radius * 2 + 5.8, 54, 6, 0.7, 1, dark)
    for (const side of [-1, 1]) bolt(side * 62, radius * 2 + 3.4, 12)
  }
}
