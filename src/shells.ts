import { tint } from "./livery"
import {finish} from "./finish"
import { badge } from "./badge"
import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { players, type MotorProfile } from "./config"
import { layout } from "./simulation"

// All dimensions are in mm after the shared physics profile is projected.
export function wedge(profile: MotorProfile, index: number) {
  const group = new T.Group()
  group.scale.setScalar(0.001)
  const bronze = profile.shell === "saga",
    blue = profile.shell === "nila"
  const { blade, radius, axleX, wheelZ, tire } = layout(profile)
  const [[tip, sole], , [joint, shoulder], [fold, foldY], [, edge]] = blade.map(([z, y]) => [
    z * 1000,
    y * 1000,
  ])
  const mat = (color: string, metalness = 0.44, roughness = 0.35) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const shell = mat(
    profile.paint ?? (bronze ? "#bb744b" : blue ? "#174dce" : "#343a47"),
    bronze ? 0.69 : 0.48,
  )
  const steel = mat("#d1d9e0", 0.76, 0.29),
    dark = mat("#151b27"),
    accent = mat(blue ? "#6ad6ff" : bronze ? "#ffc783" : "#c7ef61"),
    team = mat(players[index].color)
  const led = new T.MeshStandardMaterial({
    color: players[index].color,
    emissive: players[index].color,
    emissiveIntensity: 1.1,
  })
  const rubber = mat(profile.tireColor ?? (bronze ? "#154fa9" : "#141822"), 0.02, 0.8)
  tint(shell,"paint"); tint(rubber,"tireColor")
  finish(rubber,true);finish(steel)
  const mesh = (
    geo: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = group,
  ) => {
    const obj = new T.Mesh(geo, m)
    obj.position.set(x, y, z)
    obj.castShadow = obj.receiveShadow = true
    parent.add(obj)
    return obj
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, m: T.Material, r = 0) =>
    mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
  const plate = (s: T.Shape, t: number) =>
    new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -t / 2)
  const outline = (points: number[][]) => new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  const hex = (x: number, y: number, r: number) =>
    new T.Path(
      Array.from(
        { length: 7 },
        (_, i) => new T.Vector2(x + r * Math.cos((i * Math.PI) / 3), y + r * Math.sin((i * Math.PI) / 3)),
      ),
    )
  const bolt = new T.CylinderGeometry(1.7, 1.9, 1.1, 6)
  const rise = foldY - edge,
    angle = Math.atan2(rise, fold - tip)
  const depth = Math.hypot(shoulder - foldY, joint - fold)
  const rake = Math.atan2(shoulder - foldY, joint - fold)
  // The blade's visible top and underside share the collision polygon.
  const shoe = outline([
    [tip, sole],
    [fold, sole],
    [fold, foldY],
    [tip, edge],
  ])
  mesh(plate(shoe, 179), steel, 0, 0, 0).rotation.y = -Math.PI / 2
  for (const x of [-78, -40, 0, 40, 78])
    mesh(bolt, dark, x, foldY - 6 * Math.tan(angle) + 0.32, fold - 6).rotation.x = -angle
  const face = outline([
    [-88, 0],
    [88, 0],
    [88, depth],
    [-88, depth],
  ])
  if (bronze) {
    for (const sign of [-1, 1])
      for (let c = 0; c < 7; c++)
        for (let j = 0; j < 9; j++) {
          const y = 17 + j * 5.8 + (c % 2) * 2.9,
            x = 81 - c * 5.15
          if (x > 18 + y * 0.68 && y < depth - 5) face.holes.push(hex(sign * x, y, 2.78))
        }
    face.holes.push(
      outline([
        [-14, 18],
        [14, 18],
        [51, depth - 10],
        [-51, depth - 10],
      ]),
    )
    box(
      0,
      foldY + depth * 0.55 * Math.sin(rake) - 4,
      fold + depth * 0.55 * Math.cos(rake) + 4,
      170,
      3,
      depth * 0.8,
      dark,
    ).rotation.x = -rake
    for (const s of [-1, 1]) {
      const bar = box(
        s * 32,
        foldY + depth * 0.55 * Math.sin(rake) - 1,
        fold + depth * 0.55 * Math.cos(rake) + 2,
        3,
        2,
        56,
        led,
      )
      bar.rotation.order = "XYZ"
      bar.rotation.x = -rake
      bar.rotation.y = s * 0.72
    }
  } else if (!blue) {
    for (let j = -7; j <= 7; j++)
      face.holes.push(
        outline([
          [j * 9 - 3, depth - 13],
          [j * 9 + 1, depth - 13],
          [j * 9 + 4, depth - 4],
          [j * 9, depth - 4],
        ]),
      )
    box(0, shoulder - 9, joint - 2, 146, 2, 16, accent).rotation.x = -rake
  }
  mesh(plate(face, 1.4), bronze ? shell : steel, 0, foldY, fold).rotation.x = Math.PI / 2 - rake
  const d = bronze ? 9 : depth * 0.49
  badge(
    group,
    bronze ? 76 : 82,
    0,
    foldY + d * Math.sin(rake) + .76 * Math.cos(rake),
    fold + d * Math.cos(rake) - .76 * Math.sin(rake),
    Math.PI / 2 - rake,
    false, bronze ? shell : steel,
  )
  const side = outline([
    [fold, foldY],
    [joint, shoulder],
    [blue ? 12 : 4, blue ? 64 : 85],
    [blue ? 83 : 77, blue ? 46 : 76],
    [88, blue ? 34 : 65],
    [88, 8],
    [fold + 8, sole + 1],
  ])
  const R = radius * 1000
  for (const z of wheelZ) {
    const hole = new T.Path()
    hole.absarc(z * 1000, R, Math.min(R * 0.75, 14), 0, Math.PI * 2, true)
    side.holes.push(hole)
  }
  if (bronze)
    for (let c = 0; c < 14; c++)
      for (let j = 0; j < 3; j++) {
        const y = 45 + j * 6 + (c % 2) * 3
        if (y > R + 17) side.holes.push(hex(-4 + c * 6.3, y, 3))
      }
  if (!blue && !bronze)
    for (let j = 0; j < 7; j++)
      side.holes.push(
        outline([
          [14 + j * 8, 54],
          [18 + j * 8, 54],
          [22 + j * 8, 68],
          [18 + j * 8, 68],
        ]),
      )
  const wall = plate(side, 2)
  const wheels: [T.Group[], T.Group[]] = [[], []]
  for (const lane of [0, 1] as const) {
    const s = lane ? 1 : -1
    mesh(wall, shell, s * 87.6, 0, 0).rotation.y = -Math.PI / 2
    for (const [z, y] of [
      [-36, 19],
      [-18, 42],
      [2, 55],
      [72, blue ? 39 : 66],
      [79, 12],
    ])
      mesh(bolt, steel, s * 89, y, z).rotation.z = Math.PI / 2
    for (const z of wheelZ) {
      const wheel = new T.Group()
      wheel.position.set(s * axleX * 1000, R, z * 1000)
      wheels[lane].push(wheel)
      group.add(wheel)
      const end = tire * 500
      mesh(new T.CylinderGeometry(R, R, tire * 1000, 36), rubber, 0, 0, 0, wheel).rotation.z = Math.PI / 2
      mesh(new T.CylinderGeometry(R * 0.7, R * 0.7, 5, 28), dark, s * (end + 1), 0, 0, wheel).rotation.z =
        Math.PI / 2
      mesh(
        new T.CylinderGeometry(R * 0.42, R * 0.42, 2, 10),
        profile.rimColor ? tint(mat(profile.rimColor,.6,.32), "rimColor") : blue ? steel : accent,
        s * (end + 3),
        0,
        0,
        wheel,
      ).rotation.z = Math.PI / 2
      for (let j = 0; j < 5; j++)
        mesh(
          bolt,
          dark,
          s * (end + 4),
          Math.cos(j * 1.2566) * R * 0.29,
          Math.sin(j * 1.2566) * R * 0.29,
          wheel,
        ).rotation.z = Math.PI / 2
    }
    if (!blue) {
      box(s * 84, 60, 37, 3, 23, 84, bronze ? dark : accent)
      box(s * 80, 75, 42, 8, 4, 82, shell, 1)
    }
  }
  box(0, 16, 25, 123, 16, 122, dark, 2)
  box(0, blue ? 28 : 35, 86, 173, blue ? 43 : 58, 4, shell)
  if (bronze) {
    box(0, 45, 29, 124, 5, 70, mat("#15604e"))
    for (let n = -6; n <= 6; n++) box(n * 6, 57, 18, 3, 18, 33, dark)
    box(0, 57, 62, 132, 24, 31, team, 3)
    for (const s of [-1, 1]) {
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(s * 58, 65, 55),
        new T.Vector3(s * 63, 79, 35),
        new T.Vector3(s * 48, 53, 14),
      ])
      mesh(new T.TubeGeometry(curve, 20, 2, 8, false), s > 0 ? dark : accent, 0, 0, 0)
    }
    box(0, 83, 4, 171, 5, 5, shell)
  } else if (blue) {
    box(0, 54, 36, 148, 8, 99, shell, 3).rotation.x = 0.21
    box(0, 60, 28, 113, 3, 48, mat("#2974f4"), 1).rotation.x = 0.21
    for (const s of [-1, 1]) box(s * 79, 57, 36, 6, 7, 96, dark).rotation.x = 0.21
  } else {
    box(0, 69, 39, 160, 7, 91, shell, 2)
    for (const s of [-1, 1]) {
      box(s * 46, 74, 39, 49, 3, 67, accent, 1)
      box(s * 46, 77, 39, 5, 4, 72, dark)
    }
    box(0, 74, -8, 174, 19, 3, steel)
  }
  box(0, 32, 88.4, 104, 6, 1, led)
  return { group, wheels }
}
