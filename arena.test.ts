import { touchDrive, padDrive } from "./src/input"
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
assert.equal(tape.frames.length, 1200)
assert.ok(Math.abs(tape.distance - 11.99) < 1e-6)

// Both input devices must send identical commands at the same stick position.
for (const deadzone of [0.05, 0.12, 0.3])
  for (const power of [0.28, 0.8, 0.83, 1])
    for (const gas of [-1, -0.5, 0, 0.1, 0.5, Math.SQRT1_2, 1])
      for (const turn of [-1, -0.85, -0.5, 0, 0.1, 0.5, Math.SQRT1_2, 0.95, 1]) {
        const pad = { axes: [0, -gas, turn, 0], buttons: [] } as unknown as Gamepad
        assert.deepEqual(
          touchDrive(gas, turn, power, deadzone),
          padDrive(pad, "Analog", power, deadzone, false),
        )
      }

import { LinkStats, leadSeconds } from "./src/quality"
const link = new LinkStats()
for (let i = 0; i < 4; i++) {
  link.sent(i * 1000)
  link.reply(i * 1000, i * 1000 + 40 + i)
}
assert.equal(link.read(3100).jitter, 1)
assert.equal(link.read(3100).level, "good")
link.sent(4000)
assert.equal(link.read(6100).level, "weak")
assert.equal(leadSeconds(150, 130), 0)
assert.equal(leadSeconds(30, 90), 0.045)

import { soccerModel } from "./src/soccerModel"
import { Box3, Vector3 } from "three"
for (const compact of [false, true]) {
  const model = soccerModel(1, compact)
  assert.equal(model.wheels.length, compact ? 4 : 2)
  const bounds = new Box3().setFromObject(model.root, true)
  const size = bounds.getSize(new Vector3())
  assert.ok(Math.max(size.x, size.y, size.z) <= 0.2)
  assert.ok(Math.abs(bounds.min.y) < 0.003)
}

import { sprint, curve } from "./src/engineering"
for (const weight of ["500 g", "1 kg", "3 kg"] as const) {
  const p = defaultProfile(weight)
  const chart = curve(p, "melamine")
  assert.equal(chart.at(-1)!.force, 0)
  assert.ok(chart[0].force > 0)
  const r = await sprint(p, "melamine")
  assert.ok(r.points.length > 12 && r.stop !== null && Number.isFinite(r.center.z))
}

import { reconcile } from "./src/merge"
const source = defaultProfile("3 kg")
const first = reconcile([source], [], {}, () => "copy")
assert.equal(first.uploads.length, 1)
const remote = { ...source, rpm: 620 },
  local = { ...source, rpm: 800 }
assert.equal(reconcile([source], [remote], first.base, () => "copy").merged[0].rpm, 620)
const conflict = reconcile([local], [remote], first.base, () => "copy")
assert.equal(conflict.merged.length, 2)
assert.equal(conflict.uploads[0].id, "copy")
assert.equal(reconcile(conflict.merged, conflict.merged, conflict.base, () => "dup").uploads.length, 0)

import { robotModel } from "./src/robot"
import { layout } from "./src/simulation"
import { modelName } from "./src/config"
const base = defaultProfile("3 kg")
assert.equal(modelName(base), "RS Baja")
assert.ok(!validMotor({ ...base, shell: "constructor" as any }))
assert.ok(!validMotor({ ...legacy, shell: "nila" }))
for (const shell of ["saga", "arang", "nila"] as const) {
  for (const bladeAngle of [2, 7, 14]) {
    const p = { ...base, shell, bladeAngle }
    assert.ok(validMotor(p))
    const model = robotModel(p, 1)
    assert.deepEqual(
      model.wheels.map((side) => side.length),
      [2, 2],
    )
    const bounds = new Box3().setFromObject(model.group, true)
    assert.ok(bounds.min.y >= -1e-6 && bounds.max.x <= 0.0901 && bounds.max.z <= 0.0901)
    const points: Vector3[] = []
    model.group.traverse((o) => {
      if ("geometry" in o) {
        const pos = (o as import("three").Mesh).geometry.attributes.position
        for (let i = 0; i < pos.count; i++)
          points.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld))
      }
    })
    for (const [z, y] of layout(p).blade.slice(2))
      assert.ok(
        points.some((v) => Math.abs(v.z - z) < 1e-6 && Math.abs(v.y - y) < 1e-6),
        shell,
      )
  }
}

import { shareCard } from "./src/Social"
import { careerBackup } from "./src/career"
import { linkSummary } from "./src/quality"
const bracket = {
  sport: "Sumo",
  players: ["Satu", "Dua", "Tiga", "Empat"],
  results: [
    [2, 1],
    [2, 0],
    [0, 2],
  ],
}
const linkOf = (b: unknown) => "#cup=" + encodeURIComponent(JSON.stringify(b))
assert.deepEqual(shareCard("cup", linkOf(bracket)), bracket)
assert.equal(shareCard("cup", linkOf({ ...bracket, results: [[0, 0]] })), undefined)
assert.equal(shareCard("pilot", "#pilot=broken"), undefined)
assert.equal(linkSummary(undefined), undefined)
assert.deepEqual(careerBackup([]), [])
for (const key of ["brake", "sag", "stallAmps", "compound"] as const) {
  assert.ok(!validMotor({ ...base, [key]: -7 }))
}
