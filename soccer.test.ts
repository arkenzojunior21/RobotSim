import { soccerKick, forMode } from "./src/bindings"
import { strict as assert } from "node:assert"
import { initPhysics } from "./src/simulation"
import { SoccerGame, goalAt, dt, rest, pitch } from "./src/soccer"
import { keyboardDrive, padDrive, mix, touchDrive } from "./src/input"
import { localFrame, validSoccerFrame } from "./src/soccerRoom"
import { pack, unpack } from "peerjs-js-binarypack"
await initPhysics()
const g = new SoccerGame()
// Test the actual encoding used by the guest, including older hosts with no match ID.
for (const count of [2, 4]) {
  const lobby = new SoccerGame()
  const slot = count === 4 ? 2 : 1
  lobby.configure(count, 1 | (1 << slot))
  const packet = () => unpack(pack({ ...localFrame(lobby), slot }))
  const ready = packet()
  assert.ok(validSoccerFrame(ready))
  assert.ok(!Object.hasOwn(ready, "matchId"))
  assert.ok(validSoccerFrame({ ...ready, matchId: null }))
  assert.ok(!validSoccerFrame({ ...ready, matchId: "bad-id" }))
  lobby.start()
  const playing = packet()
  assert.ok(validSoccerFrame(playing))
  assert.equal(playing.matchId, lobby.matchId)
  lobby.dispose()
}
const neutral = [rest, rest, rest, rest]
const { x, z, radius: r, mouth } = pitch
function start() {
  g.start()
  for (let n = 0; n < 360; n++) g.tick(neutral)
  assert.equal(g.phase, "live")
}
function ball(x: number, z: number, vx = 0, vz = 0) {
  g.ball.setTranslation({ x, y: 0, z }, true)
  g.ball.setLinvel({ x: vx, y: 0, z: vz }, true)
}
for (const side of [-1, 1]) {
  assert.equal(goalAt(side * (x + r), 0), -1)
  assert.equal(goalAt(side * (x + r + 0.001), mouth - r), side > 0 ? 0 : 1)
  assert.equal(goalAt(side * (x + r + 0.001), mouth - r + 0.001), -1)
  start()
  ball(side * 1.39, mouth - 0.01, side * 2)
  for (let n = 0; n < 25; n++) g.tick(neutral)
  assert.deepEqual(g.score, [0, 0])
  assert.ok(g.ball.translation().x * side < 1.5)
  start()
  const robot = g.robots[side > 0 ? 0 : 1]
  robot.setTranslation({ x: side * 1.1, y: 0, z: 0 }, true)
  robot.setRotation({ x: 0, y: side > 0 ? 0 : 1, z: 0, w: side > 0 ? 1 : 0 }, true)
  const commands = neutral.map((cmd, i) => ({ ...cmd, kick: g.robots[i] === robot }))
  const kicks = g.kicks
  ball(side * 0.999, 0)
  g.tick(commands)
  assert.ok(Math.abs(g.ball.linvel().x) < 0.01)
  ball(side * 1.42, 0)
  g.tick(neutral)
  g.tick(commands)
  assert.ok(Math.abs(g.ball.linvel().x) < 0.01)
  assert.equal(g.kicks, kicks)
  ball(side * 1.202, 0)
  g.tick(neutral)
  g.tick(commands)
  assert.ok(g.ball.linvel().x * side > 2)
  for (let n = 0; n < 28; n++) g.tick(neutral)
  assert.equal(g.phase, "goal")
  assert.equal(g.kicks, kicks + 1)
  assert.equal(g.score[side > 0 ? 0 : 1], 1)
  const time = g.time
  for (let n = 0; n < 195; n++) g.tick(neutral)
  assert.equal(g.phase, "countdown")
  assert.equal(g.time, time)
  assert.equal(g.ball.translation().x, 0)
  for (const [i, body] of g.robots.entries()) {
    assert.ok(Math.abs(body.translation().x - (i % 2 ? 1.35 : -1.35)) < 0.001)
    assert.ok(Math.abs(body.translation().z - (i < 2 ? 0.725 : -0.725)) < 0.001)
  }
  g.time = dt * 2
  for (let n = 0; n < 370; n++) g.tick(neutral)
  assert.equal(g.phase, "finished")
  assert.equal(g.winner, side > 0 ? 0 : 1)
}
start()
ball(0, z - 0.08, 0, 2)
for (let n = 0; n < 10; n++) g.tick(neutral)
assert.ok(g.ball.linvel().z < 0)
ball(x - r - 0.004, z - r - 0.004)
for (let n = 0; n < 730; n++) g.tick(neutral)
assert.equal(g.phase, "restart")
assert.equal(g.ball.translation().x, 0)
assert.ok(g.robots.every((body) => Math.abs(body.translation().x) < 0.3))
const before = g.time
for (let n = 0; n < 40; n++) g.tick(neutral)
assert.ok(g.time < before)
start()
for (const [i, body] of g.robots.slice(0, 2).entries()) {
  body.setTranslation({ x: i ? 0.098 : -0.098, y: 0, z: 0 }, true)
  body.setRotation({ x: 0, y: i ? 1 : 0, z: 0, w: i ? 0 : 1 }, true)
}
for (let n = 0; n < 620; n++)
  g.tick([{ drive: [0.8, 0.8], kick: false }, { drive: [0.8, 0.8], kick: false }, rest, rest])
assert.equal(g.phase, "restart")
start()
const keys = keyboardDrive(new Set(["KeyS"]), 0, 0.8)
const pad = padDrive({ axes: [0, 1, 0], buttons: [] } as unknown as Gamepad, "Analog", 0.8, 0.1, false)
for (let n = 0; n < 30; n++) g.tick([{ drive: keys, kick: false }, { drive: pad, kick: false }, rest, rest])
assert.ok(g.robots[0].translation().x > -1.2 && g.robots[1].translation().x < 1.2)
g.paused = true
const paused = g.time
g.tick(neutral)
assert.equal(g.time, paused)
g.start()
assert.deepEqual(g.score, [0, 0])
assert.equal(g.paused, false)
g.dispose()
const solo = new SoccerGame()
solo.start()
for (let n = 0; n < 42000 && solo.phase !== "finished"; n++) solo.tick([rest])
assert.equal(solo.phase, "finished")
assert.ok(solo.impacts > 0 && solo.kicks > 0)
assert.ok(solo.score[0] + solo.score[1] > 0)
console.log(
  "Soccer 2v2: kickoff, kick, goal line, posts, wall, contests, restart, controls, final",
  solo.score,
)
solo.dispose()

const duel = new SoccerGame()
duel.configure(2, 3)
duel.start()
for (let i = 0; i < 600; i++) duel.tick([rest])
assert.equal(duel.robots[2].isEnabled(), false)
assert.equal(duel.robots[3].isEnabled(), false)
assert.ok(duel.robots[1].translation().x < 1)
duel.ball.setTranslation({ x: 1.54, y: 0, z: 0 }, true)
duel.tick([rest, rest])
assert.equal(duel.score[0], 1)
duel.configure(4, 15)
duel.start()
for (let i = 0; i < 395; i++) duel.tick(duel.robots.map(() => ({ drive: [-1, -1], kick: false })))
assert.ok(duel.robots.every((b) => b.isEnabled() && Math.abs(b.translation().x) < 1.24))
assert.deepEqual(keyboardDrive(new Set(["KeyI"]), 2, 1), [1, 1])
assert.deepEqual(keyboardDrive(new Set(["KeyG"]), 3, 1), [-1, -1])
duel.dispose()
console.log("Soccer 1v1, bot, goals, reactivation and four human controls passed")

function soccerTurn(gas: number, steer: number, power: number, touch = false) {
  const game = new SoccerGame()
  game.start()
  game.ball.setTranslation({ x: 1, y: 0, z: 0 }, true)
  const robot = game.robots[0]
  robot.setTranslation({ x: 0, y: 0, z: 0 }, true)
  for (let i = 0; i < 388; i++) game.tick([{ drive: mix(gas, 0, power), kick: false }, rest, rest, rest])
  const start = robot.translation()
  let angle = 0
  for (let i = 0; i < 24; i++) {
    game.tick([{ drive: touch ? touchDrive(gas, steer, power, 0.12) : mix(gas, steer, power), kick: false }, rest, rest, rest])
    angle -= robot.angvel().y * dt * steer
  }
  const end = robot.translation()
  if (gas === 1) assert.ok(start.x - end.x > 0.18 && (start.z - end.z) * steer > 0.05)
  game.dispose()
  return angle
}
for (const power of [0.83, 1])
  for (const steer of [-1, 1]) {
    const pivot = soccerTurn(0, steer, power)
    assert.ok(pivot > 0.9)
    assert.equal(soccerTurn(1, steer, power, true), soccerTurn(1, steer, power))
    for (const gas of [-1, 1]) assert.ok(Math.abs(soccerTurn(gas, steer, power) - pivot) < 0.01)
  }

const kickSetup = {mode:"Analog" as const, binding:forMode("Analog")}
assert.equal(soccerKick(kickSetup),2)
assert.equal(soccerKick({...kickSetup,kick:3}),3)
assert.equal(soccerKick({...kickSetup,kick:kickSetup.binding.boost}),2)
assert.notEqual(soccerKick({...kickSetup,binding:{...kickSetup.binding,slow:2}}),2)
