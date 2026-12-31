import { bladeOutline } from "./blade"
import { opponent, type Level } from "./bot"
import type Physics from "@dimforge/rapier3d-compat"
export let RAPIER: typeof Physics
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
export const initPhysics = () =>
  (initialized ??= import("@dimforge/rapier3d-compat")
    .then(async (m) => {
      RAPIER = m.default
      await RAPIER.init()
    })
    .catch((e) => {
      initialized = undefined
      throw e
    }))

export interface Setup {
  free?: boolean
  startPose?: [number,number,number,number]
  strategy?: "Adaptif" | "Agresif" | "Bertahan" | "Serang sisi" | "Balas serang"
  bot?: Level | "Practice"
  diameter: Diameter
  surface: Surface
  profiles: readonly [MotorProfile, MotorProfile]
}

export interface MatchStatus {
  matchId?:string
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
    blade: bladeOutline(profile.weight, profile.bladeAngle, profile),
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

function relativeVoltage(bot: Bot) {
  const sag = (bot.load * bot.profile.sag) / 100
  const thermal = Math.min(0.18, Math.max(0, bot.temperature - 70) * 0.006)
  return (
    (1 - sag) *
    (1 - thermal) *
    (bot.profile.battery / 100) *
    (1 - Math.min(0.06, Math.max(0, bot.dutySeconds - 1) * 0.001))
  )
}
interface Bot {
  temperature: number
  load: number
  dutySeconds: number
  body: Physics.RigidBody
  shape: ReturnType<typeof layout>
  profile: MotorProfile
  colliders: Physics.Collider[]
  input: [number, number]
  turn: number
  wheelAngles: [number, number]
}

export class Simulation {
  readonly world = new RAPIER.World({ x: 0, y: -gravity, z: 0 })
  readonly bots: [Bot, Bot]
  readonly platform: Physics.Collider
  readonly ground: Physics.Collider
  contacts: {depth:number[]; lift:number[]; travel:number; x:number; z:number}[]=[]
  impacts = 0
  practiceTime=0
  contactTime = 0
  private touching = false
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
      .setMass(mass * (0.32 + profile.balance / 100))
      .setFriction(0.43)
    const colliders = [this.world.createCollider(hull, body)]
    const base = RAPIER.ColliderDesc.cuboid(w * 0.3, 0.003, l * 0.23)
      .setTranslation(0, b + 0.003, l * (heavy ? 0.05 : 0.095))
      .setMass(mass * (0.68 - profile.balance / 100))
    colliders.push(this.world.createCollider(base, body))
    // Two convex pieces follow the fold without filling in the bend.
    if (profile.weight !== "3 kg") {
      const [toe, base, shoulder, fold, edge] = shape.blade
      const deck = profile.weight === "500 g" ? h * 0.83 : h
      const flange = RAPIER.ColliderDesc.cuboid(w / 2, (deck - shoulder[1]) / 2, 0.0006)
        .setTranslation(0, (deck + shoulder[1]) / 2, shoulder[0] + 0.0006)
        .setDensity(0)
        .setFriction(0.4)
      colliders.push(this.world.createCollider(flange, body))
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
    } else {
      const [[toe, sole], , [joint, shoulder], [fold, hinge], [, edge]] = shape.blade
      const blade = RAPIER.ColliderDesc.convexHull(
        new Float32Array(
          [-1, 1].flatMap((s) => [
            s * 0.088,
            hinge - 0.000575,
            fold,
            s * 0.088,
            shoulder,
            joint,
            s * 0.088,
            hinge - 0.000575,
            joint,
          ]),
        ),
      )

      const panel = (x: number, y: number, z: number, dx: number, dy: number, dz: number, angle = 0) => {
        const part = RAPIER.ColliderDesc.cuboid(dx / 2, dy / 2, dz / 2)
          .setTranslation(x, y, z)
          .setRotation(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), angle))
          .setDensity(0)
          .setFriction(0.38)
        colliders.push(this.world.createCollider(part, body))
      }
      // Close the underside of the blade so an incoming edge cannot slip through it.
      const shoe = RAPIER.ColliderDesc.convexHull(
        new Float32Array(
          [-0.0895, 0.0895].flatMap((x) => [
            x,
            sole,
            toe - 0.0002,
            x,
            edge,
            toe - 0.0002,
            x,
            sole,
            fold + 0.001,
            x,
            hinge - 0.000575,
            fold + 0.001,
          ]),
        ),
      )
      if (shoe) colliders.push(this.world.createCollider(shoe.setDensity(0).setFriction(0.22), body))
      panel(0, 0.075, -0.0104, 0.176, 0.021, 0.0012)
      panel(0, 0.046, 0.088, 0.176, 0.08, 0.0022)
      for (const side of [-1, 1]) {
        panel(side * 0.08, 0.113, 0.088, 0.016, 0.065, 0.0022)
        panel(side * 0.0875, 0.0355, 0.0385, 0.002, 0.059, 0.097)
      }
      if (blade) colliders.push(this.world.createCollider(blade.setDensity(0).setFriction(0.4), body))
    }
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
    return {
      body,
      shape,
      profile,
      colliders,
      temperature: 25,
      load: 0,
      dutySeconds: 0,
      input: [0, 0],
      turn: 0,
      wheelAngles: [0, 0],
    }
  }

  private place() {
    const gap = Math.max(this.setup.startPose ? .14 : 0,this.safeRadius * 0.34)
    const pose = this.setup.startPose
    const custom = Array.isArray(pose) && pose.length === 4 && pose.every(v=>Number.isFinite(v)&&Math.abs(v)<=30)
    this.contacts = []
    this.bots.forEach((bot, i) => {
      if(i===1) bot.body.setEnabled(!(this.setup.bot==="Practice" && this.setup.free))
      const yaw = (i === 0 ? -Math.PI / 2 : Math.PI / 2) + (custom ? pose[i+2]*Math.PI/180 : 0)
      bot.body.setTranslation({ x: i === 0 ? -gap : gap, y: 0.002, z: custom ? pose[i]*this.safeRadius/100 : 0 }, true)
      bot.body.setRotation(new Quaternion().setFromAxisAngle(up, yaw), true)
      bot.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      bot.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      bot.body.resetForces(true)
      bot.body.resetTorques(true)
      bot.input = [0, 0]
      bot.turn = 0
      bot.load = 0
      bot.temperature = 25
      bot.dutySeconds = 0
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
    if (!this.status.rounds) this.contactTime = 0
    this.place()
    this.practiceTime=0
    this.remaining = maxRound
    const bot = this.setup.bot
    this.think = bot === "Practice" ? () => [0, 0] : bot ? opponent(bot, this.status.rounds) : undefined
    this.touching = false
    this.countdown = 3
    this.publish({ matchId:this.status.matchId??globalThis.crypto?.randomUUID?.(), phase: "countdown", countdown: 3, time: maxRound, winner: null, reason: "" })
  }

  checkpoint() {
    return {
      status: this.status,
      remaining: this.remaining,
      contact: this.contactTime,
      poses: this.bots.map(({ body }) => {
        const { x, y, z } = body.translation(),
          q = body.rotation()
        return [x, y, z, q.x, q.y, q.z, q.w]
      }),
    }
  }
  recover(f: ReturnType<Simulation["checkpoint"]>) {
    if (
      !Array.isArray(f?.poses) ||
      f.poses.length !== 2 ||
      !f.poses.every(
        (a) => Array.isArray(a) && a.length === 7 && a.every((n) => Number.isFinite(n) && Math.abs(n) < 5),
      ) ||
      !(f.remaining > 0 && f.remaining <= maxRound) ||
      !Array.isArray(f.status?.score) ||
      f.status.score.length !== 2 ||
      !f.status.score.every((n) => n === 0 || n === 1)
    )
      return
    this.status = { ...initialStatus(), rounds: f.status.rounds, score: f.status.score, matchId:f.status.matchId }
    this.start()
    this.remaining = f.remaining
    this.contactTime = f.contact
    f.poses.forEach(([x, y, z, i, j, k, w], n) => {
      const body = this.bots[n].body
      body.setTranslation({ x, y, z }, true)
      body.setRotation({ x: i, y: j, z: k, w }, true)
    })
    this.publish({ time: Math.ceil(f.remaining) })
  }
  reset() {
    this.place()
    this.status = initialStatus()
    this.onChange(this.status)
  }

  // Resolve the leading-edge impact before the thin lips interlock. Apply
  // paired impulses along the ramp normal, bounded by the closing speed.
  private rampImpulse(upper: Bot, lower: Bot) {
    const a = upper.body,
      b = lower.body
    const qa = new Quaternion().copy(a.rotation()),
      qb = new Quaternion().copy(b.rotation())
    const forward = new Vector3(0, 0, -1).applyQuaternion(qa)
    const back = new Vector3(0, 0, 1).applyQuaternion(qb)
    if (forward.dot(back) < 0.65) return false
    const point = new Vector3(0, 0.001, upper.shape.blade[0][0]).applyQuaternion(qa).add(a.translation())
    const local = point.clone().sub(b.translation()).applyQuaternion(qb.clone().invert())
    const depth = local.z - lower.shape.blade[0][0]
    if (depth < 0 || depth > lower.shape.length * 0.2 || Math.abs(local.x) > lower.shape.width * 0.49)
      return false
    const [, , , [fold, hinge], [tip, edge]] = lower.shape.blade
    const lipSlope = (hinge - edge) / (fold - tip)
    const gap = local.y - (edge + depth * lipSlope)
    if (gap < -0.001 || gap > 0.004) return false
    const velocity = new Vector3().copy(a.velocityAtPoint(point)).sub(b.velocityAtPoint(point))
    const speed = velocity.dot(back)
    if (speed < 0.28) return false
    // No lift across open air. Allow at most one step of approach plus contact tolerance.
    const rise = velocity.dot(new Vector3(0, 1, 0).applyQuaternion(qb))
    if (gap > 0.001 + stepTime * (speed * lipSlope - rise)) return false
    const normal = new Vector3(0, 1, -0.65).normalize().applyQuaternion(qb)
    const reduced = 1 / (1 / upper.shape.mass + 1 / lower.shape.mass)
    const impulse = normal.multiplyScalar(Math.max(0, -velocity.dot(normal)) * reduced * 0.55 * Math.min(1.3, Math.pow(lower.profile.thickness/0.3, 3)))
    a.applyImpulseAtPoint(impulse, point, true)
    b.applyImpulseAtPoint(impulse.negate(), point, true)
    return true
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
    // Relative discharge proxy, bounded at 6% per round. Identical commands
    // on either side incur identical duty and no one gets a slot advantage.
    bot.dutySeconds +=
      stepTime * Math.max(Math.abs(command[0]), Math.abs(command[1]), Math.abs(command[2] ?? 0))
    const voltage = relativeVoltage(bot)
    const freeSpeed = freeOmega * shape.radius * voltage
    const stallForce = (voltage * profile.torque * kgfCmToNm * profile.gearing) / shape.radius
    const turn = command[2] ?? 0
    const driving = Math.max(Math.abs(command[0]), Math.abs(command[1]), Math.abs(turn))
    // Residual motor braking decays after the driver releases the throttle.
    const braking = driving === 0 ? Math.min(1, Math.max(...bot.input.map(Math.abs)) * 18) : 0
    const steering = Math.abs(command[2] ?? (command[0] - command[1]) * 0.5)
    const lateralSpeed = across.dot(body.linvel())
    const traction = surfaces[this.setup.surface].grip * profile.grip * 1.25
    const wheelGrip =
      (traction * (1 + 0.085 * profile.compound) * shape.mass * gravity) / (2 * shape.wheelZ.length)
    // Cap each side's motor force to avoid overshooting wheel speed in a single step.
    const forceLimit = Math.min(stallForce, (shape.mass * freeSpeed) / (2 * stepTime))
    // Steering should respond even when both inputs start in the same tick.
    // Keep the motor lag for throttle and brake the differential on release.
    const lock = clamp((Math.abs(turn) - 0.35) / 0.45, 0, 1)
    const steeringResponse = turn
      ? 1 - Math.exp(-stepTime / (profile.response * (1 - (shape.axles === 2 ? 0.18 : 0) * lock)))
      : 1 - Math.exp(-stepTime / Math.min(0.025, profile.response))
    const throttleFraction =
      turn && command[0] ? clamp((bot.input[0] + bot.input[1]) / (2 * command[0]), 0, 1) : 1
    // A single axle pivots readily. Bring in forward thrust quickly, then
    // compensate for the extra arc speed as the wheels approach full duty.
    const singleLock = shape.axles === 1 ? lock : 0
    const forwardResponse = 1 - Math.exp(-stepTime / (profile.response * (1 - 0.55 * singleLock)))
    const arcScale = 1 - 0.18 * singleLock * throttleFraction ** 3
    // Widen tight driving arcs without delaying turn-in or affecting pivots.
    const arcTurn = turn * (1 - 0.26 * lock)
    bot.turn += (arcTurn - bot.turn) * steeringResponse
    // Light steering on a single axle loses forward speed to tire scrub.
    // Fade the correction out at full lock, where the turn is intentionally tight.
    const correction =
      shape.axles === 1 && turn
        ? Math.sqrt(throttleFraction) *
          Math.min(0.069 + 0.018 * Math.max(0, 1 - 1.8 * Math.abs(command[0])), Math.abs(command[0]) * 0.43) *
          Math.min(1, steering * 20) *
          Math.max(0, 1 - steering * 2)
        : 0
    let current = 0
    for (let side = 0; side < 2; side++) {
      const target = side === 0 ? command[0] : command[1]
      bot.input[side] += (target - bot.input[side]) * forwardResponse
      const duty = bot.input[side]
      const speedTarget = duty * arcScale + (side === 0 ? bot.turn : -bot.turn) + Math.sign(duty) * correction
      let speedSum = 0
      for (const z of shape.wheelZ) {
        const contact = new Vector3((side === 0 ? -1 : 1) * shape.axleX, 0.002, z)
          .applyQuaternion(q)
          .add(origin)
        const velocity = new Vector3().copy(body.velocityAtPoint(contact))
        const speed = velocity.dot(forward)
        let visualSpeed = clamp(speedTarget) * freeSpeed
        const withinRing = Math.hypot(contact.x, contact.z) <= this.safeRadius
        const surfaceY = withinRing ? 0 : -ringHeight[this.setup.diameter]
        if (upright > 0.25 && Math.abs(contact.y - surfaceY) < 0.005) {
          // Dampen small impacts even at zero throttle. Cap passive resistance per
          // side so continuous thrust can still overcome rolling and lateral drag.
          const motorForce = clamp(speedTarget - speed / freeSpeed) * forceLimit
          const rolling = clamp(speed * 26, -1.35, 1.35)
          const coast = -shape.mass * (rolling + (speed * braking * 22 * profile.brake) / 100)
          const engaged = turn ? 1 : Math.min(1, Math.abs(duty) * 10, Math.abs(target) * 10)
          const desired = (motorForce * engaged + coast * (1 - engaged)) / shape.wheelZ.length
          const sideSpeed = velocity.dot(across)
          const passive = clamp(lateralSpeed * 28, -1.65, 1.65)
          const cornering = shape.axles === 1 ? 40 : 29
          const scrub =
            (sideSpeed - lateralSpeed) * cornering +
            passive +
            Math.min(1, driving * 6 + braking) *
              (lateralSpeed * (shape.axles === 1 ? cornering : 21) - passive)
          const lateral = (-scrub * shape.mass) / shape.wheelZ.length
          // Approximate axle loading from the measured mass offset and forward pitch.
          const bias =
            shape.axles === 2 ? clamp((body.localCom().z - 0.025) * 4 + forward.y * 0.45, -0.18, 0.18) : 0
          const slip = Math.abs(speedTarget - speed / freeSpeed)
          const pressure = z > 0 ? 1 + bias : 1 - bias
          const grip = wheelGrip * pressure * (1 - 0.045 * Math.min(1, slip * slip)) * (withinRing ? 1 : 0.65)
          current += (engaged * Math.min(1, slip)) / (2 * shape.wheelZ.length)
          // Reserve part of the friction circle for cornering even at motor stall.
          const reserve = grip * (shape.axles === 1 ? 0.93 : 0.6)
          const sideForce = clamp(lateral, -reserve, reserve) * Math.max(steering, 0.7)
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
    bot.load += (current - bot.load) * Math.min(1, stepTime / 0.07)
    // A first order thermal proxy, with a nominal 12 V supply and ambient 25 °C.
    bot.temperature +=
      stepTime * ((12 * profile.stallAmps * bot.load ** 2) / 30 - (bot.temperature - 25) / 45)
  }

  // Evaluate the same contact in both directions before changing either rigid body.
  private penetration(upper: Bot, lower: Bot) {
    const inv = new Quaternion().copy(lower.body.rotation()).invert()
    const relative = inv.clone().multiply(new Quaternion().copy(upper.body.rotation()))
    if (
      new Vector3(0, 0, -1).applyQuaternion(relative).z < 0.6 ||
      up.clone().applyQuaternion(relative).y < 0.65
    )
      return 0
    const offset = new Vector3()
      .copy(upper.body.translation())
      .sub(lower.body.translation())
      .applyQuaternion(inv)
    const [[toe, sole]] = upper.shape.blade
    const [, , [joint, top], [fold, hinge], [start, edge]] = lower.shape.blade
    let lift = 0
    for (const side of [-0.495, -0.25, 0, 0.25, 0.495]) {
      const tip = new Vector3(side * upper.shape.width, sole, toe).applyQuaternion(relative).add(offset)
      if (tip.z <= start || tip.z > joint || Math.abs(tip.x) > lower.shape.width / 2 || tip.y < -0.002)
        continue
      const surface =
        tip.z < fold
          ? edge + ((hinge - edge) * (tip.z - start)) / (fold - start)
          : hinge + ((top - hinge) * (tip.z - fold)) / (joint - fold)
      lift = Math.max(lift, surface - tip.y)
    }
    return lift
  }

  private supportBlade(upper: Bot, lift: number) {
    if (
      lift <= 0 ||
      Math.hypot(upper.body.translation().x, upper.body.translation().z) >
        this.safeRadius - upper.shape.length / 2
    )
      return
    const a = upper.body
    const q = new Quaternion().copy(a.rotation())
    const rear = upper.shape.wheelZ.at(-1)!
    const pivot = new Vector3(0, 0, rear)
    const next = q
      .clone()
      .multiply(
        new Quaternion().setFromAxisAngle(
          new Vector3(1, 0, 0),
          Math.min(0.09, lift / (rear + upper.shape.length / 2)),
        ),
      )
    const position = pivot.clone().applyQuaternion(q).add(a.translation()).sub(pivot.applyQuaternion(next))
    a.setRotation(next, true)
    a.setTranslation(position, true)
  }

  // Compare contact heights at a short distance behind the cutting edges.
  // Wheel torque is limited by traction. It only matters when both edges are close.
  private approach(bot: Bot) {
    const { shape, body, profile } = bot
    const [[tip, sole], , , [fold, hinge], [, edge]] = shape.blade
    const q = new Quaternion().copy(body.rotation())
    const forward = new Vector3(0, 0, -1).applyQuaternion(q)
    const nose = new Vector3(0, sole, tip).applyQuaternion(q).add(body.translation())
    const slope = (hinge - edge) / (fold - tip)
    const load = shape.mass * gravity * profile.grip * surfaces[this.setup.surface].grip * 1.25
    const force = Math.min(
      load,
      (2 * relativeVoltage(bot) * profile.torque * kgfCmToNm * profile.gearing) / shape.radius,
    )
    const thrust = (bot.input[0] + bot.input[1]) * 0.5 * force
    return { forward, nose, height: nose.y + (profile.thickness-0.3)/1000 + 0.006 * (slope - forward.y), thrust }
  }

  // Rapier solves contacts sequentially. When a pair is related by a half-turn,
  // remove only the roundoff drift between the two solutions in the shared frame.
  private mirrorContact(a: Bot, b: Bot) {
    const halfTurn = new Quaternion(0, 1, 0, 0)
    const reflect = (v: Vector3) => new Vector3(-v.x, v.y, -v.z)
    const position = new Vector3()
      .copy(a.body.translation())
      .lerp(reflect(new Vector3().copy(b.body.translation())), 0.5)
    const rotation = new Quaternion()
      .copy(a.body.rotation())
      .slerp(new Quaternion().copy(b.body.rotation()).premultiply(halfTurn), 0.5)
    const velocity = new Vector3()
      .copy(a.body.linvel())
      .lerp(reflect(new Vector3().copy(b.body.linvel())), 0.5)
    const spin = new Vector3().copy(a.body.angvel()).lerp(reflect(new Vector3().copy(b.body.angvel())), 0.5)
    a.body.setTranslation(position, true)
    b.body.setTranslation(reflect(position), true)
    a.body.setRotation(rotation, true)
    b.body.setRotation(rotation.premultiply(halfTurn), true)
    a.body.setLinvel(velocity, true)
    b.body.setLinvel(reflect(velocity), true)
    a.body.setAngvel(spin, true)
    b.body.setAngvel(reflect(spin), true)
  }

  private resolveBlades(
    a: Bot,
    b: Bot,
    left: ReturnType<Simulation["approach"]>,
    right: ReturnType<Simulation["approach"]>,
  ) {
    const axis = left.forward.clone().sub(right.forward)
    axis.y = 0
    axis.normalize()
    const aligned =
      left.forward.dot(axis) > 0.999 &&
      right.forward.dot(axis) < -0.999 &&
      left.nose.distanceTo(right.nose) < Math.min(a.shape.width, b.shape.width) * 0.75
    const postA = this.approach(a),
      postB = this.approach(b)
    const overlap = postA.nose.sub(postB.nose).dot(axis)
    const difference = left.height - right.height
    const balance = (left.thrust - right.thrust) / ((a.shape.mass + b.shape.mass) * gravity)
    // Opposing level edges form a unilateral contact. Cancel only closing motion,
    // retaining centre-of-mass momentum, sideways travel and steering.
    if (
      aligned &&
      Math.abs(difference) < 0.0002 &&
      Math.abs(balance) < 0.002 &&
      overlap > -0.001 &&
      overlap < 0.025
    ) {
      const closing = new Vector3().copy(a.body.linvel()).sub(b.body.linvel()).dot(axis)
      for (const bot of [a, b]) {
        const share = (bot === a ? -b.shape.mass : a.shape.mass) / (a.shape.mass + b.shape.mass)
        bot.body.setTranslation(
          new Vector3().copy(bot.body.translation()).addScaledVector(axis, share * (overlap + 0.001)),
          true,
        )
        bot.body.setLinvel(
          new Vector3().copy(bot.body.linvel()).addScaledVector(axis, share * Math.max(0, closing)),
          true,
        )
      }
      return
    }
    // Solid, closed wedges already have full-depth collider support.
    if ((a.shape.axles === 1 || b.shape.axles === 1) && a.profile.offset === b.profile.offset && a.profile.thickness === b.profile.thickness && a.profile.bladeAngle === b.profile.bladeAngle) return
    const liftA = this.penetration(a, b),
      liftB = this.penetration(b, a)
    const gap = difference - clamp(balance) * 0.003
    if (gap > 0.00001) this.supportBlade(a, liftA)
    else if (gap < -0.00001) this.supportBlade(b, liftB)
  }

  tick(commands: readonly [Drive, Drive]) {
    const phase = this.status.phase
    if (phase === "ready" || phase === "finished") return
    if (phase === "countdown") {
      this.countdown -= stepTime
      const count = Math.ceil(this.countdown)
      if (count <= 0) this.publish({ phase: "running", countdown: 0 })
      else if (this.status.countdown !== count) this.publish({ countdown: count })
      this.bots.forEach((bot) => this.drive(bot, [0, 0]))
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
    const [a, b] = this.bots
    const second = this.think?.(this) ?? commands[1]
    this.drive(a, commands[0])
    if (b.body.isEnabled()) this.drive(b, second)
    const close = new Vector3().copy(a.body.translation()).distanceToSquared(b.body.translation()) < 0.33 ** 2
    if (close && b.body.isEnabled()) {
      const left = this.approach(a),
        right = this.approach(b)
      const mirrored =
        Math.abs(left.thrust - right.thrust) < 0.0001 &&
        a.shape.mass === b.shape.mass &&
        a.profile.offset === b.profile.offset && a.profile.thickness === b.profile.thickness && a.profile.bladeAngle === b.profile.bladeAngle &&
        a.profile.balance === b.profile.balance &&
        a.profile.compound === b.profile.compound &&
        a.profile.sag === b.profile.sag &&
        a.profile.brake === b.profile.brake &&
        a.shape.radius === b.shape.radius &&
        Math.abs(a.body.userForce().x + b.body.userForce().x) < 0.01 &&
        Math.abs(a.body.userForce().z + b.body.userForce().z) < 0.01 &&
        a.turn === b.turn &&
        a.input[0] === b.input[0] &&
        a.input[1] === b.input[1] &&
        Math.hypot(left.nose.x + right.nose.x, left.nose.z + right.nose.z, left.height - right.height) <
          0.0008 &&
        left.forward.dot(right.forward) < -0.99999 &&
        Math.hypot(a.body.linvel().x + b.body.linvel().x, a.body.linvel().z + b.body.linvel().z) < 0.002
      const separation = left.height - right.height
      const axis = left.forward.clone().sub(right.forward).setY(0).normalize()
      const gap = right.nose.clone().sub(left.nose).dot(axis)
      const closing = new Vector3().copy(a.body.linvel()).sub(b.body.linvel()).dot(axis)
      if (
        Math.abs(separation) < 0.0002 &&
        Math.abs(left.thrust - right.thrust) < 0.001 &&
        left.forward.dot(axis) > 0.999 &&
        right.forward.dot(axis) < -0.999 &&
        left.nose.distanceTo(right.nose) < Math.min(a.shape.width, b.shape.width) * 0.75 &&
        gap > 0 &&
        closing * stepTime > gap - 0.001
      ) {
        const reduction = Math.min(closing, closing - (gap - 0.001) / stepTime)
        const impulse = axis.multiplyScalar(Math.max(0, reduction) / (1 / a.shape.mass + 1 / b.shape.mass))
        b.body.applyImpulse(impulse, true)
        a.body.applyImpulse(impulse.negate(), true)
      } else if (separation > 0.0002) this.rampImpulse(a, b)
      else if (separation < -0.0002) this.rampImpulse(b, a)
      this.world.step()
      this.resolveBlades(a, b, left, right)
      if (mirrored) this.mirrorContact(a, b)
      // A matched blade pair can stop at a small clearance before Rapier makes a manifold.
      let contact = gap >= -0.005 && gap < 0.003 && left.nose.distanceTo(right.nose) < Math.min(a.shape.width,b.shape.width) * 0.65
      if (!contact)
        for (const c of a.colliders) {
          this.world.contactPairsWith(c, (other) => {
            if (other.parent()?.handle === b.body.handle) contact = true
          })
          if (contact) break
        }
      if (contact && !this.touching) {
        this.impacts++
        this.contacts.push({depth:[0,0],lift:[0,0],travel:0,x:b.body.translation().x,z:b.body.translation().z})
        if(this.contacts.length>24)this.contacts.shift()
      }
      const sample=this.contacts.at(-1)
      if(contact && sample){
        const p=b.body.translation()
        sample.travel=Math.max(sample.travel,Math.hypot(p.x-sample.x,p.z-sample.z)*1000)
        const tips=[this.approach(a).nose,this.approach(b).nose]
        for(const [i,upper] of [[0,b],[1,a]] as const){
          const nose=tips[i]
          const local=nose.clone().sub(upper.body.translation()).applyQuaternion(new Quaternion().copy(upper.body.rotation()).invert())
          const [[tip],,[joint]] = upper.shape.blade
          if(Math.abs(local.x)>upper.shape.width/2 || local.z<tip || local.z>joint || local.y>0.003) continue
          sample.depth[i]=Math.max(sample.depth[i],(local.z-tip)*1000)
          sample.lift[i]=Math.max(sample.lift[i],(tips[1-i].y-upper.shape.blade[0][1])*1000)
        }
      }
      if (contact) this.contactTime += stepTime
      this.touching = contact
    } else {
      this.touching = false
      this.world.step()
    }
    const practice = this.setup.bot === "Practice"
    if (!practice) this.remaining -= stepTime
    else if(this.practiceTime>0||commands[0].some(Boolean))this.practiceTime+=stepTime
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
      if (winner !== null && !practice) score[winner]++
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
