import { Simulation, initPhysics } from "./src/simulation"
import { classes, defaultProfile } from "./src/config"
import { Quaternion, Vector3 } from "three"
import { strict as assert } from "node:assert"

await initPhysics()
for (const upper of classes)
  for (const lower of classes) {
    const sim = new Simulation(
      { diameter: 150, surface: "hpl", profiles: [defaultProfile(upper), defaultProfile(lower)] },
      () => {},
    )
    const [a, b] = sim.bots
    sim.start()
    while (sim.status.phase === "countdown")
      sim.tick([
        [0, 0],
        [0, 0],
      ])
    // P1's nose starts just over P2's lip as P2 pushes in.
    const tip = new Vector3(0, 0.001, -a.shape.length / 2)
    const yaw = new Quaternion().copy(a.body.rotation())
    a.body.setRotation(yaw.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.07)), true)
    a.body.setTranslation({ x: -a.shape.length / 2 + 0.005, y: 0.0025, z: 0 }, true)
    b.body.setTranslation({ x: b.shape.length / 2, y: 0, z: 0 }, true)
    a.body.setLinvel({ x: 0.55, y: 0, z: 0 }, true)
    b.body.setLinvel({ x: -0.8, y: 0, z: 0 }, true)
    let peak = 0
    for (let n = 0; n < 42; n++) {
      sim.tick([
        [0.7, 0.7],
        [1, 1],
      ])
      const nose = tip
        .clone()
        .applyQuaternion(new Quaternion().copy(a.body.rotation()))
        .add(a.body.translation())
      peak = Math.max(peak, nose.y)
    }
    assert.ok(peak > 0.01 && peak < 0.2, upper + " over " + lower + " peak " + peak)
    console.log(upper, lower, Math.round(peak * 1000))
    sim.dispose()
  }

// Full-speed collision from the normal spawn, without pre-tilting either blade.
for (const [p1, p2] of [
  [1, 0.8],
  [0.8, 1],
  [1, 1],
]) {
  const heavy = defaultProfile("3 kg")
  const sim = new Simulation({ diameter: 150, surface: "melamine", profiles: [heavy, heavy] }, () => {})
  sim.start()
  while (sim.status.phase === "countdown")
    sim.tick([
      [0, 0],
      [0, 0],
    ])
  let peak = 0
  for (let i = 0; i < 85; i++) {
    sim.tick([
      [p1, p1],
      [p2, p2],
    ])
    const [a, b] = sim.bots.map(({ body }) =>
      new Vector3(0, 0.0012, -0.09)
        .applyQuaternion(new Quaternion().copy(body.rotation()))
        .add(body.translation()),
    )
    if (p1 === p2) assert.ok(a.x - b.x < 0.002, "level blades must stop at contact")
    else {
      const rise = (b.y - a.y) * Math.sign(p1 - p2)
      peak = Math.max(peak, rise)
      if (a.x - b.x > 0.04) assert.ok(rise > 0.007, "blade crossed through the ramp")
    }
  }
  console.log("3 kg head-on", p1, p2, peak)
  if (p1 !== p2) assert.ok(peak > 0.025 && peak < 0.12)
  sim.dispose()
}
