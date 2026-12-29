import type { MotorProfile } from "./config"
// Never overwrite an unrelated change from another device. Keep a copy once.
export function reconcile(
  local: MotorProfile[],
  remote: MotorProfile[],
  base: Record<string, string>,
  newID: () => string,
) {
  const rows = new Map(remote.map((p) => [p.id, p]))
  const uploads: MotorProfile[] = []
  const merged = [...remote]
  const value = (p: MotorProfile) => JSON.stringify({ ...p, id: undefined })
  for (const item of local) {
    const other = rows.get(item.id)
    if (other && value(item) === value(other)) continue
    if (other && value(item) === base[item.id]) continue
    if (other && value(other) !== base[item.id]) {
      if (merged.some((p) => value(p) === value(item))) continue
      const copy = { ...item, id: newID() }
      merged.push(copy)
      uploads.push(copy)
    } else {
      if (other) merged[merged.indexOf(other)] = item
      else merged.push(item)
      uploads.push(item)
    }
  }
  return { merged, uploads, base: Object.fromEntries(merged.map((p) => [p.id, value(p)])) }
}
