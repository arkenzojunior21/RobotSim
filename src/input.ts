import { forMode, type Binding } from "./bindings"
import type { Mode } from "./config"

// Raw wheel commands use two channels. Assisted turns keep the common
// throttle and signed steering requests independent until force calculation.
export type Drive = readonly [left: number, right: number, steer?: number]
export const clamp = (n: number, min = -1, max = 1) => Math.max(min, Math.min(max, n))

export function validDrive(value: unknown): value is Drive {
  if (!Array.isArray(value)) return false
  const valid = (n: unknown) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 1
  return (
    valid(value[0]) &&
    valid(value[1]) &&
    (value.length === 2 || (value.length === 3 && value[0] === value[1] && valid(value[2])))
  )
}

export const keyboardLayouts = [
  ["KeyW", "KeyS", "KeyA", "KeyD", "ShiftLeft"],
  ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftRight"],
  ["KeyI", "KeyK", "KeyJ", "KeyL", "KeyO"],
  ["KeyT", "KeyG", "KeyF", "KeyH", "KeyY"],
] as const

export function mix(forward: number, turn: number, power: number): Drive {
  const speed = forward * power
  if (!speed) return turn ? [turn * power, -turn * power] : [0, 0]
  return turn ? [speed, speed, turn * power] : [speed, speed]
}

// A circular thumb pad shares travel across axes. Map its rim to full
// diagonal input while keeping the visual knob inside the circle.
export function touchDrive(gas: number, turn: number, power: number, split: boolean): Drive {
  if (!gas || !turn) return mix(gas, turn, power)
  const reach = split ? 1 : Math.min(1, Math.hypot(gas, turn)) / Math.max(Math.abs(gas), Math.abs(turn))
  const throttle = clamp(gas * reach)
  const steer = clamp(turn * reach)
  // Ease into steering assist only while moving. Keep fine inputs near linear.
  const gain = 1 + Math.abs(throttle) * (0.14 + 0.36 * (1 - Math.abs(steer))) * Math.min(1, Math.abs(steer) * 3)
  return [throttle * power, throttle * power, clamp(steer * power * gain)]
}

export function keyboardDrive(keys: ReadonlySet<string>, player: number, power: number): Drive {
  const [up, down, left, right, boost] = keyboardLayouts[player]
  return mix(
    Number(keys.has(up)) - Number(keys.has(down)),
    Number(keys.has(right)) - Number(keys.has(left)),
    keys.has(boost) ? 1 : power,
  )
}

export function padAxes(pad: Gamepad, deadzone: number, invert: boolean, map: Binding) {
  function axis(index: number) {
    const value = pad.axes[index] ?? 0
    // Allow for sticks that stop slightly short of the nominal endpoint.
    const magnitude = Math.abs(value)
    const calibrated = magnitude > 0.8 ? 0.8 + (magnitude - 0.8) * (0.2 / 0.15) : magnitude
    return Math.sign(value) * clamp((calibrated - deadzone) / (1 - deadzone), 0, 1)
  }
  return [axis(map.gas) * (invert ? 1 : -1), axis(map.steer)] as const
}

export function padDrive(
  pad: Gamepad,
  mode: Mode,
  power: number,
  deadzone: number,
  invert: boolean,
  map: Binding = forMode(mode),
): Drive {
  const press = (index: number) => Boolean(pad.buttons[index]?.pressed)
  const limit = press(map.slow) ? (power * map.percent) / 100 : press(map.boost) ? 1 : power
  if (mode === "Motor individual") {
    return [
      press(map.lf) ? limit : press(map.lr) ? -limit : 0,
      press(map.rf) ? limit : press(map.rr) ? -limit : 0,
    ]
  }
  if (mode === "Custom" || mode === "Analog") return mix(...padAxes(pad, deadzone, invert, map), limit)
  const turn = press(map.right) ? 1 : press(map.left) ? -1 : 0
  const forward = press(map.forward) ? 1 : press(map.reverse) ? -1 : 0
  return mix(forward, turn, limit)
}
