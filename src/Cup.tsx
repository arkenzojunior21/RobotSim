import { validScore } from "./quality"
import { Watch, Invite } from "./watch"
import { useState } from "react"
import { read, save } from "./preferences"
import { historyList, type Sport } from "./record"
type CupState = {
  players: string[]
  winners: number[]
  since: number
  sport: Sport
  online?: boolean
  results?: number[][]
  rooms?: string[]
}
export function pair(c: CupState) {
  const n = c.winners.length
  return n < 2 ? [n * 2, n * 2 + 1] : c.winners.slice(0, 2)
}
export function Cup({ onOpen }: { onOpen: () => void }) {
  const [cup, set] = useState<CupState | null>(() => read("cup", null))
  const [names, edit] = useState(["Tim A", "Tim B", "Tim C", "Tim D"])
  const [online, network] = useState(false)
  const [code, enter] = useState("")
  const [result, collect] = useState<number[]>()
  const [message, note] = useState("")
  const [sport, select] = useState<Sport>("Sumo")
  const update = (v: CupState | null) => {
    if (!save("cup", v)) return note("Bagan gagal disimpan. Periksa ruang penyimpanan.")
    set(v)
    enter("")
    collect(undefined)
    note("")
  }
  if (!cup)
    return (
      <section className="rs">
        <small>PIALA ROBOTSIM · 4 PESERTA</small>
        <div className="rs-grid">
          <button aria-pressed={!online} onClick={() => network(false)}>
            Lokal
          </button>
          <button aria-pressed={online} onClick={() => network(true)}>
            Online
          </button>
        </div>
        {online && (
          <p>
            Panitia menyaksikan tiga room dari perangkat ini. Tim pertama tiap pasangan menjadi host, tim
            kedua bergabung. Gunakan kode baru per pertandingan.
          </p>
        )}
        <h3>Sistem gugur</h3>
        <div className="rs-grid">
          {(["Sumo", "Soccer"] as const).map((v) => (
            <button key={v} aria-pressed={sport === v} onClick={() => select(v)}>
              {v}
            </button>
          ))}
        </div>
        <div className="rs-grid">
          {names.map((v, i) => (
            <label key={i}>
              Peserta {i + 1}
              <input
                style={{ width: "100%" }}
                value={v}
                maxLength={24}
                onChange={(e) => edit(names.map((x, j) => (i === j ? e.target.value : x)))}
              />
            </label>
          ))}
        </div>
        <button
          disabled={
            names.some((n) => !n.trim()) || new Set(names.map((n) => n.trim().toLowerCase())).size < 4
          }
          onClick={() => update({ players: names, winners: [], sport, online, since: Date.now() })}
        >
          Buat bagan
        </button>
      </section>
    )
  const n = cup.winners.length
  const [a, b] = pair(cup)
  const last = historyList().find(
    (r) =>
      r.at > cup.since &&
      r.game === cup.sport &&
      r.mode.startsWith("Lokal") &&
      !r.mode.includes("arsip") &&
      validScore(r.game, r.score, true),
  )
  const ranking = [...cup.players.keys()].sort(
    (x, y) => cup.winners.lastIndexOf(y) - cup.winners.lastIndexOf(x),
  )
  const share = async () => {
    const result = cup.players[cup.winners[2]]
    const summary = [
      "RobotSim · Piala " + cup.sport,
      ...[[0, 1], [2, 3], cup.winners.slice(0, 2)]
        .slice(0, Math.min(n + 1, 3))
        .map(
          ([x, y], i) =>
            cup.players[x] +
            " vs " +
            cup.players[y] +
            " · " +
            (cup.results?.[i]?.join(" – ") ?? (cup.players[cup.winners[i]] || "Menunggu")),
        ),
      ...(result ? ["Juara · " + result] : []),
    ].join("\n")
    try {
      await navigator.clipboard.writeText(summary)
      note("Bagan disalin")
    } catch {
      note(summary)
    }
  }
  const approve = (score: number[]) => {
    if (score.length !== 2 || score[0] === score[1] || !validScore(cup.sport, score, true)) return
    update({
      ...cup,
      since: Date.now(),
      winners: [...cup.winners, score[0] > score[1] ? a : b],
      results: [...(cup.results ?? []), score],
      rooms: [...(cup.rooms ?? []), code],
    })
  }
  return (
    <section className="rs">
      <small>
        PIALA {cup.sport.toUpperCase()} · {cup.online ? "ONLINE" : "LOKAL"}
      </small>
      <ol>
        {[[0, 1], [2, 3], cup.winners.slice(0, 2)].map(([x, y], i) => (
          <li key={i}>
            {cup.players[x] ?? "?"} vs {cup.players[y] ?? "?"} {cup.results?.[i]?.join(" – ")}{" "}
            {cup.winners[i] !== undefined ? " → " + cup.players[cup.winners[i]] : ""}
          </li>
        ))}
      </ol>
      {n === 3 ? (
        <>
          <h3>Juara · {cup.players[cup.winners[2]]}</h3>
          {ranking.map((j, i) => (
            <p key={j}>
              {Math.min(3, i + 1)} · {cup.players[j]}
            </p>
          ))}
        </>
      ) : (
        <>
          <h3>{n === 2 ? "Final" : "Semifinal " + (n + 1)}</h3>
          <p>
            P1 / Biru · {cup.players[a]}
            <br />
            P2 / Ungu · {cup.players[b]}
          </p>
          {cup.online ? (
            <>
              <p>
                Minta kode room dari {cup.players[a]}. Tonton sampai selesai, ambil skor akhir lalu sahkan.
                Skor dilaporkan host.
              </p>
              <label>
                Kode room pertandingan
                <input
                  value={code}
                  maxLength={9}
                  onChange={(e) => {
                    collect(undefined)
                    enter(e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, ""))
                  }}
                />
              </label>
              {cup.rooms?.includes(code) ? (
                <p>Gunakan room baru untuk babak ini.</p>
              ) : (
                <>
                  {code.length === 9 && <Invite code={code} game={cup.sport} />}
                  <Watch key={code} game={cup.sport} code={code} accept={collect} />
                  {result && (
                    <button onClick={() => approve(result)}>
                      Sahkan {result.join("–")} · {cup.players[result[0] > result[1] ? a : b]}
                    </button>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <p>
                Pilih {cup.sport === "Sumo" ? "Berdua" : "Lokal"} lalu selesaikan pertandingan. Kembali ke
                Piala untuk mengesahkan hasil. Jika seri, main ulang.
              </p>
              <div className="rs-grid">
                <button
                  onClick={() => {
                    onOpen()
                    location.hash = cup.sport === "Sumo" ? "tanding" : "soccer"
                  }}
                >
                  Buka {cup.sport}
                </button>
                {last && last.winner >= 0 && (
                  <button onClick={() => approve(last.score)}>
                    Sahkan {last.score.join("–")} · {cup.players[last.winner ? b : a]}
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
      <button onClick={share}>Salin bagan</button>
      <button
        onClick={async () => {
          const url =
            location.origin +
            location.pathname +
            "#cup=" +
            encodeURIComponent(
              JSON.stringify({ sport: cup.sport, players: cup.players, results: cup.results ?? [] }),
            )
          try {
            await navigator.clipboard.writeText(url)
            note("Tautan disalin. Nama dan skor saat ini terlihat oleh siapa saja yang memiliki tautan.")
          } catch {
            note(url)
          }
        }}
      >
        Salin tautan publik
      </button>
      <small style={{ whiteSpace: "pre-line" }}>{message}</small>
      <button
        onClick={() => {
          if (n === 3 || confirm("Hapus bagan piala ini?")) update(null)
        }}
      >
        {n === 3 ? "Piala baru" : "Batalkan piala"}
      </button>
    </section>
  )
}
