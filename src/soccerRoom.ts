import { newCode } from "./online"
import { isMatchId, validBoard, KickBuffer, LinkStats, leadSeconds, parkSeat } from "./quality"
import { validDrive } from "./input"
import type { Peer, DataConnection } from "peerjs"
import { Audience, prefixes } from "./watch"
import { heading, rest, type Command, type SoccerGame } from "./soccer"

const prefix = prefixes.Soccer
function frame(g: SoccerGame, slot: number) {
  return {
    slot,
    // BinaryPack serializes explicit undefined as null. Omit the ID until kickoff.
    ...(g.matchId ? { matchId: g.matchId } : {}),
    onTarget: [...g.onTarget],
    metrics: [...g.possession, ...g.shots, ...g.saves],
    chassis: g.chassis.reduce((mask, v, i) => mask | (Number(v) << i), 0),
    count: g.count,
    kicks: g.kicks,
    impacts: g.impacts,
    humans: g.humans,
    phase: g.phase,
    paused: g.paused,
    score: g.score,
    time: g.time,
    timer: g.timer,
    scorer: g.scorer,
    poses: [g.ball, ...g.robots].map((b) => {
      const p = b.translation(),
        v = b.linvel()
      return [p.x, p.z, heading(b), v.x, v.z, b.angvel().y]
    }),
  }
}
type Frame = ReturnType<typeof frame>
export function validSoccerFrame(f: Frame, local = false) {
  return (
    f &&
    (f.matchId == null || isMatchId(f.matchId)) &&
    (f.chassis === undefined || (Number.isInteger(f.chassis) && f.chassis >= 0 && f.chassis < 16)) &&
    (f.metrics === undefined ||
      (Array.isArray(f.metrics) &&
        f.metrics.length === 6 &&
        f.metrics.every((n) => Number.isFinite(n) && n >= 0 && n < 1e5))) &&
    (f.onTarget === undefined ||
      (Array.isArray(f.onTarget) &&
        f.onTarget.length === 2 &&
        f.onTarget.every((n, i) => Number.isInteger(n) && n >= 0 && n <= (f.metrics?.[2 + i] ?? 0)))) &&
    [2, 4].includes(f.count) &&
    [f.kicks ?? 0, f.impacts ?? 0].every(Number.isSafeInteger) &&
    Number.isInteger(f.slot) &&
    (local ? f.slot === 0 : f.slot > 0) &&
    f.slot < f.count &&
    Number.isInteger(f.humans) &&
    (!local || (f.humans & 1) === 1) &&
    (f.humans & (1 << f.slot)) !== 0 &&
    f.humans > 0 &&
    f.humans < 1 << f.count &&
    validBoard("Soccer", f.score, f.time, f.phase) &&
    typeof f.paused === "boolean" &&
    [f.time, f.timer, f.scorer].every(Number.isFinite) &&
    [-1, 0, 1].includes(f.scorer) &&
    f.timer >= -0.1 &&
    f.timer <= 3 &&
    Array.isArray(f.poses) &&
    f.poses.length === 5 &&
    f.poses.every(
      (a) => Array.isArray(a) && a.length === 6 && a.every((n) => Number.isFinite(n) && Math.abs(n) < 1000),
    )
  )
}
function apply(g: SoccerGame, f: Frame) {
  g.configure(f.count, f.humans)
  g.impacts = f.impacts ?? 0
  g.kicks = f.kicks ?? 0
  g.onTarget = f.onTarget?.slice() ?? [0, 0]
  if (f.metrics) {
    g.possession = f.metrics.slice(0, 2)
    g.shots = f.metrics.slice(2, 4)
    g.saves = f.metrics.slice(4)
  }
  g.matchId = f.matchId ?? undefined
  g.localSlot = f.slot
  g.chassis.forEach((_, i) => (g.chassis[i] = !!(f.chassis & (1 << i))))
  g.phase = f.phase
  g.paused = f.paused
  g.time = f.time
  g.timer = f.timer
  g.score = f.score
  g.scorer = f.scorer
  ;[g.ball, ...g.robots].forEach((b, i) => {
    const [x, z, a, vx, vz, w] = f.poses[i]
    b.setTranslation({ x, y: 0, z }, true)
    b.setRotation({ x: 0, y: -Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }, true)
    b.setLinvel({ x: vx, y: 0, z: vz }, true)
    b.setAngvel({ x: 0, y: w, z: 0 }, true)
  })
}
export function localFrame(g: SoccerGame) {
  return frame(g, 0)
}
export function resumeLocal(g: SoccerGame, f: Frame) {
  if (!validSoccerFrame(f, true) || f.time <= 0 || f.time > 180 || f.phase === "finished" || f.phase === "ready")
    return false
  apply(g, f)
  g.paused = true
  return true
}
// Only the host simulates physics. Each connection owns one input, never a pose or score.
export class SoccerRoom {
  private audience = new Audience()
  private previous = ""
  private kicksPending = new KickBuffer()
  private sentPing = 0
  private probes = new Map<number, LinkStats>()
  get stats() {
    return [...this.probes.values()].map((p) => p.read()).sort((a, b) => (b.rtt ?? 0) - (a.rtt ?? 0))[0]
  }
  lead(now: number) {
    return leadSeconds(now - this.seen, this.samples.get(0), this.probes.get(0)?.read(now).jitter)
  }
  private samples = new Map<number, number>()
  get rtt() {
    return this.samples.size ? Math.max(...this.samples.values()) : undefined
  }
  private ping(c: DataConnection, slot: number, data: unknown) {
    const d = data as { ping?: number; pong?: number }
    if (typeof d?.ping === "number" && Number.isFinite(d.ping)) {
      c.send({ pong: d.ping })
      return true
    }
    if (typeof d?.pong === "number" && Number.isFinite(d.pong)) {
      const ms = this.probes.get(slot)?.reply(d.pong, performance.now())
      if (ms === undefined) return true
      this.samples.set(slot, ms)
      this.update()
      return true
    }
    return false
  }
  private peer?: Peer
  private resumeId: string = crypto.randomUUID()
  resume(token: string) {
    this.resumeId = token
  }
  park() {
    if (!this.host && this.connected) parkSeat("soccer", this.code, this.resumeId)
  }
  // Only the elected player gets the one-use seat list. Keep original reconnect tokens private.
  private backupCode = newCode()
  private tickets = new Map<number, string>()
  private nextHost?: { code: string; seat: string; roster?: [number, string][]; power: number[] }
  private handoff = 0
  migrated = false
  private shareBackup() {
    const roster = [...this.guests.keys()]
      .sort((a, b) => a - b)
      .map((i) => [i, this.tickets.get(i)!] as const)
    for (const [i, c] of this.guests)
      if (c.open)
        c.send({
          backup: {
            code: this.backupCode,
            seat: this.tickets.get(i),
            power: this.game.power,
            roster: i === roster[0][0] ? roster : undefined,
          },
        })
  }
  private promote() {
    const plan = this.nextHost
    if (
      !plan ||
      this.closed ||
      this.host ||
      this.uplink?.open ||
      ["ready", "finished"].includes(this.game.phase)
    )
      return
    const seat = this.game.localSlot
    clearTimeout(this.retry)
    this.nextHost = undefined
    this.code = plan.code
    this.resumeId = plan.seat
    this.migrated = true
    this.seen = performance.now()
    this.game.power = [...plan.power]
    if (plan.roster) {
      this.host = true
      this.game.humans = 1 << seat
      for (const [i, t] of plan.roster)
        if (i !== seat) {
          this.seats.set(t, i)
          this.missing.set(i, this.seen + 15000)
        }
    }
    this.connected = !this.host
    this.uplink = undefined
    this.peer?.destroy()
    this.update()
    void this.open()
  }
  private seats = new Map<string, number>()
  private retry = 0
  private guests = new Map<number, DataConnection>()
  private uplink?: DataConnection
  private held = new Set<number>()
  private inputs = new Map<number, { cmd: Command; seen: number }>()
  private closed = false
  private last = 0
  private timeout = 0
  private seen = performance.now()
  private missing = new Map<number, number>()
  get recovering() {
    return this.host
      ? (this.migrated && !this.connected) || this.missing.size > 0
      : this.connected && !this.uplink?.open
  }
  connected = false
  constructor(
    public host: boolean,
    public code: string,
    private game: SoccerGame,
    private update: () => void,
    private fail: (s: string) => void,
    private team = "auto",
  ) {}
  async open() {
    const error = (s = "Room tidak terhubung. Periksa kode dan jaringan.") => {
      if (!this.closed) this.fail(s)
    }
    this.timeout = window.setTimeout(() => error(), 18000)
    try {
      const { Peer } = await import("peerjs")
      if (this.closed) return
      const peer = (this.peer = this.host ? new Peer(prefix + this.code) : new Peer())
      peer.on("error", (e) => {
        if (this.peer !== peer) return
        if (!this.connected)
          error(e.type === "unavailable-id" ? "Kode sudah terpakai. Buat room lagi." : undefined)
      })
      peer.on("connection", (c) => {
        if (!this.host) {
          c.close()
          return
        }
        if (this.audience.accept(c)) return
        c.on("open", () => {
          const token = typeof c.metadata?.resume === "string" ? c.metadata.resume : ""
          const previous = this.seats.get(token)
          const choices =
            c.metadata?.team === "blue" ? [2] : c.metadata?.team === "purple" ? [1, 3] : [1, 2, 3]
          const slot =
            previous ??
            choices.find((i) => i !== this.game.localSlot && i < this.game.count && !this.guests.has(i))
          if (
            slot === undefined ||
            this.guests.has(slot) ||
            (this.game.phase !== "ready" && previous === undefined)
          ) {
            c.send("full")
            window.setTimeout(() => c.close(), 300)
            return
          }
          for (const [id, seat] of this.seats) if (seat === slot) this.seats.delete(id)
          if (token) this.seats.set(token, slot)
          this.missing.delete(slot)
          this.guests.set(slot, c)
          if (previous === undefined)
            this.game.power[slot] = [40, 60, 80, 100].includes(c.metadata?.power) ? c.metadata.power : 100
          if (previous === undefined) this.game.chassis[slot] = c.metadata?.compact === true
          this.game.humans |= 1 << slot
          this.tickets.set(slot, crypto.randomUUID())
          this.shareBackup()
          this.update()
          const remove = () => {
            if (this.closed || this.guests.get(slot) !== c) return
            if (!["finished", "ready"].includes(this.game.phase))
              this.missing.set(slot, performance.now() + 15000)
            this.guests.delete(slot)
            this.tickets.delete(slot)
            this.shareBackup()
            this.held.delete(slot)
            this.inputs.delete(slot)
            this.probes.delete(slot)
            this.samples.delete(slot)
            this.game.humans &= ~(1 << slot)
            this.update()
          }
          c.on("close", remove)
          c.on("error", remove)
          c.on("data", (d) => {
            if (this.ping(c, slot, d)) return
            if (
              this.closed ||
              this.guests.get(slot) !== c ||
              !Array.isArray(d) ||
              (d.length !== 3 && d.length !== 4)
            )
              return
            const drive = d.slice(0, -1),
              kick = d[d.length - 1]
            if (!validDrive(drive) || typeof kick !== "boolean") return
            const pulse = kick && !this.held.has(slot)
            if (kick) this.held.add(slot)
            else this.held.delete(slot)
            const last = this.inputs.get(slot)
            const pending = last?.cmd.kick && performance.now() - last.seen < 150
            this.inputs.set(slot, { cmd: { drive, kick: pulse || !!pending }, seen: performance.now() })
          })
        })
      })
      peer.on("disconnected", () => {
        if (this.peer === peer && !this.closed && !peer.destroyed) peer.reconnect()
      })
      const dial = () => {
        if (this.peer !== peer || this.closed || this.uplink) return
        if (!peer.open) {
          this.retry = window.setTimeout(dial, 1000)
          return
        }
        if (this.host) {
          this.connected = true
          clearTimeout(this.timeout)
          this.update()
          return
        }
        const c = (this.uplink = peer.connect(prefix + this.code, {
          reliable: true,
          metadata: {
            resume: this.resumeId,
            team: this.team,
            power: this.game.power[this.game.localSlot],
            compact: this.game.chassis[this.game.localSlot],
          },
        }))
        const lost = () => {
          if (this.closed || this.uplink !== c) return
          this.uplink = undefined
          if (this.connected && !this.handoff && this.nextHost)
            this.handoff = window.setTimeout(() => {
              this.handoff = 0
              this.promote()
            }, 5000)
          if (!this.connected) return error()
          this.probes.clear()
          this.samples.clear()
          this.update()
          this.retry = window.setTimeout(dial, 900)
        }
        c.on("error", lost)
        c.on("close", lost)
        c.on("data", (data) => {
          if (this.closed) return
          if (this.uplink !== c || this.ping(c, 0, data)) return
          if (data && typeof data === "object" && "backup" in data) {
            const b = data.backup as NonNullable<typeof this.nextHost>
            const ticket = (s: unknown) => typeof s === "string" && /^[0-9a-f-]{36}$/.test(s)
            if (
              b &&
              typeof b.code === "string" &&
              /^[A-Z2-9]{9}$/.test(b.code) &&
              ticket(b.seat) &&
              Array.isArray(b.power) &&
              b.power.length === 4 &&
              b.power.every((n) => [40, 60, 80, 100].includes(n)) &&
              (!b.roster ||
                (Array.isArray(b.roster) &&
                  b.roster.length <= 3 &&
                  b.roster.every((v) => Array.isArray(v) && [1, 2, 3].includes(v[0]) && ticket(v[1]))))
            )
              this.nextHost = b
            return
          }
          if (data === "full") {
            error("Tim penuh atau laga sudah dimulai. Coba pilihan otomatis.")
            return
          }
          const f = data as Frame
          if (!validSoccerFrame(f)) return
          clearTimeout(this.handoff)
          this.handoff = 0
          clearTimeout(this.timeout)
          this.seen = performance.now()
          const change =
            !this.connected ||
            this.game.humans !== f.humans ||
            this.game.phase !== f.phase ||
            this.game.paused !== f.paused
          this.connected = true
          apply(this.game, f)
          if (change) this.update()
        })
      }
      peer.on("open", dial)
    } catch {
      error()
    }
  }
  command(slot: number) {
    if (!this.guests.has(slot)) return undefined
    const input = this.inputs.get(slot)
    if (!input || performance.now() - input.seen >= 350) return rest
    const command = input.cmd
    if (command.kick) input.cmd = { ...command, kick: false }
    return command
  }
  sync(cmd: Command) {
    if (!this.connected || this.closed) return
    const now = performance.now()
    if (
      !this.host &&
      now - this.seen > 6000 &&
      this.nextHost &&
      !["ready", "finished"].includes(this.game.phase)
    ) {
      this.uplink?.close()
      this.uplink = undefined
      this.promote()
      return
    }
    if (!this.host && now - this.seen > 15000) {
      this.fail("Koneksi host terputus.")
      return
    }
    const g = this.game
    for (const [slot, until] of this.missing) {
      if (now >= until || g.phase === "ready") {
        this.missing.delete(slot)
        this.update()
      }
    }
    if (this.host)
      this.audience.send(() => ({
        xy: [...g.robots.slice(0, g.count), g.ball].map((b) => {
          const p = b.translation()
          return [0.5 + p.x / 3, 0.5 + p.z / 1.75]
        }),
        score: g.score,
        time: g.time,
        phase: g.phase,
      }))
    if (now - this.sentPing > 1000) {
      this.sentPing = now
      if (this.host && this.guests.size) this.shareBackup()
      const peers = this.host ? this.guests : new Map([[0, this.uplink]])
      for (const [slot, c] of peers)
        if (c?.open) {
          const stats = this.probes.get(slot) ?? new LinkStats()
          this.probes.set(slot, stats)
          stats.sent(now)
          c.send({ ping: now })
        }
    }
    // Preserve a short tap while the data channel is congested. Expire it before a restart.
    const kick = this.kicksPending.read(now, cmd.kick, !this.host && g.phase === "live" && !g.paused)
    const key = this.host ? g.phase + g.humans + g.paused : cmd.drive.join() + kick
    if (key === this.previous && now - this.last < (g.phase === "ready" ? 180 : this.host ? 16 : 80)) return
    if (!this.host && (!this.uplink?.open || this.uplink.dataChannel.bufferedAmount > 4096)) return
    this.previous = key
    this.last = now
    if (this.host) {
      for (const [i, c] of this.guests)
        if (c.open && c.dataChannel.bufferedAmount < 4096) c.send(frame(this.game, i))
    } else if (this.uplink?.open) {
      this.uplink.send([...cmd.drive, kick])
      this.kicksPending.sent()
    }
  }
  close() {
    this.closed = true
    clearTimeout(this.handoff)
    clearTimeout(this.timeout)
    clearTimeout(this.retry)
    this.peer?.destroy()
  }
}
