import { Simulation, initPhysics } from "./src/simulation"
import { defaultProfile, type WeightClass } from "./src/config"
import { Quaternion } from "three"
import { strict as assert } from "node:assert"

await initPhysics()
function push(weight: WeightClass, side: boolean, opposing: boolean) {
  const p = defaultProfile(weight)
  const sim = new Simulation({ profiles: [p, p], diameter: 150, surface: "hpl" }, () => {})
  sim.start()
  const [a, b] = sim.bots
  a.body.setTranslation({ x: -a.shape.length - 0.01, y: 0.002, z: 0 }, true)
  b.body.setTranslation({ x: 0, y: 0.002, z: 0 }, true)
  if (side) b.body.setRotation(new Quaternion(), true)
  while (sim.status.phase === "countdown")
    sim.tick([
      [0, 0],
      [0, 0],
    ])
  const drive = p.power / 100
  let distance = 0
  for (let j = 0; j < 72; j++) {
    sim.tick([[drive, drive], opposing ? [drive, side ? -drive : drive] : [0, 0]])
    distance = b.body.translation().x
  }
  sim.dispose()
  return Math.round(distance * 1000)
}
for (const weight of ["500 g", "1 kg", "3 kg"] as const) {
  const side = push(weight, true, false),
    neutral = push(weight, false, false),
    opposed = push(weight, false, true)
  const turning = push(weight, true, true)
  console.log(weight, { side, neutral, opposed, turning })
  assert.ok(side > turning + 75, "powered turning should resist a side push more than neutral")
  assert.ok(side > 250, "unpowered sideways push must move over 25 cm in 600 ms")
  assert.ok(neutral > 250 && Math.abs(opposed) < 35, "equal counter-thrust must hold ground")
}
