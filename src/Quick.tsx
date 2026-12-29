import { useEffect, useRef, useState } from "react"
import { cloud } from "./Profiles"
import { newCode } from "./online"
type Ticket = { id: string; cost: number; partner?: string; room?: string }
const valid = (id: string) => typeof id === "string" && /^[A-HJ-NP-Z2-9]{9}$/.test(id)
export function Quick({ pool, join }: { pool: string; join: (host: boolean, id: string) => void }) {
  const [active, set] = useState(false),
    [note, status] = useState("")
  const action = useRef(join)
  action.current = join
  useEffect(() => {
    if (!active) return
    let disposed = false,
      cleanup = () => {},
      timer = 0,
      chosen = ""
    const timeout = setTimeout(() => {
      status("Belum ada pasangan. Coba lagi atau gunakan kode.")
      set(false)
    }, 90000)
    status("Mengukur koneksi…")
    void cloud()
      .then((db) => {
        if (disposed) return
        const me = newCode(),
          start = performance.now()
        const ch = db.channel("rs-duel-v1-" + pool, { config: { presence: { key: me } } })
        cleanup = () => {
          void db.removeChannel(ch)
        }
        let mine: Ticket
        const match = () => {
          if (disposed || !mine || chosen) return
          const all = Object.entries(ch.presenceState<Ticket>())
            .flatMap(([key, list]) =>
              list.filter((t) => valid(t.id) && t.id === key && Number.isFinite(t.cost)),
            )
            .sort((a, b) => a.id.localeCompare(b.id))
          const free = all.filter((t) => !t.partner || t.partner === me || t.id === me)
          const i = free.findIndex((t) => t.id === me)
          if (i < 0) return
          const other = mine.partner ? all.find((t) => t.id === mine.partner) : free[i ^ 1]
          if (!other || (other.partner && other.partner !== me)) {
            if (mine.partner && !all.some((t) => t.id === mine.partner && (!t.partner || t.partner === me))) {
              mine = { id: me, cost: mine.cost }
              void ch.track(mine)
            }
            return
          }
          if (!mine.partner) {
            mine = { ...mine, partner: other.id, room: newCode() }
            void ch.track(mine)
            return
          }
          if (other.partner !== me || !valid(other.room ?? "")) return
          chosen = other.id
          const host = mine.cost < other.cost || (mine.cost === other.cost && me < other.id)
          const code = host ? mine.room! : other.room!
          status("Pasangan ditemukan. Menyiapkan duel…")
          timer = window.setTimeout(
            () => {
              if (!disposed) {
                set(false)
                action.current(host, code)
              }
            },
            host ? 650 : 2700,
          )
        }
        ch.on("presence", { event: "sync" }, match).subscribe(async (state) => {
          if (disposed) return
          if (state !== "SUBSCRIBED") {
            status("Antrean tidak tersedia. Gunakan kode.")
            set(false)
            return
          }
          mine = { id: me, cost: Math.round(performance.now() - start)+Math.max(0,8-(navigator.hardwareConcurrency||4))*12 }
          status("Mencari lawan…")
          await ch.track(mine)
        })
      })
      .catch(() => {
        if (!disposed) {
          status("Gagal menghubungkan antrean.")
          set(false)
        }
      })
    return () => {
      disposed = true
      clearTimeout(timer)
      clearTimeout(timeout)
      cleanup()
    }
  }, [active, pool])
  if (!import.meta.env.VITE_SUPABASE_PUBLIC) return null
  return (
    <div className="public-list">
      <button
        type="button"
        onClick={() => {
          status("")
          set(!active)
        }}
      >
        {active ? "Batalkan pencarian" : "Cari lawan otomatis"}
      </button>
      <small role="status">
        {note || "Antrean publik · koneksi langsung WebRTC dapat memperlihatkan IP ke lawan."}
      </small>
    </div>
  )
}
