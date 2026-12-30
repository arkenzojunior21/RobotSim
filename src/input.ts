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

export function analogAxis(value: number, deadzone: number) {
  if (!Number.isFinite(value)) return 0
  // Allow for sticks that stop slightly short of the nominal endpoint.
  const magnitude = Math.abs(value)
  const calibrated = magnitude > 0.8 ? 0.8 + (magnitude - 0.8) * (0.2 / 0.15) : magnitude
  return Math.sign(value) * clamp((calibrated - deadzone) / (1 - deadzone), 0, 1)
}

export function touchDrive(gas: number, turn: number, power: number, deadzone: number): Drive {
  return mix(analogAxis(gas, deadzone), analogAxis(turn, deadzone), power)
}

export function keyboardDrive(keys: ReadonlySet<string>, player: number, power: number): Drive {
  const [up, down, left, right, boost] = keyboardLayouts[player]
  return mix(
    Number(keys.has(up)) - Number(keys.has(down)),
    Number(keys.has(right)) - Number(keys.has(left)),
    keys.has(boost) ? 1 : power,
  )
}

// Keep trim local to this device and slot. Identical pad models can have different drift.
type Trim = { center: number; range: number; noise: number }
const cache = new Map<string, Trim>()
const trimKey = (pad: Gamepad, axis: number) => "rs:axis:" + JSON.stringify([pad.id, pad.index, axis])
function trim(pad: Gamepad, axis: number) {
  const key = trimKey(pad, axis)
  if (!cache.has(key)) {
    let t: Trim = { center: 0, range: 1, noise: 0 }
    try {
      const v = typeof window !== "undefined" && JSON.parse(localStorage.getItem(key) ?? "null")
      if (
        v &&
        [v.center, v.range, v.noise].every(Number.isFinite) &&
        Math.abs(v.center) <= 0.25 &&
        v.range >= 0.55 &&
        v.range <= 1.25 &&
        v.noise >= 0 &&
        v.noise <= 0.25
      )
        t = v
    } catch {}
    cache.set(key, t)
  }
  return cache.get(key)!
}
export function learnAxis(samples: number[], centerCount: number): Trim | undefined {
  if (centerCount < 5 || samples.length <= centerCount || !samples.every(Number.isFinite)) return
  const idle = samples.slice(0, centerCount)
  const center = idle.reduce((a, b) => a + b, 0) / idle.length
  const noise = Math.max(...idle.map((x) => Math.abs(x - center)))
  const range = Math.min(Math.max(...samples) - center, center - Math.min(...samples))
  if (Math.abs(center) > 0.25 || noise > 0.15 || range < 0.55 || range > 1.25) return
  return { center, range, noise: Math.min(0.25, (noise + 0.015) / range) }
}
export function setTrim(pad: Gamepad, axis: number, value?: Trim) {
  const key = trimKey(pad, axis)
  if (value) localStorage.setItem(key, JSON.stringify(value))
  else localStorage.removeItem(key)
  cache.delete(key)
}
export function padAxes(pad: Gamepad, deadzone: number, invert: boolean, map: Binding) {
  const axis = (index: number) => {
    const t = trim(pad, index)
    return analogAxis(((pad.axes[index] ?? t.center) - t.center) / t.range, Math.max(t.noise, deadzone))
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
