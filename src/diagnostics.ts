// Session counters only. Never log credentials, invitation URLs, player data or stack traces.
const counters = { errors: 0, rejections: 0, contextLosses: 0, slowFrames: 0, frames: 0, fps: 0 }
let previous = 0,
  start = 0,
  frames = 0
export function initDiagnostics() {
  window.addEventListener("error", () => counters.errors++)
  window.addEventListener("unhandledrejection", () => counters.rejections++)
  document.addEventListener("webglcontextlost", () => counters.contextLosses++, true)
}
export function frameDiagnostic(now: number) {
  if (now - previous > 400 || !start) {
    start = now
    frames = 0
  } else if (now - previous > 65) counters.slowFrames++
  previous = now
  counters.frames++
  frames++
  if (now - start >= 1500) {
    counters.fps = Math.round(((frames - 1) * 1000) / (now - start))
    start = 0
  }
}
export function summary() {
  const s = counters
  return [
    "RobotSim",
    navigator.onLine ? "Online" : "Offline",
    s.fps ? s.fps + " FPS" : "FPS belum diukur",
    s.frames + " frame",
    s.slowFrames + " frame >65 ms",
    s.contextLosses + " WebGL terputus",
    s.errors + s.rejections + " kesalahan aplikasi",
  ].join(" · ")
}
