import { summary } from "./diagnostics"
import { Social } from "./Social"
import { useState } from "react"
import { read, save } from "./preferences"
import { historyList } from "./record"
export function Player({ backup }: { backup: () => void }) {
  const [user, set] = useState(() => read("player", { name: "Pilot", team: "", country: "Indonesia" }))
  const [status, note] = useState("")
  const [color, paint] = useState(() => read("avatar", "#254bc2"))
  const rows = historyList()
  const online = rows.filter((r) => r.mode.startsWith("Online"))
  const wins = rows.filter((r) => r.winner === r.side).length
  return (
    <>
      <div className="rs">
        <small>IDENTITAS LOKAL</small>
        <div className="pilot">
          <b style={{ backgroundColor: color }}>{user.name.slice(0, 2).toUpperCase()}</b>
          <div>
            {["#254bc2", "#6835b9", "#06664c", "#993a12"].map((v, i) => (
              <button
                key={v}
                aria-label={"Warna avatar " + (i + 1)}
                aria-pressed={color === v}
                style={{ backgroundColor: v, color: "white" }}
                onClick={() => {
                  paint(v)
                  save("avatar", v)
                }}
              >
                {color === v ? "✓" : ""}
              </button>
            ))}
          </div>
        </div>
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
      <details className="rs">
        <summary>Diagnostik sesi</summary>
        <p>{summary()}</p>
        <p>Diukur di perangkat ini. Tidak dikirim otomatis.</p>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(summary())
              note("Diagnostik disalin.")
            } catch {
              note(summary())
            }
          }}
        >
          Salin diagnostik
        </button>
      </details>
      <Social />
      {rows.length > 0 && (
        <details className="rs">
          <summary>Rekor pribadi</summary>
          {(["Sumo", "Soccer"] as const).map((game) => {
            const own = rows.filter((r) => r.game === game && !r.mode.includes("arsip skor"))
            let streak = 0,
              best = 0
            for (const row of own) {
              streak = row.winner === row.side ? streak + 1 : 0
              best = Math.max(streak, best)
            }
            return (
              <p key={game}>
                {game} · {best} kemenangan beruntun · jarak terjauh{" "}
                {Math.max(0, ...own.map((r) => r.distance)).toFixed(2)} m
              </p>
            )
          })}
        </details>
      )}
      <h3>
        {wins} menang · {rows.length} pertandingan{" "}
        {rows.length > 0 && " · " + Math.round((wins * 100) / rows.length) + "%"}
      </h3>
      <p>
        100 hasil terakhir di perangkat ini untuk P1 atau timmu saat online. Latihan bebas tidak dihitung.
      </p>
      <div className="rs">
        {rows.some((r) => r.game === "Soccer" && r.saves?.[r.side]) && <>★ Penjaga gawang · </>}
        {rows.some((r) => r.game === "Sumo" && r.winner === r.side && r.score[1 - r.side] === 0) && (
          <>★ Sapu bersih · </>
        )}
        {wins > 0 ? "★ Kemenangan pertama" : "☆ Menangkan pertandingan pertama"} ·{" "}
        {rows.some((r) => r.game === "Soccer") && rows.some((r) => r.game === "Sumo")
          ? "★ Dua arena"
          : "☆ Coba dua arena"}
      </div>
      <details className="rs">
        <summary>Rekor online · {online.length} laga</summary>
        {(["Sumo", "Soccer"] as const).map((game) => {
          const games = online.filter((r) => r.game === game)
          const won = games.filter((r) => r.side === r.winner).length
          const draw = games.filter((r) => r.winner < 0).length
          return (
            <p key={game}>
              {game} · {won} menang · {draw} seri · {games.length - won - draw} kalah
            </p>
          )
        })}
      </details>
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
          {r.link && <p>Koneksi · {r.link}</p>}
          {r.contact !== undefined && <p>Durasi kontak {r.contact.toFixed(2)} detik</p>}
          {r.shots && (
            <p>
              Biru / Ungu · Tendangan {r.shots.join(" / ")}
              {r.onTarget && (
                <>
                  {" "}
                  · Akurasi arah{" "}
                  {r.shots
                    .map((n, i) => (n ? Math.round((r.onTarget![i] * 100) / n) + "%" : "—"))
                    .join(" / ")}
                </>
              )}{" "}
              · Penyelamatan {r.saves?.join(" / ")} · Kontrol bola{" "}
              {r.possession?.map((t) => t.toFixed(1)).join(" / ")} dtk
            </p>
          )}
          {!r.mode.includes("arsip skor") && (
            <span>
              {r.distance.toFixed(2)} m · Puncak {r.peak.toFixed(2)} m/s · {r.hits} kontak{" "}
              {r.game === "Soccer" && " · " + r.kicks + " tendangan"}
            </span>
          )}
        </div>
      ))}
    </>
  )
}
