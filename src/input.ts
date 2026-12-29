import { forMode, type Binding } from "./bindings"
import type { Mode, WeightClass } from "./config"

export type Drive = readonly [left: number, right: number]
export const clamp = (n: number, min = -1, max = 1) => Math.max(min, Math.min(max, n))

export const keyboardLayouts = [
  ["KeyW", "KeyS", "KeyA", "KeyD", "ShiftLeft"],
  ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftRight"],
  ["KeyI", "KeyK", "KeyJ", "KeyL", "KeyO"],
  ["KeyT", "KeyG", "KeyF", "KeyH", "KeyY"],
] as const

export function mix(
  forward: number,
  turn: number,
  power: number,
  weight: WeightClass | "soccer" = "3 kg",
): Drive {
  const speed = forward * power
  if (!speed) return turn ? [turn * power, -turn * power] : [0, 0]
  // Differential steering: keep forward speed, reserving a smaller speed difference at saturation.
  const magnitude = Math.abs(speed)
  const gain = weight === "soccer" ? 0.27 : 0.16
  const reserve = weight === "soccer" ? 0.16 : weight === "3 kg" ? 0.067 : 0.042
  const delta = Math.min(gain * magnitude, Math.max(reserve, 1 - magnitude)) * turn
  // The small single-axle chassis loses more speed to lateral tire forces at low duty.
  const compensation =
    weight === "3 kg" || weight === "soccer" ? 0 : Math.min(0.066, magnitude * 0.43) * Math.abs(turn)
  const center = Math.sign(speed) * Math.min(magnitude + compensation, 1 - Math.abs(delta))
  return [clamp(center + delta), clamp(center - delta)]
}

export function keyboardDrive(
  keys: ReadonlySet<string>,
  player: number,
  power: number,
  weight: WeightClass | "soccer" = "3 kg",
): Drive {
  const [up, down, left, right, boost] = keyboardLayouts[player]
  return mix(
    Number(keys.has(up)) - Number(keys.has(down)),
    Number(keys.has(right)) - Number(keys.has(left)),
    keys.has(boost) ? 1 : power,
    weight,
  )
}

export function padDrive(
  pad: Gamepad,
  mode: Mode,
  power: number,
  deadzone: number,
  invert: boolean,
  map: Binding = forMode(mode),
  weight: WeightClass | "soccer" = "3 kg",
): Drive {
  const press = (index: number) => Boolean(pad.buttons[index]?.pressed)
  const axis = (index: number) => pad.axes[index] ?? 0
  const proportional = (n: number) => Math.sign(n) * clamp((Math.abs(n) - deadzone) / (1 - deadzone), 0, 1)
  const limit = press(map.slow) ? (power * map.percent) / 100 : press(map.boost) ? 1 : power
  if (mode === "Motor individual") {
    return [
      press(map.lf) ? limit : press(map.lr) ? -limit : 0,
      press(map.rf) ? limit : press(map.rr) ? -limit : 0,
    ]
  }
  if (mode === "Custom" || mode === "Analog")
    return mix(proportional(-axis(map.gas)) * (invert ? -1 : 1), proportional(axis(map.steer)), limit, weight)
  const turn = press(map.right) ? 1 : press(map.left) ? -1 : 0
  const forward = press(map.forward) ? 1 : press(map.reverse) ? -1 : 0
  return mix(forward, turn, limit, weight)
}
