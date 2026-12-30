import { display } from "./preferences"
type Sound = "beep" | "whistle" | "motor" | "hit" | "kick" | "cheer"
const key = "robotsim-muted"
const change = "robotsim-audio"
export function muted() {
  try {
    return localStorage.getItem(key) === "1"
  } catch {
    return false
  }
}
export function setMuted(value: boolean) {
  try {
    localStorage.setItem(key, value ? "1" : "0")
  } catch {
    /* Storage is optional. */
  }
  window.dispatchEvent(new CustomEvent(change, { detail: value }))
}

type Position = { x: number; z: number; wheels?: number[]; omega?: number; load?: number }
export class MatchAudio {
  private context?: AudioContext
  private output?: GainNode
  private room?: GainNode
  private engine?: AudioBufferSourceNode
  private power?: GainNode
  private clips = new Map<Sound, AudioBuffer>()
  private abort = new AbortController()
  private off = muted()
  private settings = display()
  private paused = false
  private last = ""
  private impacts = 0
  private kicks = 0
  private nextHit = 0
  private previous: Position[] = []
  private lastMotion = 0
  private speed = 0
  constructor() {
    const options = { signal: this.abort.signal }
    for (const name of ["pointerdown", "keydown", "touchend", "click"])
      window.addEventListener(name, this.unlock, options)
    window.addEventListener(
      change,
      (e) => {
        this.off = (e as CustomEvent<boolean>).detail
        if (!this.off) this.unlock()
        this.volume()
      },
      options,
    )
    window.addEventListener(
      "rs-screen",
      () => {
        this.settings = display()
      },
      options,
    )
    document.addEventListener("visibilitychange", () => this.volume(), options)
  }
  private unlock = () => {
    if (this.off || !window.AudioContext) return
    if (!this.context) {
      const ctx = (this.context = new AudioContext())
      const out = (this.output = ctx.createGain())
      out.connect(ctx.destination)
      // Quiet first reflections from opposite sides of the hall on transient cues.
      const room = (this.room = ctx.createGain())
      for (const [seconds, level, pan] of [
        [0.042, 0.126, -0.6],
        [0.071, 0.085, 0.7],
        [0.113, 0.044, 0],
      ]) {
        const delay = ctx.createDelay(),
          reflection = ctx.createGain()
        delay.delayTime.value = seconds
        reflection.gain.value = level
        room.connect(delay)
        delay.connect(reflection)
        if (ctx.createStereoPanner) {
          const side = ctx.createStereoPanner()
          side.pan.value = pan
          reflection.connect(side)
          side.connect(out)
        } else reflection.connect(out)
      }
      this.volume()
      for (const name of ["beep", "whistle", "hit", "kick", "motor", "cheer"] as const) {
        fetch(import.meta.env.BASE_URL + "sfx/" + name + ".mp3", { signal: this.abort.signal })
          .then((r) => r.arrayBuffer())
          .then((bytes) => ctx.decodeAudioData(bytes))
          .then((buffer) => {
            if (this.abort.signal.aborted) return
            this.clips.set(name, buffer)
            if (name === "beep" && this.last === "countdown3") this.play("beep", 0.42)
          })
          .catch(() => {
            /* Audio must not interrupt a match. */
          })
      }
    }
    if (this.context.state === "suspended") void this.context.resume().catch(() => {})
  }
  private volume() {
    const ctx = this.context
    if (!ctx || !this.output) return
    this.output.gain.setTargetAtTime(
      this.off || this.paused || document.hidden ? 0 : 0.72,
      ctx.currentTime,
      0.015,
    )
  }
  private play(name: Sound, level: number, rate = 1, pan = 0) {
    const ctx = this.context,
      buffer = this.clips.get(name)
    if (
      !buffer ||
      !ctx ||
      !this.output ||
      ctx.state !== "running" ||
      this.off ||
      this.paused ||
      document.hidden
    )
      return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    gain.gain.value = (level * (name === "cheer" ? this.settings.crowd : this.settings.fx)) / 100
    source.buffer = buffer
    source.playbackRate.value = rate
    source.connect(gain)
    if (this.room && name !== "cheer") gain.connect(this.room)
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner()
      p.pan.value = pan
      gain.connect(p)
      p.connect(this.output)
    } else gain.connect(this.output)
    source.start()
  }
  private motion(positions: Position[], active: boolean) {
    const now = performance.now()
    if (!active) {
      this.engine?.stop()
      this.engine = undefined
      this.power = undefined
      this.previous = []
      this.speed = 0
      return
    }
    if (positions.length === this.previous.length && now > this.lastMotion) {
      let speed = 0
      positions.forEach(({ x, z }, i) => {
        const p = this.previous[i]
        const dt = (now - this.lastMotion) / 1000
        const a = positions[i]
        // Use wheel angular speed so a pivot is audible even when the centre is stationary.
        const omega =
          a.wheels && p.wheels
            ? Math.max(Math.abs(a.wheels[0] - p.wheels[0]), Math.abs(a.wheels[1] - p.wheels[1])) / dt
            : a.omega
        speed = Math.max(speed, omega === undefined ? Math.hypot(x - p.x, z - p.z) / dt : omega / 52.36)
      })
      this.speed = Math.max(Math.min(1, speed), this.speed * Math.exp((this.lastMotion - now) / 105))
    }
    this.previous = positions
    this.lastMotion = now
    const ctx = this.context,
      buffer = this.clips.get("motor")
    if (!ctx || !buffer || !this.output) return
    if (!this.engine) {
      const source = (this.engine = ctx.createBufferSource()),
        power = (this.power = ctx.createGain())
      source.buffer = buffer
      source.loop = true
      power.gain.value = 0
      source.connect(power)
      power.connect(this.output)
      source.start()
    }
    const load = positions.reduce((max, p) => Math.max(max, Math.min(1, p.load ?? 0)), 0)
    this.engine.playbackRate.setTargetAtTime(0.48 + 0.51 * this.speed - 0.06 * load, ctx.currentTime, 0.065)
    this.power?.gain.setTargetAtTime(
      ((0.04 + 0.25 * this.speed + 0.075 * load) * this.settings.motor) / 100,
      ctx.currentTime,
      0.07,
    )
  }
  update(
    phase: string,
    count: number,
    paused: boolean,
    positions: Position[],
    impacts: number,
    kicks = 0,
    pan = 0,
  ) {
    if (paused !== this.paused) {
      this.paused = paused
      this.volume()
    }
    const live = phase === "running" || phase === "live"
    const state = phase + (phase === "countdown" || phase === "restart" ? count : "")
    if (state !== this.last) {
      if (phase === "countdown" || phase === "restart") this.play("beep", 0.42)
      if (live) this.play("whistle", 0.36, 1.32)
      if (phase === "goal" || phase === "round") {
        this.play("cheer", 0.8)
        if (phase === "round") this.play("hit", 0.72, 0.64)
      }
      if (phase === "finished" || phase === "timeout") this.play("whistle", 0.43, 0.94)
      this.last = state
    }
    if (live && this.impacts !== impacts && performance.now() > this.nextHit) {
      this.play("hit", 0.75, 0.95 + (impacts % 4) * 0.06, pan)
      if (this.settings.vibrate && !document.hidden && !paused) navigator.vibrate?.(25)
      this.nextHit = performance.now() + 145
    }
    if (live && this.kicks !== kicks) this.play("kick", 0.85, 1, pan)
    this.impacts = impacts
    this.kicks = kicks
    this.motion(positions, live && !paused)
  }
  dispose() {
    this.abort.abort()
    this.engine?.stop()
    this.clips.clear()
    void this.context?.close().catch(() => {})
  }
}
