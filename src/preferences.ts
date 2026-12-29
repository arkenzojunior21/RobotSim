import { modes } from "./config"
import type { Drive } from "./input"
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem("rs:" + key) ?? "null") ?? fallback
  } catch {
    return fallback
  }
}
export function save(key: string, value: unknown) {
  try {
    const encoded = JSON.stringify(value)
    if (localStorage.getItem("rs:" + key) === encoded) return true
    localStorage.setItem("rs:" + key, encoded)
    if (["player", "control0", "control1"].includes(key)) window.dispatchEvent(new Event("rs-account"))
    return true
  } catch {
    return false
  }
}
const range = (n: number, lo: number, hi: number, fallback: number) =>
  Number.isFinite(n) && n >= lo && n <= hi ? n : fallback
export function steering(i: number) {
  const c = read<any>("control" + i, {})
  return {
    mode: modes.find((m) => m === c.mode) ?? "Analog",
    deadzone: range(c.deadzone, 0.02, 0.5, 0.12),
    invert: c.invert === true,
    arc: range(c.arc, 30, 120, 100),
    pivot: range(c.pivot, 30, 120, 100),
    fine: c.fine === true,
  }
}
export function calibrate(d: Drive, c?: ReturnType<typeof steering>): Drive {
  if (!c) return d
  const scale = (v: number, g: number) =>
    Math.max(-1, Math.min(1, ((v * g) / 100) * (c.fine ? 0.5 + 0.5 * Math.abs(v) : 1)))
  if (d[2] !== undefined) return [d[0], d[1], scale(d[2], c.arc)]
  if (d[0] !== 0 && d[0] === -d[1] && c.mode !== "Motor individual") {
    const x = scale(d[0], c.pivot)
    return [x, -x]
  }
  return d
}
export const qualities = ["Otomatis", "Hemat", "Standar", "Tinggi"] as const
export function display() {
  const v = read<any>("screen", {})
  return {
    quality: qualities.find((q) => q === v.quality) ?? qualities[0],
    fps: v.fps === 30 ? 30 : 60,
    motor: range(v.motor, 0, 100, 100),
    crowd: range(v.crowd, 0, 100, 100),
    fx: range(v.fx, 0, 100, 100),
    vibrate: v.vibrate === true,
    mirror: v.mirror === true,
    showPower: v.showPower !== false,
    gasX: range(v.gasX, 0, 56, 0),
    gasY: range(v.gasY, 0, 58, 0),
    turnX: range(v.turnX, 0, 56, 0),
    turnY: range(v.turnY, 0, 58, 0),
    buttons: range(v.buttons, 40, 100, 90),
    size: range(v.size, 80, 120, 100),
    opacity: range(v.opacity, 45, 100, 100),
    inset: range(v.inset, 0, 40, 0),
  }
}
export function graphics() {
  const { quality, fps } = display()
  const low =
    quality === "Hemat" ||
    (quality === "Otomatis" && matchMedia("(pointer: coarse)").matches && navigator.hardwareConcurrency <= 6)
  return { ratio: low ? 1 : quality === "Tinggi" ? 2 : 1.5, shadows: !low, fps }
}

// Recheck every two seconds, ignoring idle tabs and the first frame after a pause.
export function resolutionBudget(renderer: {
  setPixelRatio: (n: number) => void
  getPixelRatio: () => number
}) {
  const prefs = display(),
    cap = renderer.getPixelRatio(),
    floor = Math.min(0.75, cap)
  let last = 0,
    start = 0,
    count = 0
  return () => {
    if (prefs.quality !== "Otomatis") return
    const now = performance.now()
    if (now - last > 350 || !start) {
      count = 0
      start = now
    }
    last = now
    if (++count < 12 || now - start < 2000) return
    const ratio = renderer.getPixelRatio(),
      rate = ((count - 1) * 1000) / (now - start)
    const next =
      rate < prefs.fps * 0.76
        ? Math.max(floor, ratio - 0.2)
        : rate > prefs.fps * 0.95
          ? Math.min(cap, ratio + 0.1)
          : ratio
    if (Math.abs(next - ratio) > 0.01) renderer.setPixelRatio(next)
    count = 0
    start = 0
  }
}
