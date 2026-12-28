import { kiloBody } from "./kilo"
import { aitumega } from "./aitumega"
import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { players, type MotorProfile } from "./config"
import { layout } from "./simulation"
import { paint } from "./venue"

export function robotModel(profile: MotorProfile, index: number) {
  if (profile.weight === "3 kg") return aitumega(profile, index)
  const group = new T.Group()
  const { width: w, length: l, height: h, radius: r, tire, axleX, wheelZ } = layout(profile)

  const mini = profile.weight === "500 g"
  const material = (color: string, metalness = 0.2, roughness = 0.48) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const shell = material("#252529", 0.54, 0.32)
  const black = material("#101115", 0.24, 0.62)
  const silver = material("#c6ccd3", 0.76, 0.28)
  const steel = material("#9299a4", 0.8, 0.25)
  const red = material("#bb2123")
  const team = material(players[index].color)
  const rubber = material(mini ? "#962331" : "#16171a", 0.05, 0.87)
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
      cylinder(r * 0.62, 0.001, tire / 2 + 0.0006, mini ? silver : shell)
      cylinder(r * 0.16, 0.002, tire / 2 + 0.001, steel)
      for (let j = 0; j < (mini ? 3 : 6); j++) {
        const a = (j * 2 * Math.PI) / (mini ? 3 : 6)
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
  if (!mini) {
    kiloBody(group, index === 1, r * 1000, wheelZ[0] * 1000)
    return { group, wheels }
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
  plate(h * 0.232, -l * 0.34, h * 0.828, -l * 0.092, sheet)
  const holes = 2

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
    cheek.lineTo(l * 0.102, h * 0.828)
    cheek.lineTo(l * 0.102, h * 0.092)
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
  {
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
  }
  return { group, wheels }
}
