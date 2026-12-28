import { Simulation, initPhysics, stepTime } from "./src/simulation"
import { classes, defaultProfile, type Surface } from "./src/config"
import { strict as assert } from "node:assert"
import { Vector3, Quaternion } from "three"

await initPhysics()
for (const weight of classes)
  for (const surface of ["hpl", "acrylic", "melamine"] as Surface[]) {
    const p = defaultProfile(weight)
    function measure(turn: boolean) {
      const sim = new Simulation({ profiles: [p, p], diameter: 150, surface }, () => {})
      sim.start()
      const [a, b] = sim.bots
      b.body.setTranslation({ x: 0, y: 0.002, z: 0.55 }, true)
      while (sim.status.phase === "countdown")
        sim.tick([
          [0, 0],
          [0, 0],
        ])
      for (let j = 0; j < 36; j++)
        sim.tick([
          [0.8, 0.8],
          [0, 0],
        ])
      assert.ok(a.body.linvel().x > 0.55, "reach driving speed before release")
      const start = a.body.translation()
      let slip = 0
      for (let j = 0; j < 60; j++) {
        sim.tick([turn ? [0.8, -0.8] : [0, 0], [0, 0]])
        const across = new Vector3(1, 0, 0).applyQuaternion(new Quaternion().copy(a.body.rotation()))
        const axle = new Vector3(0, 0, a.shape.wheelZ[0])
          .applyQuaternion(new Quaternion().copy(a.body.rotation()))
          .add(a.body.translation())
        slip += Math.abs(across.dot(a.body.velocityAtPoint(axle))) * stepTime
      }
      const end = a.body.translation()
      const result = turn ? slip : Math.hypot(end.x - start.x, end.z - start.z)
      sim.dispose()
      return Math.round(result * 1000)
    }
    const coast = measure(false),
      slide = measure(true)
    console.log(weight, surface, { coast, slide })
    assert.ok(coast > 10 && coast < 80, "release should stop smoothly within 8 cm")
    assert.ok(slide < (weight === "3 kg" ? 69 : 40), "excessive lateral travel at the axle")
  }
