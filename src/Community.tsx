import { useState, useRef, useEffect } from "react"
import type { SupabaseClient } from "@supabase/supabase-js"
import { friends, validPilot } from "./Social"
import { careerBackup, mergeCareer } from "./career"
import { read, save } from "./preferences"
import { historyList, type Sport } from "./record"
import { isMatchId, validScore } from "./quality"

export function snapshot() {
  const scores = careerBackup(historyList(), 100)
  return { version: 1, contacts: friends().slice(0, 50), scores }
}
type Snapshot = ReturnType<typeof snapshot>
export function restoreSnapshot(data: Snapshot) {
  if (
    data?.version !== 1 ||
    !Array.isArray(data.contacts) ||
    data.contacts.length > 50 ||
    !data.contacts.every(validPilot)
  )
    throw Error()
  const own = read("pilotKey", "")
  const list = [...friends()]
  for (const p of data.contacts) {
    if (p.key === own || list.some((f) => f.key === p.key)) continue
    list.push({ key: p.key, name: p.name, team: p.team, played: p.played, won: p.won })
  }
  if (list.length > 50) throw Error("limit")
  const previous = localStorage.getItem("rs:matches")
  mergeCareer(data.scores, 100)
  if (!save("friends", list)) {
    if (previous === null) localStorage.removeItem("rs:matches")
    else localStorage.setItem("rs:matches", previous)
    throw Error()
  }
  window.dispatchEvent(new Event("rs-friends"))
}
type Props = { checked: () => Promise<SupabaseClient>; owner: string }
type Ranking = { pilot: string; played: number; wins: number; draws: number }
export function Community({ checked, owner }: Props) {
  const [status, note] = useState(""),
    [busy, wait] = useState(false)
  const [board, select] = useState<Sport | "Soccer 2v2">("Sumo"),
    [rank, set] = useState<Ranking[]>()
  const teams = board === "Soccer 2v2"
  const game: Sport = board === "Sumo" ? "Sumo" : "Soccer"
  const reports = teams ? "robotsim_team_reports" : "robotsim_reports"
  const file = useRef<HTMLInputElement>(null)
  const [enabled, enable] = useState(false)
  useEffect(() => {
    if (!owner) return
    let alive = true
    checked()
      .then(async (db) => {
        const { error } = await db.from("robotsim_library").select("owner_id").eq("owner_id", owner).limit(1)
        if (alive && !error) enable(true)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [owner])
  async function run(task: () => Promise<string>) {
    wait(true)
    try {
      note(await task())
    } catch (err) {
      note(
        err instanceof Error && err.message === "limit"
          ? "Maksimal 50 teman. Rapikan daftar sebelum menggabungkan."
          : "Gagal. Periksa data, akun, atau koneksi.",
      )
    } finally {
      wait(false)
    }
  }
  function restore(data: Snapshot) {
    if (!confirm("Gabungkan teman dan skor dengan data lokal? Pastikan asal berkas tepercaya."))
      return "Dibatalkan."
    restoreSnapshot(data)
    return "Data digabungkan. Buka ulang Profil untuk melihat rekor."
  }
  const alias = read("player", { name: "Pilot" }).name
  const results = historyList().filter(
    (r) =>
      r.game === game &&
      r.mode.startsWith("Online") &&
      r.mode.includes("2v2") === teams &&
      (!teams || (r.slot != null && [0,1,2,3].includes(r.slot) && r.slot % 2 === r.side)) &&
      isMatchId(r.matchId) &&
      validScore(game, r.score, true),
  )
  return (
    <details className="rs">
      <summary>Teman & riwayat lintas perangkat</summary>
      <p>
        Cadangan privat berisi kode kontak hingga 50 teman dan 100 skor. Simpan berkas ini untuk dirimu
        sendiri. Rekaman dan kode room tidak ikut.
      </p>
      <div className="rs-grid">
        <button
          disabled={busy}
          onClick={() => {
            const link = document.createElement("a")
            link.href = URL.createObjectURL(
              new Blob([JSON.stringify(snapshot())], { type: "application/json" }),
            )
            link.download = "RobotSim-pribadi.json"
            link.click()
            setTimeout(() => URL.revokeObjectURL(link.href), 5000)
          }}
        >
          Ekspor teman & skor
        </button>
        <button disabled={busy} onClick={() => file.current?.click()}>
          Gabungkan berkas
        </button>
        <input
          type="file"
          hidden
          accept=".json"
          ref={file}
          onChange={(e) => {
            const input = e.currentTarget,
              f = input.files?.[0]
            input.value = ""
            if (f)
              void run(async () => {
                if (f.size > 65536) throw Error()
                return restore(JSON.parse(await f.text()))
              })
          }}
        />
      </div>
      {enabled && (
        <>
          <div className="rs-grid">
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (!confirm("Ganti cadangan privat di akun ini dengan teman dan skor lokal?"))
                    return "Dibatalkan."
                  const { error } = await (
                    await checked()
                  )
                    .from("robotsim_library")
                    .upsert({ owner_id: owner, payload: snapshot() })
                  if (error) throw error
                  return "Cadangan privat tersimpan."
                })
              }
            >
              Simpan ke akun
            </button>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const { data, error } = await (
                    await checked()
                  )
                    .from("robotsim_library")
                    .select("payload")
                    .eq("owner_id", owner)
                    .maybeSingle()
                  if (error) throw error
                  return data ? restore(data.payload) : "Belum ada cadangan."
                })
              }
            >
              Gabungkan dari akun
            </button>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (!confirm("Hapus cadangan teman dan skor di akun ini? Data lokal tetap ada."))
                    return "Dibatalkan."
                  const { error } = await (
                    await checked()
                  )
                    .from("robotsim_library")
                    .delete()
                    .eq("owner_id", owner)
                  if (error) throw error
                  return "Cadangan privat dihapus."
                })
              }
            >
              Hapus cadangan privat
            </button>
          </div>
          <h3>Peringkat komunitas · {teams ? "2 vs 2" : "1 vs 1"}</h3>
          <p>
            {teams ? "Keempat pemain harus melaporkan skor yang sama dari akun berbeda." : "Dua akun lawan harus melaporkan skor yang sama."} Nama pemain dan statistik terlihat bagi pengguna
            yang masuk. Hasil berasal dari pemain.
          </p>
          <select
            disabled={busy}
            aria-label="Peringkat game"
            value={board}
            onChange={(e) => {
              select(e.target.value as typeof board)
              set(undefined)
            }}
          >
            <option>Sumo</option>
            <option value="Soccer">Soccer 1v1</option>
            <option>Soccer 2v2</option>
          </select>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                const db = await checked()
                const { data, error } = teams ? await db.rpc("robotsim_team_standings") : await db.rpc("robotsim_standings", { game })
                if (error) throw error
                set(data)
                return data.length ? "Diurutkan berdasarkan kemenangan." : "Belum ada hasil yang cocok."
              })
            }
          >
            Lihat 50 besar
          </button>
          {rank?.map((p, i) => (
            <p key={i}>
              {i + 1}. {p.pilot} · {p.wins} menang · {p.draws} seri · {p.played} laga
            </p>
          ))}
          {results.map((r) => (
            <div key={r.at}>
              <p>
                {new Date(r.at).toLocaleString("id-ID")} · {r.score.join(" – ")}
              </p>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    if (!confirm("Laporkan skor ini sebagai " + alias + " untuk peringkat komunitas?"))
                      return "Dibatalkan."
                    const { error } = await (await checked()).from(reports).insert({
                      owner_id: owner,
                      alias,
                      match_id: r.matchId,
                      ...(teams ? {slot:r.slot} : {sport:game,side:r.side}),
                      blue: r.score[0],
                      purple: r.score[1],
                    })
                    if (error?.code === "23505") return "Laporan untuk laga atau sisi ini sudah ada."
                    if (error) throw error
                    return "Skor dikirim. Hanya hasil yang cocok dihitung."
                  })
                }
              >
                Laporkan skor
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    if (!confirm("Tarik laporan untuk pertandingan ini?")) return "Dibatalkan."
                    const { error } = await (
                      await checked()
                    )
                      .from(reports)
                      .delete()
                      .eq("owner_id", owner)
                      .eq("match_id", r.matchId)
                    if (error) throw error
                    return "Laporan ditarik."
                  })
                }
              >
                Tarik laporan
              </button>
            </div>
          ))}
        </>
      )}
      <p role="status">{status}</p>
    </details>
  )
}
