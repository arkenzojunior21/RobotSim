import {linkSummary} from './quality'
import { Recorder } from "./record"
import { MatchAudio } from "./matchAudio"
import type { Binding } from "./bindings"
import { createScene } from "./scene"
import { keyboardDrive, keyboardLayouts, padAxes, padDrive, type Drive } from "./input"
import { initPhysics, Simulation, stepTime, type Setup, type MatchStatus } from "./simulation"
import type { Mode } from "./config"
import type { Room } from "./online"
import { Quaternion, Vector3 } from "three"

import { calibrate, graphics, steering } from "./preferences"
export interface Controller extends ReturnType<typeof steering> {
  kick?: number
  binding: Binding
  mode: Mode
  deadzone: number
  invert: boolean
  pad: number | null
  keyboardOnly?: boolean
}
export const getPads = () =>
  Array.from(navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p?.connected)

export function mount(
  host: HTMLDivElement,
  setup: Setup,
  controllers: { current: Controller[] } | null,
  touch: Drive[],
  publish: (s: MatchStatus) => void,
  ready: (s: Simulation) => void,
  fail: () => void,
  room?: Room,
) {
  const record = new Recorder()
  const participants=setup.bot==="Practice"&&setup.free?1:2
  record.profiles = setup.profiles.slice(0,participants)
  let startContact=0
  let startHits = 0,
    meters = 0,
    peak = 0
  const scene = createScene(host, setup)
  const sound = controllers ? new MatchAudio() : null
  let paused = false
  const keys = new Set<string>()
  const onKey = (event: KeyboardEvent) => {
    if (
      !keyboardLayouts
        .slice(0, 2)
        .flat()
        .some((key) => key === event.code)
    )
      return
    if (event.type === "keyup") keys.delete(event.code)
    else if (!paused && (sim?.status.phase === "running" || sim?.status.phase === "countdown")) {
      event.preventDefault()
      keys.add(event.code)
    }
  }
  const blur = () => keys.clear()
  if (controllers) {
    window.addEventListener("keydown", onKey)
    window.addEventListener("keyup", onKey)
    window.addEventListener("blur", blur)
  }
  let sim: Simulation | undefined
  let closed = false
  let overhead = false
  let roaming = false
  let last = performance.now(),
    elapsed = 0,
    frame = 0
  let dirty = true
  const position = new Vector3()
  const rotation = new Quaternion()
  const refresh = () => {
    dirty = true
  }
  window.addEventListener("rs-redraw", refresh)
  scene.controls.addEventListener("change", refresh)
  const resize = new ResizeObserver(refresh)
  resize.observe(host)
  initPhysics()
    .then(() => {
      if (closed) return
      sim = new Simulation(setup, (state) => {
        refresh()
        publish(state)
      })
      ready(sim)
      room?.ready()
      refresh()
    })
    .catch(fail)
  let rendered = 0
  const { fps } = graphics()
  function animate(now: number) {
    frame = requestAnimationFrame(animate)
    const delta = Math.min(0.1, (now - last) / 1000)
    last = now
    if (!sim) return
    room?.activate(sim)
    const demoEnded = !controllers && sim.status.phase === "round"
    if (room && !room.host && room.receive(sim, publish)) dirty = true
    if (
      !paused &&
      !demoEnded &&
      (room || (sim.status.phase !== "ready" && sim.status.phase !== "finished"))
    ) {
      const pads = controllers ? getPads() : []
      if (controllers && setup.bot === "Practice") {
        const meter = host.parentElement?.querySelector(".practice-drive")
        if (meter) {
          const c = controllers.current[0]
          const pad = pads.find((p) => p.index === c.pad)
          let label = ""
          if (pad && !touch[0]?.some(Boolean) && (c.mode === "Analog" || c.mode === "Custom")) {
            const [gas, steer] = padAxes(pad, c.deadzone, c.invert, c.binding)
            const percent = (n: number) => Math.round(Math.abs(n) * 100) + "%"
            label =
              (gas < 0 ? "Mundur " : "Gas ") +
              percent(gas) +
              " · " +
              (steer < 0 ? "Kiri " : steer > 0 ? "Kanan " : "Belok ") +
              percent(steer)
          }
          if (meter.textContent !== label) meter.textContent = label
        }
      }
      const read = (i: number): Drive => {
        if (!controllers || touch[i]?.some(Boolean)) return touch[i]
        const profile = setup.profiles[room?.side??i]
        const power = profile.power / 100
        const c = controllers.current[i]
        if (c.pad !== null) {
          const pad = pads.find((p) => p.index === c.pad)
          return pad ? padDrive(pad, c.mode, power, c.deadzone, c.invert, c.binding) : [0, 0]
        }
        const keyboard = keyboardDrive(keys, i, power)
        const soloKeyboard = room || setup.bot || controllers.current[1 - i].pad !== null
        return soloKeyboard && !keyboard.some(Boolean) ? keyboardDrive(keys, 1 - i, power) : keyboard
      }
      const drive = (i: number) => calibrate(read(i), controllers?.current[i])
      const input = [drive(0), room ? room.remote() : drive(1)] as const
      if (
        (!room || (room.host && !room.recovering)) &&
        sim.status.phase !== "ready" &&
        sim.status.phase !== "finished"
      ) {
        elapsed += delta
        while (elapsed >= stepTime) {
          sim.tick(room?.side?[input[1],input[0]]:input)
          elapsed -= stepTime
        }
        dirty = true
      }
      room?.update(now, sim, input[0])
    }
    if (controllers) {
      const { phase, score, winner, rounds } = sim.status
      const side = room?.side??0
      if (phase === "ready") record.active = false
      if (phase === "countdown" && !record.active) {
        record.reset()
        startContact=sim.contactTime
        if (!rounds) {
          meters = peak = 0
          startHits = sim.impacts
        }
      }
      if(record.active && sim.contactTime>startContact)record.mark("Kontak pertama")
      if (phase === "running" && !paused && !room?.recovering) {
        record.sample(
          delta,
          sim.bots.slice(0,participants).map((b) => b.body.translation()),
          side,
          setup.diameter / 100,
          setup.diameter / 100,
          () =>
            sim!.bots.slice(0,participants).map((b) => {
              const p = b.body.translation(),
                q = b.body.rotation()
              return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, ...b.wheelAngles]
            }),
        )
      }
      if ((phase === "round" || phase === "finished") && record.active) {
        meters += record.distance
        peak = Math.max(peak, record.peak)
        if (score.includes(2)) {
          if(peak>record.peak)record.peakFrame=-1
          record.distance = meters
          record.peak = peak
        }
        record.finish(
          {
            game: "Sumo",matchId:room?sim.status.matchId:undefined,link:linkSummary(room?.stats.read()),
            side,
            score,
            winner: winner ?? -1,
            mode: room ? "Online" : (setup.bot ?? "Lokal"),
            contact: sim!.contactTime,
            hits: sim.impacts - startHits,
            kicks: 0,
          },
          score.includes(2),
        )
      }
    }
    // Smooth the guest display between snapshots without changing authoritative physics.
    const smooth = room && !room.host && sim.status.phase === "running"
    sound?.update(
      sim.status.phase === "round" && sim.status.reason === "Waktu habis" ? "timeout" : sim.status.phase,
      sim.status.countdown,
      paused,
      sim.bots.map((b) => ({...b.body.translation(),wheels:[...b.wheelAngles],load:b.load})),
      sim.impacts,
    )
    if (!paused) scene.free.tick(delta)
    if (!dirty && !smooth) return
    if(document.hidden||(!room&&document.querySelector("dialog[open]")&&rendered>0))return
    const alpha = smooth ? 1 - Math.exp(-Math.max(now-rendered, 0) / (18+Math.min(30,room.stats.read(now).jitter))) : 1
    if (now - rendered < 1000 / fps - 1) return
    rendered = now
    dirty = false
    const lead = smooth ? room.lead(now) : 0
    sim.bots.forEach((bot, i) => {
      const model = scene.models[i]
      position.copy(bot.body.translation())
      if (lead && room) {
        position.x += lead * room.velocity[i][0]
        position.z += lead * room.velocity[i][1]
      }
      model.group.position.lerp(position, alpha)
      model.group.quaternion.slerp(rotation.copy(bot.body.rotation()), alpha)
      model.wheels.forEach((wheels, side) =>
        wheels.forEach((wheel) => (wheel.rotation.x += (-bot.wheelAngles[side] - wheel.rotation.x) * alpha)),
      )
    })
    scene.signals(sim)
    scene.draw(overhead, roaming)
  }
  frame = requestAnimationFrame(animate)
  return {
    record,
    pause(value: boolean) {
      paused = value
      keys.clear()
      refresh()
    },
    view(top: boolean, locked: boolean, free = false) {
      overhead = top
      roaming = free
      scene.controls.enabled = !top && !locked && !free
      scene.free.enable(free && !locked)
      refresh()
    },
    adjust(scale: number, angle: number) {
      if (roaming) scene.free.adjust(scale, angle)
      else scene.adjust(scale, angle)
      refresh()
    },
    home() {
      scene.free.reset()
      scene.restoreCamera()
      refresh()
    },
    dispose() {
      closed = true
      cancelAnimationFrame(frame)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("keyup", onKey)
      window.removeEventListener("blur", blur)
      window.removeEventListener("rs-redraw", refresh)
      resize.disconnect()
      sound?.dispose()
      scene.dispose()
      sim?.dispose()
    },
  }
}
