import { useState } from "react"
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
      {(["size", "inset", "opacity"] as const).map((k) => (
        <label key={k}>
          {{ size: "Ukuran stik", inset: "Jarak dari tepi", opacity: "Opasitas kontrol" }[k]} · {s[k]}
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
