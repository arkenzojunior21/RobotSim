import { touchDrive, mix, validDrive } from "./src/input"
import assert from "node:assert/strict"
import { Recorder } from "./src/record"
import { pair } from "./src/Cup"
import { calibrate } from "./src/preferences"
import { defaultProfile, withBladeAngle } from "./src/config"
import { validMotor } from "./src/online"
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

for (const side of [-1, 1]) {
  const diagonal = touchDrive(Math.SQRT1_2, side * Math.SQRT1_2, 0.8, false)
  assert.deepEqual(diagonal, touchDrive(1, side, 0.8, true))
  assert.equal(diagonal[0], 0.8)
  assert.deepEqual(touchDrive(0, side, 0.8, true), mix(0, side, 0.8))
  assert.deepEqual(touchDrive(side, 0, 0.8, true), mix(side, 0, 0.8))
  assert.ok(validDrive(touchDrive(1, side, 1, true)))
}
