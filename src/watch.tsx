import {FriendInvite} from './Social'
import { useEffect, useState } from "react"
import type { Peer, DataConnection } from "peerjs"
import { Radar } from "./Replay"
import type { Sport } from "./record"
export const prefixes = { Sumo: "sumosim-v1-", Soccer: "robotsim-soccer-v1-" }
export function invitation(game: Sport) {
  const hash = location.hash.split("?")
  const params = new URLSearchParams(hash[1])
  const value = params.get("join") ?? ""
  return hash[0] === (game === "Sumo" ? "#tanding" : "#soccer") && /^[A-HJ-NP-Z2-9]{9}$/.test(value)
    ? value
    : ""
}
export function Invite({ game, code }: { game: Sport; code: string }) {
  const [note, set] = useState("")
  return (
    <span>
      <button
        type="button"
        onClick={async () => {
          const link =
            location.origin + location.pathname + (game === "Sumo" ? "#tanding" : "#soccer") + "?join=" + code
          try {
            await navigator.clipboard.writeText(link)
            set("Disalin")
          } catch {
            set(link)
          }
        }}
      >
        Salin undangan
      </button>{" "}
      <span style={{ overflowWrap: "anywhere" }}>{note}</span><FriendInvite game={game} code={code}/>
    </span>
  )
}
type Feed = { xy: number[][]; score: number[]; time: number; phase: string }
export class Audience {
  private viewers = new Set<DataConnection>()
  private last = 0
  accept(c: DataConnection) {
    if (c.metadata?.role !== "viewer") return false
    if (this.viewers.size >= 4) {
      c.close()
      return true
    }
    this.viewers.add(c)
    const remove = () => this.viewers.delete(c)
    c.on("close", remove)
    c.on("error", remove)
    return true
  }
  send(data: () => Feed) {
    const now = performance.now()
    if (!this.viewers.size || now - this.last < 100) return
    this.last = now
    const packet = data()
    for (const c of this.viewers) if (c.open && c.dataChannel.bufferedAmount < 4096) c.send(packet)
  }
}
export function Watch({
  code,
  game,
  accept,
}: {
  code: string
  game: Sport
  accept?: (score: number[]) => void
}) {
  const [active, set] = useState(false),
    [feed, show] = useState<Feed>(),
    [error, warn] = useState("")
  useEffect(() => {
    if (!active) return
    let peer: Peer | undefined,
      closed = false
    const fail = () => {
      if (!closed) {
        warn("Tayangan terputus. Periksa kode room.")
        set(false)
      }
    }
    const timer = setTimeout(fail, 18000)
    import("peerjs")
      .then(({ Peer }) => {
        if (closed) return
        peer = new Peer()
        peer.on("error", fail)
        peer.on("open", () => {
          const c = peer!.connect(prefixes[game] + code, {
            metadata: { role: "viewer" },
            serialization: "json",
          })
          c.on("close", fail)
          c.on("error", fail)
          c.on("data", (raw) => {
            const d = raw as Feed
            if (
              !d ||
              !Array.isArray(d.xy) ||
              ![2, 3, 5].includes(d.xy.length) ||
              !d.xy.every((a) => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite)) ||
              !Array.isArray(d.score) ||
              d.score.length !== 2 ||
              !d.score.every(Number.isFinite) ||
              !Number.isFinite(d.time)
            )
              return
            clearTimeout(timer)
            show(d)
          })
        })
      })
      .catch(fail)
    return () => {
      closed = true
      clearTimeout(timer)
      peer?.destroy()
    }
  }, [active, code, game])
  return (
    <span>
      <button
        type="button"
        disabled={code.length !== 9 && !active}
        onClick={() => {
          warn("")
          show(undefined)
          set(!active)
        }}
      >
        {active ? "Tutup tayangan" : "Tonton"}
      </button>
      {error}
      {active && (
        <span className="watch">
          {feed ? (
            <>
              <strong>
                {game} · {feed.score.join(" – ")} · {Math.ceil(feed.time)} dtk
              </strong>
              <Radar sample={{ t: 0, xy: feed.xy }} game={game} />
              {accept &&
                feed.phase === "finished" &&
                (feed.score[0] === feed.score[1] ? (
                  <small>Seri · main ulang</small>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      accept([...feed.score])
                      set(false)
                    }}
                  >
                    Ambil skor akhir
                  </button>
                ))}
            </>
          ) : (
            "Menghubungkan…"
          )}
          <button type="button" onClick={() => set(false)}>
            Tutup
          </button>
        </span>
      )}
    </span>
  )
}
