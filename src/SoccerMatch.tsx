import { takeSeat, linkSummary } from "./quality"
import { buttons, soccerKick } from "./bindings"
import { localFrame, resumeLocal } from "./soccerRoom"
import { useMatchGuard, checkpoint, Restore, GraphicsError, useCompactHud, ShowCamera } from "./safety"
import { calibrate, graphics, read, save } from "./preferences"
import { Recorder } from "./record"
import { Replay } from "./Replay"
import { MatchAudio } from "./matchAudio"
import { useEffect, useState, useRef, type ReactNode } from "react"
import {
  ArrowRight,
  Box,
  Scan,
  Lock,
  LockOpen,
  RotateCcw,
  Pause,
  Play,
  Users,
  Bot,
  Globe,
} from "lucide-react"
import { type Drive, keyboardDrive, padDrive, keyboardLayouts } from "./input"
import { TouchPad } from "./TouchPad"
import { getPads, type Controller } from "./runtime"
import { initPhysics } from "./simulation"
import { SoccerGame, dt, type Command } from "./soccer"
import { soccerScene } from "./soccerScene"
import { SoccerRoom } from "./soccerRoom"
import { Quick } from "./Quick"
import { Lobby } from "./Lobby"
import { Watch, Invite, invitation } from "./watch"
import { newCode } from "./online"
import "./soccer.css"

function snapshot(g: SoccerGame) {
  return [
    g.phase,
    g.paused,
    ...g.score,
    Math.ceil(g.time),
    Math.ceil(g.timer),
    ...g.cooldown.slice(0, 2).map((n) => n > 0),
  ].join("/")
}
export function Soccer({
  controls,
  fullButton,
  help,
}: {
  controls: Controller[]
  fullButton: ReactNode
  help: () => void
}) {
  const [record] = useState(() => new Recorder())
  const [powers, changePower] = useState(() =>
    [0, 1, 2, 3].map((i) => {
      const v = read<number[]>("kick-power", [])?.[i]
      return [40, 60, 80, 100].includes(v) ? v : 100
    }),
  )
  const [skins, setSkins] = useState(() => {
    const v = read<boolean[]>("soccer-model", [])
    return [0, 1, 2, 3].map((i) => v?.[i] === true)
  })
  const picker = useRef<HTMLDialogElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const match = useRef<SoccerGame | null>(null),
    scene = useRef<ReturnType<typeof soccerScene> | null>(null)
  const liveControls = useRef(controls)
  liveControls.current = controls
  const [team, chooseTeam] = useState("auto")
  const [count, setCount] = useState(4),
    [players, setPlayers] = useState(1)
  const network = useRef<SoccerRoom | null>(null)
  const [online, setOnline] = useState(!!invitation("Soccer") || location.hash === "#soccer?online=1"),
    [code, setCode] = useState(invitation("Soccer")),
    [message, setMessage] = useState("")
  const [, refresh] = useState(0)
  const room = network.current
  const guest = !!room && !room.host
  const solo = online || players === 1
  const [top, setTop] = useState(false),
    [locked, setLock] = useState(false)
  const [error, fail] = useState(false)
  const [, publish] = useState("")
  const touch = useRef<Drive[]>([
      [0, 0],
      [0, 0],
    ]),
    kick = useRef([false, false, false, false])
  const keys = useRef(new Set<string>())
  function pause() {
    const g = match.current
    if (network.current && !network.current.host) return
    if (!g || g.phase === "ready" || g.phase === "finished") return
    keys.current.clear()
    kick.current.fill(false)
    g.paused = !g.paused
    publish(snapshot(g))
  }
  useEffect(() => {
    const sound = new MatchAudio()
    let closed = false,
      frame = 0
    const key = (e: KeyboardEvent) => {
      const g = match.current
      if (e.type === "keyup") {
        keys.current.delete(e.code)
        return
      }
      if (!g || g.phase === "ready" || g.phase === "finished" || document.querySelector("dialog[open]"))
        return
      if (e.code === "Escape" && !e.repeat) {
        pause()
        return
      }
      if (g.paused) return
      const index = ["Space", "Enter", "KeyU", "KeyR"].indexOf(e.code)
      if (index !== -1 || keyboardLayouts.flat().some((k) => k === e.code)) {
        e.preventDefault()
        keys.current.add(e.code)
        if (index !== -1 && !e.repeat) {
          const slot =
            index >= 2
              ? index
              : network.current || g.humans === 1
                ? 0
                : liveControls.current[index].pad !== null && liveControls.current[1 - index].pad === null
                  ? 1 - index
                  : index
          kick.current[slot] = true
        }
      }
    }
    const blur = () => {
      keys.current.clear()
      touch.current.fill([0,0])
      kick.current.fill(false)
      if (!network.current && match.current && !match.current.paused) pause()
    }
    const park = (event: PageTransitionEvent) => {
      if (!event.persisted) network.current?.departing()
    }
    const visibility = () => {
      if (document.hidden) blur()
      network.current?.visibility(document.hidden)
    }
    document.addEventListener("visibilitychange", visibility)
    window.addEventListener("pagehide", park)
    window.addEventListener("keydown", key)
    window.addEventListener("keyup", key)
    window.addEventListener("blur", blur)
    initPhysics()
      .then(() => {
        if (closed) return
        const g = new SoccerGame()
        g.power = [...powers]
        g.chassis = [...skins]
        match.current = g
        const view = soccerScene(host.current!, g)
        scene.current = view
        const { fps } = graphics()
        let rendered = 0,
          drawTime = 0
        let hits = 0,
          kicks = 0
        let previous = performance.now(),
          elapsed = 0,
          last = ""
        const animate = (now: number) => {
          frame = requestAnimationFrame(animate)
          const delta = Math.min(0.08, (now - previous) / 1000)
          previous = now
          const playing = !g.paused && g.phase !== "ready" && g.phase !== "finished"
          const net = network.current
          const remote = net && !net.host
          let local: Command = { drive: [0, 0], kick: false }
          if (playing && !document.hidden) {
            const pads = getPads()
            const controls = liveControls.current
            const commands = g.robots.map((_, i) => {
              if (i >= g.count) return undefined
              if (net && i > 0) return elapsed + delta >= dt ? net.command(i) : undefined
              if (!net && !(g.humans & (1 << i))) return undefined
              const c = controls[i]
              const pad = pads.find((p) => p.index === c.pad)
              const kb = keyboardDrive(keys.current, i, 0.83)
              const keyboard =
                i < 2 && (net || g.humans === 1 || controls[1 - i].pad !== null) && !kb.some(Boolean)
                  ? keyboardDrive(keys.current, 1 - i, 0.83)
                  : kb
              const drive = touch.current[i]?.some(Boolean)
                ? touch.current[i]
                : pad
                  ? padDrive(
                      pad,
                      c?.mode ?? "Analog",
                      0.83,
                      c?.deadzone ?? 0.12,
                      c?.invert ?? false,
                      c?.binding,
                    )
                  : keyboard
              return { drive: calibrate(drive, c), kick: !!pad?.buttons[soccerKick(c)]?.pressed || kick.current[i] }
            })
            local = commands[0]!
            if (!remote && !net?.recovering) {
              elapsed += delta
              while (elapsed >= dt) {
                if (net?.host && g.localSlot !== 0) {
                  commands[g.localSlot] = local
                  commands[0] = undefined
                }
                g.tick(commands)
                elapsed -= dt
                kick.current.fill(false)
              }
            } else kick.current.fill(false)
          }
          net?.sync(local)
          if (g.phase === "ready") record.active = false
          if (g.phase === "countdown" && !record.active) {
            record.reset()
            record.chassis = [...g.chassis]
            hits = g.impacts
            kicks = g.kicks
          }
          if (record.active && g.phase === "goal") record.mark("Gol " + g.score.join("–"))
          if (g.phase === "live" && !g.paused && !net?.recovering)
            record.sample(
              delta,
              [...g.robots.slice(0, g.count), g.ball].map((b) => b.translation()),
              g.localSlot,
              3,
              1.75,
              () =>
                [...g.robots.slice(0, g.count), g.ball].map((body) => {
                  const p = body.translation(),
                    q = body.rotation()
                  return [p.x, p.y, p.z, q.x, q.y, q.z, q.w]
                }),
            )
          else record.last = undefined
          if (g.phase === "finished" && record.active)
            record.finish({
              game: "Soccer",
              matchId: net && g.humans === (1 << g.count) - 1 ? g.matchId : undefined,
              slot: g.localSlot,
              link: linkSummary(net?.stats),
              mode: (net ? "Online" : g.humans === 1 ? "Solo" : "Lokal") + (g.count === 4 ? " 2v2" : " 1v1"),
              side: g.localSlot % 2,
              score: g.score,
              possession: [...g.possession],
              saves: [...g.saves],
              shots: [...g.shots],
              onTarget: [...g.onTarget],
              hits: g.impacts - hits,
              kicks: g.kicks - kicks,
              winner: g.winner,
            })
          sound.update(
            g.phase,
            Math.ceil(g.timer),
            g.paused,
            g.robots.slice(0, g.count).map((r, i) => {
              const v = r.linvel()
              return {
                ...r.translation(),
                omega:
                  (Math.hypot(v.x, v.z) + 0.07 * Math.abs(r.angvel().y)) / (g.chassis[i] ? 0.029 : 0.035),
              }
            }),
            g.impacts,
            g.kicks,
            g.ball.translation().x * 0.3,
          )
          const state = snapshot(g)
          if (state !== last) {
            if (!playing) view.draw(0, true)
            publish(state)
            last = state
          }
          drawTime += playing ? delta : 0
          if (!document.hidden && now - rendered >= 1000 / fps - 1) {
            view.draw(drawTime, false, remote && g.phase === "live" && !g.paused && !net.recovering ? net.lead(now) : 0, remote ? local.drive : undefined)
            rendered = now
            drawTime = 0
          }
        }
        frame = requestAnimationFrame(animate)
      })
      .catch(() => {
        if (!closed) fail(true)
      })
    return () => {
      network.current?.close()
      network.current = null
      sound.dispose()
      closed = true
      cancelAnimationFrame(frame)
      scene.current?.dispose()
      scene.current = null
      match.current?.dispose()
      match.current = null
      document.removeEventListener("visibilitychange", visibility)
      window.removeEventListener("pagehide", park)
      window.removeEventListener("keydown", key)
      window.removeEventListener("keyup", key)
      window.removeEventListener("blur", blur)
    }
  }, [])
  const g = match.current,
    ready = !g || g.phase === "ready",
    finished = g?.phase === "finished"
  useEffect(() => {
    scene.current?.setView(top, locked)
  }, [top, locked, g])
  const hideCamera = useCompactHud(!ready && !finished && !g?.paused)
  const [backup, backupSet] = useState(() => checkpoint<ReturnType<typeof localFrame>>("soccer"))
  useMatchGuard((!ready && !finished) || !!room, !!room?.host, () => {
    if (!room && !g?.paused) pause()
  })
  useEffect(() => {
    if (!g || room || ready || finished) return
    backupSet(undefined)
    const write = () =>
      checkpoint("soccer", g.phase === "ready" || g.phase === "finished" ? null : localFrame(g))
    write()
    const id = setInterval(write, 1000)
    window.addEventListener("pagehide", write)
    return () => {
      if (["ready", "finished"].includes(g.phase)) checkpoint("soccer", null)
      clearInterval(id)
      window.removeEventListener("pagehide", write)
    }
  }, [ready, finished, g, room])
  const size = g?.count ?? count
  const format = size === 2 ? "1 vs 1" : "2 vs 2"
  useEffect(() => {
    if (!g || !ready || network.current) return
    g.configure(count, online ? 1 : (1 << players) - 1)
    scene.current?.setView(top, locked)
    refresh((v) => v + 1)
  }, [count, players, g, ready, online, top, locked, room])
  function leave(reason = "") {
    network.current?.close()
    network.current = null
    if (g) {
      g.localSlot = 0
      g.power = [...powers]
      g.chassis = [...skins]
      setup()
    }
    setMessage(reason)
    refresh((v) => v + 1)
  }
  const returningSeat = useRef<ReturnType<typeof takeSeat>>(undefined)
  useEffect(() => {
    returningSeat.current = takeSeat("soccer")
  }, [])
  useEffect(() => {
    if (!g || !returningSeat.current) return
    const seat = returningSeat.current
    returningSeat.current = undefined
    setOnline(true)
    connect(false, seat.code, seat.token)
  }, [g])
  function connect(host: boolean, autoCode?: string, token?: string) {
    if (!g || network.current) return
    setMessage("")
    const session = new SoccerRoom(
      host,
      autoCode ?? (host ? newCode() : code),
      g,
      () => {
        refresh((v) => v + 1)
        scene.current?.draw(0, true)
      },
      leave,
      token ? "auto" : autoCode ? "purple" : team,
    )
    if (token) session.resume(token)
    network.current = session
    refresh((v) => v + 1)
    void session.open()
  }
  function start() {
    if (!g || (room && (!room.host || !room.allReady))) return
    keys.current.clear()
    kick.current.fill(false)
    g.start()
    publish(snapshot(g))
    window.scrollTo(0, 0)
  }
  function setup() {
    if (!g) return
    g.paused = false
    g.phase = "ready"
    g.place(false)
    g.score = [0, 0]
    g.time = 180
    publish(snapshot(g))
    scene.current?.setView(top, locked)
  }
  const names = ["Biru", "Ungu"]
  const time = Math.ceil(g?.time ?? 180)
  return (
    <main data-online={online} className={"football " + (ready ? "football-ready" : "in-match")}>
      {ready && g && !online && backup && (
        <Restore
          resume={() => {
            if (resumeLocal(g, backup)) {
              setCount(g.count)
              setPlayers(Math.round(Math.log2(g.humans + 1)))
              publish(snapshot(g))
              scene.current?.draw(0, true)
            }
            backupSet(undefined)
            checkpoint("soccer", null)
          }}
          cancel={() => {
            checkpoint("soccer", null)
            backupSet(undefined)
          }}
        />
      )}
      <dialog ref={picker} aria-label="Model Soccer" className="model-picker">
        <header>
          <h2>Model Soccer</h2>
          <button onClick={() => picker.current?.close()}>Tutup</button>
        </header>
        <p>Dua sasis, massa dan penggerak setara. Saat bergabung online, kamu membawa pilihan P1.</p>
        {skins.slice(0, size).map((v, i) => (
          <div key={i} className="rs">
            <small>
              P{i + 1} · {names[i % 2]}
            </small>
            <div className="rs-grid">
              {["RS Arus · 2 roda", "RS Laju · 4 roda"].map((name, j) => (
                <button
                  key={name}
                  aria-pressed={v === !!j}
                  onClick={() => {
                    if (!g || room) return
                    const updated = skins.map((old, k) => (i === k ? !!j : old))
                    g.chassis = [...updated]
                    save("soccer-model", updated)
                    setSkins(updated)
                    scene.current?.draw(0, true)
                  }}
                >
                  {name}
                </button>
              ))}
              <button
                onClick={() => {
                  picker.current?.close()
                  setTop(false)
                  setLock(false)
                  scene.current?.inspect(i)
                }}
              >
                Lihat P{i + 1} ↗
              </button>
            </div>
            <label>
              Daya tendang P{i + 1}
              <select
                value={powers[i]}
                onChange={(e) => {
                  if (!g || room) return
                  const next = powers.map((n, k) => (k === i ? +e.target.value : n))
                  changePower(next)
                  save("kick-power", next)
                  g.power = [...next]
                }}
              >
                {[40, 60, 80, 100].map((v) => (
                  <option key={v} value={v}>
                    {v}%
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
      </dialog>
      <section className="stage">
        {!g && !error && (
          <span className="rs-loading" role="status">
            Menyiapkan arena…
          </span>
        )}
        <div className="canvas" ref={host} />
        <div className="football-score">
          <strong>Biru</strong>
          <b>{g?.score[0] ?? 0}</b>
          <time>
            {String(Math.floor(time / 60)).padStart(2, "0")}:{String(time % 60).padStart(2, "0")}
          </time>
          <b>{g?.score[1] ?? 0}</b>
          <strong>Ungu</strong>
          {room && (
            <small
              className="rs-ping"
              data-link={room.stats?.level}
              title={room.connectionDetails()}
              data-high={room.rtt !== undefined && room.rtt >= 120}
            >
              {room.migrated && room.host ? "Host baru · " : ""}
              {room.rtt === undefined ? "Online" : room.rtt + " ms"}
            </small>
          )}
        </div>
        <div className="stage-actions">
          {!ready && !finished && !g?.paused && (
            <button
              className="pause"
              data-options="true"
              aria-label={guest ? "Keluar room" : "Jeda"}
              onClick={
                guest
                  ? () => {
                      if (confirm("Keluar dari pertandingan?")) leave()
                    }
                  : pause
              }
            >
              {guest ? "Keluar" : <Pause />}
            </button>
          )}
          {fullButton}
        </div>
        {hideCamera && <ShowCamera />}
        <div className="tools" data-compact={hideCamera}>
          <button
            aria-pressed={!top}
            onClick={() => {
              setTop(false)
              scene.current?.reset()
            }}
          >
            <Box />
            Orbit
          </button>
          <button aria-pressed={top} onClick={() => setTop(true)}>
            <Scan />
            Atas
          </button>
          <button
            aria-label={locked ? "Buka kamera" : "Kunci kamera"}
            disabled={top}
            onClick={() => setLock(!locked)}
          >
            {locked ? <Lock /> : <LockOpen />}
          </button>
          <button
            aria-label="Atur ulang kamera"
            onClick={() => {
              setTop(false)
              scene.current?.reset()
            }}
          >
            <RotateCcw />
          </button>
        </div>
        {room?.recovering && !ready && (
          <div className="overlay verdict">
            <h2>Menyambungkan pemain…</h2>
            <p>Menunggu hingga 60 detik agar pemain kembali.</p>
          </div>
        )}
        {error && <GraphicsError />}
        {g && !ready && !g.paused && !finished && (
          <>
            <div className={"touch-controls " + (solo ? "solo" : "duo")}>
              {(solo ? [0] : [0, 1]).map((i) => (
                <TouchPad
                  key={i}
                  player={i}
                  team={room ? g.localSlot % 2 : i}
                  power={0.83}
                  slow={controls[i].binding.percent / 100}
                  deadzone={controls[i].deadzone}
                  output={touch.current}
                  kick={() => (kick.current[i] = true)}
                />
              ))}
            </div>
            {g.phase !== "live" && (
              <div className="count" role="status">
                <div>
                  <small>Soccer · {format}</small>
                  <strong>
                    {g.phase === "goal"
                      ? "Gol " + names[g.scorer] + "!"
                      : g.phase === "restart"
                        ? "Bola tertahan"
                        : "Siap bermain"}
                  </strong>
                  <span>{g.phase === "restart" ? "Mulai dari zona putih" : "Arena Lintas"}</span>
                </div>
                {g.phase !== "goal" && <b key={Math.ceil(g.timer)}>{Math.ceil(g.timer)}</b>}
              </div>
            )}
          </>
        )}
        {g && (finished || g.paused) && (
          <div className="overlay verdict" role="status">
            <small>{finished ? "HASIL SOCCER" : "SOCCER · " + format}</small>
            <h2>
              {finished ? (g.winner < 0 ? "Seri" : names[g.winner] + " menang") : "Pertandingan dijeda"}
            </h2>
            <p>Biru {g.score.join(" – ")} Ungu</p>
            <small>
              Tendangan {g.shots.join(" / ")} · Mengarah ke gawang {g.onTarget.join(" / ")} · Penyelamatan{" "}
              {g.saves.join(" / ")} · Kontrol bola {g.possession.map((t) => t.toFixed(1)).join(" / ")} dtk
            </small>
            {guest ? (
              <p>Menunggu host…</p>
            ) : (
              <button className="primary resume" onClick={finished ? start : pause}>
                <Play />
                {finished ? "Main lagi" : "Lanjutkan"}
              </button>
            )}
            <Replay game="Soccer" record={record} />
            <button onClick={() => (guest ? leave() : setup())}>
              {guest ? "Keluar room" : "Kembali ke persiapan"}
            </button>
          </div>
        )}
      </section>
      {ready && (
        <aside>
          <div className="rs-options">
            <section>
              <small>ARENA LINTAS · 3 MENIT</small>
              <div className="football-modes">
                {[2, 4].map((n) => (
                  <button
                    key={n}
                    disabled={!!room}
                    aria-pressed={size === n}
                    onClick={() => {
                      setCount(n)
                      setPlayers(Math.min(n, players))
                    }}
                  >
                    {n / 2} vs {n / 2}
                  </button>
                ))}
              </div>
              <p className="inspect-robot">
                <button disabled={!g || !!room} onClick={() => picker.current?.showModal()}>
                  Model robot
                </button>{" "}
                {names.map((name, i) => (
                  <button
                    key={name}
                    style={{ color: i ? "#7835c2" : "#2356c4", marginLeft: 8 }}
                    onClick={() => {
                      setTop(false)
                      setLock(false)
                      scene.current?.inspect(i)
                    }}
                  >
                    {name} ↗
                  </button>
                ))}
              </p>
            </section>
            <section>
              <div className="football-modes">
                <button
                  disabled={!!room}
                  aria-pressed={!online && solo}
                  onClick={() => {
                    setOnline(false)
                    setPlayers(1)
                  }}
                >
                  <Bot />
                  Solo
                </button>
                <button
                  disabled={!!room}
                  aria-pressed={!online && !solo}
                  onClick={() => {
                    setOnline(false)
                    setPlayers(2)
                  }}
                >
                  <Users />
                  Lokal
                </button>
                <button aria-pressed={online} onClick={() => setOnline(true)}>
                  <Globe />
                  Online
                </button>
              </div>
              {online ? (
                room ? (
                  <p>
                    {room.connected ? (
                      <>
                        <button
                          className="soccer-code"
                          title="Salin kode"
                          onClick={() =>
                            navigator.clipboard.writeText(room.code).then(
                              () => setMessage("Kode disalin"),
                              () => setMessage(room.code),
                            )
                          }
                        >
                          {room.code}
                        </button>{" "}
                        <Invite game="Soccer" code={room.code} /> · Kamu P{g!.localSlot + 1}{" "}
                        {g!.localSlot % 2 ? "Ungu" : "Biru"} · {g!.humans.toString(2).split("1").length - 1}/
                        {size}
                      </>
                    ) : (
                      "Menghubungkan…"
                    )}{" "}
                    {room.stats && <small data-link={room.stats.level}>{room.stats.detail}</small>}
                    <button onClick={() => leave()}>Keluar</button>
                    {room.connected && <span className="seat-list">
                      {Array.from({length: size}, (_, i) => <span key={i} data-team={i%2}>
                        P{i+1} · {room.seatStatus(i)}
                      </span>)}
                    </span>}
                  </p>
                ) : (
                  <div className="join-soc">
                    <input
                      aria-label="Kode room"
                      value={code}
                      placeholder="Kode room"
                      maxLength={9}
                      onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ""))}
                    />
                    <button disabled={!g || code.length !== 9} onClick={() => connect(false)}>
                      Gabung
                    </button>
                    <Watch code={code} game="Soccer" />
                    <label>
                      Tim saat gabung{" "}
                      <select
                        aria-label="Pilihan tim"
                        value={team}
                        onChange={(e) => chooseTeam(e.target.value)}
                      >
                        <option value="auto">Otomatis</option>
                        <option value="blue">Biru · 2v2</option>
                        <option value="purple">Ungu</option>
                        <option value="1">P2 · Ungu</option>
                        <option value="2">P3 · Biru</option>
                        <option value="3">P4 · Ungu</option>
                      </select>
                    </label>
                    {g && <Quick pool={"soccer-" + size} join={connect} />}
                    <Lobby game="Soccer" pick={setCode} />
                  </div>
                )
              ) : !solo && size === 4 ? (
                <div className="football-modes seats">
                  {[2, 3, 4].map((n) => (
                    <button key={n} aria-pressed={players === n} onClick={() => setPlayers(n)}>
                      {n} pemain
                    </button>
                  ))}
                </div>
              ) : (
                <p>
                  {solo ? "P1 melawan bot" : "P1 melawan P2"}
                  {size === 4 ? " · Rekan bot" : ""}
                </p>
              )}
              {ready && room?.host && room.connected && g && g.humans !== (1 << size) - 1 && (
                <Lobby game="Soccer" code={room.code} />
              )}
            </section>
            <section>
              <strong>
                {online
                  ? room
                    ? guest
                      ? room.ready ? "Menunggu host" : "Tekan Siap untuk bermain"
                      : "Bagikan kode room"
                    : "Main dari perangkat berbeda"
                  : "Putar robot ke tengah"}
              </strong>
              <p>
                {online
                  ? message || (room ? "Pindah tab menjeda laga hingga 60 detik." : "Slot kosong diisi bot. P1 & P3 biru, P2 & P4 ungu.")
                  : matchMedia("(pointer: coarse)").matches
                    ? "Geser stik untuk bergerak · Ketuk Tendang di depan bola"
                    : solo
                      ? "WASD + Spasi · Stik " + buttons[soccerKick(controls[0])] + " untuk tendang"
                      : "P1 WASD + Spasi · P2 Panah + Enter" +
                        (players > 2 ? " · P3 IJKL + U" : "") +
                        (players > 3 ? " · P4 TFGH + R" : "")}
              </p>
              <button onClick={help}>Panduan Soccer ↗</button>
            </section>
          </div>
          <div className="launch">
            <button
              className="primary"
              disabled={!g || error || (!!room && (!room.connected || (!guest && !room.allReady)))}
              onClick={() => (online && !room ? connect(true) : room && guest ? room.toggleReady() : start())}
            >
              {!g ? "Memuat…" : online && !room ? "Buat room" : guest ? room?.ready ? "Batal siap" : "Siap" : room && !room.allReady ? "Menunggu pemain" : "Mulai Soccer"}
              <ArrowRight />
            </button>
          </div>
        </aside>
      )}
    </main>
  )
}
