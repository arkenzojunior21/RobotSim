import type { DataConnection, Peer } from "peerjs"
import { classes, diameters, profileFields, surfaces, withBladeAngle, type MotorProfile } from "./config"
import type { Drive } from "./input"
import type { MatchStatus, Setup, Simulation } from "./simulation"

export function validMotor(p: MotorProfile) {
  return (
    !!p &&
    classes.includes(p.weight) &&
    typeof p.id === "string" &&
    p.id.length <= 64 &&
    typeof p.name === "string" &&
    p.name.length <= 32 &&
    (p.weight !== "500 g" || p.wheel <= 42) &&
    profileFields.every(({ key, min, max }) => Number.isFinite(p[key]) && p[key] >= min && p[key] <= max)
  )
}

type Frame = { impacts?: number; status: MatchStatus; poses: number[][] }
function validFrame(f: Frame) {
  const s = f?.status
  return (
    !!s &&
    (f.impacts === undefined || Number.isSafeInteger(f.impacts)) &&
    ["ready", "countdown", "running", "round", "finished"].includes(s.phase) &&
    [s.time, s.rounds, s.countdown].every(Number.isFinite) &&
    typeof s.reason === "string" &&
    s.reason.length < 160 &&
    [null, 0, 1].includes(s.winner) &&
    Array.isArray(s.score) &&
    s.score.length === 2 &&
    s.score.every(Number.isFinite) &&
    Array.isArray(f.poses) &&
    f.poses.length === 2 &&
    f.poses.every(
      (a) => Array.isArray(a) && a.length === 9 && a.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6),
    )
  )
}

const prefix = "sumosim-v1-"
export const newCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(9)),
    (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
  ).join("")
export class Room {
  private peer?: Peer
  private channel?: DataConnection
  private closed = false
  private timer = 0
  private lastSeen = 0
  private lastPacket = 0
  private lastDrive = 0
  private lastSent = -100
  private drive: Drive = [0, 0]
  private frame?: Frame
  private joined = false
  private seq = 0
  private lastSeq = -1
  constructor(
    readonly host: boolean,
    readonly code: string,
    private setup: Setup,
    private events: {
      waiting: () => void
      connected: (s: Setup) => void
      error: (msg: string) => void
      ready: () => void
      ping: (n: number) => void
    },
  ) {}
  async open() {
    try {
      const { Peer } = await import("peerjs")
      if (this.closed) return
      const id = prefix + this.code
      // Keep PeerJS's built-in ICE servers, including its relay candidates.
      const peer = (this.peer = this.host ? new Peer(id) : new Peer())
      const started = Date.now()
      this.timer = window.setInterval(() => {
        const now = Date.now()
        if (this.channel?.open) {
          if (now - this.lastSeen > 15000 || now - this.lastPacket > 20000)
            return this.fail("Koneksi lawan terputus.")
          this.send({ ping: now })
        } else if (now - started > (this.host && peer.open ? 300000 : 25000))
          this.fail("Waktu koneksi habis. Buat room baru atau coba jaringan lain.")
      }, 1000)
      peer.on("error", (e) => {
        if (!this.channel?.open)
          this.fail(
            e.type === "peer-unavailable"
              ? "Room tidak ditemukan. Periksa kode atau minta room baru."
              : "Tidak bisa membuka koneksi. Coba lagi atau ganti jaringan.",
          )
      })
      peer.on("disconnected", () => {
        if (!this.channel?.open) this.fail("Layanan room terputus. Coba lagi.")
      })
      peer.on("connection", (c) => {
        if (!this.host || this.channel || c.serialization !== "json") {
          c.close()
          return
        }
        this.attach(c)
      })
      peer.on("open", () => {
        if (this.host) this.events.waiting()
        else this.attach(peer.connect(id, { serialization: "json", reliable: true }))
      })
    } catch {
      this.fail("WebRTC tidak tersedia. Gunakan browser terbaru.")
    }
  }
  private attach(c: DataConnection) {
    this.channel = c
    c.on("open", () => {
      this.lastPacket = this.lastSeen = Date.now()
      if (!this.host) this.send({ motor: { ...this.setup.profiles[0], id: "guest", name: "P2" } })
    })
    c.on("close", () => this.fail("Lawan meninggalkan room."))
    c.on("error", () => this.fail("Koneksi gagal. Coba jaringan lain."))
    c.on("data", (raw) => {
      if (this.closed || !raw || typeof raw !== "object") return
      const m = raw as {
        ping: number
        pong: number
        motor: MotorProfile
        arena: Setup
        ready: boolean
        drive: number[]
        frame: Frame
        seq: number
        leave: boolean
      }
      this.lastSeen = Date.now()
      if (m.leave) return this.fail("Lawan meninggalkan room.")
      if (Number.isFinite(m.ping)) return this.send({ pong: m.ping })
      if (Number.isFinite(m.pong)) return this.events.ping(Math.max(0, Date.now() - m.pong))
      if (!this.joined) {
        const a = this.host ? this.setup : m.arena
        const motor = withBladeAngle(this.host ? m.motor : a?.profiles?.[0])
        if (
          !a ||
          !diameters.includes(a.diameter) ||
          typeof a.surface !== "string" ||
          !Object.hasOwn(surfaces, a.surface) ||
          !validMotor(motor)
        )
          return this.fail("Konfigurasi lawan tidak valid.")
        const local = this.setup.profiles[0]
        const setup: Setup = {
          diameter: a.diameter,
          surface: a.surface,
          profiles: this.host ? [local, motor] : [motor, local],
        }
        this.joined = true
        if (this.host)
          this.send({
            arena: {
              diameter: a.diameter,
              surface: a.surface,
              profiles: [{ ...local, id: "host", name: "P1" }],
            },
          })
        this.events.connected(setup)
        return
      }
      if (this.host && m.ready === true) return this.events.ready()
      if (!Number.isSafeInteger(m.seq) || m.seq <= this.lastSeq) return
      this.lastSeq = m.seq
      if (
        this.host &&
        Array.isArray(m.drive) &&
        m.drive.length === 2 &&
        m.drive.every((n) => Number.isFinite(n) && Math.abs(n) <= 1)
      ) {
        this.drive = [m.drive[0], m.drive[1]]
        this.lastPacket = Date.now()
        this.lastDrive = performance.now()
      } else if (!this.host && validFrame(m.frame)) {
        this.lastPacket = Date.now()
        this.frame = m.frame
      }
    })
  }
  private send(data: object) {
    if (this.channel?.open) this.channel.send(data)
  }
  ready() {
    if (!this.host) this.send({ ready: true })
  }
  remote(): Drive {
    return performance.now() - this.lastDrive < 350 ? this.drive : [0, 0]
  }
  update(now: number, sim: Simulation, drive: Drive) {
    const interval = sim.status.phase === "ready" || sim.status.phase === "finished" ? 250 : 30
    if (
      now - this.lastSent < interval ||
      !this.channel?.open ||
      this.channel.dataChannel.bufferedAmount > 16384
    )
      return
    this.lastSent = now
    const seq = ++this.seq
    if (!this.host) return this.send({ drive, seq })
    const poses = sim.bots.map((b) => {
      const p = b.body.translation(),
        q = b.body.rotation()
      return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, ...b.wheelAngles]
    })
    this.send({ seq, frame: { poses, impacts: sim.impacts, status: sim.status } })
  }
  receive(sim: Simulation, publish: (s: MatchStatus) => void) {
    if (!this.frame) return false
    sim.impacts = this.frame.impacts ?? 0
    const { poses, status } = this.frame
    this.frame = undefined
    if (JSON.stringify(status) !== JSON.stringify(sim.status)) {
      sim.status = status
      publish(status)
    }
    poses.forEach(([x, y, z, i, j, k, w, left, right], n) => {
      const bot = sim.bots[n]
      bot.body.setTranslation({ x, y, z }, true)
      bot.body.setRotation({ x: i, y: j, z: k, w }, true)
      bot.wheelAngles = [left, right]
    })
    return true
  }
  private fail(message: string) {
    if (this.closed) return
    this.close()
    this.events.error(message)
  }
  close() {
    if (this.closed) return
    this.closed = true
    clearInterval(this.timer)
    this.send({ leave: true })
    this.peer?.destroy()
  }
}
