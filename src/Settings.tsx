import { useEffect, useRef, useState } from "react"
import { padAxes, learnAxis, setTrim } from "./input"
import type { Controller } from "./runtime"
import { display, save, qualities } from "./preferences"
export function Settings({
  control: c,
  change,
}: {
  control: Controller
  change: (p: Partial<Controller>) => void
}) {
  const [s, set] = useState(display)
  const patch = (p: Partial<typeof s>) => {
    const value = { ...s, ...p }
    set(value)
    save("screen", value)
    window.dispatchEvent(new Event("rs-screen"))
  }
  return (
    <details className="rs">
      <summary>Respons belok & tampilan</summary>
      <div className="rs-grid">
        {[
          [65, 80, "Santai"],
          [100, 100, "Standar"],
          [115, 110, "Kompetisi"],
        ].map(([arc, pivot, name]) => (
          <button key={name} onClick={() => change({ arc: +arc, pivot: +pivot, fine: arc === 65 })}>
            {name}
          </button>
        ))}
      </div>
      {(["arc", "pivot"] as const).map((k) => (
        <label key={k}>
          {k === "arc" ? "Saat melaju" : "Putar di tempat"} · {c[k]}%
          <input
            type="range"
            min={30}
            max={120}
            step={5}
            value={c[k]}
            onChange={(e) => change({ [k]: +e.target.value })}
          />
        </label>
      ))}
      <label>
        <input type="checkbox" checked={c.fine} onChange={(e) => change({ fine: e.target.checked })} />{" "}
        Haluskan gerakan kecil
      </label>
      {c.pad !== null && ["Analog", "Custom"].includes(c.mode) && (
        <Calibration key={[c.pad, c.binding.gas, c.binding.steer].join("-")} c={c} />
      )}
      <h3>Audio & getaran</h3>
      {(["motor", "crowd", "fx"] as const).map((k) => (
        <label key={k}>
          {{ motor: "Motor", crowd: "Penonton", fx: "Efek" }[k]} · {s[k]}%
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={s[k]}
            onChange={(e) => patch({ [k]: +e.target.value })}
          />
        </label>
      ))}
      {!!navigator.vibrate && (
        <label>
          <input type="checkbox" checked={s.vibrate} onChange={(e) => patch({ vibrate: e.target.checked })} />{" "}
          Getar saat benturan
        </label>
      )}
      <h3>Tampilan perangkat</h3>
      <p>Grafis dan FPS diterapkan saat arena dimuat ulang.</p>
      <div className="rs-grid">
        <label>
          Grafis
          <select value={s.quality} onChange={(e) => patch({ quality: e.target.value as typeof s.quality })}>
            {qualities.map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
        </label>
        <label>
          FPS
          <select value={s.fps} onChange={(e) => patch({ fps: +e.target.value })}>
            <option>30</option>
            <option>60</option>
          </select>
        </label>
      </div>
      <h3>Kontrol sentuh</h3>
      <label>
        <input type="checkbox" checked={s.mirror} onChange={(e) => patch({ mirror: e.target.checked })} />{" "}
        Tukar sisi stik
      </label>
      <label>
        <input
          type="checkbox"
          checked={s.showPower}
          onChange={(e) => patch({ showPower: e.target.checked })}
        />{" "}
        Tampilkan persentase input
      </label>
      <p>Geser posisi stik untuk layar horizontal satu pemain. Gunakan panah untuk penyesuaian kecil.</p>
      <div className="pad-layout">
        {(["gas", "turn"] as const).map((key) => {
          const left = (key === "gas") !== s.mirror,
            x = key === "gas" ? s.gasX : s.turnX,
            y = key === "gas" ? s.gasY : s.turnY
          const move = (a: number, b: number) =>
            patch({
              [key + "X"]: Math.round(Math.min(56, Math.max(0, a))),
              [key + "Y"]: Math.round(Math.min(58, Math.max(0, b))),
            })
          return (
            <button
              key={key}
              style={{ [left ? "left" : "right"]: 6 + x, bottom: 6 + y }}
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                const rect = e.currentTarget.parentElement!.getBoundingClientRect()
                move(
                  (left ? e.clientX - rect.left : rect.right - e.clientX) - 30,
                  rect.bottom - e.clientY - 30,
                )
              }}
              onKeyDown={(e) => {
                if (!e.key.startsWith("Arrow")) return
                e.preventDefault()
                move(
                  x + (Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft")) * (left ? 4 : -4),
                  y + 4 * (Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown")),
                )
              }}
            >
              {key === "gas" ? "Gas" : "Belok"}
            </button>
          )
        })}
      </div>
      <button
        onClick={() => patch({ gasX: 0, gasY: 0, turnX: 0, turnY: 0, mirror: false, inset: 0, size: 100 })}
      >
        Reset posisi
      </button>
      {(["size", "inset", "opacity", "buttons"] as const).map((k) => (
        <label key={k}>
          {
            {
              size: "Ukuran stik",
              inset: "Jarak dari tepi",
              opacity: "Opasitas stik",
              buttons: "Opasitas tombol",
            }[k]
          }{" "}
          · {s[k]}
          {k === "inset" ? " px" : "%"}
          <input
            type="range"
            min={k === "size" ? 80 : k === "inset" ? 0 : 45}
            max={k === "size" ? 120 : k === "inset" ? 40 : 100}
            step={5}
            value={s[k]}
            onChange={(e) => patch({ [k]: +e.target.value })}
          />
        </label>
      ))}
    </details>
  )
}

function Calibration({ c }: { c: Controller }) {
  const el = useRef<HTMLOutputElement>(null)
  const [message, note] = useState("")
  const samples = useRef<number[][] | null>(null)
  const axes = [c.binding.gas, c.binding.steer]
  useEffect(() => {
    const timer = setInterval(() => {
      if (!el.current?.closest("details[open]") || document.hidden) {
        if (samples.current) note("Kalibrasi dibatalkan.")
        samples.current = null
        return
      }
      const pad = c.pad === null ? null : navigator.getGamepads?.()[c.pad]
      if (!el.current) return
      if (!pad) {
        if (samples.current) note("Kalibrasi dibatalkan.")
        samples.current = null
        el.current.value = "Stik terputus"
        return
      }
      const series = samples.current
      if (series) {
        axes.forEach((axis, i) => series[i].push(pad.axes[axis]))
        const n = series[0].length
        if (n === 15) note("Gerakkan kedua analog sampai mentok ke semua arah selama 5 detik.")
        if (n >= 78) {
          samples.current = null
          const values = series.map((a) => learnAxis(a, 15))
          if (values.some((v) => !v)) note("Rentang belum lengkap atau stik bergerak saat diam. Coba lagi.")
          else
            try {
              axes.forEach((axis, i) => setTrim(pad, axis, values[i]))
              note("Kalibrasi tersimpan untuk stik dan slot ini.")
            } catch {
              note("Kalibrasi gagal disimpan.")
            }
        }
      }
      const [a, b] = padAxes(pad, c.deadzone, c.invert, c.binding)
      el.current.value = "Gas " + Math.round(a * 100) + "% · Belok " + Math.round(b * 100) + "%"
    }, 80)
    return () => clearInterval(timer)
  }, [c])
  return (
    <section data-calibrating={!!samples.current}>
      <output ref={el}>Gerakkan kedua analog</output>
      <p>Lepaskan kedua analog sebelum mulai. Tunggu instruksi untuk menggerakkannya.</p>
      <div className="row">
        <button
          onClick={() => {
            samples.current = [[], []]
            note("Diamkan kedua analog…")
          }}
        >
          Kalibrasi stik
        </button>
        <button
          onClick={() => {
            samples.current = null
            const pad = c.pad === null ? null : navigator.getGamepads?.()[c.pad]
            if (!pad) return note("Stik terputus.")
            try {
              axes.forEach((axis) => setTrim(pad, axis))
              note("Kalibrasi direset.")
            } catch {
              note("Gagal mereset kalibrasi.")
            }
          }}
        >
          Reset kalibrasi
        </button>
      </div>
      <p role="status">{message}</p>
    </section>
  )
}
