import { useEffect, useState, useRef, type ReactNode } from "react"
import { ArrowRight, Box, Scan, Lock, LockOpen, RotateCcw, Pause, Play, Users, Bot } from "lucide-react"
import { type Drive, keyboardDrive, padDrive, keyboardLayouts } from "./input"
import { TouchPad } from "./TouchPad"
import { getPads, type Controller } from "./runtime"
import { initPhysics } from "./simulation"
import { SoccerGame, dt, type Command } from "./soccer"
import { soccerScene } from "./soccerScene"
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
  const host = useRef<HTMLDivElement>(null)
  const match = useRef<SoccerGame | null>(null),
    scene = useRef<ReturnType<typeof soccerScene> | null>(null)
  const liveControls = useRef(controls)
  liveControls.current = controls
  const [solo, setSolo] = useState(true),
    [top, setTop] = useState(false),
    [locked, setLock] = useState(false)
  const [error, fail] = useState(false)
  const [, publish] = useState("")
  const touch = useRef<Drive[]>([
      [0, 0],
      [0, 0],
    ]),
    kick = useRef([false, false])
  const keys = useRef(new Set<string>())
  function pause() {
    const g = match.current
    if (!g || g.phase === "ready" || g.phase === "finished") return
    keys.current.clear()
    kick.current.fill(false)
    g.paused = !g.paused
    publish(snapshot(g))
  }
  useEffect(() => {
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
      const index = ["Space", "Enter"].indexOf(e.code)
      if (index !== -1 || keyboardLayouts.flat().some((k) => k === e.code)) {
        e.preventDefault()
        keys.current.add(e.code)
        if (index !== -1 && !e.repeat) {
          const slot = g.solo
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
      if (match.current && !match.current.paused) pause()
    }
    window.addEventListener("keydown", key)
    window.addEventListener("keyup", key)
    window.addEventListener("blur", blur)
    initPhysics()
      .then(() => {
        if (closed) return
        const g = new SoccerGame()
        match.current = g
        const view = soccerScene(host.current!, g)
        scene.current = view
        let previous = performance.now(),
          elapsed = 0,
          last = ""
        const animate = (now: number) => {
          frame = requestAnimationFrame(animate)
          const delta = Math.min(0.08, (now - previous) / 1000)
          previous = now
          const playing = !g.paused && g.phase !== "ready" && g.phase !== "finished"
          if (playing) {
            const pads = getPads()
            const commands: Command[] = liveControls.current.slice(0, g.solo ? 1 : 2).map((c, i) => {
              const pad = pads.find((p) => p.index === c.pad)
              const other = 1 - i
              const singleKeyboard = g.solo || liveControls.current[other].pad !== null
              const kb = keyboardDrive(keys.current, i, 0.83, "soccer")
              const keyboard =
                singleKeyboard && !kb.some(Boolean) ? keyboardDrive(keys.current, other, 0.83, "soccer") : kb
              const drive = touch.current[i].some(Boolean)
                ? touch.current[i]
                : pad
                  ? padDrive(pad, c.mode, 0.83, c.deadzone, c.invert, c.binding, "soccer")
                  : keyboard
              return { drive, kick: !!pad?.buttons[2]?.pressed || kick.current[i] }
            })
            elapsed += delta
            while (elapsed >= dt) {
              g.tick(commands)
              elapsed -= dt
              kick.current.fill(false)
            }
          }
          const state = snapshot(g)
          if (state !== last) {
            publish(state)
            last = state
          }
          view.draw(playing ? delta : 0)
        }
        frame = requestAnimationFrame(animate)
      })
      .catch(() => {
        if (!closed) fail(true)
      })
    return () => {
      closed = true
      cancelAnimationFrame(frame)
      scene.current?.dispose()
      scene.current = null
      match.current?.dispose()
      match.current = null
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
  useEffect(() => {
    if (g && ready) {
      g.solo = solo
      scene.current?.setView(top, locked)
    }
  }, [solo, g, ready, top, locked])
  function start() {
    if (!g) return
    keys.current.clear()
    kick.current.fill(false)
    g.start(solo)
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
  const names = ["Merah", "Biru"]
  const time = Math.ceil(g?.time ?? 180)
  return (
    <main className={"football " + (ready ? "football-ready" : "in-match")}>
      <section className="stage">
        <div className="canvas" ref={host} />
        <div className="football-score">
          <strong>Merah</strong>
          <b>{g?.score[0] ?? 0}</b>
          <time>
            {String(Math.floor(time / 60)).padStart(2, "0")}:{String(time % 60).padStart(2, "0")}
          </time>
          <b>{g?.score[1] ?? 0}</b>
          <strong>Biru</strong>
        </div>
        <div className="stage-actions">
          {!ready && !finished && (
            <button className="pause" data-options="true" aria-label="Jeda" onClick={pause}>
              <Pause />
            </button>
          )}
          {fullButton}
        </div>
        <div className="tools">
          <button aria-pressed={!top} onClick={() => setTop(false)}>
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
        {error && <div className="overlay">Lapangan gagal dimuat. Periksa dukungan WebGL 2.</div>}
        {g && !ready && !g.paused && !finished && (
          <>
            <div className={"touch-controls " + (solo ? "solo" : "duo")}>
              {(solo ? [0] : [0, 1]).map((i) => (
                <TouchPad
                  key={i}
                  player={i}
                  power={0.83}
                  slow={0.35}
                  output={touch.current}
                  kick={() => (kick.current[i] = true)}
                />
              ))}
            </div>
            {g.phase !== "live" && (
              <div className="count" role="status">
                <div>
                  <small>Soccer · 2 vs 2</small>
                  <strong>
                    {g.phase === "goal"
                      ? "Gol " + names[g.scorer] + "!"
                      : g.phase === "restart"
                        ? "Bola tertahan"
                        : "Siap bermain"}
                  </strong>
                  <span>{g.phase === "restart" ? "Mulai dari zona putih" : "Harpastum Arena"}</span>
                </div>
                {g.phase !== "goal" && <b key={Math.ceil(g.timer)}>{Math.ceil(g.timer)}</b>}
              </div>
            )}
          </>
        )}
        {g && (finished || g.paused) && (
          <div className="overlay verdict" role="status">
            <small>{finished ? "HASIL SOCCER" : "SOCCER · 2 VS 2"}</small>
            <h2>
              {finished ? (g.winner < 0 ? "Seri" : names[g.winner] + " menang") : "Pertandingan dijeda"}
            </h2>
            <p>Merah {g.score.join(" – ")} Biru</p>
            <button className="primary resume" onClick={finished ? start : pause}>
              <Play />
              {finished ? "Main lagi" : "Lanjutkan"}
            </button>
            <button onClick={setup}>Kembali ke persiapan</button>
          </div>
        )}
      </section>
      {ready && (
        <aside>
          <section>
            <small>SOCCER / 2 VS 2</small>
            <h2>Harpastum Arena</h2>
            <p>3 × 1,75 m · 3 menit</p>
          </section>
          <section>
            <div className="football-modes">
              <button aria-pressed={solo} onClick={() => setSolo(true)}>
                <Bot />
                Solo
              </button>
              <button aria-pressed={!solo} onClick={() => setSolo(false)}>
                <Users />
                Berdua
              </button>
            </div>
            <p>
              {solo
                ? "Kamu P1 merah, dibantu satu bot."
                : "P1 merah dan P2 biru, masing-masing dibantu satu bot."}
            </p>
          </section>
          <section>
            <strong>Putar robot ke tengah</strong>
            <p>
              {matchMedia("(pointer: coarse)").matches
                ? "Geser stik untuk bergerak. Tekan Tendang saat bola di depan."
                : "P1 · WASD + Spasi" + (solo ? "" : " / P2 · Panah + Enter") + " · Stik □ untuk tendang"}
            </p>
            <button onClick={help}>Panduan Soccer ↗</button>
          </section>
          <div className="launch">
            <button className="primary" disabled={!g || error} onClick={start}>
              {g ? "Mulai Soccer" : "Memuat…"}
              <ArrowRight />
            </button>
          </div>
        </aside>
      )}
    </main>
  )
}
