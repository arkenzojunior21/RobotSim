import { type MotorProfile, type Surface, robots, surfaces, defaultProfile } from "./config"
import { Simulation, initPhysics, stepTime } from "./simulation"

// Approximate linear DC motor curve, with torque quoted at the gearbox output.
export function curve(p: MotorProfile, surface: Surface) {
  const voltage = p.battery / 100,
    torque = p.torque * voltage * p.gearing,
    rpm = (p.rpm * voltage) / p.gearing
  const cap = (1 + p.compound * 0.085) * robots[p.weight].mass * 9.81 * p.grip * surfaces[surface].grip * 1.25
  return Array.from({ length: 41 }, (_, n) => {
    const t = torque * (1 - n / 40)
    return { rpm: (rpm * n) / 40, torque: t, force: Math.min(cap, (2 * t * 0.0980665) / (p.wheel / 2000)) }
  })
}
export async function sprint(p: MotorProfile, surface: Surface) {
  await initPhysics()
  const sim = new Simulation(
    { surface, diameter: 150, profiles: [p, defaultProfile(p.weight)], bot: "Practice" },
    () => {},
  )
  try {
    sim.start()
    while (sim.status.phase === "countdown")
      sim.tick([
        [0, 0],
        [0, 0],
      ])
    const [robot, other] = sim.bots
    const body = robot.body
    const center = body.localCom()
    body.setTranslation({ x: -0.52, y: body.translation().y, z: 0 }, true)
    other.body.setTranslation({ x: 0.1, y: other.body.translation().y, z: 0.43 }, true)
    const points: { time: number; speed: number; accel: number; distance: number }[] = []
    let amps = 0,
      peakSpeed = 0
    let prev = 0,
      brake = 0,
      stopped = false
    for (let n = 0; n < 180 && sim.status.phase === "running"; n++) {
      if (n === 36) brake = body.translation().x
      const drive = n < 36 ? p.power / 100 : 0
      sim.tick([
        [drive, drive],
        [0, 0],
      ])
      amps = Math.max(amps, robot.load * p.stallAmps * 2)
      const v = body.linvel()
      peakSpeed = Math.max(peakSpeed, Math.hypot(v.x, v.z))
      if (n % 3 !== 2) continue
      const speed = Math.hypot(v.x, v.z)
      points.push({
        time: (n + 1) * stepTime,
        speed,
        accel: (speed - prev) / (stepTime * 3),
        distance: body.translation().x + 0.52,
      })
      prev = speed
      if (n >= 41 && speed < 0.015) {
        stopped = true
        break
      }
    }
    return {
      points,
      amps,
      peakSpeed,
      temp: robot.temperature,
      drop: (p.sag * amps) / (2 * p.stallAmps),
      stop: stopped ? Math.max(0, body.translation().x - brake) : null,
      center: { z: center.z, y: center.y },
    }
  } finally {
    sim.dispose()
  }
}
