import { strict as assert } from "node:assert"
import { Quaternion, Vector3 } from "three"
import { classes, defaultProfile, surfaces, type Surface } from "./src/config"
import { Simulation, initPhysics, stepTime } from "./src/simulation"
await initPhysics()

for (const weight of classes) {
  const p = defaultProfile(weight)
  for (const surface of Object.keys(surfaces) as Surface[]) {
    const sim = new Simulation({ profiles: [p, p], diameter: 150, surface }, () => {})
    const [a, b] = sim.bots
    const distances = []
    for (const angle of [0, Math.PI / 4, Math.PI / 2]) {
      sim.start()
      a.body.setTranslation({ x: -a.shape.length * 1.4 - 0.01, y: 0.002, z: 0 }, true)
      b.body.setTranslation({ x: 0, y: 0.002, z: 0 }, true)
      b.body.setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle), true)
      while (sim.status.phase === "countdown")
        sim.tick([
          [0, 0],
          [0, 0],
        ])
      // Approach at low throttle, then back off as soon as the opponent moves.
      let peak = 0
      for (let i = 0; i < 120 && peak < 0.06; i++) {
        sim.tick([
          [0.32, 0.32],
          [0, 0],
        ])
        const v = b.body.linvel()
        peak = Math.hypot(v.x, v.z)
      }
      assert.ok(peak >= 0.06, "expected a real impact")
      const hit = b.body.translation()
      let travel = 0
      for (let j = 0; j < 1 / stepTime; j++) {
        sim.tick([j < 24 ? [-0.6, -0.6] : [0, 0], [0, 0]])
        const pos = b.body.translation()
        travel = Math.max(travel, Math.hypot(pos.x - hit.x, pos.z - hit.z))
      }
      assert.ok(travel < 0.016, weight + " " + surface + " at " + angle + " rad drifted " + travel + " m")
      const v = b.body.linvel()
      assert.ok(Math.hypot(v.x, v.z) < 0.01, "neutral robot should have settled")
      distances.push(Math.round(travel * 1000))
      sim.reset()
    }
    console.log(weight, surface, "bump travel (mm) at 0°, 45°, 90°", distances)
    sim.dispose()
  }
}
