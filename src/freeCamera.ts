import { PerspectiveCamera, Vector2, Vector3 } from "three"

// Separate pose so switching views never moves the orbit camera.
export function freeCamera(canvas: HTMLCanvasElement, radius: number, refresh: () => void) {
  const camera = new PerspectiveCamera(48, 1, 0.005, 24)
  camera.rotation.order = "YXZ"
  const points = new Map<number, Vector2>()
  const keys = new Set<string>()
  let active = false
  const abort = new AbortController()
  const options = { signal: abort.signal }
  const reset = () => {
    camera.position.set(0, radius * 0.95, radius * 2.3)
    camera.lookAt(0, 0, 0)
  }
  reset()
  const move = (right: number, up: number, ahead: number) => {
    camera.translateX(right * radius)
    camera.position.y += up * radius
    camera.translateZ(-ahead * radius)
    camera.position.clampLength(0, radius * 7)
    camera.position.y = Math.max(0.025, camera.position.y)
    refresh()
  }
  const turn = (yaw: number, pitch: number) => {
    camera.rotation.y += yaw
    camera.rotation.x = Math.max(-1.55, Math.min(1.55, camera.rotation.x + pitch))
    refresh()
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!active || points.size >= 2) return
      canvas.setPointerCapture(e.pointerId)
      points.set(e.pointerId, new Vector2(e.clientX, e.clientY))
    },
    options,
  )
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const prev = points.get(e.pointerId)
      if (!prev) return
      const next = new Vector2(e.clientX, e.clientY)
      const dx = next.x - prev.x,
        dy = next.y - prev.y
      const other = [...points.values()].find((p) => p !== prev)
      if (other) move(-dx * 0.003, dy * 0.003, (next.distanceTo(other) - prev.distanceTo(other)) * 0.006)
      else if (e.buttons === 2 || e.shiftKey) move(-dx * 0.005, dy * 0.005, 0)
      else turn(-dx * 0.004, -dy * 0.004)
      prev.copy(next)
    },
    options,
  )
  canvas.addEventListener("lostpointercapture", (e) => points.delete(e.pointerId), options)
  canvas.addEventListener(
    "contextmenu",
    (e) => {
      if (active) e.preventDefault()
    },
    options,
  )
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!active || e.ctrlKey) return
      e.preventDefault()
      move(0, 0, -Math.sign(e.deltaY) * 0.16)
    },
    { ...options, passive: false },
  )
  const clear = () => {
    keys.clear()
    points.clear()
  }
  window.addEventListener("blur", clear, options)
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        active &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !document.querySelector("dialog[open]") &&
        /^Key[IJKLUO]$/.test(e.code)
      )
        keys.add(e.code)
    },
    options,
  )
  window.addEventListener("keyup", (e) => keys.delete(e.code), options)
  const axis = (a: string, b: string) => Number(keys.has("Key" + a)) - Number(keys.has("Key" + b))
  return {
    camera,
    reset,
    enable(value: boolean) {
      active = value
      clear()
    },
    tick(dt: number) {
      if (!keys.size) return
      if (document.querySelector("dialog[open]")) return clear()
      const v = new Vector3(axis("L", "J"), axis("O", "U"), axis("I", "K"))
        .normalize()
        .multiplyScalar(dt * 1.5)
      move(v.x, v.y, v.z)
    },
    adjust(scale: number, angle: number) {
      turn(angle, 0)
      move(0, 0, 1 - scale)
    },
    dispose: () => abort.abort(),
  }
}
