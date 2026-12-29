import { useState } from "react"
import { read, save } from "./preferences"
import { historyList, type Sport } from "./record"
type CupState = { players: string[]; winners: number[]; since: number; sport: Sport }
export function pair(c: CupState) {
  const n = c.winners.length
  return n < 2 ? [n * 2, n * 2 + 1] : c.winners.slice(0, 2)
}
export function Cup({ onOpen }: { onOpen: () => void }) {
  const [cup, set] = useState<CupState | null>(() => read("cup", null))
  const [names, edit] = useState(["Tim A", "Tim B", "Tim C", "Tim D"])
  const [sport, select] = useState<Sport>("Sumo")
  const update = (v: CupState | null) => {
    save("cup", v)
    set(v)
  }
  if (!cup)
    return (
      <section className="rs">
        <small>PIALA LOKAL · 4 PESERTA</small>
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
          onClick={() => update({ players: names, winners: [], sport, since: Date.now() })}
        >
          Buat bagan
        </button>
      </section>
    )
  const n = cup.winners.length
  const [a, b] = pair(cup)
  const last = historyList().find(
    (r) => r.at > cup.since && r.game === cup.sport && r.mode.startsWith("Lokal"),
  )
  return (
    <section className="rs">
      <small>PIALA {cup.sport.toUpperCase()} · LOKAL</small>
      <ol>
        {[[0, 1], [2, 3], cup.winners.slice(0, 2)].map(([x, y], i) => (
          <li key={i}>
            {cup.players[x] ?? "?"} vs {cup.players[y] ?? "?"}{" "}
            {cup.winners[i] !== undefined ? " → " + cup.players[cup.winners[i]] : ""}
          </li>
        ))}
      </ol>
      {n === 3 ? (
        <h3>Juara · {cup.players[cup.winners[2]]}</h3>
      ) : (
        <>
          <h3>{n === 2 ? "Final" : "Semifinal " + (n + 1)}</h3>
          <p>
            P1 / Biru · {cup.players[a]}
            <br />
            P2 / Ungu · {cup.players[b]}
          </p>
          <p>
            Pilih {cup.sport === "Sumo" ? "Berdua" : "Lokal"} lalu selesaikan pertandingan. Kembali ke Piala
            untuk mengesahkan hasil terakhir. Jika seri, main ulang.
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
              <button
                onClick={() =>
                  update({ ...cup, since: Date.now(), winners: [...cup.winners, last.winner ? b : a] })
                }
              >
                Sahkan {last.score.join("–")} · {cup.players[last.winner ? b : a]}
              </button>
            )}
          </div>
        </>
      )}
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
