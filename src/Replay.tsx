import { useEffect, useState, useRef } from "react"
import { lazy, Suspense } from "react"
const Review = lazy(() => import("./Review3D").then((m) => ({ default: m.Review3D })))
import type { Recorder, Sample, Sport } from "./record"
export function Radar({ sample, game }: { sample: Sample; game: Sport }) {
  const sumo = game === "Sumo",
    w = sumo ? 175 : 300
  return (
    <svg
      role="img"
      aria-label="Posisi robot dilihat dari atas"
      viewBox={`-14 -14 ${w + 28} 203`}
      style={{ width: "100%", height: "min(30vh,260px)", display: "block" }}
    >
      {sumo ? (
        <circle cx={87.5} cy={87.5} r={87.5} fill="#202c49" stroke="white" strokeWidth="4" />
      ) : (
        <>
          <rect width={300} height={175} fill="#18644d" stroke="white" />
          <path d="M150 0V175 M0 70v35 M300 70v35" stroke="white" strokeWidth="3" />
          <circle cx={150} cy={87.5} r={32} fill="none" stroke="white" />
        </>
      )}
      {sample.xy.map(([x, y], i) =>
        !sumo && i === sample.xy.length - 1 ? (
          <circle key={i} cx={x * w} cy={y * 175} r={4} fill="#ffed4d" />
        ) : (
          <g key={i} transform={`translate(${x * w} ${y * 175})`}>
            <circle r="11" fill={i % 2 ? "#873ccc" : "#214ade"} stroke="white" />
            <text textAnchor="middle" y="4" fill="white" fontSize="11">
              {i + 1}
            </text>
          </g>
        ),
      )}
    </svg>
  )
}
export function Replay({ record: r, game }: { record: Recorder; game: Sport }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [i, seek] = useState(0),
    [rate, set] = useState(0)
  const [orbit, view] = useState(false)
  const f = r.frames
  useEffect(() => {
    if (!rate || !f.length) return
    if (i >= f.length - 1) {
      set(0)
      return
    }
    const id = setTimeout(
      () => seek((i + 1) % f.length),
      (1000 * ((f[i + 1]?.t ?? 0) - (f[i]?.t ?? 0) || 0.05)) / rate,
    )
    return () => clearTimeout(id)
  }, [rate, i, f])
  if (!f.length) return null
  return (
    <>
      <button
        onClick={() => {
          dialog.current?.showModal()
          seek(0)
          set(0.5)
        }}
      >
        Lihat ulang
      </button>
      <dialog
        ref={dialog}
        className="replay"
        aria-label="Analisis gerak"
        onClose={() => {
          set(0)
          view(false)
        }}
      >
        <header>
          <h2>Analisis gerak</h2>
          <button onClick={() => dialog.current?.close()}>Tutup</button>
        </header>
        <p>
          {game} · {r.distance.toFixed(2)} m ditempuh · puncak teramati {r.peak.toFixed(2)} m/s
        </p>
        <div className="rs-grid">
          <button aria-pressed={!orbit} onClick={() => view(false)}>
            Peta
          </button>
          <button aria-pressed={orbit} onClick={() => view(true)}>
            Orbit 3D
          </button>
          <button
            onClick={() => {
              const data = f.flatMap((s) =>
                s.xy.map(([x, z], j) =>
                  [
                    s.t.toFixed(3),
                    game === "Soccer" && j === s.xy.length - 1 ? "Bola" : "P" + (j + 1),
                    ((x - 0.5) * r.span).toFixed(5),
                    ((z - 0.5) * r.depth).toFixed(5),
                  ].join(","),
                ),
              )
              const a = document.createElement("a")
              a.download = "RobotSim-" + game + ".csv"
              a.href = URL.createObjectURL(
                new Blob([["detik,objek,x_m,z_m", ...data].join("\n")], { type: "text/csv" }),
              )
              a.click()
              setTimeout(() => URL.revokeObjectURL(a.href), 5000)
            }}
          >
            Ekspor CSV
          </button>
        </div>
        <div className="rs-grid">
          <button
            onClick={() => {
              set(0)
              seek(Math.max(0, i - 1))
            }}
          >
            −1 frame
          </button>
          <button
            onClick={() => {
              set(0)
              seek(Math.min(f.length - 1, i + 1))
            }}
          >
            +1 frame
          </button>
          {r.peakFrame >= 0 && (
            <button
              onClick={() => {
                set(0)
                seek(r.peakFrame)
              }}
            >
              Puncak
            </button>
          )}
          {r.markers.length > 0 && (
            <select
              aria-label="Momen tayangan"
              value=""
              onChange={(e) => {
                const mark = r.markers[+e.target.value]
                if (!mark) return
                seek(Math.max(0, mark.frame - 15))
                set(0.5)
              }}
            >
              <option value="" disabled>
                Momen
              </option>
              {r.markers.map((m, n) => (
                <option key={n} value={n}>
                  {m.label} · {f[m.frame].t.toFixed(1)} dtk
                </option>
              ))}
            </select>
          )}
        </div>
        {orbit ? (
          <Suspense fallback={<p>Menyiapkan 3D…</p>}>
            <Review record={r} sample={f[i] ?? f[0]} />
          </Suspense>
        ) : (
          <Radar sample={f[i] ?? f[0]} game={game} />
        )}
        <small>
          {(f[i]?.t ?? 0).toFixed(1)} / {f.at(-1)!.t.toFixed(1)} detik aktif ·{" "}
          {game === "Sumo" ? "Ronde terakhir" : "Pertandingan"}
          {orbit ? " · Geser untuk memutar" : ""}
        </small>
        <input
          type="range"
          aria-label="Waktu tayangan"
          min="0"
          max={f.length - 1}
          value={i}
          onChange={(e) => {
            set(0)
            seek(+e.target.value)
          }}
        />
        <div className="rs-grid">
          {[0, 0.25, 0.5, 1].map((v) => (
            <button
              key={v}
              aria-pressed={rate === v}
              onClick={() => {
                if (v && i === f.length - 1) seek(0)
                set(v)
              }}
            >
              {v ? v + "×" : "Jeda"}
            </button>
          ))}
        </div>
      </dialog>
    </>
  )
}
