import type { MotorProfile } from "./config"
import { validScore } from "./quality"
import { read, save } from "./preferences"
export type Sport = "Sumo" | "Soccer"
type Point = { x: number; z: number }
export type Sample = { t: number; xy: number[][]; poses?: number[][] }
export type Result = {
  at: number
  game: Sport
  mode: string
  score: number[]
  slot?: number
  side: number
  matchId?: string
  link?: string
  contact?: number
  possession?: number[]
  saves?: number[]
  shots?: number[]
  onTarget?: number[]
  hits: number
  kicks: number
  peak: number
  distance: number
  winner: number
}
export function historyList() {
  const data = read<Result[]>("matches", [])
  if (!Array.isArray(data)) return []
  return data
    .filter(
      (r) =>
        r &&
        ["Sumo", "Soccer"].includes(r.game) &&
        typeof r.mode === "string" &&
        Number.isSafeInteger(r.at) &&
        r.at > 0 &&
        r.at <= 8640000000000000 &&
        [0, 1].includes(r.side) &&
        validScore(r.game, r.score, true) &&
        r.winner === (r.score[0] === r.score[1] ? -1 : r.score[0] > r.score[1] ? 0 : 1) &&
        [r.distance, r.peak, r.kicks, r.hits, r.contact ?? 0].every(Number.isFinite) &&
        [r.shots, r.onTarget, r.saves, r.possession].every(
          (a) => a === undefined || (Array.isArray(a) && a.length === 2 && a.every(Number.isFinite)),
        ) &&
        (r.link === undefined || typeof r.link === "string"),
    )
    .slice(0, 100)
}
export function logResult(row: Result) {
  save("matches", [row, ...historyList()].slice(0, 100))
}
export class Recorder {
  profiles?: MotorProfile[]
  chassis: boolean[] = []
  span = 1
  depth = 1
  frames: Sample[] = []
  distance = 0
  peak = 0
  elapsed = 0
  last?: Point
  active = false
  markers: { label: string; frame: number }[] = []
  peakFrame = 0
  mark(label: string) {
    if (!this.active || !this.frames.length || this.markers.at(-1)?.label === label) return
    this.markers.push({ label, frame: this.frames.length - 1 })
  }
  reset() {
    this.frames = []
    this.markers = []
    this.peakFrame = 0
    this.distance = this.peak = this.elapsed = 0
    this.last = undefined
    this.active = true
  }
  sample(
    dt: number,
    points: Point[],
    index: number,
    span: number,
    depth: number,
    capture?: () => number[][],
  ) {
    if (!this.active) this.reset()
    this.elapsed += dt
    const p = points[index]
    if (!p) return
    if (this.last && dt > 0) {
      const d = Math.hypot(p.x - this.last.x, p.z - this.last.z)
      if (d < 0.15) {
        this.distance += d
        if (d / dt > this.peak) {
          this.peak = d / dt
          this.peakFrame = Math.max(0, this.frames.length - 1)
        }
      }
    }
    this.last = { x: p.x, z: p.z }
    if (this.elapsed - (this.frames.at(-1)?.t ?? -1) < 0.047) return
    this.span = span
    this.depth = depth
    this.frames.push({
      t: this.elapsed,
      poses: capture?.(),
      xy: points.map(({ x, z }) => [x / span + 0.5, z / depth + 0.5]),
    })
    if (this.frames.length > 4000) {
      this.frames.shift()
      this.peakFrame = Math.max(-1, this.peakFrame - 1)
      this.markers = this.markers.filter((m) => --m.frame >= 0)
    }
  }
  finish(data: Omit<Result, "at" | "peak" | "distance">, store = true) {
    if (!this.active) return
    this.active = false
    const result = {
      ...data,
      at: Date.now(),
      score: [...data.score],
      distance: this.distance,
      peak: this.peak,
    }
    if (store) logResult(result)
  }
}
