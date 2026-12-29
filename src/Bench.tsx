import { useState } from "react"
import { defaultProfile, robots, type MotorProfile } from "./config"
import { Simulation, initPhysics, stepTime } from "./simulation"
import { Garage } from "./Garage"
export function estimates(p: MotorProfile) {
  const wheel = p.wheel / 2000
  const speed = (((Math.PI * wheel * 2 * p.rpm * p.battery) / 100 / 60 / p.gearing) * p.power) / 100
  const thrust = Math.min(
    (((2 * p.battery) / 100) * p.torque * 0.0980665 * p.gearing) / wheel,
    robots[p.weight].mass * 9.81 * p.grip,
  )
  return { speed, thrust }
}
export async function bench(p: MotorProfile) {
  await initPhysics()
  const g = new Simulation(
    { surface: "melamine", diameter: 150, profiles: [p, defaultProfile(p.weight)], bot: "Practice" },
    () => {},
  )
  try {
    g.start()
    while (g.status.phase === "countdown")
      g.tick([
        [0, 0],
        [0, 0],
      ])
    const [a, b] = g.bots
    const start = a.body.translation().x,
      target = b.body.translation().x
    let peak = 0,
      elapsed = 0
    while (g.status.phase === "running" && elapsed < 1.5) {
      const gas = p.power / 100
      g.tick([
        [gas, gas],
        [0, 0],
      ])
      elapsed += stepTime
      const v = a.body.linvel()
      peak = Math.max(peak, Math.hypot(v.x, v.z))
    }
    return {
      peak,
      dist: a.body.translation().x - start,
      push: b.body.translation().x - target,
      out: g.status.winner === 0,
      time: elapsed,
    }
  } finally {
    g.dispose()
  }
}
export function Bench({ p, options }: { p: MotorProfile; options: MotorProfile[] }) {
  const [other, set] = useState(0),
    [report, show] = useState(""),
    [busy, run] = useState(false)
  const [shared, share] = useState("")
  const ref = options[other] ?? options[0]
  async function compare() {
    run(true)
    show("Mengukur…")
    try {
      const lines = []
      for (const robot of [p, ref]) {
        const r = await bench(robot)
        lines.push(
          robot.name +
            " · " +
            r.peak.toFixed(2) +
            " m/s · dorongan " +
            (r.push * 100).toFixed(1) +
            " cm" +
            (r.out ? " · keluar " + r.time.toFixed(2) + " s" : ""),
        )
      }
      show(lines.join("\n"))
    } catch {
      show("Uji gagal. Coba muat ulang arena.")
    } finally {
      run(false)
    }
  }
  return (
    <details className="rs">
      <summary>Bandingkan & uji dorong</summary>
      <label>
        Pembanding
        <select
          value={other}
          onChange={(e) => {
            set(+e.target.value)
            show("")
          }}
        >
          {options.map((v, i) => (
            <option key={v.id} value={i}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      {[p, ref].map((v, i) => (
        <div key={i}>
          <b>{v.name}</b> · {estimates(v).speed.toFixed(2)} m/s · {estimates(v).thrust.toFixed(1)} N
          <meter
            style={{ width: "100%" }}
            max={Math.max(...[p, ref].map((x) => estimates(x).speed))}
            value={estimates(v).speed}
          />
        </div>
      ))}
      <p>
        Estimasi tanpa beban dan batas dorong pada grip acuan. Uji 1,5 detik di melamin 150 cm melawan robot
        standar diam.
      </p>
      <button disabled={busy} onClick={compare}>
        Jalankan uji
      </button>
      <button
        onClick={async () => {
          const url =
            location.origin +
            location.pathname +
            "#robot=" +
            encodeURIComponent(JSON.stringify({ ...p, id: "shared" }))
          try {
            await navigator.clipboard.writeText(url)
            share("Tautan robot disalin")
          } catch {
            share(url)
          }
        }}
      >
        Salin tautan robot
      </button>
      <p style={{ overflowWrap: "anywhere" }}>{shared}</p>
      <p role="status" style={{ whiteSpace: "pre-line" }}>
        {report}
      </p>
    </details>
  )
}
export function Preview({ profile }: { profile: MotorProfile }) {
  const [open, set] = useState(false)
  const e = estimates(profile)
  return (
    <details className="rs" onToggle={(event) => set(event.currentTarget.open)}>
      <summary>
        Pratinjau 3D · {e.speed.toFixed(2)} m/s · {e.thrust.toFixed(1)} N
      </summary>
      {open && <Garage profile={profile} />}
    </details>
  )
}
