// Application probes measure round trips, including event-loop stalls.
// A missing reply after 2 seconds is a timeout, not raw IP packet loss.
export class LinkStats {
  private probes: { at: number; ms?: number }[] = []
  sent(at: number) {
    this.probes.push({ at })
    if (this.probes.length > 21) this.probes.shift()
  }
  reply(at: number, now: number) {
    const p = this.probes.find((v) => v.at === at)
    if (!p || p.ms !== undefined || now < at) return
    return (p.ms = Math.round(now - at))
  }
  read(now = performance.now()) {
    const recent = this.probes.filter((p) => p.ms !== undefined || now - p.at > 2000).slice(-18)
    const times = recent.flatMap((p) => (p.ms === undefined ? [] : [p.ms]))
    const rtt = times.at(-1)
    const missed = recent.filter((p) => (p.ms ?? Infinity) > 2000).length
    const jitter = Math.round(
      times.slice(1).reduce((s, t, i) => s + Math.abs(t - times[i]), 0) / Math.max(1, times.length - 1),
    )
    const level =
      missed || jitter > 45 || (rtt ?? 0) > 120
        ? "weak"
        : rtt === undefined
          ? "wait"
          : rtt > 65 || jitter > 18
            ? "fair"
            : "good"
    const label = { weak: "Tidak stabil", wait: "Menguji koneksi…", fair: "Sedang", good: "Stabil" }[level]
    const detail =
      label +
      (rtt === undefined ? "" : " · " + rtt + " ms · jitter " + jitter + " ms") +
      (missed ? " · " + missed + "/" + recent.length + " uji terlambat" : "")
    return { level, rtt, jitter, detail }
  }
}
// Cap visual extrapolation to avoid sliding through a collision on stale data.
export function leadSeconds(age: number, rtt = 0) {
  return (Math.min(45, Math.max(0, age) + rtt / 2) * Math.min(1, Math.max(0, (140 - age) / 80))) / 1000
}
