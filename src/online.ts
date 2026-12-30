import { isMatchId,validBoard, LinkStats, leadSeconds, parkSeat, clearSeat } from "./quality"
import type { DataConnection, Peer } from "peerjs"
import {
  validColors,
  classes,
  diameters,
  profileFields,
  surfaces,
  withBladeAngle,
  type MotorProfile,
} from "./config"
import { Audience, prefixes } from "./watch"
import { validDrive, type Drive } from "./input"
import type { MatchStatus, Setup, Simulation } from "./simulation"

export function validMotor(p: MotorProfile) {
  return (
    !!p &&
    classes.includes(p.weight) &&
    validColors(p) &&
    typeof p.id === "string" &&
    p.id.length <= 64 &&
    typeof p.name === "string" &&
    p.name.length <= 32 &&
    (p.weight !== "500 g" || p.wheel <= 42) &&
    profileFields.every(({ key, min, max }) => Number.isFinite(p[key]) && p[key] >= min && p[key] <= max)
  )
}

type Frame = { loads?:number[];contact?: number; impacts?: number; status: MatchStatus; poses: number[][] }
function validFrame(f: Frame) {
  const s = f?.status
  return (
    !!s && (s.matchId===undefined||isMatchId(s.matchId)) &&
    (f.loads===undefined||(Array.isArray(f.loads)&&f.loads.length===2&&f.loads.every(n=>Number.isFinite(n)&&n>=0&&n<=1))) &&
    (f.contact === undefined || Number.isFinite(f.contact)) &&
    (f.impacts === undefined || Number.isSafeInteger(f.impacts)) &&
    validBoard("Sumo",s.score,s.time,s.phase) &&
    Number.isSafeInteger(s.rounds) && s.rounds>=0 &&
    Number.isInteger(s.countdown) && s.countdown>=0 && s.countdown<=3 &&
    typeof s.reason === "string" &&
    s.reason.length < 160 &&
    [null, 0, 1].includes(s.winner) &&
    (s.phase!=="finished" || (s.winner!==null && s.score[s.winner]===2)) &&
    Array.isArray(f.poses) &&
    f.poses.length === 2 &&
    f.poses.every(
      (a) => Array.isArray(a) && a.length === 9 && a.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6),
    )
  )
}

const prefix = prefixes.Sumo
export const newCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(9)),
    (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
  ).join("")
export class Room {
  stats = new LinkStats()
  private receivedAt = 0
  private lastPos: number[][] = []
  velocity = [
    [0, 0],
    [0, 0],
  ]
  lead(now: number) {
    const q = this.stats.read(now)
    return leadSeconds(now - this.receivedAt, q.rtt, q.jitter)
  }
  private resumeId = crypto.randomUUID() as string
  private resumedSetup?: Setup
  private standby=newCode()
  private peerCode=""
  private takingOver=false
  side=0
  private awayUntil = 0
  visibility(hidden:boolean) {
    if (!this.joined || this.closed) return
    if (hidden) {
      const destination = this.host ? this.peerCode : this.code
      if(destination) parkSeat("sumo",destination,this.resumeId)
    } else {
      this.lastSeen = this.lastPacket = Date.now()
      this.lastSent = -1000
    }
    if(this.channel?.open) this.send({away:hidden})
  }
  park() {
    if(this.joined){
      const destination=this.host?this.peerCode:this.code
      if(destination)parkSeat("sumo",destination,this.resumeId)
    }
    this.close(false)
  }
  resume(token: string) {
    this.resumeId = token
  }
  private retry = 0
  private retryUntil = 0
  private audience = new Audience()
  private previous = ""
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
    public host: boolean,
    public code: string,
    private setup: Setup,
    private events: {
      waiting: () => void
      connected: (s: Setup) => void
      error: (msg: string) => void
      ready: () => void
      ping: (n: number) => void
    },
  ) {this.side=host?0:1}
  async open() {
    try {
      const { Peer } = await import("peerjs")
      if (this.closed) return
      const id = prefix + this.code
      // Keep PeerJS's built-in ICE servers, including its relay candidates.
      const peer = (this.peer = new Peer(this.host?id:prefix+this.standby))
      const started = Date.now()
      this.timer = window.setInterval(() => {
        const now = Date.now()
        if (this.host && !this.joined)
          this.audience.send(() => ({
            xy: [
              [0.33, 0.5],
              [0.67, 0.5],
            ],
            score: [0, 0],
            time: 60,
            phase: "ready",
          }))
        if (document.hidden || now < this.awayUntil) return
        if (this.awayUntil) return this.fail("Lawan tidak kembali dalam 60 detik.")
        if (this.retryUntil && now > this.retryUntil)
          return this.fail("Sambungan tidak pulih dalam 60 detik.")
        if (this.retryUntil) return
        if (this.channel?.open) {
          if (now - this.lastSeen > 15000 || now - this.lastPacket > 20000)
            return this.fail("Koneksi lawan terputus.")
          const ping = performance.now()
          this.stats.sent(ping)
          this.send({ ping })
        } else if (now - started > (this.host && peer.open ? 300000 : 25000))
          this.fail("Waktu koneksi habis. Buat room baru atau coba jaringan lain.")
      }, 1000)
      peer.on("error", (e) => {
        if (!this.channel?.open && !this.retryUntil)
          this.fail(
            e.type === "peer-unavailable"
              ? "Room tidak ditemukan. Periksa kode atau minta room baru."
              : "Tidak bisa membuka koneksi. Coba lagi atau ganti jaringan.",
          )
      })
      peer.on("disconnected", () => {
        if (!this.closed && !peer.destroyed) peer.reconnect()
      })
      peer.on("connection", (c) => {
        if (this.host && this.audience.accept(c)) return
        // Both peers already have a signaling address. The former host can
        // reclaim its own side after a refresh, while simulation moves here.
        if(!this.host&&this.joined&&this.resumedSetup&&c.serialization==="json"&&c.metadata?.resume===this.resumeId){
          this.host=true
          this.takingOver=true
          this.code=this.standby
          this.retryUntil=Date.now()+60000
          clearTimeout(this.retry)
          const prior=this.channel
          this.channel=undefined
          prior?.close()
          this.events.ping(-1)
        }
        if (
          !this.host ||
          this.channel ||
          c.serialization !== "json" ||
          (this.joined && c.metadata?.resume !== this.resumeId)
        ) {
          c.close()
          return
        }
        if (!this.joined && typeof c.metadata?.resume === "string") this.resumeId = c.metadata.resume
        if(c.peer.startsWith(prefix)&&/^[A-HJ-NP-Z2-9]{9}$/.test(c.peer.slice(prefix.length)))this.peerCode=c.peer.slice(prefix.length)
        this.attach(c)
      })
      peer.on("open", () => {
        if (this.joined || this.channel) return
        if (this.host) this.events.waiting()
        else this.dial()
      })
    } catch {
      this.fail("WebRTC tidak tersedia. Gunakan browser terbaru.")
    }
  }
  private dial() {
    if (this.closed || !this.peer || this.channel) return
    if (!this.peer.open) {
      this.retry = window.setTimeout(() => this.dial(), 900)
      return
    }
    this.attach(
      this.peer.connect(prefix + this.code, {
        serialization: "json",
        reliable: true,
        metadata: { resume: this.resumeId },
      }),
    )
  }
  private attach(c: DataConnection) {
    this.stats = new LinkStats()
    this.lastPos = []
    this.channel = c
    c.on("open", () => {
      if (this.channel !== c) return
      this.awayUntil = 0
      this.retryUntil = 0
      this.lastPacket = this.lastSeen = Date.now()
      this.lastSeq = -1
      if (this.joined && this.host && this.resumedSetup) this.send({ arena: this.resumedSetup,slot:1-this.side })
      if (this.joined) {
        this.lastSent = -1000
        if (!this.host) this.ready()
        return
      }
      if (!this.host) this.send({ motor: { ...this.setup.profiles[0], id: "guest", name: "P2" } })
    })
    const lost = () => {
      if (this.closed || this.channel !== c) return
      this.channel = undefined
      if (!this.joined) return this.fail("Koneksi gagal. Coba jaringan lain.")
      this.retryUntil ||= Date.now() + 60000
      this.drive = [0, 0]
      this.events.ping(-1)
      if (!this.host) this.retry = window.setTimeout(() => this.dial(), 900)
    }
    c.on("close", lost)
    c.on("error", lost)
    c.on("data", (raw) => {
      if (this.channel !== c || this.closed || !raw || typeof raw !== "object") return
      const m = raw as {
        ping: number
        pong: number
        motor: MotorProfile
        arena: Setup
        slot?:number
        ready: boolean
        drive: number[]
        frame: Frame
        seq: number
        away?: boolean
        leave: boolean
      }
      this.lastSeen = Date.now()
      if (this.joined && typeof m.away === "boolean") {
        this.awayUntil = m.away ? Date.now()+60000 : 0
        this.lastPacket = Date.now()
        this.drive = [0,0]
        this.events.ping(m.away ? -1 : 0)
        return
      }
      if (m.leave) return this.fail("Lawan meninggalkan room.")
      if (Number.isFinite(m.ping)) return this.send({ pong: m.ping })
      if (Number.isFinite(m.pong)) {
        const ms = this.stats.reply(m.pong, performance.now())
        if (ms !== undefined && !this.awayUntil) this.events.ping(ms)
        return
      }
      if (!this.joined && !this.host && !m.arena) return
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
          profiles: this.host ? [local, motor] : [motor, validMotor(a.profiles?.[1]) ? a.profiles[1] : local],
        }
        if(!this.host && m.slot===0)this.side=0
        this.joined = true
        this.resumedSetup={...setup,profiles:[{...setup.profiles[0],id:"host",name:"P1"},{...setup.profiles[1],id:"guest",name:"P2"}]}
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
      if (this.host && validDrive(m.drive)) {
        this.lastSeq = m.seq
        this.drive = m.drive
        this.lastPacket = Date.now()
        this.lastDrive = performance.now()
      } else if (!this.host && validFrame(m.frame)) {
        this.lastSeq = m.seq
        this.lastPacket = Date.now()
        const now = performance.now(),
          dt = (now - this.receivedAt) / 1000
        this.velocity = m.frame.poses.map(([x, , z], i) => {
          const prior = this.lastPos[i]
          if (!prior || dt < 0.008 || dt > 0.09 || m.frame.status.phase !== "running") return [0, 0]
          const vx = (x - prior[0]) / dt,
            vz = (z - prior[2]) / dt
          return Math.hypot(vx, vz) < 2.5 ? [vx, vz] : [0, 0]
        })
        this.lastPos = m.frame.poses
        this.receivedAt = now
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
  get recovering() {
    return !!this.retryUntil || !!this.awayUntil || document.hidden
  }
  remote(): Drive {
    return performance.now() - this.lastDrive < 350 ? this.drive : [0, 0]
  }
  activate(sim:Simulation){
    if(!this.takingOver||this.recovering)return
    this.takingOver=false
    this.events.ping(0)
    if(sim.status.phase==="running"||sim.status.phase==="countdown"){
      sim.recover({...sim.checkpoint(),remaining:sim.status.time})
    }
  }
  update(now: number, sim: Simulation, drive: Drive) {
    if (this.host)
      this.audience.send(() => ({
        xy: sim.bots.map((b) => {
          const p = b.body.translation()
          return [0.5 + (p.x * 100) / sim.setup.diameter, 0.5 + (p.z * 100) / sim.setup.diameter]
        }),
        score: sim.status.score,
        time: sim.status.time,
        phase: sim.status.phase,
      }))
    const key = this.host ? sim.status.phase : drive.join()
    const idle = sim.status.phase === "ready" || sim.status.phase === "finished"
    const interval = key !== this.previous ? 0 : idle ? 240 : this.host ? 16 : 80
    if (
      now - this.lastSent < interval ||
      !this.channel?.open ||
      this.channel.dataChannel.bufferedAmount > 4096
    )
      return
    this.previous = key
    this.lastSent = now
    const seq = ++this.seq
    if (!this.host) return this.send({ drive, seq })
    const poses = sim.bots.map((b) => {
      const p = b.body.translation(),
        q = b.body.rotation()
      return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, ...b.wheelAngles]
    })
    this.send({ seq, frame: { poses,loads:sim.bots.map(b=>Math.max(0,Math.min(1,b.load))), contact: sim.contactTime, impacts: sim.impacts, status: sim.status } })
  }
  receive(sim: Simulation, publish: (s: MatchStatus) => void) {
    if (!this.frame) return false
    sim.contactTime = this.frame.contact ?? 0
    sim.impacts = this.frame.impacts ?? 0
    const { poses, status,loads } = this.frame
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
      bot.load=loads?.[n]??0
    })
    return true
  }
  private fail(message: string) {
    if (this.closed) return
    this.close()
    this.events.error(message)
  }
  close(notify = true) {
    if (this.closed) return
    this.closed = true
    clearInterval(this.timer)
    clearTimeout(this.retry)
    if (notify) {
      clearSeat("sumo")
      this.send({ leave: true })
    }
    this.peer?.destroy()
  }
}
