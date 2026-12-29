import assert from "node:assert/strict"
import { Track, events } from "./src/track"
import { Recorder } from "./src/record"
import { pair } from "./src/Cup"
import { calibrate } from "./src/preferences"
import { defaultProfile, withBladeAngle } from "./src/config"
import { validMotor } from "./src/online"
for (const mode of events) {
  const g = new Track(mode)
  g.status = "Jalan"
  g.auto = mode === "Line Follower" || mode === "Maze Solver" || mode === "Slalom"
  if (mode === "Slalom") g.auto = false
  for (let i = 0; g.status === "Jalan" && i < 7201; i++) {
    let gas = 1,
      turn = 0
    if (mode === "Reaksi") gas = +(g.elapsed > g.light + 0.2)
    if (mode === "Kiper") gas = -Math.sign(g.vy) * 0.08
    if (mode === "Slalom") {
      const [x, y] = g.targets[g.next],
        a = Math.atan2(y - g.robot.y, x - g.robot.x) - g.angle
      turn = Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 1.7))
      gas = Math.max(0, Math.cos(a)) ** 3
    }
    g.step(gas, turn, mode === "Penalti", 1 / 120)
  }
  console.log(mode, g.status, g.score, g.robot)
  assert.equal(g.status, "Selesai")
}
const early = new Track("Reaksi")
early.status = "Jalan"
early.step(1, 0, false, 0.01)
assert.equal(early.status, "Terlalu cepat")
const c = { mode: "Analog" as const, deadzone: 0.12, invert: false, arc: 100, pivot: 100, fine: false }
assert.deepEqual(calibrate([0.8, 0.8, 0.8], c), [0.8, 0.8, 0.8])
assert.deepEqual(calibrate([0.8, 0.8, 0.8], { ...c, arc: 50 }), [0.8, 0.8, 0.4])
assert.deepEqual(pair({ sport: "Sumo", players: [], winners: [1, 3], since: 0 }), [1, 3])
const legacy: any = defaultProfile("1 kg")
delete legacy.battery
delete legacy.balance
assert.ok(validMotor(withBladeAngle(legacy)))
assert.ok(!validMotor({ ...withBladeAngle(legacy), battery: 500 }))
const tape = new Recorder()
for (let i = 0; i < 1200; i++) tape.sample(0.05, [{ x: i * 0.01, z: 0 }], 0, 2, 2)
assert.equal(tape.frames.length, 200)
assert.ok(Math.abs(tape.distance - 11.99) < 1e-6)
