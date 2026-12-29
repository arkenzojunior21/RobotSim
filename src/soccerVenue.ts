import * as T from "three"
import { paint } from "./venue"
import type { SoccerGame } from "./soccer"

export function soccerVenue(scene: T.Scene, teams: string[]) {
  const display = paint(1024, 256, () => {})
  const panel = new T.MeshBasicMaterial({ map: display, toneMapped: false })
  const screen = new T.PlaneGeometry(1.04, 0.26)
  const banner = new T.MeshBasicMaterial({
    map: paint(1024, 256, (g) => {
      g.fillStyle = "#0f1a33"
      g.fillRect(0, 0, 1024, 256)
      g.fillStyle = "#deebff"
      g.font = "bold 108px Arial"
      g.textAlign = "center"
      g.fillText("ROBOT SIM", 512, 135)
      g.fillStyle = "#88a4da"
      g.font = "bold 44px Arial"
      g.fillText("H A R P A S T U M   /   A R E N A", 512, 204)
    }),
    toneMapped: false,
  })
  const cube = new T.BoxGeometry(),
    head = new T.SphereGeometry(1, 8, 6)
  const metal = new T.MeshStandardMaterial({ roughness: 0.67, metalness: 0.22 })
  const lamp = new T.MeshBasicMaterial({ toneMapped: false })
  const groups: T.Group[] = []
  const ink = "#101929",
    steel = "#465976",
    trim = "#99abc9",
    ice = "#caedff"
  const mat = new T.Object3D()
  for (let side = 0; side < 4; side++) {
    const bank = new T.Group()
    groups.push(bank)
    bank.rotation.y = (side * Math.PI) / 2
    scene.add(bank)
    const end = side % 2 === 1,
      edge = end ? 1.98 : 1.32
    const batches = [0, 1, 2].map(() => [] as { color: string; matrix: T.Matrix4 }[])
    function part(
      color: string,
      x: number,
      y: number,
      d: number,
      w: number,
      h: number,
      l: number,
      batch = 0,
      tilt = 0,
    ) {
      mat.position.set(x, y, -edge - d)
      mat.scale.set(w, h, l)
      mat.rotation.set(0, 0, tilt)
      mat.updateMatrix()
      batches[batch].push({ matrix: mat.matrix.clone(), color })
    }
    const width = end ? 2.54 : 4.06
    const accent = (x: number) => teams[end ? (side === 1 ? 0 : 1) : x < 0 !== (side === 2) ? 0 : 1]
    // Tiered seating in modular blocks with a centre aisle.
    for (let row = 0; row < 4; row++) {
      const d = 0.58 + row * 0.31,
        y = 0.02 + row * 0.19
      part(ink, 0, (y - 0.14) / 2, d, width, y + 0.14, 0.31)
      part(steel, 0, y, d, width, 0.022, 0.31)
      for (const s of [-1, 1]) {
        part(accent(s), (s * width) / 4, y - 0.065, d - 0.155, width * 0.45, 0.021, 0.01, 1)
        for (let j = 0; j < (end ? 5 : 9); j++) {
          const x = s * (0.23 + j * 0.204),
            id = row * 17 + j * 23 + side * 31 + s * 3
          part(steel, x, y + 0.076, d + 0.062, 0.167, 0.145, 0.035)
          part(ink, x, y + 0.039, d, 0.17, 0.062, 0.17)
          if (id % 7 === 0) continue
          const shirt = [accent(s), "#26375f", "#899db6", "#3a4d6d", accent(s), "#182338"][id % 6]
          const skin = ["#a46a4d", "#bd876a", "#d2a084", "#865441"][id % 4]
          const h = 0.16 + 0.014 * (id % 4)
          part(shirt, x, y + 0.065 + h / 2, d, 0.129, h, 0.107)
          part(skin, x, y + 0.11 + h, d - 0.016, 0.061, 0.071, 0.061, 2)
          part(ink, x, y + 0.142 + h, d - 0.008, 0.064, 0.047, 0.064, 2)
          for (const a of [-1, 1]) {
            const raised = id % 8 === 0
            part(
              shirt,
              x + a * 0.077,
              y + (raised ? 0.236 : 0.149),
              d - 0.04,
              0.04,
              0.158,
              0.053,
              0,
              a * (raised ? -0.35 : 0.18),
            )
            part(
              skin,
              x + a * (raised ? 0.111 : 0.063),
              y + (raised ? 0.319 : 0.077),
              d - 0.05,
              0.024,
              0.025,
              0.025,
              2,
            )
          }
        }
      }
    }
    part(ink, 0, 0.73, 1.79, width, 1.76, 0.11)
    for (const s of [-1, 1]) {
      part(accent(s), (s * width) / 4, 1.11, 1.72, width * 0.49, 0.078, 0.045, 1)
      part(ice, (s * width) / 4, 1.49, 1.72, width * 0.4, 0.054, 0.055, 1)
      // Triangulated lighting towers with a four-cell floodlight head.
      const x = s * (width / 2 - 0.1)
      part(ink, x, -0.045, 0.12, 0.21, 0.15, 0.24)
      for (const a of [-1, 1]) part(trim, x + a * 0.063, 0.433, 0.12, 0.018, 0.86, 0.021)
      for (let j = 0; j < 6; j++)
        part(steel, x, 0.085 + j * 0.133, 0.12, 0.015, 0.18, 0.018, 0, (j % 2 ? 1 : -1) * 0.74)
      part(ink, x, 0.888, 0.12, 0.298, 0.158, 0.089)
      for (const a of [-1, 1])
        for (const b of [-1, 1]) part(ice, x + a * 0.069, 0.888 + b * 0.032, 0.069, 0.117, 0.045, 0.021, 1)
    }
    // Central timekeepers' table, two monitors, keyboards and status LEDs.
    part(ink, 0, 0.035, 0.139, 0.86, 0.31, 0.31)
    part(steel, 0, 0.195, 0.139, 0.91, 0.028, 0.34)
    for (const s of [-1, 1]) {
      const x = s * 0.22
      part(accent(s), x, 0.09, -0.022, 0.41, 0.04, 0.012, 1)
      part(steel, x, 0.254, 0.14, 0.03, 0.1, 0.028)
      part(ink, x, 0.316, 0.14, 0.235, 0.128, 0.02)
      part(accent(s), x, 0.318, 0.126, 0.212, 0.104, 0.009, 1)
      part(ink, x, 0.216, 0.026, 0.187, 0.013, 0.064)
      for (let k = 0; k < 4; k++)
        part(ice, x - 0.08, 0.285 + k * 0.019, 0.119, 0.039 + k * 0.024, 0.008, 0.005, 1)
    }
    for (const x of end ? [0] : [-1.23, 1.23]) {
      const y = end ? 0.59 : 0.216
      for (const s of [-1, 1]) part(steel, x + s * 0.47, y / 2, 0.18, 0.041, y + 0.11, 0.05)
      part(ink, x, y, 0.145, 1.19, 0.34, 0.081)
      const face = new T.Mesh(screen, end ? banner : panel)
      face.position.set(x, y + 0.035, -edge - 0.006)
      face.rotation.x = -0.63
      bank.add(face)
    }
    batches.forEach((items, i) => {
      const mesh = new T.InstancedMesh(i === 2 ? head : cube, i === 1 ? lamp : metal, items.length)
      items.forEach(({ color, matrix }, j) => {
        mesh.setMatrixAt(j, matrix)
        mesh.setColorAt(j, new T.Color(color))
      })
      bank.add(mesh)
    })
  }
  let previous = ""
  return (game: SoccerGame, camera: T.Camera, inspect: boolean) => {
    groups.forEach((group, i) => {
      const a = group.rotation.y
      group.visible =
        !inspect &&
        camera.type !== "OrthographicCamera" &&
        camera.position.x * Math.sin(a) + camera.position.z * Math.cos(a) > -0.18
    })
    const t = Math.ceil(game.time),
      clock = Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0")
    const status = game.paused
      ? "JEDA"
      : {
          ready: "SIAP",
          countdown: "MULAI " + Math.ceil(game.timer),
          live: "LIVE",
          restart: "RESTART",
          goal: "GOL",
          finished: "FINAL",
        }[game.phase]
    const key = [clock, status, game.count, ...game.score].join("/")
    if (previous === key) return
    previous = key
    const ctx = (display.image as HTMLCanvasElement).getContext("2d")!
    ctx.fillStyle = "#080f1f"
    ctx.fillRect(0, 0, 1024, 256)
    ctx.textAlign = "center"
    ctx.fillStyle = "#bbe8ff"
    ctx.font = "bold 43px Arial"
    ctx.fillText(game.count / 2 + "V" + game.count / 2 + "  /  " + status, 512, 61)
    ctx.fillStyle = "#fff"
    ctx.font = "bold 147px monospace"
    ctx.fillText(clock, 512, 211)
    for (const i of [0, 1]) {
      const x = i ? 900 : 124
      ctx.fillStyle = i ? "#7228ce" : "#134dde"
      ctx.fillRect(x - 124, 0, 248, 256)
      ctx.fillStyle = "#fff"
      ctx.font = "bold 46px Arial"
      ctx.fillText(i ? "UNGU" : "BIRU", x, 61)
      ctx.font = "bold 166px Arial"
      ctx.fillText(String(game.score[i]), x, 217)
    }
    display.needsUpdate = true
  }
}
