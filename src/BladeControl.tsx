import { useState, useMemo } from "react"
import { bladeOutline } from "./blade"
import { library, importHull, removeHull } from "./custom"
import { Garage } from "./Garage"
import { shells, profileFields, type MotorProfile, type Shell } from "./config"
import "./bladeControl.css"

type Props = { profile: MotorProfile; change: (p: MotorProfile) => void }
export function ShellPicker({ profile, change }: Props) {
  if (profile.weight !== "3 kg") return null
  return (
    <div role="group" aria-label="Model 3 kg" className="shell-picker">
      {(Object.keys(shells) as Shell[]).map((shell) => (
        <button
          key={shell}
          type="button"
          aria-pressed={!profile.visual && (profile.shell ?? "baja") === shell}
          onClick={() => change({ ...profile, shell, visual: undefined })}
        >
          {shells[shell]}
        </button>
      ))}
    </div>
  )
}
const { min, max, step } = profileFields.find((f) => f.key === "bladeAngle")!
export function BladeControl({ profile, change, player, name }: Props & { player: number; name: string }) {
  const [error, warn] = useState("")
  const [busy, setBusy] = useState(false)
  const outline = bladeOutline(profile.weight, profile.bladeAngle, profile)
  const update = (patch: Partial<MotorProfile>) => change({ ...profile, ...patch })
  const pose = profile.orientation ?? 0
  const list = useMemo(() => library(), [profile.visual, busy])
  const selected = list.find((h) => h.id === profile.visual)
  return (
    <>
      <section className="blade-live">
        <ShellPicker profile={profile} change={change} />
        <Garage profile={profile} player={player} />
        <label>
          Sudut blade terhadap arena <output>{profile.bladeAngle}°</output>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            aria-label={"Sudut blade " + name}
            aria-valuetext={profile.bladeAngle + " derajat"}
            value={profile.bladeAngle}
            onChange={(e) => change({ ...profile, bladeAngle: e.target.valueAsNumber })}
          />
        </label>
        <div>
          <span>{min}°</span>
          <button type="button" onClick={() => change({ ...profile, bladeAngle: 7 })}>
            Kembali ke 7°
          </button>
          <span>{max}°</span>
        </div>
      </section>
      <details className="blade-settings">
        <summary>
          Penampang & dudukan · {profile.thickness} mm · offset {profile.offset} mm
        </summary>
        <svg viewBox="-104 -71 104 76" role="img" aria-label="Penampang blade, depan di kiri">
          <path d="M-103 0H0" stroke="#8392af" strokeWidth=".5" />
          <polygon
            points={outline.map(([z, y]) => [z * 1000, -y * 1000].join(",")).join(" ")}
            fill="#8bb0f5"
            stroke="#3766c9"
            strokeWidth=".5"
          />
        </svg>
        {profileFields
          .filter((f) => ["offset", "thickness"].includes(f.key))
          .map(({ key, label, min, max, step }) => (
            <label key={key}>
              {label} · {profile[key]} mm
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={profile[key]}
                onChange={(e) => update({ [key]: e.target.valueAsNumber })}
              />
            </label>
          ))}
        <p>
          Offset positif memperpanjang ujung ke depan. Tebal pelat memengaruhi tinggi tepi dan respons kontak
          simulasi.
        </p>
        <button type="button" onClick={() => update({ offset: 0, thickness: 0.3, bladeAngle: 7 })}>
          Reset dudukan
        </button>
      </details>
      <details className="blade-settings">
        <summary>
          Nama & bodi lokal · {selected?.name ?? (profile.visual ? "Berkas tidak tersedia" : "Bawaan")}
        </summary>
        <label>
          Nama robot
          <input
            maxLength={24}
            value={profile.robotName ?? ""}
            onChange={(e) => update({ robotName: e.target.value })}
          />
        </label>
        <label>
          Bodi
          <select
            value={selected?.id ?? ""}
            onChange={(e) => update({ visual: e.target.value || undefined, orientation: 0, clearance: 3 })}
          >
            <option value="">Bawaan kelas</option>
            {list.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
        <p>
          Impor bodi saja. GLB statis tanpa tekstur, maksimal 1 MiB. Bodi otomatis pas ke kelas. Roda, blade
          dan collider tetap dari simulator. File hanya di browser ini.
        </p>
        <label>
          Impor GLB
          <input
            type="file"
            accept=".glb"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ""
              if (!file) return
              setBusy(true)
              warn("")
              try {
                update({ visual: await importHull(file), orientation: 0, clearance: 3 })
              } catch (err) {
                warn((err as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {(selected || profile.visual) && (
          <button type="button" onClick={() => update({ visual: undefined })}>
            Pakai bodi bawaan
          </button>
        )}
        {selected && (
          <>
            <p>Depan mengikuti blade. Putar per 90° sebelum menyetel jarak ke lantai.</p>
            {["Pitch", "Roll", "Arah depan"].map((label, i) => {
              const shift = i * 2,
                angle = (pose >> shift) & 3
              return (
                <button
                  type="button"
                  key={label}
                  onClick={() => update({ orientation: (pose & ~(3 << shift)) | ((angle + 1) % 4 << shift) })}
                >
                  {label} {angle * 90}°
                </button>
              )
            })}
            <button
              type="button"
              aria-pressed={!!(pose & 64)}
              onClick={() => update({ orientation: pose ^ 64 })}
            >
              Cermin
            </button>
            <label>
              Jarak dasar · {profile.clearance ?? 3} mm
              <input
                type="range"
                min="0"
                max="8"
                value={profile.clearance ?? 3}
                onChange={(e) => update({ clearance: e.target.valueAsNumber })}
              />
            </label>
            <button type="button" onClick={() => update({ clearance: 0 })}>
              Ratakan ke lantai
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm("Hapus bodi lokal ini dari semua profil? Profil akan memakai bodi bawaan.")) {
                  removeHull(selected.id)
                  update({ visual: undefined })
                }
              }}
            >
              Hapus bodi
            </button>
          </>
        )}
      </details>
    </>
  )
}
