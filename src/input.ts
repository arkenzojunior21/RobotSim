import type { Mode } from "./config"

export type Drive = readonly [left: number, right: number]
export const clamp = (n: number, min = -1, max = 1) => Math.max(min, Math.min(max, n))

export const keyboardLayouts = [
  ["KeyW", "KeyS", "KeyA", "KeyD", "ShiftLeft"],
  ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftRight"],
] as const

function mix(forward: number, turn: number, power: number): Drive {
  const norm = Math.max(1, Math.abs(forward + turn), Math.abs(forward - turn))
  return [(forward + turn) * power / norm, (forward - turn) * power / norm]
}

export function keyboardDrive(keys: ReadonlySet<string>, player: number, power: number): Drive {
  const [up, down, left, right, boost] = keyboardLayouts[player]
  return mix(Number(keys.has(up)) - Number(keys.has(down)),
    Number(keys.has(right)) - Number(keys.has(left)), keys.has(boost) ? 1 : power)
}

export function padDrive(pad: Gamepad, mode: Mode, power: number, deadzone: number, invert: boolean): Drive {
  const press = (index: number) => Boolean(pad.buttons[index]?.pressed)
  const axis = (index: number) => pad.axes[index] ?? 0
  const signed = (n: number, threshold: number) => Math.abs(n) > threshold ? Math.sign(n) : 0
  const proportional = (n: number) => Math.sign(n) * clamp((Math.abs(n) - deadzone) / (1 - deadzone), 0, 1)
  const limit = press(mode === "Tombol" ? 0 : 5) ? 1 : power
  if (mode === "Motor individual") {
    return [press(12) ? limit : press(13) ? -limit : 0, press(3) ? limit : press(0) ? -limit : 0]
  }
  if (mode === "Custom") return mix(proportional(-axis(1)) * (invert ? -1 : 1), proportional(axis(0)), limit)
  const turn = mode === "Analog" ? signed(axis(2), .045) : press(5) ? 1 : press(4) ? -1 : 0
  const forward = mode === "Analog" ? signed(-axis(1), .045) : press(7) ? 1 : press(6) ? -1 : 0
  return turn ? mix(0, turn, limit) : mix(forward, 0, limit)
}
