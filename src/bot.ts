import { Vector3 } from "three"
import { clamp, type Drive } from "./input"
import type { Simulation } from "./simulation"

export const levels = ["Easy", "Medium", "Hard"] as const
export type Level = (typeof levels)[number]
const cadence = { Easy: 36, Medium: 15, Hard: 6 }

// Only returns left/right throttle. The simulation handles traction, torque and contact.
export function opponent(level: Level, round: number) {
  let ticks = 0
  let last: Drive = [0, 0]
  let retreat = false
  let attackStart: number | undefined
  let hesitateUntil = 0
  let nextPause = 0
  const easy = level === "Easy"
  const hard = level === "Hard"
  let side = round % 2 === 0 ? 1 : -1
  const temperament = Math.random()
  let blocked = 0
  let reverseUntil = 0
  let flankUntil = 0
  let previousGap = Infinity
  let habit = 0
  let readAt = 0
  let mistake = 0
  return (sim: Simulation): Drive => {
    if (ticks++ % cadence[level]) return last
    const [player, bot] = sim.bots
    const behind = sim.status.score[0] > sim.status.score[1]
    const lighter = bot.shape.mass < player.shape.mass
    const style =
      !sim.setup.strategy || sim.setup.strategy === "Adaptif"
        ? easy
          ? "Adaptif"
          : lighter
            ? "Serang sisi"
            : behind
              ? round % 2
                ? "Balas serang"
                : "Serang sisi"
              : sim.status.time < 12
                ? "Agresif"
                : "Adaptif"
        : sim.setup.strategy
    const pos = new Vector3().copy(bot.body.translation())
    const target = new Vector3().copy(player.body.translation())
    const front = new Vector3(0, 0, -1).applyQuaternion(bot.body.rotation())
    const right = new Vector3(-front.z, 0, front.x)
    const size = bot.shape.length
    const radius = sim.setup.diameter / 200
    const distance = Math.hypot(pos.x, pos.z)
    const gap = Math.hypot(target.x - pos.x, target.z - pos.z)
    const time = (ticks - 1) * sim.world.timestep
    const power = bot.profile.power / 100
    const close = gap < size * 1.22
    const future = pos.clone().addScaledVector(bot.body.linvel(), hard ? 0.12 : 0.04)
    if (retreat && distance < radius - size * 0.95) {
      retreat = false
      // Settle after reversing before turning back into play.
      hesitateUntil = time + 0.25
      nextPause = time + 1
      reverseUntil = 0
    }
    if (
      Math.hypot(future.x, future.z) > radius - size * (hard ? 0.54 : 0.34) &&
      (!close || distance > radius - size * 0.4)
    )
      retreat = true
    // Watch the opponent before committing. Recover from an exposed edge immediately.
    if (!retreat && attackStart === undefined) {
      const velocity = player.body.linvel()
      const moving = Math.hypot(velocity.x, velocity.z) > 0.08
      const wait = easy ? (moving ? 0.85 : 1.65) : hard ? (moving ? 0.1 : 0.35) : moving ? 0.35 : 0.8
      const delay =
        style === "Agresif"
          ? 0.08
          : style === "Bertahan"
            ? 2
            : style === "Balas serang"
              ? moving
                ? 0.22
                : 2.6
              : wait
      if (time < delay + temperament * (easy ? 0.75 : 0.32)) return (last = [0, 0])
      attackStart = time
      nextPause = time + (easy ? 0.56 : 1.15) + temperament * 0.32
      if (temperament < 0.5) side *= -1
      if (style === "Serang sisi" || hard || (!easy && temperament > 0.5))
        flankUntil = time + (hard ? 0.63 : 0.38)
    }
    const pursuit = time - (attackStart ?? time)
    const closing = previousGap - gap
    previousGap = gap
    const velocity = player.body.linvel()
    // Smooth observed lateral movement instead of reading the human controller.
    const lateral = velocity.x * right.x + velocity.z * right.z
    habit = habit * 0.8 + clamp(lateral) * 0.2
    if (time >= readAt) {
      mistake =
        Math.sin(time * 4.3 + temperament * 6) *
        (easy ? 0.18 : hard ? 0.014 : 0.06) *
        Math.min(1, Math.hypot(velocity.x, velocity.z) * 3)
      readAt = time + 0.5 + temperament
      if (!easy && !close && Math.abs(habit) > 0.13 && style !== "Agresif") {
        side = -Math.sign(habit)
        flankUntil = time + 0.32
      }
    }
    const stalled = close && Math.hypot(velocity.x, velocity.z) < 0.06
    blocked = stalled ? blocked + cadence[level] * sim.world.timestep : 0
    if (!retreat) {
      if (blocked > (hard ? 0.45 : easy ? 1.2 : 0.8) && distance < radius - size * 1.25) {
        // Break a stalemate, switch shoulders and try another angle.
        side *= -1
        reverseUntil = time + (easy ? 0.26 : 0.16)
        flankUntil = reverseUntil + 0.52
        blocked = 0
        hesitateUntil = 0
      }
      if (time < reverseUntil) return (last = [-power * 0.54, -power * 0.54])
      if (time >= nextPause) {
        const pause = easy ? 0.4 : hard ? 0.08 : 0.18
        if (easy || (!close && closing < size * 0.2)) hesitateUntil = time + pause * (1 + Math.random())
        nextPause = time + pause + (easy ? 0.75 : 1.1) + Math.random() * 0.8
        if (!close && !easy && gap > size * 1.7) {
          const crossing = velocity.x * right.x + velocity.z * right.z
          side = Math.abs(crossing) > 0.08 ? -Math.sign(crossing) : -side
          flankUntil = time + 0.4 + Math.random() * 0.25
        }
      }
      if (time < hesitateUntil && (easy || !close)) return (last = [0, 0])
    }
    if (retreat) {
      target.set(0, 0, 0)
      if (front.dot(pos) > distance * 0.4) return (last = [-power, -power])
    } else if (!close) {
      if (hard) target.addScaledVector(player.body.linvel(), Math.min(0.16, gap * 0.38))
      // Brief direct approach, then aim just off the opponent's shoulder.
      if (style === "Bertahan" && gap > size * 2 && closing > 0 && distance < radius * 0.6)
        return (last = [0, 0])
      if (style === "Balas serang" && gap > size * 1.7) target.addScaledVector(velocity, 0.2)
      if (
        style !== "Agresif" &&
        (time < flankUntil || (style === "Serang sisi" && pursuit < 1)) &&
        pursuit > 0.06 &&
        gap > size * 1.35
      ) {
        const offset = new Vector3(1, 0, 0).applyQuaternion(player.body.rotation())
        target.addScaledVector(offset, side * size * (hard ? 1.62 : 0.8))
        target.clampLength(0, radius - size * 0.7)
      }
    }
    const aim = target.sub(pos)
    aim.y = 0
    const angle = Math.atan2(aim.dot(right), aim.dot(front))
    const correction = angle + (close || retreat ? 0 : mistake) + bot.body.angvel().y * (hard ? 0.085 : 0.05)
    const turn = clamp(correction * 0.65, -0.56, 0.56)
    const forward = Math.max(0, 1 - Math.abs(angle) * 0.78)
    const boost = !easy && !retreat && Math.abs(angle) < 0.24 && (close || hard)
    const throttle = retreat ? power : easy ? power * (close ? 0.62 : 0.48) : boost ? 1 : power
    const scale = throttle / Math.max(1, forward + Math.abs(turn))
    return (last = [(forward + turn) * scale, (forward - turn) * scale])
  }
}
