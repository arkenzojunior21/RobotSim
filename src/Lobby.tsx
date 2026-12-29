import { useEffect, useState } from "react"
import type { Sport } from "./record"
import { cloud } from "./Profiles"
export function Lobby({ game, code, pick }: { game: Sport; code?: string; pick?: (v: string) => void }) {
  const [open, toggle] = useState(false)
  const [rooms, list] = useState<string[]>([])
  const [note, status] = useState("")
  useEffect(() => {
    if (!open) return
    let left = false,
      cleanup = () => {}
    list([])
    const timeout = setTimeout(() => {
      if (!left) toggle(false)
    }, 180000)
    status("Menghubungkan…")
    cloud()
      .then((db) => {
        if (left) return
        const channel = db.channel("robotsim-lobby-" + game.toLowerCase())
        cleanup = () => {
          void db.removeChannel(channel)
        }
        channel
          .on("presence", { event: "sync" }, () => {
            if (left) return
            const rows = Object.values(channel.presenceState<{ room: string }>()).flat()
            list(
              [
                ...new Set(
                  rows
                    .map((p) => p.room)
                    .filter((v) => typeof v === "string" && /^[A-HJ-NP-Z2-9]{9}$/.test(v)),
                ),
              ].slice(0, 30),
            )
          })
          .subscribe(async (state) => {
            if (left) return
            if (state === "SUBSCRIBED") {
              if (!code) {
                status("Pilih kode lalu tekan Gabung.")
                return
              }
              const result = await channel.track({ room: code })
              if (!left)
                status(result === "ok" ? "Room tampil di lobi hingga 3 menit." : "Gagal menampilkan room.")
            } else status("Lobi tidak tersedia. Gunakan kode pribadi.")
          })
      })
      .catch(() => {
        if (!left) status("Gunakan kode pribadi.")
      })
    return () => {
      left = true
      clearTimeout(timeout)
      cleanup()
    }
  }, [open, game, code])
  if (!import.meta.env.VITE_SUPABASE_PUBLIC) return null
  return (
    <div className="public-list">
      <button onClick={() => toggle(!open)} type="button">
        {open
          ? code
            ? "Sembunyikan room"
            : "Tutup lobi"
          : code
            ? "Tampilkan di lobi publik"
            : "Cari lawan di lobi"}
      </button>
      <small>
        {open
          ? note
          : code
            ? "Opsional · Siapa saja bisa bergabung."
            : "Pemain lain bisa melihat IP melalui WebRTC."}
      </small>
      {open && !code && (
        <div>
          {!rooms.length
            ? "Belum ada room terbuka."
            : rooms.map((room) => (
                <button
                  type="button"
                  key={room}
                  onClick={() => {
                    pick?.(room)
                    toggle(false)
                  }}
                >
                  {room}
                </button>
              ))}
        </div>
      )}
    </div>
  )
}
