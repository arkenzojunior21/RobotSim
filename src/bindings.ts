import type { Mode } from "./config"

export const buttons = [
  "Silang",
  "Lingkaran",
  "Kotak",
  "Segitiga",
  "L1",
  "R1",
  "L2",
  "R2",
  "Share",
  "Options",
  "L3",
  "R3",
  "D-pad atas",
  "D-pad bawah",
  "D-pad kiri",
  "D-pad kanan",
]
export const axes = ["Kiri X", "Kiri Y", "Kanan X", "Kanan Y"]
export const labels = {
  slow: "Pelan",
  boost: "Boost",
  gas: "Gas",
  steer: "Belok",
  forward: "Maju",
  reverse: "Mundur",
  left: "Belok kiri",
  right: "Belok kanan",
  lf: "Kiri maju",
  lr: "Kiri mundur",
  rf: "Kanan maju",
  rr: "Kanan mundur",
}
export type Action = keyof typeof labels
export const defaultBindings = {
  slow: 4,
  boost: 5,
  gas: 1,
  steer: 2,
  forward: 7,
  reverse: 6,
  left: 14,
  right: 15,
  lf: 12,
  lr: 13,
  rf: 3,
  rr: 0,
  percent: 30,
}
export type Binding = typeof defaultBindings
export const forMode = (mode: Mode): Binding => ({ ...defaultBindings, steer: mode === "Custom" ? 0 : 2 })
export const actions = (mode: Mode): Action[] =>
  [
    "slow",
    "boost",
    ...(mode === "Tombol"
      ? ["forward", "reverse", "left", "right"]
      : mode === "Motor individual"
        ? ["lf", "lr", "rf", "rr"]
        : ["gas", "steer"]),
  ] as Action[]
export const choices = (key: Action) => (key === "gas" || key === "steer" ? axes : buttons)
export function bind(mode: Mode, map: Binding, key: Action, value: number) {
  const duplicate = actions(mode).find((k) => choices(k) === choices(key) && map[k] === value)
  const next = { ...map }
  if (duplicate) next[duplicate] = map[key]
  next[key] = value
  return next
}
export function loadBinding(i: number, mode: Mode) {
  try {
    const map = JSON.parse(localStorage.getItem("sumo-pad-" + i + "-" + mode) ?? "null")
    if (
      map &&
      Number.isInteger(map.percent) &&
      map.percent >= 5 &&
      map.percent <= 90 &&
      actions(mode).every((k) => Number.isInteger(map[k]) && choices(k)[map[k]])
    )
      return map as Binding
  } catch {}
  return forMode(mode)
}

export function soccerKick(c: { mode: Mode; binding: Binding; kick?: number }) {
  const used = actions(c.mode).filter(k => choices(k) === buttons).map(k => c.binding[k])
  return [c.kick, 2, ...buttons.map((_, i) => i)].find((i): i is number =>
    typeof i === "number" && !!buttons[i] && !used.includes(i))!
}
