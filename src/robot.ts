import { tint } from "./livery"
import { customModel } from "./custom"
import {finish} from "./finish"
import { wedge as heavyWedge } from "./shells"
import { badge } from "./badge"
import { kiloBody } from "./kilo"
import { baja } from "./baja"
import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { players, type MotorProfile } from "./config"
import { bladeOutline } from "./blade"
import { layout } from "./simulation"
import { paint } from "./venue"

export function robotModel(profile: MotorProfile, index: number) {
  if(profile.visual){const model=customModel(profile,index);if(model)return model}
  if (profile.weight === "3 kg") return profile.shell && profile.shell !== "baja" ? heavyWedge(profile,index) : baja(profile, index)
  const group = new T.Group()
  const { width: w, length: l, height: h, radius: r, tire, axleX, wheelZ } = layout(profile)

  const mini = profile.weight === "500 g"
  const material = (color: string, metalness = 0.2, roughness = 0.48) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const shell = tint(material(profile.paint??"#252529", 0.54, 0.32), "paint")
  const black = material("#101115", 0.24, 0.62)
  const silver = material("#c6ccd3", 0.76, 0.28)
  const steel = material("#9299a4", 0.8, 0.25)
  const team = material(players[index].color)
  const rubber = tint(material(profile.tireColor??(mini ? "#a30824" : "#16171a"), 0.05, 0.76), "tireColor")
  finish(rubber,true);finish(silver);finish(steel)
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
      cylinder(r * (mini ? 0.55 : 0.62), 0.001, tire / 2 + 0.0006, profile.rimColor ? tint(material(profile.rimColor,.6,.32), "rimColor") : mini ? steel : shell)
      if (mini) cylinder(r * 0.305, 0.001, tire / 2 + 0.0012, black)
      cylinder(r * 0.16, 0.002, tire / 2 + 0.001, mini ? silver : steel)
      for (let j = 0; j < 6; j++) {
        const a = (j * 2 * Math.PI) / 6
        add(
          screw,
          mini ? silver : black,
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
    kiloBody(group, index === 1, r * 1000, wheelZ[0] * 1000, profile.bladeAngle,profile.paint,profile)
    return { group, wheels }
  }

  const outline = bladeOutline("500 g", profile.bladeAngle, profile)
  const [[, sole], [joint], [, top], [fold, foldY], [tip, tipY]] = outline
  const blade = new T.Shape(outline.map(([z, y]) => new T.Vector2(z, y)))
  const wedge = add(new T.ExtrudeGeometry(blade, { depth: w, bevelEnabled: false }), black, w / 2, 0, 0)
  wedge.rotation.y = -Math.PI / 2

  // A folded aluminium skin above the closed wedge. Both slots reveal the dark backing.
  const alloy = material("#a3aec2", 0.64, 0.32)
  const half = w / 2
  function plate(shape: T.Shape, z: number, y: number, angle: number, m: T.Material) {
    const g = new T.ExtrudeGeometry(shape, { depth: 0.00055, bevelEnabled: false })
    g.translate(0, 0, -0.00058)
    add(g, m, 0, y, z).rotation.x = angle
  }
  const ramp = Math.hypot(top - foldY, joint - fold)
  const panel = new T.Shape()
  panel.moveTo(-half, 0)
  panel.lineTo(half, 0)
  panel.lineTo(half, ramp)
  panel.lineTo(-half, ramp)
  panel.closePath()
  const tilt = Math.atan2(joint-fold,top-foldY)
  badge(group, .052, 0, (foldY+top)/2+.00062*Math.sin(tilt), (fold+joint)/2-.00062*Math.cos(tilt), tilt)
  plate(panel, fold, foldY, Math.atan2(joint - fold, top - foldY), alloy)
  const rampReturn = h * 0.83 - top
  const flange = new T.Shape()
  flange.moveTo(-half, 0)
  flange.lineTo(half, 0)
  flange.lineTo(half, rampReturn + 0.004)
  flange.lineTo(half - 0.002, rampReturn + 0.006)
  flange.lineTo(half - 0.008, rampReturn + 0.006)
  flange.lineTo(half - 0.01, rampReturn)
  flange.lineTo(-half + 0.01, rampReturn)
  flange.lineTo(-half + 0.008, rampReturn + 0.006)
  flange.lineTo(-half + 0.002, rampReturn + 0.006)
  flange.lineTo(-half, rampReturn + 0.004)
  flange.closePath()
  plate(flange, joint, top, 0, alloy)
  const depth = Math.hypot(foldY - tipY, fold - tip)
  const lip = new T.Shape()
  lip.moveTo(-half, 0)
  lip.lineTo(half, 0)
  lip.lineTo(half, depth)
  lip.lineTo(-half, depth)
  lip.closePath()
  for (const side of [-1, 1]) {
    const x = side * w * 0.295,
      y = depth * 0.45
    const slot = new T.Path()
    slot.moveTo(x - 0.0026, y - 0.0019)
    slot.lineTo(x + 0.0026, y - 0.0019)
    slot.lineTo(x + 0.0026, y + 0.0019)
    slot.lineTo(x - 0.0026, y + 0.0019)
    slot.closePath()
    lip.holes.push(slot)
  }
  plate(lip, tip, tipY, Math.atan2(fold - tip, foldY - tipY), silver)
  const crease = add(new T.CylinderGeometry(0.00065, 0.00065, w, 12), alloy, 0, foldY, fold)
  crease.rotation.z = Math.PI / 2

  const rear = wheelZ[0] - r - 0.001
  const deck = Math.max(h * 0.83, 2 * r + 0.003)
  block(
    0,
    (deck + sole) / 2 - 0.001,
    (rear + joint) / 2,
    w - 0.0002,
    deck - sole - 0.002,
    rear - joint,
    shell,
    0.0004,
  )
  block(0, deck / 2 + 0.001, 0.023, w - 2 * tire, deck - 0.006, 0.052, black, 0.001)
  const back = 0.048
  block(0, deck - 0.001, (back + joint) / 2, w, 0.002, back - joint, shell, 0.0004)
  for (const side of [-1, 1]) {
    const x = side * w * 0.32
    block(x, deck - 0.001, 0.037, 0.01, 0.003, 0.019, black)
    block(x, deck + 0.005, 0.043, 0.01, 0.0015, 0.021, shell, 0.0003).rotation.x = -0.59
  }
  block(0, deck + 0.0009, 0.011, w * 0.55, 0.002, 0.057, material("#393a3e", 0.42, 0.52), 0.0005)
  block(0, deck * 0.53, 0.049, w * 0.39, 0.003, 0.001, team)
  // Rocker on the left and voltmeter on the right, viewed from the blade.
  const offset = w * 0.353
  block(offset, deck + 0.0006, 0.003, 0.014, 0.002, 0.019, black, 0.0007)
  const rocker = block(offset, deck + 0.002, 0.003, 0.01, 0.004, 0.015, material("#c9151d"), 0.001)
  rocker.rotation.x = -0.22
  add(new T.BoxGeometry(0.001, 0.00025, 0.003), alloy, 0, 0.002, 0.004, rocker)
  block(-offset, deck + 0.0002, 0.002, 0.012, 0.0006, 0.023, black, 0.0004)
  const display = material("#9c1010", 0, 1)
  display.map = paint(192, 72, (ctx) => {
    ctx.fillStyle = "#220604"
    ctx.fillRect(0, 0, 192, 72)
    ctx.fillStyle = "#ff7755"
    for (const x of [13, 71, 129]) {
      for (const y of [6, 33, 60]) ctx.fillRect(x + 4, y, 34, 5)
      for (const dx of [0, 37]) for (const y of [11, 38]) ctx.fillRect(x + dx, y, 5, 21)
      ctx.fillRect(x + 46, 60, 5, 5)
    }
  })
  display.emissiveMap = display.map
  display.emissive.set("#ffb886")
  const meter = add(new T.PlaneGeometry(0.021, 0.009), display, -offset, deck + 0.00055, 0.002)
  meter.rotation.x = -Math.PI / 2
  meter.rotation.z = Math.PI / 2
  add(screw, silver, -offset - 0.009, deck + 0.00065, 0.012)
  return { group, wheels }
}
