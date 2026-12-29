import { clamp } from "./input"
export const events = [
  "Line Follower",
  "Maze Solver",
  "Slalom",
  "Robo Rugby",
  "Sprint",
  "Reaksi",
  "Penalti",
  "Kiper",
] as const
export type EventName = (typeof events)[number]
type Point = { x: number; y: number }
export const course = [
  [42, 180],
  [154, 180],
  [225, 82],
  [329, 82],
  [402, 267],
  [514, 267],
  [589, 180],
  [680, 180],
]
export const maze = [
  [132, 0, 18, 237],
  [260, 119, 18, 241],
  [390, 0, 18, 237],
  [520, 119, 18, 241],
]
// Each vertical barrier leaves a single passage. Turn halfway between
// consecutive barriers to allow room for the wheels to clear both corners.
export function solveMaze(walls: number[][]) {
  const path = [[42, 180]]
  let left = 42
  for (const [x, y, w, h] of walls) {
    const gap = y === 0 ? (360 + y + h) / 2 : y / 2
    const approach = (left + x) / 2
    if (left !== 42) path.push([approach, path.at(-1)![1]])
    path.push([approach, gap])
    left = x + w
  }
  path.push([(left + 674) / 2, path.at(-1)![1]], [674, 180])
  return path
}
export const route = solveMaze(maze)
export const gates = [
  [174, 101],
  [308, 250],
  [442, 101],
  [576, 250],
  [670, 180],
]
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const vec = ([x, y]: number[]) => ({ x, y })
export class Track {
  robot = { x: 42, y: 180 }
  ball = { x: 295, y: 180 }
  angle = 0
  speed = 0
  vx = 0
  vy = 0
  elapsed = 0
  next = 1
  status = "Siap"
  path: Point[] = []
  light = 1.3 + Math.random() * 2
  pace = 155
  gain = 5
  auto = true
  shot = false
  constructor(public mode: EventName) {
    if (mode === "Kiper") {
      this.robot = { x: 630, y: 180 }
      this.angle = -Math.PI / 2
      this.ball.x = 80
      this.vx = 236
      this.vy = (Math.random() > 0.5 ? 1 : -1) * (9 + Math.random() * 12)
    }
    if (mode === "Penalti") {
      this.robot.x = 338
      this.ball = { x: 390, y: 180 }
    }
    if (mode === "Slalom") this.next = 0
  }
  get score() {
    return this.mode === "Reaksi" ? this.elapsed - this.light : this.elapsed
  }
  get targets() {
    return this.mode === "Slalom" ? gates : this.mode === "Maze Solver" ? route : course
  }
  step(gas: number, turn: number, kick: boolean, dt: number) {
    if (this.status !== "Jalan") return
    this.elapsed += dt
    const p = this.robot,
      b = this.ball,
      m = this.mode
    if (m === "Reaksi") {
      if (gas > 0.1 || kick) this.status = this.elapsed < this.light ? "Terlalu cepat" : "Selesai"
      else if (this.score > 4) this.status = "Waktu habis"
      return
    }
    if (this.elapsed > 60) {
      this.status = "Waktu habis"
      return
    }
    if (m === "Line Follower" || m === "Maze Solver" || m === "Slalom") {
      const target = vec(this.targets[this.next])
      if (dist(target, p) < (m === "Slalom" ? 33 : 20)) {
        if (++this.next === this.targets.length) {
          this.status = "Selesai"
          return
        }
      }
      if (this.auto && m !== "Slalom") {
        const aim = vec(this.targets[this.next])
        const a = Math.atan2(aim.y - p.y, aim.x - p.x) - this.angle
        const e = Math.atan2(Math.sin(a), Math.cos(a))
        turn = clamp((this.gain * e) / 4)
        gas = Math.max(0, Math.cos(e)) ** 3
      }
      if (m === "Line Follower") {
        const off = course.slice(1).every(([x, y], i) => {
          const [a, b] = course[i],
            dx = x - a,
            dy = y - b
          const f = clamp(((p.x - a) * dx + (p.y - b) * dy) / (dx * dx + dy * dy), 0, 1)
          return Math.hypot(p.x - a - dx * f, p.y - b - dy * f) > 34
        })
        if (off) {
          this.status = "Keluar lintasan"
          return
        }
      }
    }
    this.angle += turn * 4 * dt
    this.speed += (gas * this.pace - this.speed) * Math.min(1, dt * 16)
    const c = Math.cos(this.angle),
      s = Math.sin(this.angle)
    p.x = clamp(p.x + this.speed * c * dt, 17, 703)
    p.y = clamp(p.y + this.speed * s * dt, 17, 343)
    if (!this.path.length || dist(p, this.path.at(-1)!) > 5) this.path.push({ ...p })
    if (
      m === "Maze Solver" &&
      maze.some(([x, y, w, h]) => p.x > x - 15 && p.x < x + w + 15 && p.y > y - 15 && p.y < y + h + 15)
    )
      this.status = "Menabrak dinding"
    if (m === "Sprint" && p.x >= 674) this.status = "Selesai"
    if (m !== "Robo Rugby" && m !== "Penalti" && m !== "Kiper") return
    b.x += this.vx * dt
    b.y += this.vy * dt
    if (m !== "Kiper") {
      this.vx *= Math.exp(-dt * 1.2)
      this.vy *= Math.exp(-dt * 1.2)
    }
    const d = dist(p, b)
    if (d < 30 || (m === "Penalti" && kick && d <= 42)) {
      if (m === "Kiper") {
        this.status = "Selesai"
        return
      }
      const dx = (b.x - p.x) / Math.max(0.001, d),
        dy = (b.y - p.y) / Math.max(0.001, d)
      const shot = m === "Penalti" && kick && c * dx + s * dy > 0.65
      b.x = p.x + dx * 30
      b.y = p.y + dy * 30
      if (shot) this.shot = true
      const force = shot ? 550 : Math.max(0, this.speed * (c * dx + s * dy))
      this.vx = force * (shot ? c : dx)
      this.vy = force * (shot ? s : dy)
    }
    if (b.y < 11 || b.y > 349) {
      this.vy *= -0.7
      b.y = clamp(b.y, 11, 349)
    }
    if (b.x < 11) {
      this.vx = Math.abs(this.vx)
      b.x = 11
    }
    if (b.x >= 682) {
      if (m === "Kiper") this.status = "Kebobolan"
      else if (m === "Robo Rugby" || (Math.abs(b.y - 180) < 68 && this.shot)) this.status = "Selesai"
      else {
        this.status = "Meleset"
      }
    }
  }
}
