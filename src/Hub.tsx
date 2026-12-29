import { useState } from "react"
import { read, save } from "./preferences"
import { historyList } from "./record"
export function Player({ backup }: { backup: () => void }) {
  const [user, set] = useState(() => read("player", { name: "Pilot", team: "", country: "Indonesia" }))
  const [status, note] = useState("")
  const rows = historyList()
  const wins = rows.filter((r) => r.winner === r.side).length
  return (
    <>
      <div className="rs">
        <small>IDENTITAS LOKAL</small>
        <div className="rs-grid">
          {(["name", "team", "country"] as const).map((k) => (
            <label key={k}>
              {{ name: "Nama", team: "Sekolah / tim", country: "Negara" }[k]}
              <input
                style={{ width: "100%" }}
                value={user[k]}
                maxLength={28}
                onChange={(e) => set({ ...user, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="rs-grid">
          <button
            disabled={!user.name.trim()}
            onClick={() => note(save("player", user) ? "Profil tersimpan" : "Penyimpanan penuh")}
          >
            Simpan
          </button>
          <button onClick={backup}>Akun & cadangan</button>
        </div>
        <span role="status">{status}</span>
      </div>
      <h3>
        {wins} menang · {rows.length} pertandingan{" "}
        {rows.length > 0 && " · " + Math.round((wins * 100) / rows.length) + "%"}
      </h3>
      <p>
        100 hasil terakhir di perangkat ini untuk P1 atau timmu saat online. Latihan bebas tidak dihitung.
      </p>
      <div className="rs">
        {wins > 0 ? "★ Kemenangan pertama" : "☆ Menangkan pertandingan pertama"} ·{" "}
        {rows.some((r) => r.game === "Soccer") && rows.some((r) => r.game === "Sumo")
          ? "★ Dua arena"
          : "☆ Coba dua arena"}
      </div>
      {rows.length > 0 && (
        <button
          onClick={async () => {
            const item = rows[0],
              text =
                "RobotSim · " +
                item.game +
                " " +
                item.mode +
                " · " +
                item.score.join(" – ") +
                " · " +
                location.origin
            try {
              if (navigator.share) await navigator.share({ text })
              else {
                await navigator.clipboard.writeText(text)
                note("Hasil disalin")
              }
            } catch {
              note(text)
            }
          }}
        >
          Bagikan hasil terakhir
        </button>
      )}
      {rows.slice(0, 20).map((r) => (
        <div className="rs" key={r.at}>
          <small>
            {new Date(r.at).toLocaleString("id-ID")} · {r.mode}
          </small>
          <h3>
            {r.game} · {r.score.join(" – ")} ·{" "}
            {r.winner < 0 ? "Seri" : r.winner === r.side ? "Menang" : "Kalah"}
          </h3>
          {r.distance.toFixed(2)} m · {r.hits} kontak {r.game === "Soccer" && " · " + r.kicks + " tendangan"}
        </div>
      ))}
    </>
  )
}
