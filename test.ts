import { touchDrive } from "./src/input"
import { bladeOutline } from "./src/blade"
import { strict as assert } from "node:assert"
import { Simulation, initPhysics, stepTime } from "./src/simulation"
import {
  classes,
  defaultProfile,
  robots,
  diameters,
  surfaces,
  type Surface,
  type WeightClass,
} from "./src/config"
import { Quaternion, Vector3 } from "three"
import { padDrive, keyboardDrive, mix, validDrive } from "./src/input"
for (const weight of classes)
  for (const degrees of [2, 7, 14]) {
    const [toe, base, shoulder, fold, edge] = bladeOutline(weight, degrees)
    assert.equal(toe[1], base[1])
    assert.ok(shoulder[1] > fold[1] && fold[1] > edge[1])
    assert.ok(Math.abs((Math.atan2(fold[1] - edge[1], fold[0] - edge[0]) * 180) / Math.PI - degrees) < 1e-8)
  }
await initPhysics()
const idle = [0, 0] as const
const training = defaultProfile("1 kg")
const practice = new Simulation(
  { profiles: [training, training], diameter: 120, surface: "hpl", bot: "Practice" },
  () => {},
)
practice.start()
const target = practice.bots[1].body
const startX = target.translation().x
for (let t = 0; t < 7900; t++) practice.tick([idle, [1, 1]])
assert.equal(practice.status.phase, "running")
assert.ok(Math.abs(target.translation().x - startX) < 0.002)
for (let t = 0; t < 600 && practice.status.phase === "running"; t++) practice.tick([[1, 1], idle])
assert.equal(practice.status.winner, 0)
assert.deepEqual(practice.status.score, [0, 0])
practice.start(true)
assert.equal(practice.status.rounds, 0)
assert.ok(Math.abs(target.translation().x - startX) < 0.002)
practice.dispose()
for (const weight of classes) {
  const p = defaultProfile(weight)
  const sim = new Simulation(
    { profiles: [p, p], diameter: robots[weight].diameter, surface: robots[weight].surface },
    () => {},
  )
  for (let i = 1; i <= 2; i++) {
    sim.start()
    for (let t = 0; t < 1200 && sim.status.phase !== "round"; t++) sim.tick([[1, 1], idle])
    // A tilted robot can hit the lower floor while its origin is still above the ring.
    let landed = false
    for (const part of sim.bots[1].colliders)
      sim.world.contactPair(part, sim.ground, (manifold) => {
        for (let n = 0; n < manifold.numContacts(); n++) landed ||= manifold.contactDist(n) <= 0.001
      })
    assert.ok(
      landed &&
        Math.hypot(sim.bots[1].body.translation().x, sim.bots[1].body.translation().z) >
          sim.setup.diameter / 200 - robots[weight].length / 2,
    )
    assert.equal(sim.status.score[0], i)
  }
  for (let t = 0; t < 150; t++) sim.tick([idle, idle])
  assert.equal(sim.status.phase, "finished")
  sim.dispose()
}
const p = defaultProfile("500 g")
for (const diameter of diameters)
  for (const surface of Object.keys(surfaces) as Surface[]) {
    const sim = new Simulation({ profiles: [p, p], diameter, surface }, () => {})
    sim.start()
    for (let frame = 0; frame < 800 && sim.status.phase !== "round"; frame++) sim.tick([[-1, -1], idle])
    assert.equal(sim.status.winner, 1)
    sim.reset()
    assert.deepEqual(sim.status.score, [0, 0])
    sim.dispose()
  }
const timeout = new Simulation({ profiles: [p, p], diameter: 77, surface: "hpl" }, () => {})
timeout.start()
for (let frame = 0; frame < 7600; frame++) timeout.tick([idle, idle])
assert.equal(timeout.status.reason, "Waktu habis")
timeout.dispose()
const pad = {
  axes: [1, -1, 0],
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: [12, 0, 7].includes(i) })),
} as Gamepad
assert.deepEqual(padDrive(pad, "Motor individual", 0.7, 0.1, false), [0.7, -0.7])
assert.deepEqual(padDrive(pad, "Analog", 0.7, 0.1, false), [0.7, 0.7])
const analog = (y: number, x: number, power = 0.8) =>
  padDrive({ ...pad, axes: [0, y, x] }, "Analog", power, 0.12, false)
for (const bad of [[0, 0, 2], [0, 1, 1], [0, 0, NaN], [1, 1, 0, 1], null]) assert.ok(!validDrive(bad))
for (const y of [-1, -0.4, 0.4, 1])
  for (const x of [-1, 1]) {
    const combined = analog(y, x)
    assert.ok(validDrive(combined))
    assert.deepEqual(combined.slice(0, 2), analog(y, 0))
    assert.equal(combined[2], analog(0, x)[0])
    assert.ok(Math.abs(analog(y, x / 2)[2]!) < Math.abs(combined[2]!))
  }
assert.deepEqual(analog(-0.96, 0.96), analog(-1, 1))
// Measure a brief steering input after accelerating. Holding full steering
// for 600 ms can complete an entire circle on the smallest robot.
function turnResponse(
  weight: WeightClass,
  gas: number,
  turn: number,
  power: number,
  moving = true,
  priorGas = gas,
  touch = false,
) {
  const profile = defaultProfile(weight)
  const sim = new Simulation({ profiles: [profile, profile], diameter: 150, surface: "melamine" }, () => {})
  sim.start()
  while (sim.status.phase === "countdown") sim.tick([idle, idle])
  const body = sim.bots[0].body
  sim.bots[1].body.setTranslation({ x: 0.5, y: 0, z: -0.45 }, true)
  body.setTranslation({ x: 0, y: body.translation().y, z: 0 }, true)
  for (let i = 0; moving && i < 28; i++) sim.tick([analog(-priorGas, 0, power), idle])
  const start = body.translation()
  let angle = 0
  for (let i = 0; i < 24; i++) {
    sim.tick([touch ? touchDrive(gas, turn, power, true) : analog(-gas, turn, power), idle])
    angle -= body.angvel().y * stepTime * Math.sign(turn)
  }
  const end = body.translation()
  if (gas > 0)
    assert.ok(
      end.x - start.x > (moving ? 0.04 : 0.03) && (end.z - start.z) * Math.sign(turn) > 0.03 * Math.abs(turn),
      weight + " must move diagonally",
    )
  sim.dispose()
  return angle
}
for (const weight of classes)
  for (const power of [0.8, 1])
    for (const turn of [-1, 1]) {
      const pivot = turnResponse(weight, 0, turn, power)
      const arc = turnResponse(weight, 1, turn, power)
      if (power === 0.8) {
        const mobile = turnResponse(weight, 1, turn, power, true, 1, true)
        console.log("HP", weight, mobile / arc)
        assert.ok(mobile > arc && mobile < arc * 1.3)
      }
      console.log(
        weight,
        power,
        turn,
        "degrees in 200 ms, moving / pivot",
        Math.round((arc * 180) / Math.PI),
        Math.round((pivot * 180) / Math.PI),
      )
      const launch = turnResponse(weight, 1, turn, power, false)
      const release = turnResponse(weight, 0, turn, power, true, 1)
      console.log(
        weight,
        power,
        "launch / release",
        Math.round((launch * 180) / Math.PI),
        Math.round((release * 180) / Math.PI),
      )
      // A driving turn should remain decisive but visibly wider than a pivot.
      const reverse = turnResponse(weight, -1, turn, power)
      assert.ok(launch > 0.6 * release && launch < 0.9 * release)
      for (const angle of [arc, reverse]) {
        assert.ok(angle > 0.6 * pivot && angle < 0.9 * pivot && angle > 0.65)
      }
      assert.ok(turnResponse(weight, 1, turn * 0.5, power) < arc * 0.8)
    }
// Compare distance along the arc, not displacement along the initial heading.
function travel(weight: WeightClass, steer: number, contact: boolean, gas = 1, power = 0.8) {
  const p = defaultProfile(weight)
  const sim = new Simulation({ profiles: [p, p], diameter: 150, surface: "melamine" }, () => {})
  sim.start()
  const [a, b] = sim.bots
  if (contact) {
    a.body.setTranslation({ x: -a.shape.length * 1.18, y: 0.002, z: 0 }, true)
    b.body.setTranslation({ x: 0, y: 0.002, z: 0 }, true)
    b.body.setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (110 * Math.PI) / 180), true)
  }
  while (sim.status.phase === "countdown") sim.tick([idle, idle])
  const command = analog(-gas, steer, power)
  let distance = 0
  for (let i = 0; i < 48; i++) {
    sim.tick([command, idle])
    const { x, z } = a.body.linvel()
    distance += Math.hypot(x, z) * stepTime
  }
  if (contact) assert.ok(b.body.translation().x > 0.08, "idle opponent should move")
  sim.dispose()
  return distance
}
for (const weight of classes) {
  for (const power of [0.8, 1]) {
    const combined = analog(-1, 1, power)
    assert.deepEqual(keyboardDrive(new Set(["KeyW", "KeyD"]), 0, power), combined)
    assert.deepEqual(mix(1, 1, power), combined)
    for (const gas of [0.3, 0.65, 1]) {
      const ratio =
        travel(weight, 0.12 + 0.12 * gas, false, gas, power) / travel(weight, 0, false, gas, power)
      console.log("Steering", weight, power, gas, ratio)
      assert.ok(ratio > 0.85 && ratio < 1.15)
    }
  }
  // Use a shallow correction to keep pushing. At full lock the blade turns away.
  for (const contact of [false, true]) {
    const ratio = travel(weight, contact ? 0.24 : 1, contact) / travel(weight, 0, contact)
    console.log(weight, contact ? "angled push" : "free turn", ratio)
    assert.ok(ratio > (contact ? 0.9 : 0.95) && ratio < 1.06)
  }
}
assert.deepEqual(padDrive({ ...pad, axes: [0, -1, 0.09] }, "Analog", 0.7, 0.12, false), [0.7, 0.7])
assert.deepEqual(padDrive(pad, "Tombol", 0.7, 0.1, false), [0.7, 0.7])
assert.deepEqual(padDrive(pad, "Custom", 0.7, 0.1, false), keyboardDrive(new Set(["KeyW", "KeyD"]), 0, 0.7))
assert.deepEqual(keyboardDrive(new Set(["ArrowUp", "ShiftRight"]), 1, 0.7), [1, 1])
console.log("Passed: 3 classes, 9 arenas, scoring, timeout and controls")
import { levels } from "./src/bot"
import { mock } from "node:test"
// Replay the same sequence of reaction delays for each robot class.
let seed = 0
const reactions = mock.method(Math, "random", () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 2 ** 32
})
for (const bot of levels)
  for (const weight of classes) {
    seed = 42
    const motor = defaultProfile(weight)
    const sim = new Simulation(
      { profiles: [motor, motor], diameter: robots[weight].diameter, surface: "hpl", bot },
      () => {},
    )
    assert.equal(sim.bots[0].shape.wheelZ.length, weight === "3 kg" ? 2 : 1)
    sim.start()
    let drift = 0
    for (let t = 0; t < 1800 && sim.status.phase !== "round"; t++) {
      sim.tick([idle, idle])
      if (bot === "Easy" && t === 500) assert.deepEqual(sim.bots[1].input, [0, 0])
      drift = Math.max(drift, Math.abs(sim.bots[1].body.translation().z))
    }
    assert.equal(sim.status.winner, 1, bot + " " + weight)
    if (bot === "Hard") assert.ok(drift > motor.wheel / 1000)
    sim.start()
    for (let i = 0; i < 359; i++) sim.tick([idle, idle])
    const body = sim.bots[1].body
    const edge = sim.setup.diameter / 200 - robots[weight].length * 0.32
    body.setTranslation({ x: -edge, y: 0, z: 0 }, true)
    for (let i = 0; i < 65; i++) sim.tick([idle, idle])
    assert.ok(
      body.translation().x > -edge + 0.025,
      bot + weight + JSON.stringify(body.translation()) + " should reverse away from the edge",
    )
    sim.dispose()
  }

reactions.mock.restore()

function sprint(surface: Surface, rpm: number, frames: number) {
  const sim = new Simulation({ profiles: [{ ...p, rpm }, p], diameter: 150, surface }, () => {})
  sim.start()
  while (sim.status.phase === "countdown") sim.tick([idle, idle])
  for (let frame = 0; frame < frames; frame++) sim.tick([[-1, -1], idle])
  const speed = -sim.bots[0].body.linvel().x
  sim.dispose()
  return speed
}
assert.ok(sprint("hpl", 1500, 8) > sprint("acrylic", 1500, 8))
assert.ok(sprint("hpl", 500, 48) > sprint("hpl", 200, 48))
console.log("Passed: bot pursuit and recovery, surface traction and custom RPM")

import { Quaternion, Vector3 } from "three"
for (const surface of Object.keys(surfaces) as Surface[]) {
  const heavy = defaultProfile("3 kg")
  const sim = new Simulation({ profiles: [heavy, heavy], diameter: 150, surface }, () => {})
  sim.start()
  while (sim.status.phase === "countdown") sim.tick([idle, idle])
  const bot = sim.bots[0]
  assert.equal(bot.shape.wheelZ.length, 2)
  let peak = 0
  for (let i = 0; i < 48; i++) {
    sim.tick([[1, 1], idle])
    const blade = new Vector3(0, 0.0015, -0.09)
      .applyQuaternion(new Quaternion().copy(bot.body.rotation()))
      .add(bot.body.translation())
    peak = Math.max(peak, blade.y)
  }
  console.log(surface, "peak blade height in mm", peak * 1000)
  assert.ok(peak < 0.003)
  sim.dispose()
}
import { bind, forMode } from "./src/bindings"
for (const mode of ["Analog", "Motor individual", "Tombol", "Custom"] as const) {
  const gamepad = {
    axes: [1, 0, 1],
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: [4, 12, 0, 15].includes(i) })),
  } as Gamepad
  assert.deepEqual(padDrive(gamepad, mode, 0.7, 0.1, false), [0.21, -0.21])
  const map = bind(mode, forMode(mode), "boost", 4)
  assert.equal(map.slow, 5)
  assert.deepEqual(padDrive(gamepad, mode, 0.7, 0.1, false, map), [1, -1])
}
