import {finish} from "./finish"
import { badge } from "./badge"
import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
export const teams = ["#285bff", "#9945ed"]
export const material = (color: string, metalness = 0.15) =>
  new T.MeshStandardMaterial({ color, roughness: 0.5, metalness })
export const steel = material("#a5b1c3", 0.82),
  black = material("#10141c"),
  navy = material("#27344d"),
  white = material("#eff6ff"),
  yellow = material("#ffba29")
export function mesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
export function box(
  p: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) {
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
}
export function soccerModel(i: number, compact = false) {
  if (compact) return compactModel(i)
  const root = new T.Group(),
    team = material(teams[i % 2])

  // Open twin-rail chassis, bent side guides and an exposed controller deck.
  const rail = material("#eabd23", 0.46),
    rubber = material("#17225d")
  finish(rubber,true)
  box(root, rail, -0.012, 0.023, 0, 0.144, 0.009, 0.135, 0.003)
  box(root, team, 0.061, 0.052, 0, 0.01, 0.098, 0.178, 0.002)
  box(root, rail, 0.049, 0.064, 0, 0.012, 0.011, 0.164)
  box(root, black, -0.079, 0.084, 0, 0.008, 0.011, 0.135)
  for (let j = -5; j <= 5; j++) box(root, steel, -0.079, 0.084, j * 0.011, 0.009, 0.005, 0.005)
  function plate(points: number[][], z: number, thickness: number, m: T.Material) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
    mesh(
      root,
      new T.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelThickness: 0.0006,
        bevelSize: 0.0006,
        bevelSegments: 1,
      }),
      m,
      0,
      0,
      z - thickness / 2,
    )
  }
  const wheels = []
  for (const s of [-1, 1]) {
    plate(
      [
        [0.002, 0.006],
        [0.09, 0.006],
        [0.09, 0.104],
        [0.023, 0.104],
        [0.002, 0.052],
      ],
      s * 0.086,
      0.006,
      team,
    )
    plate(
      [
        [-0.089, 0.029],
        [0.053, 0.029],
        [0.053, 0.057],
        [-0.055, 0.057],
        [-0.077, 0.151],
        [-0.088, 0.151],
      ],
      s * 0.061,
      0.009,
      rail,
    )
    box(root, team, 0.078, 0.038, s * 0.077, 0.024, 0.009, 0.02)
    box(root, steel, -0.045, 0.044, s * 0.035, 0.04, 0.031, 0.046, 0.004)
    const wheel = new T.Group()
    root.add(wheel)
    wheels.push(wheel)
    wheel.position.set(-0.035, 0.035, s * 0.082)
    mesh(wheel, new T.CylinderGeometry(0.035, 0.035, 0.024, 32), rubber, 0, 0, 0).rotation.x = Math.PI / 2
    for (const [r, z, m] of [
      [0.027, 0.012, rail],
      [0.011, 0.014, team],
      [0.006, 0.015, black],
    ] as const)
      mesh(wheel, new T.CylinderGeometry(r, r, 0.004, 20), m, 0, 0, s * z).rotation.x = Math.PI / 2
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5
      box(wheel, navy, 0.019 * Math.cos(a), 0.019 * Math.sin(a), s * 0.014, 0.012, 0.002, 0.001).rotation.z =
        a
    }
    for (const x of [0.033, 0.078])
      mesh(root, new T.CylinderGeometry(0.0028, 0.0028, 0.002, 6), steel, x, 0.092, s * 0.09).rotation.x =
        Math.PI / 2
    for (let j = 0; j < 8; j++) box(root, rail, -0.017 + j * 0.0055, 0.066, s * 0.021, 0.002, 0.003, 0.006)
    const line = new T.CatmullRomCurve3([
      new T.Vector3(-0.06, 0.053, s * 0.04),
      new T.Vector3(-0.04, 0.098, s * 0.048),
      new T.Vector3(0.009, 0.056, s * 0.03),
    ])
    mesh(root, new T.TubeGeometry(line, 14, 0.0022, 6, false), s < 0 ? black : yellow, 0, 0, 0)
  }
  box(root, material("#132739"), 0.004, 0.055, 0, 0.077, 0.006, 0.105)
  box(root, black, 0.003, 0.066, 0, 0.046, 0.016, 0.042)
  box(root, steel, 0.011, 0.077, 0, 0.022, 0.006, 0.028)
  for (let j = 0; j < 6; j++) box(root, yellow, -0.025 + j * 0.01, 0.063, 0.041, 0.005, 0.011, 0.009)
  for (const x of [-0.029, 0.036])
    for (const z of [-0.043, 0.043])
      mesh(root, new T.CylinderGeometry(0.003, 0.003, 0.014, 8), steel, x, 0.056, z)
  for (let j = 0; j < 4; j++) box(root, navy, -0.021 + j * 0.014, 0.062, -0.036, 0.01, 0.011, 0.013)
  // Driver board, plated headers, crimp sockets and cable relief.
  const pcb=material("#115d55")
  box(root,pcb,.007,.059,-.032,.048,.003,.012)
  for(let n=0;n<6;n++)box(root,rail,-.011+n*.006,.062,-.032,.002,.004,.002)
  for(const s of [-1,1]){
    const lead=new T.CatmullRomCurve3([new T.Vector3(-.029,.058,s*.031),new T.Vector3(-.018,.074,s*.043),new T.Vector3(.015,.062,s*.038)])
    mesh(root,new T.TubeGeometry(lead,10,.0014,6,false),s===1?black:material("#bd402b"),0,0,0)
  }
  const arrow = new T.Shape()
  arrow.moveTo(0.094, 0)
  arrow.lineTo(0.048, 0.034)
  arrow.lineTo(0.06, 0)
  arrow.lineTo(0.048, -0.034)
  const marker = mesh(
    root,
    new T.ShapeGeometry(arrow),
    new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
    0,
    0.106,
    0,
  )
  marker.rotation.x = -Math.PI / 2
  root.traverse((m) => {
    if (m instanceof T.Mesh) m.castShadow = true
  })
  badge(root, 0.105, 0.06605, 0.073, 0, 0, true, team)
  return { root, wheels, marker }
}

// The two shells use the same 180 mm collision envelope. The contact
// plate is at x=66 mm and the two guides end at x=90 mm.
function compactModel(i: number) {
  const root = new T.Group(),
    wheels: T.Group[] = []
  const alloy = material("#91b6d0", 0.44),
    hub = material("#cbd1da", 0.65),
    tread = material("#f8880c", 0.04),
    team = material(teams[i % 2])
  const part = (m: T.Material, x: number, y: number, z: number, l: number, h: number, w: number, r = 0.001) =>
    box(root, m, x, y, z, l, h, w, r)
  part(navy, -0.015, 0.021, 0, 0.139, 0.018, 0.115, 0.003)
  part(alloy, -0.015, 0.041, 0, 0.14, 0.012, 0.112, 0.002)
  part(team, -0.014, 0.034, 0, 0.139, 0.004, 0.115)
  for (const x of [-0.039, -0.009]) part(black, x, 0.047, 0, 0.005, 0.001, 0.031)
  for (const z of [-0.046, 0.046])
    for (const x of [-0.071, 0.036])
      mesh(root, new T.CylinderGeometry(0.002, 0.002, 0.002, 8), steel, x, 0.048, z)
  part(team, 0.035, 0.061, 0, 0.031, 0.027, 0.045, 0.002)
  part(black, 0.024, 0.065, 0, 0.005, 0.025, 0.046)
  part(hub, 0.047, 0.063, 0, 0.027, 0.01, 0.016)
  // Full-height folded blade with three cut-through vent slots.
  finish(tread,true);finish(alloy)
  const face = new T.Shape()
  face.moveTo(-0.09, 0)
  face.lineTo(0.09, 0)
  face.lineTo(0.09, 0.123)
  face.lineTo(-0.09, 0.123)
  face.closePath()
  for (const z of [-0.045, 0, 0.045]) {
    const hole = new T.Path()
    hole.moveTo(z - 0.009, 0.106)
    hole.lineTo(z - 0.009, 0.114)
    hole.lineTo(z + 0.009, 0.114)
    hole.lineTo(z + 0.009, 0.106)
    hole.closePath()
    face.holes.push(hole)
  }
  mesh(
    root,
    new T.ExtrudeGeometry(face, {
      depth: 0.008,
      bevelSegments: 2,
      bevelSize: 0.00045,
      bevelThickness: 0.0004,
    }),
    alloy,
    0.0575,
    0.002,
    0,
  ).rotation.y = Math.PI / 2
  part(steel, 0.066, 0.027, 0, 0.001, 0.05, 0.05)
  part(team, 0.056, 0.097, 0, 0.003, 0.011, 0.156)
  for (const s of [-1, 1]) {
    part(alloy, 0.077, 0.063, s * 0.086, 0.026, 0.122, 0.008, 0.0016)
    const fillet = mesh(root, new T.CylinderGeometry(0.008, 0.008, 0.12, 16), alloy, 0.068, 0.063, s * 0.081)
    fillet.scale.z = 0.93
    part(alloy, -0.085, 0.031, s * 0.067, 0.01, 0.058, 0.044)
    part(team, -0.085, 0.047, s * 0.066, 0.011, 0.013, 0.043)
    part(alloy, -0.083, 0.08, s * 0.019, 0.011, 0.066, 0.009).rotation.z = 0.08
    part(steel, -0.071, 0.051, s * 0.019, 0.019, 0.008, 0.009)
    for (const x of [-0.054, 0.025]) {
      const wheel = new T.Group()
      wheel.position.set(x, 0.029, s * 0.073)
      root.add(wheel)
      wheels.push(wheel)
      function disc(r: number, w: number, z: number, m: T.Material) {
        mesh(wheel, new T.CylinderGeometry(r, r, w, 36), m, 0, 0, s * z).rotation.x = Math.PI / 2
      }
      disc(0.029, 0.025, 0, tread)
      disc(0.025, 0.002, 0.013, steel)
      disc(0.019, 0.003, 0.014, hub)
      disc(0.004, 0.002, 0.016, black)
      for (let n = 0; n < 5; n++) {
        const a = (n * Math.PI * 2) / 5
        mesh(
          wheel,
          new T.CylinderGeometry(0.0018, 0.0018, 0.0015, 6),
          steel,
          0.011 * Math.cos(a),
          0.011 * Math.sin(a),
          s * 0.016,
        ).rotation.x = Math.PI / 2
      }
    }
  }
  part(alloy, -0.085, 0.042, 0, 0.01, 0.036, 0.09)
  part(alloy, -0.085, 0.112, 0, 0.014, 0.009, 0.101, 0.0015)
  part(team, -0.085, 0.117, 0, 0.014, 0.0015, 0.092)
  const arrow = new T.Shape()
  arrow.moveTo(0.026, 0)
  arrow.lineTo(-0.016, 0.016)
  arrow.lineTo(-0.006, 0)
  arrow.lineTo(-0.016, -0.016)
  arrow.closePath()
  const marker = mesh(
    root,
    new T.ShapeGeometry(arrow),
    new T.MeshBasicMaterial({ color: teams[i % 2], side: T.DoubleSide }),
    -0.014,
    0.0485,
    0,
  )
  marker.rotation.x = -Math.PI / 2
  root.traverse((m) => {
    if (m instanceof T.Mesh) m.castShadow = true
  })
  badge(root, 0.105, 0.06595, 0.073, 0, 0, true, alloy)
  return { root, wheels, marker }
}
