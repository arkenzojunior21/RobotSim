import assert from "node:assert/strict"
import { fixture } from "./hullFixture.mjs"
import { decodeHull } from "./src/custom"
import { Simulation, initPhysics } from "./src/simulation"
import { defaultProfile, withBladeAngle } from "./src/config"
const data = Uint8Array.from(fixture())
const model = decodeHull(data.buffer)
assert.equal(model.boundingBox!.min.x, 2)
assert.equal(model.getAttribute("position").count, 12)
model.dispose()
assert.throws(() => decodeHull(data.buffer.slice(0, -1)))
data[data.length - 1] = 99
assert.throws(() => decodeHull(data.buffer))
await initPhysics()
const base = defaultProfile("3 kg")
assert.deepEqual(withBladeAngle({ ...base, offset: undefined, thickness: undefined } as any), base)
for (const free of [true, false]) {
  const sim = new Simulation(
    {
      profiles: [
        { ...base, offset: 8, bladeAngle: 2, thickness: 0.2 },
        { ...base, bladeAngle: 14, thickness: 0.8 },
      ],
      surface: "melamine",
      diameter: 150,
      bot: "Practice",
      free,
      startPose: free ? [15, -15, 20, 0] : undefined,
    },
    () => {},
  )
  sim.start()
  assert.equal(sim.bots[1].body.isEnabled(), !free)
  assert.ok(Math.abs(sim.bots[0].shape.blade[0][0] + 0.098) < 1e-6)
  if (free) assert.ok(sim.bots[0].body.translation().z > 0)
  for (let i = 0; i < 800; i++)
    sim.tick([
      [0.7, 0.7],
      [0, 0],
    ])
  if (!free) assert.ok(sim.contacts.some((c) => c.depth[0] > 1 && c.lift[0] > 1 && c.lift[0] > c.lift[1]))
  assert.equal(sim.contacts.length === 0, free)
  assert.deepEqual(sim.status.score, [0, 0])
  sim.dispose()
}

for (const reverse of [false, true]) {
  const a = { ...base, offset: 6, thickness: 0.2, bladeAngle: 2 },
    b = { ...base, offset: -2, thickness: 0.8, bladeAngle: 14 }
  const sim = new Simulation(
    { profiles: reverse ? [b, a] : [a, b], surface: "melamine", diameter: 150 },
    () => {},
  )
  sim.start()
  for (let i = 0; i < 520; i++)
    sim.tick([
      [0.7, 0.7],
      [0.7, 0.7],
    ])
  assert.ok(sim.contacts.some((c) => c.lift[Number(reverse)] > 1 && c.depth[Number(reverse)] > 1))
  sim.dispose()
}
console.log("GLB, migration, practice, mirrored blade telemetry passed")
