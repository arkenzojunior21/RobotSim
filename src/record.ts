import type { MotorProfile } from "./config"
import { read, save } from "./preferences"
export type Sport = "Sumo" | "Soccer"
type Point = { x: number; z: number }
export type Sample = { t: number; xy: number[][]; poses?: number[][] }
export type Result = {
  at: number
  game: Sport
  mode: string
  score: number[]
  side: number
  link?:string
  contact?: number
  possession?: number[]
  saves?: number[]
  shots?: number[]
  hits: number
  kicks: number
  peak: number
  distance: number
  winner: number
}
export const historyList = () => read<Result[]>("matches", [])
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
  reset() {
    this.frames = []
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
        this.peak = Math.max(this.peak, d / dt)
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
    if (this.frames.length > 4000) this.frames.shift()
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
