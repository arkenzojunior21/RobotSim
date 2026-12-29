import { type Result, historyList } from "./record"
import { save } from "./preferences"
// Compact score-only backup. Never upload room codes, names or replay data.
export function careerBackup(rows: Result[] = historyList()) {
  return rows
    .slice(0, 16)
    .map((r) => [r.at, Number(r.game === "Soccer"), Number(r.mode.startsWith("Online")), r.side, ...r.score])
}
export function mergeCareer(value: unknown) {
  if (!Array.isArray(value) || value.length > 16) throw Error()
  const rows = historyList()
  for (const entry of value) {
    if (!Array.isArray(entry) || entry.length !== 6 || !entry.every(Number.isSafeInteger)) throw Error()
    const [at, sport, online, side, a, b] = entry
    if (
      at <= 0 ||
      at > 8640000000000000 ||
      ![side, sport, online].every((v) => v === 0 || v === 1) ||
      Math.min(a, b) < 0 ||
      Math.max(a, b) > 999
    )
      throw Error()
    if (rows.some((r) => r.at === at)) continue
    rows.push({
      at,
      game: sport ? "Soccer" : "Sumo",
      mode: (online ? "Online" : "Lokal") + " · arsip skor",
      side,
      score: [a, b],
      winner: a === b ? -1 : a > b ? 0 : 1,
      distance: 0,
      peak: 0,
      kicks: 0,
      hits: 0,
    })
  }
  if (!save("matches", rows.sort((a, b) => b.at - a.at).slice(0, 100))) throw Error()
}
