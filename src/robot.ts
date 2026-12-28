import { kiloBody } from "./kilo"
import { aitumega } from "./aitumega"
import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { players, type MotorProfile } from "./config"
import { layout, miniBlade } from "./simulation"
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
  const team = material(players[index].color)
  const rubber = material(mini ? "#bc5125" : "#16171a", 0.05, 0.76)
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
      cylinder(r * (mini ? 0.74 : 0.79), 0.001, tire / 2, black)
      cylinder(r * (mini ? 0.67 : 0.62), 0.001, tire / 2 + 0.0006, mini ? silver : shell)
      cylinder(r * 0.16, 0.002, tire / 2 + 0.001, steel)
      for (let j = 0; j < (mini ? 3 : 6); j++) {
        const a = (j * 2 * Math.PI) / (mini ? 3 : 6)
        add(
          screw,
          mini ? steel : black,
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
  const outline = miniBlade(l, h)
  const blade = new T.Shape(outline.map(([z, y]) => new T.Vector2(z, y)))
  const wedge = add(new T.ExtrudeGeometry(blade, { depth: w, bevelEnabled: false }), shell, w / 2, 0, 0)
  wedge.rotation.y = -Math.PI / 2
  const [[, sole], [joint], [, top]] = outline
  const rear = wheelZ[0] - r - 0.001
  block(0, (top + sole) / 2 - 0.00005, (rear + joint) / 2, w, top - sole - 0.0001, rear - joint, black)
  {
    block(0, h * 0.445, l * 0.19, w - 2 * tire, h * 0.72, l * 0.57, shell)

    const deck = Math.max(h * 0.83, 2 * r + 0.001)
    block(0, deck - 0.001, l * 0.19, w - 2 * tire, 0.002, l * 0.566, black, 0.0006)
    block(0, deck + 0.001, l * 0.153, w - 2 * tire - 0.004, 0.002, l * 0.47, sheet, 0.0007)
    for (const side of [-1, 1]) {
      block(side * (w / 2 - tire), deck + 0.001, l * 0.19, 0.004, 0.004, l * 0.57, black, 0.0006)
      for (const z of [-0.034, 0.33]) bolt(side * w * 0.25, deck + 0.0025, l * z)
    }
    block(0, deck + 0.002, l * 0.39, w - 2 * tire, 0.004, 0.003, black)
    const display = material("#ffffff", 0, 0.5)
    display.map = paint(192, 72, (ctx) => {
      ctx.fillStyle = "#17181a"
      ctx.fillRect(0, 0, 192, 72)
      ctx.fillStyle = "#adb1b2"
      for (const x of [13, 71, 129]) {
        for (const y of [6, 33, 60]) ctx.fillRect(x + 4, y, 34, 5)
        for (const dx of [0, 37]) for (const y of [11, 38]) ctx.fillRect(x + dx, y, 5, 21)
        ctx.fillRect(x + 46, 60, 5, 5)
      }
    })
    const meter = add(new T.PlaneGeometry(w * 0.287, l * 0.11), display, 0, deck + 0.0021, l * 0.135)
    meter.rotation.x = -Math.PI / 2
    meter.rotation.z = Math.PI
    block(0, h * 0.54, l * 0.479, w * 0.49, h * 0.081, 0.001, team)
  }
  return { group, wheels }
}
