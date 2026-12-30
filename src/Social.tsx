import { createContext, useContext, type ReactNode } from "react"
import { validScore } from "./quality"
import { useState, useEffect } from "react"
import { read, save } from "./preferences"
import { historyList, type Sport } from "./record"
import type { Peer } from "peerjs"

type Pilot = { key: string; name: string; team: string; played: number; won: number }
const keyPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
export const friends = () => {
  const list = read<Pilot[]>("friends", [])
  return Array.isArray(list)
    ? list.filter(validPilot).map(({ key, name, team, played, won }) => ({ key, name, team, played, won }))
    : []
}
export function validPilot(p: Pilot) {
  return (
    !!p &&
    typeof p.key === "string" &&
    keyPattern.test(p.key) &&
    [p.name, p.team].every((s) => typeof s === "string" && s.length <= 28) &&
    !!p.name.trim() &&
    [p.played, p.won].every((n) => Number.isInteger(n) && n >= 0 && n <= 100) &&
    p.won <= p.played
  )
}
function handle() {
  let id = read("pilotKey", "")
  if (!keyPattern.test(id)) {
    id = crypto.randomUUID()
    save("pilotKey", id)
  }
  return id
}
function card() {
  const r = historyList(),
    p = read("player", { name: "Pilot", team: "" })
  return {
    key: handle(),
    name: p.name,
    team: p.team,
    played: r.length,
    won: r.filter((x) => x.side === x.winner).length,
  }
}
const base = "rs-pilot-"
type Invitation = { name: string; game: Sport; code: string }
const Inbox = createContext<{
  listen: boolean
  toggle: (v: boolean) => void
  status: string
  invite?: Invitation
  offer: (v?: Invitation) => void
} | null>(null)
export function Invitations({ children }: { children: ReactNode }) {
  const [listen, toggle] = useState(false),
    [status, note] = useState("")
  const [invite, offer] = useState<{ name: string; game: Sport; code: string }>()
  useEffect(() => {
    if (!listen) {
      offer(undefined)
      return
    }
    let peer: Peer | undefined,
      stop = false
    note("Menghubungkan…")
    import("peerjs")
      .then(({ Peer }) => {
        if (stop) return
        const p = (peer = new Peer(base + handle()))
        p.on("open", () => note("Siap menerima undangan selama tab ini terbuka."))
        p.on("error", () => {
          if (stop) return
          note("Undangan tidak tersedia. Coba ulang atau gunakan kode room.")
          toggle(false)
        })
        p.on("connection", (c) => {
          c.on("data", (raw) => {
            if (stop) return
            const data = raw as { key: string; game: Sport; code: string }
            const friend = friends().find((f) => f.key === data?.key)
            if (
              !friend ||
              !["Soccer", "Sumo"].includes(data.game) ||
              typeof data.code !== "string" ||
              !/^[A-HJ-NP-Z2-9]{9}$/.test(data.code)
            )
              return c.close()
            offer({ name: friend.name, game: data.game, code: data.code })
            c.send("received")
          })
        })
      })
      .catch(() => {
        note("Gagal memuat koneksi.")
        toggle(false)
      })
    return () => {
      stop = true
      peer?.destroy()
    }
  }, [listen])

  useEffect(() => {
    if (!invite) return
    const id = setTimeout(() => offer(undefined), 90000)
    return () => clearTimeout(id)
  }, [invite])
  return (
    <Inbox.Provider value={{ listen, toggle, status, invite, offer }}>
      {children}
      {invite && (
        <aside className="invite-toast" role="status">
          <InvitationActions />
        </aside>
      )}
    </Inbox.Provider>
  )
}
function InvitationActions() {
  const { invite, offer } = useContext(Inbox)!
  return (
    <>
      {" "}
      {invite && (
        <p>
          {invite.name} · {invite.game}{" "}
          <button
            onClick={() => {
              location.hash = (invite.game === "Sumo" ? "tanding" : "soccer") + "?join=" + invite.code
              offer(undefined)
            }}
          >
            Buka undangan
          </button>
          <button onClick={() => offer(undefined)}>Tolak</button>
        </p>
      )}
    </>
  )
}
export function Social() {
  const [me] = useState(card),
    [list, setList] = useState(friends)
  useEffect(() => {
    const update = () => setList(friends())
    window.addEventListener("rs-friends", update)
    return () => window.removeEventListener("rs-friends", update)
  }, [])
  const [msg, note] = useState(""),
    [input, edit] = useState("")
  const { listen, toggle, status } = useContext(Inbox)!
  function store(next: Pilot[]) {
    if (!save("friends", next)) return note("Penyimpanan penuh.")
    setList(next)
    note("Daftar teman diperbarui.")
    edit("")
  }
  return (
    <details className="rs">
      <summary>Teman & kartu pemain · {list.length}</summary>
      <p>
        Bagikan nama tersimpan, tim dan rekor lokal hanya dengan teman. Tukarkan kartu untuk saling
        mengundang. Kartu dan skor dilaporkan pemain sendiri.
      </p>
      <button
        onClick={async () => {
          const link =
            location.origin + location.pathname + "#pilot=" + encodeURIComponent(JSON.stringify(card()))
          try {
            await navigator.clipboard.writeText(link)
            note("Tautan kartu disalin.")
          } catch {
            note(link)
          }
        }}
      >
        Salin kartu pemain
      </button>
      <label>
        Tautan kartu teman
        <input type="text" value={input} maxLength={1500} onChange={(e) => edit(e.target.value)} />
      </label>
      <button
        onClick={() => {
          try {
            const p = JSON.parse(decodeURIComponent(input.split("#pilot=")[1]))
            if (!validPilot(p) || p.key === me.key) throw Error()
            store([p, ...list.filter((f) => f.key !== p.key)].slice(0, 50))
          } catch {
            note("Gunakan tautan kartu teman yang valid.")
          }
        }}
      >
        Simpan teman
      </button>
      <button
        aria-pressed={listen}
        onClick={() => {
          toggle(!listen)
          note("")
        }}
      >
        {listen ? "Berhenti menerima" : "Terima undangan"}
      </button>
      <p>
        Aktif sampai dinonaktifkan atau tab dimuat ulang. WebRTC dapat memperlihatkan IP. Pastikan pengirimnya
        benar sebelum bergabung.
      </p>
      <InvitationActions />
      <p role="status">{listen || !status.startsWith("Siap") ? status : ""}</p>
      <p role="status" style={{ overflowWrap: "anywhere" }}>
        {msg}
      </p>
      {list.length > 0 && (
        <>
          <h3>Peringkat teman · saat kartu dibagikan</h3>
          {[me, ...list]
            .sort((a, b) => b.won - a.won)
            .map((p, i) => (
              <div className="rs-motor" key={p.key}>
                <strong>
                  {i + 1}. {p.name} {p.key === me.key ? "(Kamu)" : p.team}
                </strong>
                <span>
                  {p.won}/{p.played} menang
                </span>
                {p.key !== me.key && (
                  <button onClick={() => store(list.filter((f) => f.key !== p.key))}>Hapus</button>
                )}
              </div>
            ))}
        </>
      )}
    </details>
  )
}
export function FriendInvite({ game, code }: { game: Sport; code: string }) {
  const [list] = useState(friends),
    [to, choose] = useState(""),
    [status, note] = useState("")
  const [sending, set] = useState(false)
  useEffect(() => {
    if (!sending || !to) return
    let stop = false,
      p: Peer | undefined
    const end = (m: string) => {
      if (!stop) {
        note(m)
        set(false)
      }
    }
    const timeout = setTimeout(() => end("Teman belum menerima undangan."), 12000)
    import("peerjs")
      .then(({ Peer }) => {
        if (stop) return
        const peer = (p = new Peer())
        peer.on("error", () => end("Teman belum aktif."))
        peer.on("open", () => {
          const c = peer.connect(base + to, { reliable: true })
          c.on("open", () => c.send({ key: handle(), game, code }))
          c.on("data", (d) => {
            if (d === "received") end("Undangan diterima perangkat teman.")
          })
          c.on("error", () => end("Undangan gagal terkirim."))
        })
      })
      .catch(() => end("Gagal memuat jaringan."))
    return () => {
      stop = true
      clearTimeout(timeout)
      p?.destroy()
    }
  }, [sending, to, game, code])
  if (!list.length) return null
  return (
    <span className="rs-friend">
      <select disabled={sending} aria-label="Teman" value={to} onChange={(e) => choose(e.target.value)}>
        <option value="">Pilih teman</option>
        {list.map((p) => (
          <option key={p.key} value={p.key}>
            {p.name}
          </option>
        ))}
      </select>
      <button
        disabled={!to || sending}
        onClick={() => {
          note("Mengirim…")
          set(true)
        }}
      >
        Undang
      </button>
      <small role="status">{status}</small>
    </span>
  )
}

type Bracket = { players: string[]; sport: Sport; results?: number[][] }
export function shareCard(kind: "pilot" | "cup", hash: string) {
  try {
    if (hash.length > 4000) return
    const item = JSON.parse(decodeURIComponent(hash.slice(kind.length + 2)))
    if (kind === "pilot" && validPilot(item)) return item as Pilot
    if (
      kind === "cup" &&
      ["Sumo", "Soccer"].includes(item.sport) &&
      Array.isArray(item.players) &&
      item.players.length === 4 &&
      item.players.every((s: unknown) => typeof s === "string" && !!s.trim() && s.length < 64) &&
      new Set(item.players.map((s: string) => s.trim().toLowerCase())).size === 4 &&
      Array.isArray(item.results) &&
      item.results.length <= 3 &&
      item.results.every(
        (r: number[]) =>
          Array.isArray(r) && r.length === 2 && r[0] !== r[1] && validScore(item.sport, r, true),
      )
    )
      return item as Bracket
  } catch {}
}
export function SharedCard({ hash }: { hash: string }) {
  const [msg, note] = useState("")
  const info = shareCard(hash.startsWith("#pilot=") ? "pilot" : "cup", hash)
  if (!hash.startsWith("#pilot=") && !hash.startsWith("#cup=")) return null
  let view = <p>Tautan tidak valid.</p>
  if (info && "key" in info)
    view = (
      <>
        <h2>{info.name}</h2>
        <p>
          {info.team} · {info.won}/{info.played} menang · laporan pemain
        </p>
        <button
          onClick={() => {
            if (info.key === handle()) return note("Ini kartu kamu.")
            note(
              save("friends", [info, ...friends().filter((f) => f.key !== info.key)].slice(0, 50))
                ? "Teman tersimpan."
                : "Gagal menyimpan.",
            )
          }}
        >
          Simpan teman
        </button>
      </>
    )
  else if (info) {
    const { players: p, results: r = [] } = info
    const finalists = r.slice(0, 2).map(([a, b], i) => p[2 * i + Number(b > a)])
    view = (
      <>
        <h2>Piala {info.sport}</h2>
        <p>Salinan bagan dari penyelenggara</p>
        {[[p[0], p[1]], [p[2], p[3]], finalists].map(([a, b], i) => (
          <p key={i}>
            {i === 2 ? "Final" : "Semifinal " + (i + 1)} · {a ?? "?"} {r[i]?.join(" – ") ?? "vs"} {b ?? "?"}
          </p>
        ))}
        {r[2] && <strong>Juara · {finalists[Number(r[2][1] > r[2][0])]}</strong>}
      </>
    )
  }
  return (
    <section className="rs-restore">
      {view}
      <p role="status">{msg}</p>
      <button onClick={() => (location.hash = "beranda")}>Ke beranda</button>
    </section>
  )
}
