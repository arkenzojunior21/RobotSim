import type Physics from "@dimforge/rapier3d-compat"
import { RAPIER as R } from "./simulation"
import { clamp, type Drive } from "./input"

// Metres, seconds, kg. The printed board constrains play to the XZ plane.
export const pitch = { x: 1.5, z: 0.875, mouth: 0.175, depth: 0.15, height: 0.2, radius: 0.0325, zone: 0.3 }
export const dt = 1 / 120
const { x: X, z: Z, mouth: M, depth: D, radius: Rb } = pitch
export type Command = { drive: Drive; kick: boolean; pass?: boolean }
export const rest: Command = { drive: [0, 0], kick: false }
export type SoccerState = "ready" | "countdown" | "live" | "goal" | "restart" | "finished"
export function goalAt(x: number, z: number) {
  if (Math.abs(z) + Rb > M + 1e-8 || Math.abs(x) <= X + Rb + 1e-8) return -1
  return x > 0 ? 0 : 1
}
// Geometric shot direction immediately after contact, before bounces or saves.
export function shotOnTarget(team: number, x: number, z: number, vx: number, vz: number) {
  const sign = team === 0 ? 1 : -1
  if (sign * vx <= 0) return false
  const t = (sign * (X + Rb) - x) / vx
  return t >= 0 && Math.abs(z + t * vz) + Rb <= M + 1e-8
}
export const walls: number[][] = []
for (const sign of [-1, 1]) {
  walls.push([0, sign * (Z + 0.015), X + 0.03, 0.015], [sign * (X + D + 0.015), 0, 0.015, M + 0.03])
  for (const side of [-1, 1]) {
    walls.push(
      [sign * (X + 0.015), (side * (Z + M)) / 2, 0.015, (Z - M) / 2],
      [sign * (X + D / 2), side * (M + 0.015), D / 2, 0.015],
    )
  }
}
function rotation(angle: number) {
  return { x: 0, y: -Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) }
}
export function heading(body: Physics.RigidBody) {
  const q = body.rotation()
  return -2 * Math.atan2(q.y, q.w)
}
const zero = { x: 0, y: 0, z: 0 }
export function soccerDrive(gas: number, turn: number, power = 1): Drive {
  const steer = turn * (1 - 0.62 * Math.abs(gas))
  const scale = power / Math.max(1, Math.abs(gas) + Math.abs(steer))
  return [(gas + steer) * scale, (gas - steer) * scale]
}

export class SoccerGame {
  world = new R.World(zero)
  ball: Physics.RigidBody
  robots: Physics.RigidBody[] = []
  phase: SoccerState = "ready"
  score = [0, 0]
  matchId?: string
  time = 180
  timer = 0
  scorer = -1
  paused = false
  count = 4
  humans = 1
  localSlot = 0
  power = [100, 100, 100, 100]
  possession = [0, 0]
  shots = [0, 0]
  onTarget = [0, 0]
  saves = [0, 0]
  private lastTouch = 0
  chassis = [false, false, false, false]
  configure(count: number, humans: number) {
    this.humans = humans
    if (this.count === count) return
    this.count = count
    this.robots.forEach((b, i) => b.setEnabled(i < count))
    this.place(false)
  }
  cooldown = [0, 0, 0, 0]
  kicks = 0
  impacts = 0
  private contacts = 0
  private contest = 0
  private trapped = 0
  private anchor = { x: 0, z: 0 }
  private lastKick = [false, false, false, false]
  constructor() {
    const w = this.world
    w.timestep = dt
    w.lengthUnit = 0.15
    w.numSolverIterations = 8
    for (const [x, z, hx, hz] of walls)
      w.createCollider(
        R.ColliderDesc.cuboid(hx, 0.11, hz).setTranslation(x, 0, z).setRestitution(0.55).setFriction(0.22),
      )
    const dynamic = () =>
      w.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .enabledTranslations(true, false, true)
          .enabledRotations(false, true, false)
          .setCcdEnabled(true)
          .setCanSleep(false),
      )
    this.ball = dynamic()
    w.createCollider(R.ColliderDesc.ball(Rb).setMass(0.058).setRestitution(0.53).setFriction(0.32), this.ball)
    for (let i = 0; i < 4; i++) {
      const body = dynamic()
      w.createCollider(
        R.ColliderDesc.cuboid(0.078, 0.045, 0.09)
          .setTranslation(-0.012, 0, 0)
          .setMass(1.14)
          .setFriction(0.26)
          .setRestitution(0.06),
        body,
      )
      // 24 mm recess, bounded by blunt guides. No attachment or possession constraint.
      for (const side of [-1, 1])
        w.createCollider(
          R.ColliderDesc.cuboid(0.012, 0.04, 0.014)
            .setTranslation(0.078, 0, side * 0.076)
            .setMass(0.03)
            .setFriction(0.25),
          body,
        )
      this.robots.push(body)
    }
    this.place(false)
  }
  place(restart: boolean) {
    this.lastTouch = 0
    this.contacts = 0
    this.contest = 0
    this.trapped = 0
    this.anchor = { x: 0, z: 0 }
    this.cooldown.fill(0)
    this.lastKick.fill(false)
    this.ball.setTranslation(zero, true)
    this.robots.forEach((body, i) => {
      const x = (i % 2 ? 1 : -1) * (restart ? 0.15 : X - 0.15)
      const z = (i < 2 ? 1 : -1) * (Z - 0.15)
      body.setTranslation({ x, y: 0, z }, true)
      body.setRotation(rotation(restart ? Math.atan2(-z, -x) : x < 0 ? Math.PI : 0), true)
    })
    for (const b of [...this.robots, this.ball]) {
      b.setLinvel(zero, true)
      b.setAngvel(zero, true)
    }
  }
  start() {
    this.matchId = globalThis.crypto?.randomUUID?.()
    this.possession = [0, 0]
    this.shots = [0, 0]
    this.onTarget = [0, 0]
    this.saves = [0, 0]
    this.paused = false
    this.score = [0, 0]
    this.time = 180
    this.scorer = -1
    this.place(false)
    this.phase = "countdown"
    this.timer = 3
  }
  get winner() {
    return this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1
  }
  private ai(i: number): Command {
    const p = this.robots[i].translation(),
      b = this.ball.translation()
    const sign = i % 2 ? -1 : 1
    const d = Math.hypot(b.x - p.x, b.z - p.z)
    const mate = this.robots[i < 2 ? i + 2 : i - 2].translation()
    const mateDistance = Math.hypot(mate.x - b.x, mate.z - b.z)
    const trailing = this.score[i % 2] < this.score[1 - (i % 2)] && this.time < 45
    const defending = this.score[i % 2] > this.score[1 - (i % 2)] && this.time < 35
    const support =
      this.count === 4 &&
      d > 0.24 &&
      mateDistance < (defending ? 1.1 : 0.78) &&
      mateDistance + (i < 2 ? 0.18 : -0.06) < d
    // A forward teammate is a passing option only if an opponent blocks the direct lane.
    const blocked =
      this.count === 4 &&
      this.robots.some((r, j) => {
        if (j % 2 === i % 2) return false
        const o = r.translation()
        const ahead = (o.x - b.x) * sign
        return ahead > 0 && ahead < 0.55 && Math.abs(o.z - b.z) < 0.16
      })
    // Do not pass across an opponent who is already in the lane.
    const openLane = () =>
      !this.robots.some((r, j) => {
        if (j % 2 === i % 2) return false
        const o = r.translation(),
          dx = mate.x - b.x,
          dz = mate.z - b.z
        const t = clamp(((o.x - b.x) * dx + (o.z - b.z) * dz) / Math.max(0.001, dx * dx + dz * dz), 0, 1)
        return Math.hypot(o.x - b.x - t * dx, o.z - b.z - t * dz) < 0.135
      })
    const pass =
      blocked &&
      openLane() &&
      !support &&
      (mate.x - b.x) * sign > 0.22 &&
      mateDistance < 1.2 &&
      Math.abs(mate.z - b.z) > 0.2
    const aimX = pass ? mate.x : X * sign,
      aimZ = pass ? mate.z : 0
    if (d < 0.3 && this.trapped > 1.1) {
      const turn = Math.sign(b.z || 1) * sign
      if (this.trapped < 1.55) return { drive: [-0.69, -0.69], kick: false }
      if (this.trapped < 1.86) return { drive: [turn * 0.63, -turn * 0.63], kick: false }
    }
    let x = b.x,
      z = b.z
    // Cover the projected crossing when the ball is heading toward our goal.
    const velocity = this.ball.linvel()
    const toward = -sign * velocity.x
    const guard = i >= 2 && this.count === 4 && sign * b.x < -0.25 && toward > 0.16 && d > 0.32
    if (guard) {
      x = -sign * 1.32
      z = clamp(b.z + velocity.z * clamp((1.32 + sign * b.x) / toward, 0, 0.65), -0.28, 0.28)
    } else if (support) {
      x = sign * clamp(b.x * sign + (trailing || blocked ? 0.36 : defending ? -0.88 : -0.68), -1.19, 1.16)
      z = clamp(-b.z * 0.55 + (blocked ? (b.z < 0 ? 0.32 : -0.32) : 0), -0.48, 0.48)
    } else {
      const behind = (b.x - p.x) * sign
      const goalDistance = Math.max(0.01, Math.hypot(X * sign - b.x, b.z))
      const offline = Math.abs((b.x - p.x) * b.z + (b.z - p.z) * (X * sign - b.x)) / goalDistance
      if ((d > 0.33 || behind < -0.04 || offline > 0.075) && this.trapped < 1.85) {
        x = clamp(b.x - (0.18 * (X * sign - b.x)) / goalDistance, -1.37, 1.37)
        z = clamp(b.z + (behind < 0 ? (p.z > b.z ? 0.2 : -0.2) : (0.18 * b.z) / goalDistance), -0.745, 0.745)
        if (Math.hypot(x - p.x, z - p.z) < 0.065) {
          x = b.x
          z = b.z
        }
      }
    }
    if (!guard && !support && d > 0.35 && Math.abs(b.z) < 0.72 && Math.abs(b.x) < 1.3) {
      const lead = clamp((d - 0.35) * 0.18, 0, 0.17)
      x = clamp(x + lead * velocity.x, -1.37, 1.37)
      z = clamp(z + lead * velocity.z, -0.745, 0.745)
    }
    if (!guard && d > 0.2) {
      const projected = b.z + velocity.z * 0.18
      if (Math.abs(projected) > Z - Rb && Math.abs(b.z) > 0.65)
        z = clamp(Math.sign(projected) * 2 * (Z - Rb) - projected, -0.76, 0.76)
      if (this.count === 4 && Math.hypot(mate.x - p.x, mate.z - p.z) < 0.29) {
        z = clamp(z + (p.z > mate.z ? 0.23 : -0.23), -0.76, 0.76)
      }
    }
    const angle = heading(this.robots[i])
    const delta = Math.atan2(z - p.z, x - p.x) - angle
    const error = Math.atan2(Math.sin(delta), Math.cos(delta))
    const goalError = Math.atan2(aimZ - b.z, aimX - b.x) - angle
    const aimed = Math.cos(goalError) > 0.988
    const turning = d < 0.165 && Math.abs(error) < 0.56 && !aimed && this.trapped < 1
    const gas =
      Math.hypot(x - p.x, z - p.z) < 0.06
        ? 0
        : Math.max(0, Math.cos(error)) * (turning ? 0.24 : support ? 0.69 : 0.95)
    return {
      drive: soccerDrive(gas, clamp(turning ? Math.sin(goalError) : error * 1.3)),
      pass,
      kick: d < 0.145 && (aimed || this.trapped > 1.85) && Math.abs(error) < 0.48 && this.cooldown[i] <= 0,
    }
  }
  private drive(i: number, cmd: Command) {
    const body = this.robots[i],
      a = heading(body),
      c = Math.cos(a),
      s = Math.sin(a)
    const v = body.linvel(),
      [l, r] = cmd.drive
    const accel = clamp(((l + r) * 0.77 - v.x * c - v.z * s) * 14, -9, 9)
    const lateral = clamp((v.x * s - v.z * c) * 30, -12, 12)
    body.applyImpulse(
      { x: (accel * c - lateral * s) * dt * 1.2, y: 0, z: (accel * s + lateral * c) * dt * 1.2 },
      true,
    )
    const yaw = body.angvel().y
    const desiredYaw = (cmd.drive[2] ?? (l - r) / 2) * -7.4
    body.setAngvel({ x: 0, y: yaw + clamp(desiredYaw - yaw, -0.65, 0.65), z: 0 }, true)
    const ball = this.ball.translation(),
      p = body.translation(),
      dx = ball.x - p.x,
      dz = ball.z - p.z
    const front = dx * c + dz * s,
      side = dz * c - dx * s
    this.cooldown[i] = Math.max(0, this.cooldown[i] - dt)
    if (
      cmd.kick &&
      !this.lastKick[i] &&
      !this.cooldown[i] &&
      front > 0.055 &&
      front < 0.139 &&
      Math.abs(side) < 0.066
    ) {
      const impulse = (cmd.pass ? 0.105 : 0.183) * clamp(this.power[i] / 100, 0.4, 1)
      this.ball.applyImpulse({ x: c * impulse, y: 0, z: s * impulse }, true)
      body.applyImpulse({ x: -c * impulse, y: 0, z: -s * impulse }, true)
      this.shots[i % 2]++
      const outgoing = this.ball.linvel()
      if (shotOnTarget(i % 2, ball.x, ball.z, outgoing.x, outgoing.z)) this.onTarget[i % 2]++
      this.ball.setAngvel(
        { x: 0, y: clamp(this.ball.angvel().y + side * impulse * 950, -32, 32), z: 0 },
        true,
      )
      this.kicks++
      this.cooldown[i] = 0.52
    }
    this.lastKick[i] = cmd.kick
  }
  tick(inputs: readonly (Command | undefined)[]) {
    if (this.paused || this.phase === "ready" || this.phase === "finished") return
    if (this.phase === "live" || this.phase === "restart") {
      this.time = Math.max(0, this.time - dt)
      if (this.time < 1e-7) {
        this.time = 0
        this.phase = "finished"
        return
      }
    }
    if (this.phase !== "live") {
      this.timer -= dt
      if (this.timer < 1e-7) {
        if (this.phase === "goal") {
          this.place(false)
          this.phase = "countdown"
          this.timer = 3
        } else this.phase = "live"
      }
      return
    }
    this.robots.forEach((_, i) => {
      if (i < this.count) this.drive(i, inputs[i] ?? this.ai(i))
    })
    const v = this.ball.linvel(),
      speed = Math.hypot(v.x, v.z)
    const drag = Math.max(0, 1 - dt * (0.27 + 0.22 / Math.max(speed, 0.001)))
    this.ball.setLinvel({ x: v.x * drag, y: 0, z: v.z * drag }, true)
    const before = this.ball.translation()
    this.ball.setAngvel({ x: 0, y: this.ball.angvel().y * Math.exp(-dt * 2.1), z: 0 }, true)
    this.world.step()
    let mask = 0
    for (let i = 0; i < this.count; i++) {
      const body = this.robots[i]
      for (let j = 0; j < body.numColliders(); j++) {
        this.world.contactPairsWith(body.collider(j), (other) => {
          const h = other.parent()?.handle
          const index = this.robots.findIndex((r) => r.handle === h)
          if (index > i) mask |= 1 << (i * 4 + index)
        })
      }
    }
    if (mask & ~this.contacts) this.impacts++
    this.contacts = mask
    const b = this.ball.translation()
    const goal = goalAt(b.x, b.z)
    if (goal >= 0) {
      this.score[goal]++
      this.scorer = goal
      this.phase = "goal"
      this.timer = 1.6
      return
    }
    let teams = 0
    this.world.contactPairsWith(this.ball.collider(0), (other) => {
      const i = this.robots.findIndex((r) => r.handle === other.parent()?.handle)
      if (i >= 0)
        this.world.contactPair(this.ball.collider(0), other, (m) => {
          for (let n = 0; n < m.numContacts(); n++) if (m.contactDist(n) < 0.001) teams |= 1 << (i % 2)
        })
    })
    if (teams === 1 || teams === 2) {
      const side = teams - 1,
        sign = side ? 1 : -1
      this.possession[side] += dt
      // A save needs an incoming shot on target and a deflection away.
      if (
        !(this.lastTouch & teams) &&
        before.x * sign > 1 &&
        v.x * sign > 0.3 &&
        this.ball.linvel().x * sign <= 0 &&
        Math.abs(before.z + ((X * sign - before.x) * v.z) / v.x) < M - Rb
      )
        this.saves[side]++
    }
    this.lastTouch = teams
    if (Math.hypot(b.x - this.anchor.x, b.z - this.anchor.z) > 0.085) {
      this.anchor = { x: b.x, z: b.z }
      this.trapped = 0
    } else this.trapped += dt
    this.contest = teams === 3 && speed < 0.15 ? this.contest + dt : 0
    const wall = Math.abs(b.x) > X - 0.22 || Math.abs(b.z) > Z - 0.15
    if (this.contest > 5 || (wall && this.trapped > 6)) {
      this.place(true)
      this.phase = "restart"
      this.timer = 3
    }
  }
  dispose() {
    this.world.free()
  }
}
