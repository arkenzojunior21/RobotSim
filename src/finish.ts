import * as T from "three"
// Repeatable brushed sheet and molded rubber. Only allocate one texture per
// material, even on models with several dozen fasteners.
export function finish(m: T.MeshStandardMaterial, rubber = false) {
  if (typeof document === "undefined" || m.map || window.matchMedia("(prefers-reduced-data: reduce)").matches)
    return
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext("2d")!
  let seed = 136
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  ctx.fillStyle = "#f2f2f2"
  ctx.fillRect(0, 0, 256, 128)
  if (rubber) {
    ctx.strokeStyle = "#737373"
    ctx.lineWidth = 1.6
    for (let x = -16; x <= 256; x += 8) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + 8, 55)
      ctx.lineTo(x + 8, 73)
      ctx.lineTo(x, 128)
      ctx.stroke()
    }
    for (const y of [14, 106]) ctx.fillRect(0, y, 256, 8)
    m.roughness = 0.84
  } else {
    for (let y = 0; y < 128; y++) {
      ctx.fillStyle = "rgba(30,37,54," + (0.02 + 0.13 * rnd()) + ")"
      ctx.fillRect(0, y, 256, 1)
    }
    for (let j = 0; j < 70; j++) {
      ctx.fillStyle = "rgba(255,255,255,.42)"
      ctx.fillRect(rnd() * 256, rnd() * 128, 4 + rnd() * 42, 0.65)
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 4
  m.map = tex
}
