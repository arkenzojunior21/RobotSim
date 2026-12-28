import { opponent, type Level } from "./bot"
import RAPIER from "@dimforge/rapier3d-compat"
import { Quaternion, Vector3 } from "three"
import { robots, surfaces, type Diameter, type MotorProfile, type Surface } from "./config"
import { clamp, type Drive } from "./input"

export const stepTime = 1 / 120
export const ringHeight = { 77: 0.025, 120: 0.038, 150: 0.05 }
export const ringLine = { 77: 0.025, 120: 0.05, 150: 0.05 }
const gravity = 9.81
const kgfCmToNm = 0.0980665
const maxRound = 60
const up = new Vector3(0, 1, 0)
const wheelRotation = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2)
let initialized: Promise<void> | undefined
export const initPhysics = () => (initialized ??= RAPIER.init())

export interface Setup {
  bot?: Level
  diameter: Diameter
  surface: Surface
  profiles: readonly [MotorProfile, MotorProfile]
}

export interface MatchStatus {
  phase: "ready" | "countdown" | "running" | "round" | "finished"
  time: number
  countdown: number
  score: [number, number]
  rounds: number
  winner: number | null
  reason: string
}

export const initialStatus = (): MatchStatus => ({
  phase: "ready",
  time: maxRound,
  countdown: 0,
  score: [0, 0],
  rounds: 0,
  winner: null,
  reason: "",
})

export function layout(profile: MotorProfile) {
  const robot = robots[profile.weight]
  const radius = profile.wheel / 2000
  const tire = robot.mass === 3 ? 0.023 : robot.width * 0.18
  return {
    ...robot,
    radius,
    tire,
    axleX: (robot.width - tire) / 2 - (robot.axles === 2 ? 0.005 : 0),
    wheelZ:
      robot.axles === 1
        ? [Math.min(robot.length * 0.293, robot.length * 0.49 - radius)]
        : [-0.002, Math.min(0.067, 0.089 - radius)],
    bodyBottom: Math.max(0.006, radius * 0.58),
  }
}

// The 500 g blade is a closed wedge. Use the same Z/Y outline for rendering and contact.
export function miniBlade(length: number, height: number) {
  const joint = -0.18 * length
  const sole = 0.001
  return [
    [-length / 2, sole],
    [joint, sole],
    [joint, height * 0.83],
    [-length * 0.365, height * 0.205],
    [-length / 2, sole + 0.0015], // Flat contact face for opposing blades.
  ] as const
}

export function wedgeVertices(length: number, width: number, bodyBottom: number, height: number) {
  const tip = -length / 2
  const back = -0.092 * length
  const edge = width / 2
  return new Float32Array([
    -edge,
    0.0015,
    tip,
    edge,
    0.0015,
    tip,
    -edge,
    bodyBottom,
    back,
    edge,
    bodyBottom,
    back,
    -edge,
    height * 0.828,
    back,
    edge,
    height * 0.828,
    back,
    -edge,
    0.003,
    tip,
    edge,
    0.003,
    tip,
    -edge,
    height * 0.232,
    -length * 0.34,
    edge,
    height * 0.232,
    -length * 0.34,
  ])
}

interface Bot {
  body: RAPIER.RigidBody
  shape: ReturnType<typeof layout>
  profile: MotorProfile
  colliders: RAPIER.Collider[]
  input: [number, number]
  wheelAngles: [number, number]
}

export class Simulation {
  readonly world = new RAPIER.World({ x: 0, y: -gravity, z: 0 })
  readonly bots: [Bot, Bot]
  readonly platform: RAPIER.Collider
  readonly ground: RAPIER.Collider
  status = initialStatus()
  private think?: ReturnType<typeof opponent>
  private remaining = maxRound
  private countdown = 0
  private resultTime = 0
  private readonly safeRadius: number
  constructor(
    readonly setup: Setup,
    private readonly onChange: (state: MatchStatus) => void,
  ) {
    this.world.lengthUnit = 0.15 // Resolve the millimetre-scale gap between the blade and ring.
    this.world.timestep = stepTime
    this.world.numSolverIterations = 8
    const height = ringHeight[setup.diameter]
    this.safeRadius = setup.diameter / 200
    this.platform = this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(height / 2, this.safeRadius)
        .setTranslation(0, -height / 2, 0)
        .setFriction(0.58)
        .setRestitution(0.015),
    )
    this.ground = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(6, 0.08, 6)
        .setTranslation(0, -height - 0.08, 0)
        .setFriction(0.45),
    )
    this.bots = [this.makeBot(setup.profiles[0]), this.makeBot(setup.profiles[1])]
    this.place()
  }

  private makeBot(profile: MotorProfile): Bot {
    const shape = layout(profile)
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setLinearDamping(0.22)
        .setAngularDamping(0.75)
        .setCanSleep(false)
        .setCcdEnabled(true),
    )
    const { width: w, length: l, height: h, mass, bodyBottom: b } = shape
    const heavy = shape.axles === 2
    const hull = RAPIER.ColliderDesc.cuboid(w * 0.31, (h * 0.81 - b) / 2, l * 0.285)
      .setTranslation(0, (h * 0.81 + b) / 2, l * 0.185)
      .setMass(mass * 0.32)
      .setFriction(0.43)
    const colliders = [this.world.createCollider(hull, body)]
    const base = RAPIER.ColliderDesc.cuboid(w * 0.3, 0.003, l * 0.23)
      .setTranslation(0, b + 0.003, l * (heavy ? 0.05 : 0.095))
      .setMass(mass * 0.68)
    colliders.push(this.world.createCollider(base, body))
    // Two convex pieces follow the fold without filling in the bend.
    const mini = profile.weight === "500 g"
    if (mini) {
      const [toe, base, shoulder, fold, edge] = miniBlade(l, h)
      const foot = [fold[0], toe[1]] as const
      for (const section of [
        [toe, foot, fold, edge],
        [foot, base, shoulder, fold],
      ]) {
        const vertices = new Float32Array(
          [-w / 2, w / 2].flatMap((x) => section.flatMap(([z, y]) => [x, y, z])),
        )
        const part = RAPIER.ColliderDesc.convexHull(vertices)
        if (part) colliders.push(this.world.createCollider(part.setDensity(0).setFriction(0.4), body))
      }
    }
    const blade = mini
      ? null
      : RAPIER.ColliderDesc.convexHull(
          heavy
            ? new Float32Array(
                [-1, 1].flatMap((s) => [
                  s * 0.088,
                  0.006,
                  -0.056,
                  s * 0.088,
                  0.065,
                  -0.01,
                  s * 0.088,
                  0.006,
                  -0.01,
                ]),
              )
            : wedgeVertices(l, w, b, h),
        )
    if (heavy) {
      const panel = (x: number, y: number, z: number, dx: number, dy: number, dz: number, angle = 0) => {
        const part = RAPIER.ColliderDesc.cuboid(dx / 2, dy / 2, dz / 2)
          .setTranslation(x, y, z)
          .setRotation(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), angle))
          .setDensity(0)
          .setFriction(0.38)
        colliders.push(this.world.createCollider(part, body))
      }
      panel(0, 0.00395, -0.073, 0.179, 0.0011, 0.0347, -Math.atan2(0.0042, 0.034))
      panel(0, 0.075, -0.0104, 0.176, 0.021, 0.0012)
      panel(0, 0.046, 0.088, 0.176, 0.08, 0.0022)
      for (const side of [-1, 1]) {
        panel(side * 0.08, 0.113, 0.088, 0.016, 0.065, 0.0022)
        panel(side * 0.0875, 0.0355, 0.0385, 0.002, 0.059, 0.097)
      }
    }
    if (blade) colliders.push(this.world.createCollider(blade.setDensity(0).setFriction(0.4), body))
    if (!heavy) {
      const skid = RAPIER.ColliderDesc.cuboid(w * 0.38, 0.002, l * 0.024)
        .setTranslation(0, 0.002, -l * 0.315)
        .setDensity(0)
        .setFriction(0.08)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
      colliders.push(this.world.createCollider(skid, body))
    }
    for (const side of [-1, 1]) {
      for (const z of shape.wheelZ) {
        const tire = RAPIER.ColliderDesc.cylinder(shape.tire / 2, shape.radius)
          .setRotation(wheelRotation)
          .setTranslation(side * shape.axleX, shape.radius, z)
        colliders.push(
          this.world.createCollider(
            tire.setDensity(0).setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min),
            body,
          ),
        )
      }
    }
    return { body, shape, profile, colliders, input: [0, 0], wheelAngles: [0, 0] }
  }

  private place() {
    const gap = this.safeRadius * 0.34
    this.bots.forEach((bot, i) => {
      const yaw = i === 0 ? -Math.PI / 2 : Math.PI / 2
      bot.body.setTranslation({ x: i === 0 ? -gap : gap, y: 0.002, z: 0 }, true)
      bot.body.setRotation(new Quaternion().setFromAxisAngle(up, yaw), true)
      bot.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      bot.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      bot.body.resetForces(true)
      bot.body.resetTorques(true)
      bot.input = [0, 0]
      bot.wheelAngles = [0, 0]
    })
  }

  private publish(change: Partial<MatchStatus>) {
    this.status = { ...this.status, ...change }
    this.onChange(this.status)
  }

  start(reset = false) {
    if (this.status.phase === "running" || this.status.phase === "countdown") return
    if (reset || this.status.phase === "finished") this.status = initialStatus()
    this.place()
    this.remaining = maxRound
    this.think = this.setup.bot ? opponent(this.setup.bot, this.status.rounds) : undefined
    this.countdown = 3
    this.publish({ phase: "countdown", countdown: 3, time: maxRound, winner: null, reason: "" })
  }

  reset() {
    this.place()
    this.status = initialStatus()
    this.onChange(this.status)
  }

  private drive(bot: Bot, command: Drive) {
    const { body, shape, profile } = bot
    body.resetForces(true)
    body.resetTorques(true)
    const q = new Quaternion().copy(body.rotation())
    const origin = new Vector3().copy(body.translation())
    const forward = new Vector3(0, 0, -1).applyQuaternion(q)
    const across = new Vector3(1, 0, 0).applyQuaternion(q)
    forward.y = 0
    across.y = 0
    forward.normalize()
    across.normalize()
    const upright = new Vector3(0, 1, 0).applyQuaternion(q).y
    const freeOmega = (profile.rpm * Math.PI) / (30 * profile.gearing)
    const freeSpeed = freeOmega * shape.radius
    const stallForce = (profile.torque * kgfCmToNm * profile.gearing) / shape.radius
    const driving = Math.max(Math.abs(command[0]), Math.abs(command[1]))
    // Residual motor braking decays after the driver releases the throttle.
    const braking = driving === 0 ? Math.min(1, Math.max(...bot.input.map(Math.abs)) * 18) : 0
    const steering = Math.abs(command[0] - command[1]) * 0.5
    const lateralSpeed = across.dot(body.linvel())
    const wheelGrip =
      (surfaces[this.setup.surface].grip * profile.grip * shape.mass * gravity) / (2 * shape.wheelZ.length)
    for (let side = 0; side < 2; side++) {
      bot.input[side] += (command[side] - bot.input[side]) * (1 - Math.exp(-stepTime / profile.response))
      const duty = bot.input[side]
      let speedSum = 0
      for (const z of shape.wheelZ) {
        const contact = new Vector3((side === 0 ? -1 : 1) * shape.axleX, 0.002, z)
          .applyQuaternion(q)
          .add(origin)
        const velocity = new Vector3().copy(body.velocityAtPoint(contact))
        const speed = velocity.dot(forward)
        let visualSpeed = duty * freeSpeed
        const withinRing = Math.hypot(contact.x, contact.z) <= this.safeRadius
        const surfaceY = withinRing ? 0 : -ringHeight[this.setup.diameter]
        if (upright > 0.25 && Math.abs(contact.y - surfaceY) < 0.018) {
          // Dampen small impacts even at zero throttle. Cap passive resistance per
          // side so continuous thrust can still overcome rolling and lateral drag.
          const motorForce = clamp(duty - speed / freeSpeed) * stallForce
          const rolling = clamp(speed * 18, -1.05, 1.05)
          const coast = -shape.mass * (rolling + speed * braking * 14)
          const engaged = Math.min(1, Math.abs(duty) * 10, Math.abs(command[side]) * 10)
          const desired = (motorForce * engaged + coast * (1 - engaged)) / shape.wheelZ.length
          const sideSpeed = velocity.dot(across)
          const passive = clamp(lateralSpeed * 18, -1.2, 1.2)
          const cornering = shape.axles === 1 ? 44 : 19
          const scrub =
            (sideSpeed - lateralSpeed) * cornering +
            passive +
            Math.min(1, driving * 6 + braking) * (lateralSpeed * cornering - passive)
          const lateral = (-scrub * shape.mass) / shape.wheelZ.length
          const grip = wheelGrip * (withinRing ? 1 : 0.65)
          // Reserve part of the friction circle for cornering even at motor stall.
          const reserve = grip * (shape.axles === 1 ? 0.85 : 0.65)
          const sideForce = clamp(lateral, -reserve, reserve) * steering
          const driveLimit = Math.sqrt(Math.max(0, grip * grip - sideForce * sideForce))
          const scale = Math.min(1, driveLimit / Math.max(0.0001, Math.abs(desired)))
          const scrubLimit = Math.sqrt(Math.max(0, grip * grip - (desired * scale) ** 2))
          body.addForceAtPoint(
            forward
              .clone()
              .multiplyScalar(desired * scale)
              .addScaledVector(across, clamp(lateral, -scrubLimit, scrubLimit)),
            contact,
            true,
          )
          visualSpeed = speed + (1 - scale) * (visualSpeed - speed)
        }
        speedSum += visualSpeed
      }
      bot.wheelAngles[side] += (speedSum / shape.wheelZ.length / shape.radius) * stepTime
    }
  }

  tick(commands: readonly [Drive, Drive]) {
    const phase = this.status.phase
    if (phase === "ready" || phase === "finished") return
    if (phase === "countdown") {
      this.countdown -= stepTime
      const count = Math.ceil(this.countdown)
      if (count <= 0) this.publish({ phase: "running", countdown: 0 })
      else if (this.status.countdown !== count) this.publish({ countdown: count })
      this.world.step()
      return
    }
    if (phase === "round") {
      this.resultTime -= stepTime
      this.bots.forEach((bot) => this.drive(bot, [0, 0]))
      this.world.step()
      if (this.resultTime <= 0 && this.status.score.some((score) => score >= 2))
        this.publish({ phase: "finished" })
      return
    }
    this.drive(this.bots[0], commands[0])
    this.drive(this.bots[1], this.think?.(this) ?? commands[1])
    this.world.step()
    this.remaining -= stepTime
    const time = Math.max(0, Math.ceil(this.remaining))
    const out = this.bots.map((bot) => {
      let groundedOutside = false
      // Check actual contact with the floor below the platform.
      const position = bot.body.translation()
      if (Math.hypot(position.x, position.z) > this.safeRadius - bot.shape.length / 2 || position.y < -0.01) {
        for (const collider of bot.colliders) {
          this.world.contactPair(collider, this.ground, (manifold) => {
            for (let i = 0; i < manifold.numContacts(); i++) {
              groundedOutside ||= manifold.contactDist(i) <= 0.001
            }
          })
        }
      }
      return groundedOutside || position.y < -0.09
    })
    if (out.some(Boolean) || time === 0) {
      const winner = out[0] === out[1] ? null : out[0] ? 1 : 0
      const score: [number, number] = [...this.status.score]
      if (winner !== null) score[winner]++
      this.resultTime = 1.05
      this.publish({
        phase: "round",
        score,
        winner,
        time,
        rounds: this.status.rounds + 1,
        reason:
          time === 0 && !out.some(Boolean)
            ? "Waktu habis"
            : winner === null
              ? "Kedua robot keluar"
              : "Lawan keluar dari arena",
      })
    } else if (time !== this.status.time) this.publish({ time })
  }

  dispose() {
    this.world.free()
  }
}
