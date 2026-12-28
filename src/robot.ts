import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { players, type MotorProfile } from "./config"
import { layout } from "./simulation"
import { paint } from "./venue"

export function robotModel(profile: MotorProfile, index: number) {
  const group = new T.Group()
  const { width: w, length: l, height: h, radius: r, tire, axleX, wheelZ, axles } = layout(profile)
  const heavy = axles === 2
  const mini = profile.weight === "500 g"
  const material = (color: string, metalness = 0.2, roughness = 0.48) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const shell = material("#252529", 0.54, 0.32)
  const black = material("#101115", 0.24, 0.62)
  const silver = material("#c6ccd3", 0.76, 0.28)
  const steel = material("#9299a4", 0.8, 0.25)
  const red = material("#bb2123")
  const team = material(players[index].color)
  const rubber = material(heavy ? "#24232a" : mini ? "#962331" : "#af4826", 0.05, 0.87)
  const add = (
    geo: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = group,
  ) => {
    const part = new T.Mesh(geo, m)
    part.position.set(x, y, z)
    part.castShadow = part.receiveShadow = true
    parent.add(part)
    return part
  }
  const block = (
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    m: T.Material,
    bevel = 0,
  ) => add(bevel ? new RoundedBoxGeometry(a, b, c, 2, bevel) : new T.BoxGeometry(a, b, c), m, x, y, z)
  const screw = new T.CylinderGeometry(w * 0.011, w * 0.011, 0.0016, 6)
  function bolt(x: number, y: number, z: number, side = false) {
    const bolt = add(screw, silver, x, y, z)
    if (side) bolt.rotation.z = Math.PI / 2
  }
  const wheels: [T.Group[], T.Group[]] = [[], []]
  for (const lane of [0, 1] as const) {
    const sign = lane === 0 ? -1 : 1
    for (const z of wheelZ) {
      const wheel = new T.Group()
      wheel.position.set(sign * axleX, r, z)
      group.add(wheel)
      wheels[lane].push(wheel)
      const cylinder = (radius: number, width: number, offset: number, m: T.Material) =>
        (add(new T.CylinderGeometry(radius, radius, width, 40), m, offset * sign, 0, 0, wheel).rotation.z =
          Math.PI / 2)
      cylinder(r, tire, 0, rubber)
      cylinder(r * 0.79, 0.001, tire / 2, black)
      cylinder(r * 0.62, 0.001, tire / 2 + 0.0006, heavy ? shell : silver)
      cylinder(r * 0.16, 0.002, tire / 2 + 0.001, steel)
      for (let j = 0; j < 3; j++) {
        const a = (j * 2 * Math.PI) / 3
        add(
          screw,
          black,
          sign * (tire / 2 + 0.0013),
          r * 0.42 * Math.cos(a),
          r * 0.42 * Math.sin(a),
          wheel,
        ).rotation.z = Math.PI / 2
      }
      // A small alignment mark makes wheel speed visible at low throttle.
      add(new T.BoxGeometry(tire * 0.65, 0.00035, 0.0015), steel, 0, r, 0, wheel)
    }
  }
  const sheet = material("#c2c6cc", 0.78, 0.26)
  sheet.map = paint(256, 256, (ctx) => {
    for (let y = 0; y < 256; y++) {
      const value = 231 + Math.floor(22 * Math.abs(Math.sin(y * 413.92)))
      ctx.fillStyle = "rgb(" + [value, value, value].join(",") + ")"
      ctx.fillRect(0, y, 256, 1)
    }
  })
  // Two folded metal faces share the same break line as the front shoe.
  const plate = (y0: number, z0: number, y1: number, z1: number, metal: T.Material) => {
    const panel = block(0, (y0 + y1) / 2, (z0 + z1) / 2, w, 0.0018, Math.hypot(y1 - y0, z1 - z0), metal)
    panel.rotation.x = -Math.atan2(y1 - y0, z1 - z0)
    return panel
  }
  const lip = plate(0.0024, -l * 0.5, h * 0.232, -l * 0.34, steel)
  const blade = plate(h * 0.232, -l * 0.34, h * 0.828, -l * 0.092, sheet)
  const holes = mini ? 2 : 3
  if (!heavy)
    for (let i = 0; i < holes; i++)
      add(
        new T.CylinderGeometry(w * 0.022, w * 0.022, 0.0005, 16),
        black,
        w * (i / (holes - 1) - 0.5) * 0.63,
        0.0011,
        0,
        lip,
      )
  block(0, h * 0.22, l * 0.161, w - 2 * tire, h * 0.24, l * 0.6, black)
  for (const sign of [-1, 1]) {
    // Triangular side cheeks behind the inclined metal sheet.
    const cheek = new T.Shape()
    cheek.moveTo(-l * 0.34, h * 0.232)
    cheek.lineTo(-l * 0.092, h * 0.828)
    cheek.lineTo(heavy ? l * 0.478 : l * 0.102, h * 0.828)
    cheek.lineTo(heavy ? l * 0.478 : l * 0.102, h * 0.092)
    cheek.lineTo(-l * 0.31, h * 0.092)
    cheek.closePath()
    const wall = add(
      new T.ExtrudeGeometry(cheek, { depth: 0.002, bevelEnabled: false }),
      black,
      sign * (w * 0.5 - 0.002) + 0.001,
      0,
      0,
    )
    wall.rotation.y = -Math.PI / 2
  }
  if (!heavy) {
    block(0, h * 0.445, l * 0.19, w - 2 * tire, h * 0.72, l * 0.57, shell)
    block(0, h * 0.47, l * 0.006, w * 0.975, h * 0.71, l * 0.194, shell)
    block(0, h * 0.805, l * 0.19, w * 0.983, h * 0.066, l * 0.566, shell, 0.001)
    block(0, h * 0.85, l * 0.182, w * 0.443, h * 0.066, l * 0.527, shell, 0.001)
    for (const side of [-1, 1]) {
      block(w * 0.315 * side, h * 0.886, l * 0.406, w * 0.112, h * 0.038, l * 0.187, shell).rotation.x = -0.51
      for (const z of [0.005, 0.405]) bolt(side * w * 0.442, h * 0.843, l * z)
    }
    block(-w * 0.335, h * 0.856, l * 0.072, w * 0.131, h * 0.04, l * 0.2, black)
    block(-w * 0.335, h * 0.89, l * 0.072, w * 0.101, h * 0.067, l * 0.147, red, 0.001).rotation.x = 0.26
    const display = material("#ffffff", 0, 0.5)
    display.map = paint(192, 72, (ctx) => {
      ctx.fillStyle = "#200908"
      ctx.fillRect(0, 0, 192, 72)
      ctx.font = "bold 62px monospace"
      ctx.fillStyle = "#ff4b37"
      ctx.fillText("12.0", 14, 58)
    })
    display.emissiveMap = display.map
    display.emissive.set("#ff6742")
    const meter = add(new T.PlaneGeometry(l * 0.238, w * 0.084), display, w * 0.336, h * 0.844, l * 0.135)
    meter.rotation.order = "YXZ"
    meter.rotation.x = -Math.PI / 2
    meter.rotation.y = Math.PI / 2
    block(0, h * 0.891, l * 0.374, w * 0.41, 0.001, l * 0.053, team)
    block(0, h * 0.54, l * 0.479, w * 0.49, h * 0.081, 0.001, team)
  } else {
    block(0, h * 0.412, l * 0.464, w * 0.997, h * 0.738, l * 0.019, black)
    block(0, h * 0.82, -l * 0.084, w, h * 0.35, 0.002, silver)
    const depth = Math.hypot(h * 0.596, l * 0.248)
    const face = new T.Shape()
    face.moveTo(-w / 2, -depth / 2)
    face.lineTo(w / 2, -depth / 2)
    face.lineTo(w / 2, depth / 2)
    face.lineTo(-w / 2, depth / 2)
    face.closePath()
    const liner = material("#a44f21")
    for (let i = -1; i <= 1; i++) {
      const x = i * w * 0.276
      const hole = new T.Path()
      const hw = w * 0.066,
        hh = h * 0.128
      hole.moveTo(x - hw, -hh)
      hole.lineTo(x - hw, hh)
      hole.lineTo(x + hw, hh)
      hole.lineTo(x + hw, -hh)
      hole.closePath()
      face.holes.push(hole)
      add(new T.BoxGeometry(hw * 2.2, 0.002, hh * 2.3), liner, x, -0.003, 0, blade)
    }
    blade.geometry.dispose()
    blade.geometry = new T.ExtrudeGeometry(face, { depth: 0.0018, bevelEnabled: false })
    blade.geometry.translate(0, 0, -0.0009)
    blade.geometry.rotateX(-Math.PI / 2)
    const uv = blade.geometry.getAttribute("uv")
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) / w + 0.5, uv.getY(n) / depth + 0.5)
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 6; i++) bolt(sign * w * 0.499, h * 0.738, l * (-0.05 + i * 0.094), true)
      for (let i = 0; i < 3; i++)
        bolt(sign * w * 0.499, h * (0.31 + i * 0.21), l * (-0.273 + i * 0.077), true)
    }
    const pcb = material("#164936")
    const terminal = material("#499944")
    block(0, h * 0.48, l * 0.056, w * 0.88, h * 0.09, l * 0.29, pcb)
    block(0, h * 0.61, l * 0.054, w * 0.49, h * 0.16, l * 0.237, black)
    for (let i = -5; i <= 5; i++)
      block(i * w * 0.042, h * 0.748, l * 0.054, w * 0.014, h * 0.151, l * 0.236, shell)
    for (const side of [-1, 1]) {
      block(w * 0.341 * side, h * 0.59, l * 0.082, w * 0.137, h * 0.143, l * 0.069, terminal)
      for (let i = -1; i <= 1; i++) bolt(w * (0.341 * side + i * 0.038), h * 0.666, l * 0.082)
    }
    block(0, h * 0.602, l * 0.324, w * 0.883, h * 0.38, l * 0.205, red, 0.005)
    block(0, h * 0.805, l * 0.329, w * 0.32, 0.001, l * 0.112, team)
    block(0, h * 0.56, l * 0.475, w * 0.49, h * 0.078, 0.001, team)
    for (const sign of [-1, 1]) {
      const route = new T.CatmullRomCurve3([
        new T.Vector3(-w * 0.414, h * 0.63, l * 0.328 + sign * 0.005),
        new T.Vector3(-w * 0.46, h * 0.85, l * 0.25 + sign * 0.005),
        new T.Vector3(-w * 0.381, h * 0.84, l * 0.139 + sign * 0.005),
        new T.Vector3(-w * 0.36, h * 0.69, l * 0.071 + sign * 0.005),
      ])
      add(new T.TubeGeometry(route, 22, 0.0023, 8, false), sign === 1 ? red : black, 0, 0, 0)
    }
    block(-w * 0.42, h * 0.849, l * 0.181, w * 0.073, 0.009, l * 0.061, material("#e4a84a")).rotation.y = -0.7
  }
  return { group, wheels }
}
