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
  const hard = level === "Hard"
  const side = round % 2 === 0 ? 1 : -1
  return (sim: Simulation): Drive => {
    if (ticks++ % cadence[level]) return last
    const [player, bot] = sim.bots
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
    if (distance < radius - size * 0.95) retreat = false
    if (
      Math.hypot(future.x, future.z) > radius - size * (hard ? 0.54 : 0.34) &&
      (!close || distance > radius - size * 0.4)
    )
      retreat = true
    if (retreat) {
      target.set(0, 0, 0)
      if (front.dot(pos) > distance * 0.4) return (last = [-power, -power])
    } else if (!close) {
      if (hard) target.addScaledVector(player.body.linvel(), Math.min(0.16, gap * 0.38))
      // Brief direct approach, then aim just off the opponent's shoulder.
      const cycle = time % 2.4
      const flank = hard
        ? cycle > 0.06 && cycle < 0.63
        : level === "Medium" && (round + Math.floor(time / 2.4)) % 2 === 1 && cycle < 0.38
      if (flank && gap > size * 1.35) {
        const offset = new Vector3(1, 0, 0).applyQuaternion(player.body.rotation())
        target.addScaledVector(offset, side * size * (hard ? 1.48 : 0.8))
        target.clampLength(0, radius - size * 0.7)
      }
    }
    const aim = target.sub(pos)
    aim.y = 0
    const angle = Math.atan2(aim.dot(right), aim.dot(front))
    const correction = angle + bot.body.angvel().y * (hard ? 0.085 : 0.05)
    const turn = clamp(correction * 0.65, -0.56, 0.56)
    const forward = Math.max(0, 1 - Math.abs(angle) * 0.78)
    const boost = !retreat && Math.abs(angle) < 0.24 && (close || hard)
    const scale = (boost ? 1 : power) / Math.max(1, forward + Math.abs(turn))
    return (last = [(forward + turn) * scale, (forward - turn) * scale])
  }
}
