import { type Result, historyList } from "./record"
import { validScore } from "./quality"
import { save } from "./preferences"
// Compact score-only backup. Never upload room codes, names or replay data.
export function careerBackup(rows: Result[] = historyList(), limit = 16) {
  return rows
    .slice(0, limit)
    .map((r) => [r.at, Number(r.game === "Soccer"), Number(r.mode.startsWith("Online")), r.side, ...r.score])
}
export function mergeCareer(value: unknown, limit = 16) {
  if (!Array.isArray(value) || value.length > limit) throw Error()
  const rows = historyList()
  for (const entry of value) {
    if (!Array.isArray(entry) || entry.length !== 6 || !entry.every(Number.isSafeInteger)) throw Error()
    const [at, sport, online, side, a, b] = entry
    if (
      at <= 0 ||
      at > Date.now() + 86400000 ||
      ![side, sport, online].every((v) => v === 0 || v === 1) ||
      !validScore(sport ? "Soccer" : "Sumo", [a, b], true)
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
