import { forMode, type Binding } from "./bindings"
import type { Mode, WeightClass } from "./config"

export type Drive = readonly [left: number, right: number]
export const clamp = (n: number, min = -1, max = 1) => Math.max(min, Math.min(max, n))

export const keyboardLayouts = [
  ["KeyW", "KeyS", "KeyA", "KeyD", "ShiftLeft"],
  ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftRight"],
] as const

export function mix(forward: number, turn: number, power: number): Drive {
  const norm = Math.max(1, Math.abs(forward + turn), Math.abs(forward - turn))
  return [((forward + turn) * power) / norm, ((forward - turn) * power) / norm]
}

export function keyboardDrive(keys: ReadonlySet<string>, player: number, power: number): Drive {
  const [up, down, left, right, boost] = keyboardLayouts[player]
  return mix(
    Number(keys.has(up)) - Number(keys.has(down)),
    Number(keys.has(right)) - Number(keys.has(left)),
    keys.has(boost) ? 1 : power,
  )
}

export function padDrive(
  pad: Gamepad,
  mode: Mode,
  power: number,
  deadzone: number,
  invert: boolean,
  map: Binding = forMode(mode),
  weight: WeightClass = "3 kg",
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
  if (mode === "Custom")
    return mix(proportional(-axis(map.gas)) * (invert ? -1 : 1), proportional(axis(map.steer)), limit)
  if (mode === "Analog") {
    const throttle = proportional(-axis(map.gas)) * (invert ? -1 : 1)
    const steer = proportional(axis(map.steer))
    if (!throttle) return mix(0, steer, limit)
    // Preserve average drive while steering. Single-axle robots lose more speed to skid friction.
    const speed = throttle * limit
    const delta = Math.abs(speed) * 0.16 * steer
    const compensation = weight === "3 kg" ? 0 : Math.abs(delta) * 0.5
    // At maximum power reserve wheel speed for steering without exceeding the motor limit.
    const center = Math.sign(speed) * Math.min(Math.abs(speed) + compensation, 1 - Math.abs(delta))
    return [center + delta, center - delta]
  }
  const turn = press(map.right) ? 1 : press(map.left) ? -1 : 0
  const forward = press(map.forward) ? 1 : press(map.reverse) ? -1 : 0
  return turn ? mix(0, turn, limit) : mix(forward, 0, limit)
}
