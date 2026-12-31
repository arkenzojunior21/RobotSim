import { tint } from "./livery"
import {finish} from "./finish"
import { badge } from "./badge"
import { bladeOutline } from "./blade"
import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { players, type MotorProfile } from "./config"
import { layout } from "./simulation"
import { paint } from "./venue"

// Sheet profiles below use millimetres. Origin is at the centre of the 180 x 180 footprint.
export function baja(profile: MotorProfile, index: number) {
  const group = new T.Group()
  group.scale.setScalar(0.001)
  const mat = (color: string, metalness = 0.25, roughness = 0.46) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const shell = tint(mat(profile.paint??"#141418", 0.56, 0.39), "paint"),
    inside = mat("#08090b"),
    aluminium = mat("#e5e8ec", 0.68, 0.3)
  const rim = mat("#95999d", 0.78, 0.29),
    nickel = mat("#d7dadf", 0.86, 0.23),
    brass = mat("#ffae35", 0.42)
  const blue = mat("#518ee8"),
    wire = mat("#374fa2", 0.12, 0.32),
    pack = mat("#4b73bf", 0.32, 0.27)
  const grey = mat("#b5b9bf", 0.15),
    tread = tint(mat(profile.tireColor??"#9a9a99", 0.03, 0.74), "tireColor"),
    board = mat("#17372c"),
    team = mat(players[index].color)
  finish(tread,true);finish(rim)
  const grain = paint(128, 256, (g) => {
    for (let y = 0; y < 256; y++) {
      const v = 232 + Math.floor(23 * Math.abs(Math.sin(y * 439.07)))
      g.fillStyle = "rgb(" + [v, v, v].join(",") + ")"
      g.fillRect(0, y, 128, 1)
    }
  })
  aluminium.map = grain
  const mesh = (
    geometry: T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = group,
  ) => {
    const part = new T.Mesh(geometry, material)
    part.castShadow = part.receiveShadow = true
    part.position.set(x, y, z)
    parent.add(part)
    return part
  }
  const box = (x: number, y: number, z: number, a: number, b: number, c: number, m: T.Material, r = 0) =>
    mesh(r ? new RoundedBoxGeometry(a, b, c, 3, r) : new T.BoxGeometry(a, b, c), m, x, y, z)
  const boltHead = new T.CylinderGeometry(1.65, 2.15, 1.45, 12)
  const socket = new T.CylinderGeometry(0.85, 0.85, 0.25, 6)
  function screw(sign: number, y: number, z: number, offset = 89) {
    mesh(boltHead, nickel, sign * offset, y, z).rotation.z = Math.PI / 2
    mesh(socket, shell, sign * (offset + 0.74), y, z).rotation.z = Math.PI / 2
  }
  function sheet(shape: T.Shape, thickness = 1.6) {
    const geo = new T.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.22,
      bevelSize: 0.2,
      bevelSegments: 2,
      curveSegments: 8,
    })
    geo.translate(0, 0, -thickness / 2)
    const uv = geo.getAttribute("uv")
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 180 + 0.5, uv.getY(i) / 100)
    return geo
  }
  function slot(x: number, y: number, length: number, width: number, angle: number) {
    const path = new T.Path(),
      r = width / 2,
      dx = ((length - width) / 2) * Math.cos(angle),
      dy = ((length - width) / 2) * Math.sin(angle)
    path.absarc(x + dx, y + dy, r, angle - Math.PI / 2, angle + Math.PI / 2, false)
    path.absarc(x - dx, y - dy, r, angle + Math.PI / 2, angle + Math.PI * 1.5, false)
    path.closePath()
    return path
  }
  // A continuous rocker profile with a radiused rear heel and paired banks of through vents.
  const side = new T.Shape()
  const [, , , [, fold], [, edge]] = bladeOutline("3 kg", profile.bladeAngle, profile)
  const hinge = fold * 1000
  side.moveTo(-56, hinge)
  side.lineTo(-10, 65)
  side.lineTo(87, 65)
  side.lineTo(87, 25)
  side.quadraticCurveTo(87, 6, 68, 6)
  side.lineTo(-56, hinge)
  for (const z of [7, 57]) {
    for (let i = 0; i < 3; i++) side.holes.push(slot(z + i * 6, 26 - i * 3.6, 39 - i * 12, 3.1, 0.81))
  }
  const wall = sheet(side, 2)
  const strut = new T.Shape()
  strut.moveTo(-88, 6)
  strut.lineTo(88, 6)
  strut.lineTo(88, 141)
  strut.lineTo(80, 151)
  strut.lineTo(72, 141)
  strut.lineTo(72, 86)
  strut.lineTo(-72, 86)
  strut.lineTo(-72, 141)
  strut.lineTo(-80, 151)
  strut.lineTo(-88, 141)
  strut.closePath()
  mesh(sheet(strut, 2.2), shell, 0, 0, 88)
  for (const s of [-1, 1]) {
    mesh(wall, shell, s * 87.5, 0, 0).rotation.y = -Math.PI / 2
    for (let j = 0; j < 5; j++) screw(s, 59, -3 + j * 19.5)
    for (let j = 0; j < 3; j++) screw(s, 18, -39 + j * 12)
    box(s * 89, 40, -29, 1.1, 56, 7, rim, 0.5).rotation.x = 0.665
    for (let j = 0; j < 4; j++) screw(s, 21 + j * 12.4, -44 + j * 9.7, 90)
    for (const y of [64, 82]) mesh(boltHead, nickel, s * 80, y, 86.3).rotation.x = Math.PI / 2
  }
  // Folded leading shoe, inclined front and vertical return flange.
  const incline = Math.atan2(65 - hinge, 46),
    depth = Math.hypot(65 - hinge, 46)
  const face = new T.Shape()
  face.moveTo(-88, 0)
  face.lineTo(88, 0)
  face.lineTo(88, depth)
  face.lineTo(-88, depth)
  face.closePath()
  for (const x of [-49, 0, 49]) {
    const opening = new T.Path()
    const a = x - 12,
      b = x + 12
    opening.moveTo(a + 2, 31)
    opening.lineTo(b - 2, 31)
    opening.quadraticCurveTo(b, 31, b, 33)
    opening.lineTo(b, 50)
    opening.quadraticCurveTo(b, 52, b - 2, 52)
    opening.lineTo(a + 2, 52)
    opening.quadraticCurveTo(a, 52, a, 50)
    opening.lineTo(a, 33)
    opening.quadraticCurveTo(a, 31, a + 2, 31)
    opening.closePath()
    face.holes.push(opening)
    box(
      x,
      hinge + 41.5 * Math.sin(incline) - 2.5,
      -56 + 41.5 * Math.cos(incline) + 2.7,
      29,
      2,
      27,
      blue,
      1,
    ).rotation.x = -incline
  }
  mesh(sheet(face, 1.25), aluminium, 0, hinge, -56).rotation.x = Math.PI / 2 - incline
  const rise = hinge - edge * 1000
  box(0, hinge - rise / 2 - 0.55, -73-(profile.offset??0)/2, 179, 1.1, Math.hypot(34+(profile.offset??0), rise), aluminium).rotation.x = -Math.atan2(rise, 34+(profile.offset??0))
  badge(group, 86, 0, 75, -11.05, 0, false, rim)
  box(0, 75, -10.4, 176, 21, 1.2, rim)
  for (const [y, z] of [
    [hinge, -56],
    [65, -10],
  ]) {
    mesh(new T.CylinderGeometry(0.95, 0.95, 176, 16), aluminium, 0, y, z).rotation.z = Math.PI / 2
  }
  const { radius, axleX, wheelZ, tire } = layout(profile)
  const wheels: [T.Group[], T.Group[]] = [[], []]
  const tyre = new T.CylinderGeometry(radius * 1000, radius * 1000, tire * 1000, 48)
  // A shallow scalloped tread is visible beneath the side plates.
  const treadGeo = new T.BoxGeometry(tire * 970, 0.85, 2.8)
  for (const lane of [0, 1] as const)
    for (const z of wheelZ) {
      const wheel = new T.Group()
      wheel.position.set((lane ? 1 : -1) * axleX * 1000, radius * 1000, z * 1000)
      group.add(wheel)
      wheels[lane].push(wheel)
      mesh(tyre, tread, 0, 0, 0, wheel).rotation.z = Math.PI / 2
      const ribs = new T.InstancedMesh(treadGeo, tread, 24)
      for (let j = 0; j < 24; j++) {
        const a = (j * Math.PI) / 12
        ribs.setMatrixAt(
          j,
          new T.Matrix4()
            .makeRotationX(a)
            .setPosition(0, radius * 1000 * Math.cos(a), radius * 1000 * Math.sin(a)),
        )
      }
      wheel.add(ribs)
      if(profile.rimColor) mesh(new T.CylinderGeometry(radius*660,radius*660,1,24),tint(mat(profile.rimColor,.6,.32), "rimColor"),(lane?1:-1)*tire*500,0,0,wheel).rotation.z=Math.PI/2
    }
  box(0, 11, 24, 123, 8, 120, inside)
  box(0, 48, 15, 157, 3, 46, board)
  box(0, 54, 12, 93, 9, 40, inside)
  for (let i = -7; i <= 7; i++) box(i * 6.25, 63, 12, 2, 14, 39, shell, 0.55)
  for (const s of [-1, 1]) {
    box(s * 62, 55, 27, 24, 11, 11, mat("#418330"), 1)
    for (const x of [-7, 0, 7]) mesh(boltHead, rim, s * 62 + x, 61, 27)
    box(s * 62, 55, 7, 21, 10, 16, inside, 1)
    box(s * 62, 60, 7, 16, 1, 12, grey)
  }
  box(0, 60, 61, 143, 21, 34, pack, 4)
  for (const s of [-1, 1]) box(s * 71.1, 60, 61, 2, 14, 26, grey, 1)
  box(0, 47, 88.9, 92, 7, 1.4, team)
  const cable = (points: number[][], m: T.Material, r: number) => {
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
    mesh(new T.TubeGeometry(curve, 38, r, 10, false), m, 0, 0, 0)
  }
  for (const s of [-1, 1]) {
    const z = 61 + s * 2.7
    cable(
      [
        [-60, 70, z],
        [-62, 75, z],
        [-47, 76, z],
        [8, 76, z],
        [60, 78, z],
        [74, 69, z],
        [78, 65, 31 + s * 3],
        [66, 59, 19 + s * 3],
      ],
      s === 1 ? wire : inside,
      2.3,
    )
    cable(
      [
        [-42, 56, 35],
        [-53, 62, 41 + s * 2],
        [-77, 62, 34 + s * 3],
        [-79, 54, 9],
      ],
      s === 1 ? wire : inside,
      1.5,
    )
  }
  box(-7, 76, 61, 22, 8, 14, brass, 1.5)
  box(-5, 76, 61, 2, 8.4, 14.3, mat("#aa6b25"))
  return { group, wheels }
}
