import { useState } from "react"
import { curve, sprint } from "./engineering"
import { robots, surfaces, type MotorProfile, type Surface } from "./config"
function Plot({ values, title, axis }: { values: number[]; title: string; axis: string }) {
  const lo = Math.min(0, ...values),
    hi = Math.max(...values, 0),
    scale = 70 / Math.max(0.001, hi - lo)
  const y = (v: number) => 80 - (v - lo) * scale
  return (
    <figure style={{ margin: "12px 0" }}>
      <figcaption>
        {title} · {lo.toFixed(2)} – {hi.toFixed(2)}
      </figcaption>
      <svg
        viewBox="0 0 320 96"
        role="img"
        aria-label={title}
        style={{ display: "block", background: "#e9effc", width: "100%" }}
      >
        {[10, 45, 80].map((v) => (
          <path key={v} stroke="#ccd6ec" d={"M10 " + v + "h300"} />
        ))}
        <path stroke="#8996b2" d={"M10 " + y(0) + "h300"} />
        <polyline
          stroke="#244bd8"
          fill="none"
          strokeWidth="2.5"
          points={values
            .map((v, i) => 10 + (300 * i) / Math.max(1, values.length - 1) + "," + y(v))
            .join(" ")}
        />
      </svg>
      <small>{axis}</small>
    </figure>
  )
}
export function Engineering({ p }: { p: MotorProfile }) {
  const [surface, set] = useState<Surface>("melamine")
  const data = curve(p, surface)
  const [test, report] = useState<Awaited<ReturnType<typeof sprint>>>()
  const [error, note] = useState("")
  const c = test?.center
  return (
    <details className="rs">
      <summary>Teknik · Motor dan pengereman</summary>
      <p>
        Perkiraan gas penuh dengan dua sisi penggerak. Garis datar pada kurva dorong menunjukkan batas traksi.
      </p>
      <label>
        Permukaan pengujian
        <select
          value={surface}
          onChange={(e) => {
            report(undefined)
            set(e.target.value as Surface)
          }}
        >
          {Object.entries(surfaces).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <div className="rs-grid">
        {(["torque", "force"] as const).map((k) => (
          <Plot
            key={k}
            title={k === "torque" ? "Torsi per sisi (kgf·cm)" : "Dorong total (N)"}
            values={data.map((d) => d[k])}
            axis={"0 – " + Math.round(data[40].rpm) + " rpm roda"}
          />
        ))}
      </div>
      <p>Uji 150 cm · gas {p.power}% selama 0,3 detik lalu netral sampai laju di bawah 1,5 cm/s.</p>
      <button
        onClick={async () => {
          note("")
          try {
            report(await sprint(p, surface))
          } catch {
            note("Uji gagal dimuat.")
          }
        }}
      >
        Uji akselerasi dan rem
      </button>
      {error}
      {test && c && (
        <>
          <h3>
            {test.stop === null
              ? "Belum berhenti dalam batas uji"
              : "Jarak pengereman " + (100 * test.stop).toFixed(2) + " cm"}
          </h3>
          <p>
            Estimasi dua motor · arus puncak {test.amps.toFixed(2)} A · voltage sag {test.drop.toFixed(1)}% ·
            suhu akhir {test.temp.toFixed(2)} °C. Asumsi 12 V, suhu awal 25 °C.
          </p>
          <p>
            Laju puncak {test.peakSpeed.toFixed(2)} m/s. Untuk kalibrasi, ukur laju robot di lintasan yang
            sama dan gunakan rasio laju terukur terhadap simulasi sebagai pengali RPM.
          </p>
          <div className="rs-grid">
            {(["speed", "accel"] as const).map((k) => (
              <Plot
                key={k}
                title={k === "speed" ? "Laju (m/s)" : "Akselerasi (m/s²)"}
                values={test.points.map((d) => d[k])}
                axis={"0,025 – " + test.points.at(-1)!.time.toFixed(3) + " detik"}
              />
            ))}
          </div>
          <small>
            Pusat massa dari tengah sasis · {(Math.abs(c.z) * 1000).toFixed(1)} mm ke{" "}
            {c.z >= 0 ? "belakang" : "depan"}
          </small>
          <svg
            viewBox="0 0 320 54"
            style={{ width: "100%" }}
            role="img"
            aria-label="Pusat massa longitudinal"
          >
            <path d="M12 42L58 12H308V42Z" fill="#9bb2e8" />
            <path d="M160 5v44" stroke="#142d62" strokeDasharray="3 2" />
            <circle cx={160 + (c.z / robots[p.weight].length) * 296} cy={27} r="7" fill="#1437c9" />
          </svg>
        </>
      )}
    </details>
  )
}
