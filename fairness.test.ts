import { Simulation, initPhysics } from "./src/simulation"
import { defaultProfile, classes, robots, surfaces, type Surface, type WeightClass } from "./src/config"
import { Quaternion, Vector3 } from "three"
import { strict as assert } from "node:assert"
await initPhysics()
function duel(
  weight: WeightClass,
  surface: Surface,
  reverse: boolean,
  angleA: number,
  angleB: number,
  heading = 0,
  powerA = 0.7,
  powerB = 0.7,
  swap = false,
) {
  const profile = defaultProfile(weight)
  const sim = new Simulation(
    {
      profiles: [
        { ...profile, bladeAngle: angleA },
        { ...profile, bladeAngle: angleB },
      ],
      diameter: robots[weight].diameter,
      surface,
    },
    () => {},
  )
  if (swap) sim.bots.reverse() // change solver creation order relative to P1 and P2
  sim.start()
  const [a, b] = sim.bots
  for (const [i, bot] of sim.bots.entries()) {
    const side = (i === 0 ? 1 : -1) * (reverse ? -1 : 1)
    const pos = bot.body.translation()
    bot.body.setTranslation({ x: -side * Math.abs(pos.x), y: pos.y, z: 0 }, true)
    bot.body.setRotation(
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (-side * Math.PI) / 2 + (i ? heading : 0)),
      true,
    )
  }
  while (sim.status.phase === "countdown")
    sim.tick([
      [0, 0],
      [0, 0],
    ])
  let shift = 0,
    peakA = 0,
    peakB = 0
  for (let t = 0; t < 7250 && sim.status.phase === "running"; t++) {
    sim.tick([
      [powerA, powerA],
      [powerB, powerB],
    ])
    const pos = a.body.translation(),
      opp = b.body.translation()
    shift = Math.max(shift, Math.hypot(pos.x + opp.x, pos.z + opp.z))
    if (t < 100) {
      peakA = Math.max(peakA, pos.y)
      peakB = Math.max(peakB, opp.y)
    }
  }
  const { winner, time } = sim.status
  sim.dispose()
  return { winner, time, shift, peakA, peakB }
}
for (const w of classes)
  for (const surface of Object.keys(surfaces) as Surface[])
    for (const reverse of [false, true]) {
      const result = duel(w, surface, reverse, 7, 7)
      console.log(w, surface, reverse, result.winner, result.shift)
      assert.equal(result.time, 0)
      assert.equal(result.winner, null)
      assert.ok(result.shift < 0.002)
    }
for (const swap of [false, true]) {
  const even = duel("3 kg", "hpl", false, 10, 10, 0, 0.7, 0.7, swap)
  assert.equal(even.winner, null)
  assert.equal(even.time, 0)
  assert.ok(even.shift < 0.002)
  for (const heading of [0, 0.18]) {
    const duelResult = duel("1 kg", "melamine", false, 2, 14, heading, 0.7, 0.7, swap)
    console.log("unequal angle", swap, heading, duelResult)
    assert.equal(duelResult.winner, swap ? 1 : 0)
  }
  const pushed = duel("3 kg", "hpl", false, 14, 2, 0, swap ? 0 : 1, swap ? 1 : 0, swap)
  console.log("higher angle powered", swap, pushed)
  assert.equal(pushed.winner, swap ? 1 : 0)
}
