/// <reference types="vite/client" />
import {Community} from "./Community"
import { careerBackup, mergeCareer } from "./career"
import { useState, useEffect, useRef } from "react"
import { type MotorProfile, profileFields, withBladeAngle } from "./config"
import { read, save, steering } from "./preferences"
import { validMotor } from "./online"
import { reconcile } from "./merge"
import type { SupabaseClient } from "@supabase/supabase-js"

const url = "https://qhvbzduanaicpejcnunb.supabase.co"
const key = import.meta.env.VITE_SUPABASE_PUBLIC
let client: Promise<SupabaseClient> | undefined
export function cloud() {
  return (client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url, key, { auth: { flowType: "pkce", storageKey: "sumo-profile-session" } }),
  ))
}
export const returning = new URLSearchParams(location.search).has("code") && !!key
function clean(source: MotorProfile): MotorProfile {
  const p = withBladeAngle(source)
  if (
    !validMotor(p) ||
    !p.name.trim() ||
    !/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(p.id)
  )
    throw Error()
  const {
    id,
    name,
    weight,
    rpm,
    torque,
    wheel,
    gearing,
    grip,
    response,
    power,
    bladeAngle, thickness, offset, rimColor, robotName, visual, orientation, clearance,
    balance,
    battery,
    brake,
    stallAmps,
    sag,
    compound,
    paint,
    tireColor,
    shell,
  } = p
  return {
    id,
    name,
    weight,
    rpm,
    torque,
    wheel,
    gearing,
    grip,
    response,
    power,
    bladeAngle, thickness, offset, rimColor, robotName, visual, orientation, clearance,
    balance,
    battery,
    brake,
    stallAmps,
    sag,
    compound,
    paint,
    tireColor,
    shell,
  }
}

export function Profiles({
  profiles,
  update,
}: {
  profiles: MotorProfile[]
  update: (p: MotorProfile[]) => void
}) {
  const [owner, identify] = useState("")
  const [sync, auto] = useState(() => read("syncOwner", ""))
  const [feedback, setFeedback] = useState(() => read("syncStatus", ""))
  useEffect(() => {
    const refresh = () => setFeedback(read("syncStatus", ""))
    window.addEventListener("sync-status", refresh)
    return () => window.removeEventListener("sync-status", refresh)
  }, [])
  const [user, login] = useState("")
  const [google, enable] = useState(false)
  const [message, notify] = useState("")
  const [busy, setBusy] = useState(false)
  const [favorite, pin] = useState(() => read("favorite", ""))
  const [selfService, enableSelfService] = useState(false)
  const [erase, ask] = useState(false)
  const [typed, type] = useState("")
  async function checked() {
    const db = await cloud()
    if (!owner || (await db.auth.getUser()).data.user?.id !== owner) throw Error()
    return db
  }
  function confirmMerge() {
    const previous = read("lastProfileOwner", "")
    if (
      previous !== owner &&
      !confirm(
        "Gabungkan " +
          profiles.length +
          " profil lokal dengan " +
          user +
          "? Periksa pemilik data jika perangkat dipakai bersama.",
      )
    )
      return false
    return save("lastProfileOwner", owner)
  }
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!key) return
    let active = true
    cloud()
      .then(async (db) => {
        const { data } = await db.auth.getSession()
        if (active) {
          identify(data.session?.user.id ?? "")
          login(data.session?.user.email ?? "")
        }
        if (!data.session) {
          const res = await fetch(url + "/auth/v1/settings", { headers: { apikey: key } })
          if (!res.ok) throw Error()
          const settings = await res.json()
          if (active) enable(settings.external?.google === true)
        } else if (import.meta.env.VITE_SELF_DELETE_ENABLED !== "false") {
          const { data: enabled, error } = await db.rpc("robotsim_self_service_enabled")
          if (active && !error) enableSelfService(enabled === true)
        }
      })
      .catch(() => notify("Layanan akun tidak terhubung. Gunakan berkas profil."))
    return () => {
      active = false
    }
  }, [])
  async function run(task: () => Promise<void>) {
    setBusy(true)
    notify("")
    try {
      await task()
    } catch {
      notify("Gagal memproses profil. Periksa berkas, koneksi, atau ruang penyimpanan.")
    } finally {
      setBusy(false)
    }
  }
  function merge(list: MotorProfile[]) {
    if (!Array.isArray(list) || list.length > 500) throw Error()
    const next = [...profiles]
    for (const item of list) {
      const p = clean(item)
      const existing = next.find((m) => m.id === p.id)
      if (existing) {
        if (
          existing.name === p.name &&
          existing.weight === p.weight &&
          existing.paint === p.paint &&
          existing.tireColor === p.tireColor &&
          existing.shell === p.shell && existing.rimColor === p.rimColor && existing.robotName === p.robotName && existing.visual === p.visual && existing.orientation===p.orientation && existing.clearance===p.clearance &&
          profileFields.every((f) => existing[f.key] === p[f.key])
        )
          continue
        p.id = crypto.randomUUID()
        p.name = p.name.slice(0, 23) + " (salin)"
      }
      next.push(p)
    }
    localStorage.setItem("sumo-sim-motors", JSON.stringify(next))
    update(next)
    notify(next.length - profiles.length + " profil ditambahkan. Pilih profil sesuai kelas di Garasi.")
  }
  function download() {
    const link = document.createElement("a")
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(profiles.map(clean))], { type: "application/json" }),
    )
    link.download = "robotsim-profil.json"
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <div className="saves">
      <h3>Profil di perangkat ini · {profiles.length}</h3>
      <p>
        Ekspor semua profil kustom lalu impor di perangkat lain. Versi yang berbeda disimpan sebagai salinan.
      </p>
      <div className="row">
        <button disabled={busy || !profiles.length} onClick={() => run(async () => download())}>
          Ekspor JSON
        </button>
        <button disabled={busy} onClick={() => file.current?.click()}>
          Impor JSON
        </button>
      </div>
      <input
        hidden
        type="file"
        ref={file}
        accept=".json,application/json"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (f)
            void run(async () => {
              if (f.size > 512000) throw Error()
              merge(JSON.parse(await f.text()))
            })
        }}
      />
      {profiles.length > 0 && (
        <details className="rs">
          <summary>Kelola profil motor</summary>
          {profiles.map((p) => (
            <div className="rs-motor" key={p.id}>
              <span>
                {p.name} · {p.weight}
              </span>
              <button
                disabled={busy}
                aria-pressed={favorite === p.id}
                onClick={() => {
                  const id = favorite === p.id ? "" : p.id
                  if (save("favorite", id)) pin(id)
                }}
              >
                {favorite === p.id ? "★ Favorit" : "☆ Favorit"}
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const linked = !!sync && sync === owner
                    if (sync && !linked)
                      return notify("Masuk kembali ke akun sinkronisasi atau nonaktifkan sinkronisasi.")
                    if (
                      !confirm(
                        "Hapus " +
                          p.name +
                          (linked
                            ? " dari perangkat dan akun ini?"
                            : " dari perangkat ini? Cadangan akun tetap tersedia."),
                      )
                    )
                      return
                    if (linked) {
                      const db = await checked()
                      const { error } = await db
                        .from("motor_profiles")
                        .upsert(
                          { owner_id: owner, profile_id: p.id, settings: { removed: true } },
                          { onConflict: "owner_id,profile_id" },
                        )
                      if (error) throw error
                    }
                    const next = profiles.filter((x) => x.id !== p.id)
                    localStorage.setItem("sumo-sim-motors", JSON.stringify(next))
                    update(next)
                    notify("Profil dihapus.")
                  })
                }
              >
                Hapus
              </button>
            </div>
          ))}
        </details>
      )}
      <Community key={owner} checked={checked} owner={owner}/>
      <h3>Cadangan akun</h3>
      {user ? (
        <>
          <section className="rs">
            <label>
              <input
                type="checkbox"
                checked={!!owner && owner === sync}
                onChange={(e) => {
                  if (e.target.checked && !confirmMerge()) return
                  const id = e.target.checked ? owner : ""
                  if (!save("syncOwner", id)) return notify("Penyimpanan penuh.")
                  auto(id)
                  setFeedback("")
                  window.dispatchEvent(new Event("sync-settings"))
                }}
              />{" "}
              Sinkronisasi otomatis di perangkat ini
            </label>
            <p>
              Gabungkan profil motor dengan akun {user}. Versi yang bentrok disimpan terpisah. Nama, tim dan
              kendali dicadangkan saat diubah. Gunakan Pulihkan kendali di perangkat baru.
            </p>
            {owner === sync && <small role="status">{feedback || "Menyiapkan sinkronisasi…"}</small>}
          </section>
          <section className="rs">
            <h3>Nama, tim & respons kontrol</h3>
            <p>Unggah ke akun ini atau ganti setelan lokal dari akun. Muat ulang sesudah memulihkan.</p>
            <div className="rs-grid">
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const data = {
                      player: read("player", { name: "Pilot", team: "", country: "Indonesia" }),
                      controls: [steering(0), steering(1)],
                    }
                    const { error } = await (await checked()).auth.updateUser({ data: { robotsim: data } })
                    if (error) throw error
                    notify("Identitas dan kontrol dicadangkan.")
                  })
                }
              >
                Cadangkan kendali
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const { data } = await (await checked()).auth.getUser()
                    const info = data.user?.user_metadata.robotsim
                    if (!info) return notify("Belum ada cadangan kontrol.")
                    if (
                      !Array.isArray(info.controls) ||
                      info.controls.length !== 2 ||
                      !info.controls.every((c:unknown)=>!!c&&typeof c==="object"&&!Array.isArray(c)) ||
                      !["name", "team", "country"].every(
                        (k) => typeof info.player?.[k] === "string" && info.player[k].length <= 28,
                      )
                    )
                      throw Error()
                    if (
                      !save("player", info.player) ||
                      !save("control0", info.controls[0]) ||
                      !save("control1", info.controls[1])
                    )
                      throw Error()
                    location.reload()
                  })
                }
              >
                Pulihkan kendali
              </button>
            </div>
          </section>
          <details className="rs">
            <summary>Riwayat & sesi akun</summary>
            <p>
              Simpan 16 skor terakhir tanpa rekaman. Memulihkan skor menggabungkannya dengan riwayat di
              perangkat ini.
            </p>
            <div className="row">
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    if (!confirm("Ganti cadangan skor " + user + " dengan skor lokal?")) return
                    const { error } = await (
                      await checked()
                    ).auth.updateUser({ data: { rsCareer: careerBackup() } })
                    if (error) throw error
                    notify("Cadangan skor disimpan.")
                  })
                }
              >
                Cadangkan skor
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const data = (await (await checked()).auth.getUser()).data.user?.user_metadata.rsCareer
                    if (!data) return notify("Belum ada cadangan skor.")
                    mergeCareer(data)
                    notify("Skor dipulihkan.")
                  })
                }
              >
                Pulihkan skor
              </button>
            </div>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (!confirm("Keluar dari semua perangkat lain?")) return
                  const { error } = await (await checked()).auth.signOut({ scope: "others" })
                  if (error) throw error
                  notify("Sesi lain dicabut. Token aktif berakhir sesuai masa berlakunya.")
                })
              }
            >
              Keluar dari perangkat lain
            </button>
            {selfService ? (
              <button onClick={() => ask(!erase)}>Hapus akun</button>
            ) : (
              <p>Penghapusan akun mandiri belum aktif pada server ini.</p>
            )}
            {erase && (
              <section>
                <p>
                  Masuk ulang dalam 10 menit terakhir. Semua data akun RobotSim akan dihapus permanen. Data
                  lokal tetap ada. Ketik HAPUS untuk melanjutkan.
                </p>
                <input
                  aria-label="Konfirmasi hapus akun"
                  value={typed}
                  onChange={(e) => type(e.target.value)}
                />
                <button
                  disabled={busy || typed !== "HAPUS"}
                  onClick={() =>
                    run(async () => {
                      if (!confirm("Hapus permanen akun RobotSim " + user + "?")) return
                      const db = await checked()
                      const { error } = await db.rpc("delete_my_robotsim_account")
                      if (error)
                        return notify(
                          "Penghapusan belum diproses. Periksa aktivasi layanan akun atau masuk kembali.",
                        )
                      save("syncOwner", "")
                      await db.auth.signOut({ scope: "local" })
                      location.reload()
                    })
                  }
                >
                  Hapus permanen
                </button>
              </section>
            )}
          </details>
          <p>{user} · Unggah memperbarui profil dengan ID yang sama di akun ini.</p>
          <div className="row">
            <button
              disabled={busy || !profiles.length}
              onClick={() =>
                run(async () => {
                  if (!confirmMerge()) return
                  const db = await checked()
                  const { error } = await db.from("motor_profiles").upsert(
                    profiles.map((p) => ({owner_id:owner, profile_id: p.id, settings: clean(p) })),
                    { onConflict: "owner_id,profile_id" },
                  )
                  if (error) throw error
                  notify("Profil tersimpan di akun.")
                })
              }
            >
              Unggah
            </button>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const db = await checked()
                  const { data, error } = await db
                    .from("motor_profiles")
                    .select("settings")
                    .eq("owner_id", owner)
                    .limit(501)
                  if (error) throw error
                  merge(data.filter((row) => row.settings?.removed !== true).map((row) => row.settings))
                })
              }
            >
              Unduh
            </button>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const { error } = await (await cloud()).auth.signOut({ scope: "local" })
                  if (error) throw error
                  save("syncOwner", "")
                  auto("")
                  window.dispatchEvent(new Event("sync-settings"))
                  identify("")
                  login("")
                  enable(true)
                  notify("Keluar dari akun. Profil lokal tetap tersimpan.")
                })
              }
            >
              Keluar
            </button>
          </div>
        </>
      ) : google ? (
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const { error } = await (
                await cloud()
              ).auth.signInWithOAuth({
                provider: "google",
                options: { redirectTo: location.origin + location.pathname },
              })
              if (error) throw error
            })
          }
        >
          Masuk dengan Google
        </button>
      ) : (
        <p>Login Google belum tersedia. Profil lokal tetap bisa dipindahkan dengan berkas.</p>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  )
}

export function useAccountSync(profiles: MotorProfile[], update: (p: MotorProfile[]) => void) {
  const [owner, enable] = useState(() => read("syncOwner", ""))
  const [rev, bump] = useState(0)
  useEffect(() => {
    const settings = () => enable(read("syncOwner", ""))
    const change = () => bump((v) => v + 1)
    window.addEventListener("sync-settings", settings)
    window.addEventListener("rs-account", change)
    window.addEventListener("online", change)
    return () => {
      window.removeEventListener("sync-settings", settings)
      window.removeEventListener("rs-account", change)
      window.removeEventListener("online", change)
    }
  }, [])
  useEffect(() => {
    if (!owner || !key) return
    let closed = false
    const feedback = (text: string) => {
      if (!closed) {
        save("syncStatus", text)
        window.dispatchEvent(new Event("sync-status"))
      }
    }
    const timer = setTimeout(async () => {
      try {
        const db = await cloud()
        const {
          data: { user },
        } = await db.auth.getUser()
        if (read("lastProfileOwner", "") !== owner)
          return feedback("Aktifkan kembali sinkronisasi untuk mengonfirmasi akun.")
        if (!user || user.id !== owner) return feedback("Masuk kembali dengan akun yang sesuai.")
        const { data, error } = await db
          .from("motor_profiles")
          .select("settings,profile_id")
          .eq("owner_id", owner)
          .limit(501)
        if (closed) return
        if (error || data.length > 500) throw Error()
        const id = "baseline:" + owner
        const deleted = new Set(data.filter((v) => v.settings?.removed === true).map((v) => v.profile_id))
        const plan = reconcile(
          profiles.filter((p) => !deleted.has(p.id)).map(clean),
          data.filter((v) => !deleted.has(v.profile_id)).map((v) => clean(v.settings)),
          read(id, {}),
          () => crypto.randomUUID(),
        )
        if (plan.merged.length > 500) throw Error()
        if (plan.uploads.length) {
          const { error } = await db.from("motor_profiles").upsert(
            plan.uploads.map((p) => ({ owner_id: owner, profile_id: p.id, settings: p })),
            { onConflict: "owner_id,profile_id" },
          )
          if (error) throw error
        }
        if (closed) return
        const identity = {
          player: read("player", { name: "Pilot", team: "", country: "Indonesia" }),
          controls: [steering(0), steering(1)],
        }
        const previous = read<string>("identity:" + owner, "")
        const signature = JSON.stringify(identity)
        const hasBackup = !!user.user_metadata.robotsim
        if (
          (!hasBackup || (previous && previous !== signature)) &&
          (await db.auth.getSession()).data.session?.user.id === owner &&
          !closed
        ) {
          const { error } = await db.auth.updateUser({ data: { robotsim: identity } })
          if (error) throw error
        }
        if (closed) return
        save("identity:" + owner, signature)
        const sorted = (items: MotorProfile[]) =>
          JSON.stringify([...items].sort((a, b) => a.id.localeCompare(b.id)))
        if (sorted(profiles.map(clean)) !== sorted(plan.merged)) {
          localStorage.setItem("sumo-sim-motors", JSON.stringify(plan.merged))
          update(plan.merged)
        }
        save(id, plan.base)
        feedback("Motor tersinkron · " + new Date().toLocaleTimeString("id-ID"))
      } catch {
        feedback("Sinkronisasi tertunda. Data lokal tetap ada. Coba lagi saat online.")
      }
    }, 1500)
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [profiles, owner, rev, update])
}
