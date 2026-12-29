/// <reference types="vite/client" />
import { useState, useEffect, useRef } from "react"
import { type MotorProfile, profileFields, withBladeAngle } from "./config"
import { validMotor } from "./online"
import type { SupabaseClient } from "@supabase/supabase-js"

const url = "https://qhvbzduanaicpejcnunb.supabase.co"
const key = import.meta.env.VITE_SUPABASE_PUBLIC
let client: Promise<SupabaseClient> | undefined
function cloud() {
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
    bladeAngle,
    balance,
    battery,
    paint,
    tireColor,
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
    bladeAngle,
    balance,
    battery,
    paint,
    tireColor,
  }
}

export function Profiles({
  profiles,
  update,
}: {
  profiles: MotorProfile[]
  update: (p: MotorProfile[]) => void
}) {
  const [user, login] = useState("")
  const [google, enable] = useState(false)
  const [message, notify] = useState("")
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!key) return
    let active = true
    cloud()
      .then(async (db) => {
        const { data } = await db.auth.getSession()
        if (active) login(data.session?.user.email ?? "")
        if (!data.session) {
          const res = await fetch(url + "/auth/v1/settings", { headers: { apikey: key } })
          if (!res.ok) throw Error()
          const settings = await res.json()
          if (active) enable(settings.external?.google === true)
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
      <h3>Cadangan akun</h3>
      {user ? (
        <>
          <p>{user} · Unggah memperbarui profil dengan ID yang sama di akun ini.</p>
          <div className="row">
            <button
              disabled={busy || !profiles.length}
              onClick={() =>
                run(async () => {
                  const db = await cloud()
                  const { error } = await db.from("motor_profiles").upsert(
                    profiles.map((p) => ({ profile_id: p.id, settings: clean(p) })),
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
                  const db = await cloud()
                  const { data, error } = await db.from("motor_profiles").select("settings").limit(501)
                  if (error) throw error
                  merge(data.map((row) => row.settings))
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
