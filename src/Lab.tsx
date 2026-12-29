import { useEffect, useRef, useState } from "react"
import { Track, events, course, maze, gates, type EventName } from "./track"
import { read, save } from "./preferences"
import { Cup } from "./Cup"
import { Flag, Timer, Trophy, RotateCcw, Play } from "lucide-react"
import "./lab.css"
const instructions: Record<EventName, string> = {
  "Line Follower": "Ikuti garis putih hingga finis. Setel kecepatan dan koreksi kemudi robot otomatis.",
  "Maze Solver":
    "Lewati empat dinding tanpa menyentuhnya. Bandingkan navigasi otomatis dengan kendali manual.",
  Slalom: "Lewati lingkaran kuning secara berurutan. Gunakan gas pendek untuk berbelok tajam.",
  "Robo Rugby": "Dorong bola oval melewati garis kuning di ujung kanan.",
  Sprint: "Akselerasi dari garis start sampai garis finis di kanan.",
  Reaksi: "Tunggu lampu hijau, lalu tekan maju atau Spasi secepatnya.",
  Penalti: "Dekati bola, arahkan ke gawang kuning, lalu tekan Spasi untuk menendang.",
  Kiper: "Bola datang dari kiri. Gerakkan kiper ke atas atau bawah untuk memblokirnya.",
}
type Entry = { name: string; seconds: number; auto: boolean }
const stamp = (n: number) => n.toFixed(3).replace(".", ",") + " s"
function Board({ game: g }: { game: Track }) {
  const m = g.mode,
    r = g.robot
  const football = m === "Penalti" || m === "Kiper"
  return (
    <svg role="img" aria-label={m + " · lintasan dari atas"} viewBox="-8 -8 736 376" className="lab-view">
      <defs>
        <pattern id="lines" width="30" height="30" patternUnits="userSpaceOnUse">
          <path d="M0 30V0H30" stroke="#bddaff" opacity=".14" fill="none" />
        </pattern>
        <pattern id="wall" width="10" height="10" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#657ba6" />
          <path d="M2 0V10" stroke="#304570" strokeWidth="4" />
        </pattern>
        <linearGradient id="body">
          <stop stopColor="#78cdff" />
          <stop offset="1" stopColor="#3256ff" />
        </linearGradient>
      </defs>
      <rect
        width="720"
        height="360"
        rx="10"
        fill={football ? "#125448" : "#101c35"}
        stroke="#50638a"
        strokeWidth="3"
      />
      <rect width="720" height="360" rx="10" fill="url(#lines)" />
      <text x="20" y="26" fill="#9eb8e1" fontWeight="bold" fontSize="12" letterSpacing="2">
        ROBOTSIM / {m.toUpperCase()}
      </text>
      {m === "Line Follower" && (
        <polyline
          points={course.join(" ")}
          fill="none"
          stroke="#edf6ff"
          strokeWidth="9"
          strokeLinejoin="round"
        />
      )}
      {m === "Maze Solver" &&
        maze.map(([x, y, width, height]) => (
          <rect key={x} {...{ x, y, width, height }} fill="url(#wall)" stroke="#96aee0" />
        ))}
      {m === "Slalom" &&
        gates.map(([x, y], i) => (
          <g key={i}>
            <circle
              cx={x}
              cy={y}
              r="33"
              fill="none"
              strokeWidth="4"
              stroke={i === g.next ? "#ffe46c" : i < g.next ? "#47ebbf" : "#536993"}
            />
            <text x={x} y={y + 6} fontSize="17" textAnchor="middle" fill="white">
              {i + 1}
            </text>
          </g>
        ))}
      {m === "Reaksi" ? (
        <circle
          cx="360"
          cy="180"
          r="64"
          stroke="#546385"
          strokeWidth="10"
          fill={g.elapsed >= g.light ? "#46f4ba" : "#e55157"}
        />
      ) : (
        <path
          d={football ? "M687 112V248" : "M682 10V350"}
          stroke="#ffe46c"
          strokeWidth="7"
          strokeDasharray={football ? "" : "7 4"}
        />
      )}
      {football && <path d="M687 64H524V296H687" fill="none" stroke="#c4efe7" strokeWidth="2" />}
      {(football || m === "Robo Rugby") && (
        <ellipse
          cx={g.ball.x}
          cy={g.ball.y}
          rx={football ? 11 : 15}
          ry="11"
          fill="#ffe465"
          stroke="#fff"
          strokeWidth="2"
        />
      )}
      <polyline
        points={g.path.map((p) => p.x + "," + p.y).join(" ")}
        fill="none"
        stroke="#43eaca"
        strokeWidth="3"
      />
      <g transform={`translate(${r.x} ${r.y}) rotate(${(g.angle * 180) / Math.PI})`}>
        <rect
          x="-16"
          y="-13"
          width="32"
          height="26"
          rx="5"
          fill="url(#body)"
          stroke="white"
          strokeWidth="2"
        />
        {[-17, 10].map((y) => (
          <rect key={y} x="-12" y={y} width="19" height="7" rx="2" fill="#101525" stroke="#7d8aa6" />
        ))}
        <path d="M-3 -7L7 0L-3 7" fill="none" stroke="white" strokeWidth="4" />
        <path d="M18 -13V13" stroke="#7df8eb" strokeWidth="4" />
      </g>
    </svg>
  )
}
function Trial({ mode }: { mode: EventName }) {
  const autonomous = mode === "Line Follower" || mode === "Maze Solver"
  const [auto, toggle] = useState(autonomous),
    [pace, setPace] = useState(155),
    [gain, setGain] = useState(5)
  const [initial] = useState(() => new Track(mode))
  const g = useRef(initial)
  const keys = useRef(new Set<string>())
  const [, draw] = useState(0)
  const [running, run] = useState(false)
  const key = "rank:" + mode
  const [scores, update] = useState(() => read<Entry[]>(key, []))
  const [name] = useState(() => read("player", { name: "Pilot" }).name)
  function start() {
    keys.current.clear()
    g.current = Object.assign(new Track(mode), { pace, gain, auto, status: "Jalan" })
    run(true)
  }
  useEffect(() => {
    if (!running) return
    let frame = 0,
      last = performance.now(),
      bank = 0
    const k = keys.current,
      game = g.current
    function input(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return
      if (
        ![
          "KeyW",
          "KeyS",
          "KeyA",
          "KeyD",
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "Space",
        ].includes(e.code)
      )
        return
      e.preventDefault()
      if (e.type === "keydown") k.add(e.code)
      else k.delete(e.code)
    }
    const stop = () => {
      k.clear()
      game.status = "Dihentikan"
      run(false)
    }
    function tick(t: number) {
      if (document.querySelector("dialog[open]")) return stop()
      bank += Math.min(0.1, (t - last) / 1000)
      last = t
      const pad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p?.connected)
      const axis = (i: number) => (Math.abs(pad?.axes[i] ?? 0) > 0.12 ? pad!.axes[i] : 0)
      const gas =
        Number(k.has("KeyW") || k.has("ArrowUp")) - Number(k.has("KeyS") || k.has("ArrowDown")) || -axis(1)
      const steer =
        Number(k.has("KeyD") || k.has("ArrowRight")) - Number(k.has("KeyA") || k.has("ArrowLeft")) ||
        axis(2) ||
        axis(0)
      while (bank >= 1 / 120) {
        game.step(gas, steer, k.has("Space") || !!pad?.buttons[2]?.pressed, 1 / 120)
        bank -= 1 / 120
      }
      draw((n) => n + 1)
      if (game.status === "Jalan") frame = requestAnimationFrame(tick)
      else {
        run(false)
        if (game.status === "Selesai") {
          const rows = [...scores, { name, seconds: game.score, auto }]
            .sort((a, b) => a.seconds - b.seconds)
            .slice(0, 10)
          update(rows)
          save(key, rows)
        }
      }
    }
    frame = requestAnimationFrame(tick)
    window.addEventListener("keydown", input)
    window.addEventListener("keyup", input)
    window.addEventListener("blur", stop)
    return () => {
      cancelAnimationFrame(frame)
      k.clear()
      window.removeEventListener("keydown", input)
      window.removeEventListener("keyup", input)
      window.removeEventListener("blur", stop)
    }
  }, [running])
  const game = g.current
  return (
    <div className="lab-body" data-running={running}>
      <section>
        <div className="lab-head">
          <h2>{mode}</h2>
          <b>
            <Timer /> {stamp(mode === "Reaksi" ? Math.max(0, game.score) : game.elapsed)}
          </b>
        </div>
        <Board game={game} />
        <div className="lab-head">
          <strong role="status">
            {game.status === "Jalan" && mode === "Reaksi"
              ? game.score >= 0
                ? "Sekarang!"
                : "Tunggu…"
              : game.status}
          </strong>
          <button
            className="primary"
            onClick={() => {
              if (running) {
                game.status = "Dihentikan"
                run(false)
              } else start()
            }}
          >
            {running ? <RotateCcw /> : <Play />}
            {running ? "Hentikan" : "Mulai uji"}
          </button>
        </div>
        {!auto && (
          <div className="lab-keys">
            {[
              ["KeyA", "←"],
              ["KeyW", "↑"],
              ["KeyS", "↓"],
              ["KeyD", "→"],
              ["Space", "Aksi"],
            ].map(([code, label]) => (
              <button
                key={code}
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  keys.current.add(code)
                }}
                onLostPointerCapture={() => keys.current.delete(code)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <p>{instructions[mode]}</p>
        {autonomous && (
          <label>
            <input
              type="checkbox"
              checked={auto}
              disabled={running}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            Navigasi otomatis
          </label>
        )}
        {auto && (
          <div className="rs-grid">
            <label>
              Laju · {pace}
              <input
                disabled={running}
                type="range"
                min={80}
                max={260}
                step={5}
                value={pace}
                onChange={(e) => setPace(+e.target.value)}
              />
            </label>
            <label>
              Koreksi · {gain}
              <input
                disabled={running}
                type="range"
                min={1}
                max={10}
                value={gain}
                onChange={(e) => setGain(+e.target.value)}
              />
            </label>
          </div>
        )}
        {!auto && <p>WASD / panah · Spasi untuk aksi · Stik analog atau tombol layar</p>}
      </section>
      <section>
        <h3>
          <Trophy /> Peringkat lokal
        </h3>
        <p>{name} · 10 waktu terbaik</p>
        {!scores.length && <p>Selesaikan lintasan untuk mencatat waktu pertama.</p>}
        {scores.map((s, i) => (
          <div className="lab-row" key={i}>
            <small>{i + 1}</small>
            <span>
              {s.name} {s.auto ? "· Auto" : ""}
            </span>
            <b>{stamp(s.seconds)}</b>
          </div>
        ))}
      </section>
    </div>
  )
}
export function Lab() {
  const [mode, pick] = useState<EventName | null>(null)
  const today = events[Math.floor(Date.now() / 86400000) % events.length]
  return (
    <main className="lab">
      <div className="lab-wrap">
        <div className="lab-head">
          <h1>Arena latihan</h1>
          <button onClick={() => pick(today)}>
            <Flag /> Hari ini · {today}
          </button>
        </div>
        <div className="lab-tabs">
          <button aria-pressed={!mode} onClick={() => pick(null)}>
            Piala
          </button>
          {events.map((m) => (
            <button key={m} aria-pressed={m === mode} onClick={() => pick(m)}>
              {m}
            </button>
          ))}
        </div>
        {mode ? (
          <Trial key={mode} mode={mode} />
        ) : (
          <div className="lab-body">
            <Cup />
            <section>
              <h3>Kompetisi di satu perangkat</h3>
              <p>
                Daftarkan empat peserta. Mainkan dua semifinal dan satu final di Sumo atau Soccer. Bagan
                disimpan di browser ini.
              </p>
              <p>
                Untuk latihan mandiri, pilih lintasan di atas. Mode 2D menggunakan aturan sederhana dan tidak
                mengubah setelan motor Sumo.
              </p>
            </section>
          </div>
        )}
      </div>
    </main>
  )
}
