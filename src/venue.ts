import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { players } from "./config"
import type { Simulation } from "./simulation"

export function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext("2d")!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

// Floor graphics use the ring radius as the unit, so registration marks stay aligned across classes.
function matArtwork() {
  return paint(2048, 2048, (g) => {
    g.fillStyle = "#171d26"
    g.fillRect(0, 0, 2048, 2048)
    g.translate(1024, 1024)
    g.scale(400, 400)
    for (let i = -5; i <= 5; i++) {
      for (const axis of [0, 1]) {
        g.save()
        g.rotate((axis * Math.PI) / 2)
        g.fillStyle = "#0f141e"
        g.fillRect(-3, i * 0.56, 0.56 * 11, 0.005)
        g.fillStyle = "#28303b"
        g.fillRect(-3, i * 0.56 + 0.005, 0.56 * 11, 0.002)
        g.restore()
      }
    }
    for (const radius of [1.08, 1.31, 1.34]) {
      g.strokeStyle = radius === 1.08 ? "#546070" : "#313a47"
      g.lineWidth = 0.004
      g.beginPath()
      g.arc(0, 0, radius, 0, Math.PI * 2)
      g.stroke()
    }
    for (let i = 0; i < 180; i++) {
      g.rotate(Math.PI / 90)
      g.fillStyle = i % 5 ? "#36404c" : "#687180"
      g.fillRect(0, 1.09, 0.004, i % 5 ? 0.016 : 0.045)
    }
    for (const i of [0, 1]) {
      const sign = i === 0 ? -1 : 1
      const col = players[i].color
      g.save()
      g.translate(sign * 1.48, -0.19)
      g.fillStyle = col
      g.textAlign = "center"

      g.scale(0.0025, 0.0025)
      g.font = "italic 900 58px Arial"
      g.fillText("0" + (i + 1), 0, 22)
      g.fillRect(-38, 39, 76, 4)
      g.restore()
      g.strokeStyle = col
      g.lineWidth = 0.014
      g.beginPath()
      g.arc(0, 0, 1.31, (1 - i) * Math.PI - 0.55, (1 - i) * Math.PI + 0.55)
      g.stroke()
    }
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2)
      g.fillStyle = "#414956"
      for (let j = -6; j <= 6; j++) {
        g.save()
        g.translate(j * 0.06, 1.61)
        g.transform(1, 0, -0.5, 1, 0, 0)
        g.fillRect(0, 0, 0.031, 0.052)
        g.restore()
      }
    }
  })
}

function tournament(base: T.Group) {
  const steel = new T.MeshStandardMaterial({ color: "#424e62", metalness: 0.55, roughness: 0.42 })
  const frame = new T.MeshStandardMaterial({ color: "#17202f", roughness: 0.8 })
  const light = new T.MeshBasicMaterial({ color: "#bcd9ff", toneMapped: false })
  const board = paint(1024, 256, () => {})
  const display = new T.MeshBasicMaterial({ map: board, toneMapped: false })
  const sign = paint(1024, 128, (g) => {
    g.fillStyle = "#101c35"
    g.fillRect(0, 0, 1024, 128)
    g.fillStyle = "#a4bbff"
    for (let i = 0; i < 4; i++) {
      g.beginPath()
      const x = 24 + i * 42
      g.moveTo(x, 104)
      g.lineTo(x + 42, 24)
      g.lineTo(x + 68, 24)
      g.lineTo(x + 26, 104)
      g.fill()
    }
    g.font = "italic 900 68px Arial"
    g.fillStyle = "white"
    g.fillText("SUMO SIM", 245, 88)
    g.font = "bold 42px Arial"
    g.fillStyle = "#a4bbff"
    g.fillText("ARENA   /   01", 665, 82)
  })
  const banner = new T.MeshBasicMaterial({ map: sign, toneMapped: false })
  const cube = new T.BoxGeometry()
  const screen = new T.PlaneGeometry()
  const sections: T.Group[] = []
  for (let i = 0; i < 8; i++) {
    const section = new T.Group()
    section.rotation.y = 0.43 + (i * Math.PI) / 4
    base.add(section)
    sections.push(section)
    const boxes = new Map<T.Material, T.Matrix4[]>()
    function block(
      m: T.Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      tilt = 0,
    ) {
      const parts = boxes.get(m) ?? []
      parts.push(
        new T.Matrix4()
          .makeRotationZ(tilt)
          .scale(new T.Vector3(w, h, d))
          .setPosition(x, y, z),
      )
      boxes.set(m, parts)
    }
    function panel(m: T.Material, y: number, z: number, w: number, h: number, tilt = 0) {
      const face = new T.Mesh(screen, m)
      face.position.set(0, y, z)
      face.rotation.x = tilt
      face.scale.set(w, h, 1)
      section.add(face)
    }
    const accent = new T.MeshStandardMaterial({ color: i % 2 ? "#384b7b" : "#354569", roughness: 0.68 })
    // Stepped seating banks with an aisle, individual folded seats and lit stair edges.
    for (let row = 0; row < 4; row++) {
      const z = -2.65 - row * 0.35,
        y = 0.15 + row * 0.16
      block(frame, 0, y / 2, z, -z * 0.82, y, 0.36)
      block(steel, 0, y, z, -z * 0.82, 0.018, 0.35)
      block(light, 0, y + 0.01, z + 0.16, 0.22, 0.009, 0.018)
      for (const side of [-1, 1])
        for (let n = 0; n < 4 + row; n++) {
          const x = side * (0.24 + n * 0.19)
          block(accent, x, y + 0.083, z, 0.16, 0.038, 0.15)
          block(accent, x, y + 0.17, z - 0.07, 0.16, 0.17, 0.03)
          block(frame, x, y + 0.04, z, 0.05, 0.08, 0.06)
        }
    }
    block(frame, 0, 0.33, -2.28, 1.83, 0.66, 0.1)
    block(steel, 0, 0.655, -2.28, 1.87, 0.025, 0.12)
    block(light, 0, 0.62, -2.224, 1.8, 0.014, 0.01)
    panel(banner, 0.477, -2.222, 1.5, 0.188)
    if (i % 4 === 0) {
      // Score consoles are tilted toward the ring, below the officials' sight line.
      block(frame, 0, 0.238, -1.67, 1.06, 0.305, 0.095)
      block(steel, 0, 0.39, -1.67, 1.065, 0.018, 0.1)
      for (const s of [-1, 1]) {
        block(steel, s * 0.46, 0.065, -1.67, 0.04, 0.13, 0.05)
        block(frame, s * 0.46, 0.02, -1.67, 0.16, 0.04, 0.22)
      }
      panel(display, 0.24, -1.593, 1, 0.25, -0.19)
    } else if (i % 2 === 0) {
      // Trackside LED wash lights on weighted bases, clear of the numbered start lanes.
      for (const side of [-1, 1]) {
        const x = side * 0.37
        block(frame, x, 0.03, -1.68, 0.32, 0.06, 0.18)
        block(steel, x, 0.105, -1.68, 0.27, 0.11, 0.09)
        block(frame, x, 0.11, -1.63, 0.25, 0.09, 0.02)
        for (let n = -2; n <= 2; n++) block(light, x + n * 0.045, 0.11, -1.615, 0.027, 0.053, 0.012)
      }
    } else {
      // Officials' desks with two displays, key decks and a status strip.
      block(frame, 0, 0.14, -1.64, 0.94, 0.28, 0.25)
      block(steel, 0, 0.29, -1.64, 0.99, 0.026, 0.29)
      block(light, 0, 0.225, -1.509, 0.86, 0.013, 0.01)
      for (const s of [-1, 1]) {
        const x = s * 0.225
        block(steel, x, 0.36, -1.6, 0.035, 0.11, 0.032)
        block(frame, x, 0.45, -1.6, 0.31, 0.18, 0.026)
        block(accent, x, 0.45, -1.584, 0.29, 0.156, 0.009)
        for (let line = 0; line < 4; line++)
          block(
            line === 0 ? light : steel,
            x - 0.04,
            0.49 - line * 0.028,
            -1.578,
            0.16 - line * 0.018,
            0.009,
            0.005,
          )
        block(frame, x, 0.313, -1.705, 0.21, 0.019, 0.077)
      }
    }
    // Braced lighting towers with inset cool white LED strips.
    const x = 0.83
    for (const dx of [-0.052, 0.052]) block(steel, x + dx, 0.5, -2.06, 0.022, 1, 0.022)
    for (let k = 0; k < 8; k++)
      block(steel, x, 0.0625 + k * 0.125, -2.06, 0.014, 0.16, 0.015, k % 2 ? 0.69 : -0.69)
    block(frame, x, 1, -2.06, 0.235, 0.12, 0.16)
    for (const dx of [-0.066, 0, 0.066]) block(light, x + dx, 1, -1.976, 0.047, 0.07, 0.01)
    for (const [material, matrices] of boxes) {
      const batch = new T.InstancedMesh(cube, material, matrices.length)
      matrices.forEach((matrix, j) => batch.setMatrixAt(j, matrix))
      section.add(batch)
    }
  }
  let previous = ""
  return {
    faceCamera(view: T.Camera) {
      const p = view.position
      for (const section of sections) {
        // Cut away only the near banks in orbit view, preserving a clear line of sight.
        const angle = section.rotation.y
        section.visible =
          view.type === "OrthographicCamera" ||
          p.x * Math.sin(angle) + p.z * Math.cos(angle) > -0.35 * base.scale.x
      }
    },
    update(sim: Simulation) {
      const { score, time, phase, rounds, countdown } = sim.status
      const practice = sim.setup.bot === "Practice"
      const clock =
        phase === "countdown"
          ? String(countdown)
          : practice
            ? "∞"
            : time === 60
              ? "01:00"
              : "00:" + String(time).padStart(2, "0")
      const caption = practice
        ? "LATIHAN"
        : phase === "countdown"
          ? "SIAP"
          : phase === "finished"
            ? "FINAL"
            : "RONDE " + (rounds + (phase === "round" ? 0 : 1))
      const key = [caption, clock, ...score].join("/")
      if (previous === key) return
      previous = key
      const g = (board.image as HTMLCanvasElement).getContext("2d")!
      g.fillStyle = "#080f20"
      g.fillRect(0, 0, 1024, 256)
      g.textAlign = "center"
      g.font = "bold 41px Arial"
      g.fillStyle = "#b3c4e4"
      g.fillText(caption, 512, 62)
      g.font = "bold 132px monospace"
      g.fillStyle = "white"
      g.fillText(clock, 512, 204)
      for (const i of [0, 1]) {
        const x = i ? 899 : 125
        g.fillStyle = players[i].color
        g.fillRect(x - 119, 0, 238, 256)
        g.fillStyle = "#101c35"
        g.font = "900 44px Arial"
        g.fillText(i && sim.setup.bot ? "BOT" : "P" + (i + 1), x, 58)
        g.font = "bold 156px Arial"
        g.fillText(practice ? "–" : String(score[i]), x, 215)
      }
      board.needsUpdate = true
    },
  }
}

export function venue(scene: T.Scene, radius: number, height: number) {
  const base = new T.Group()
  scene.add(base)
  base.scale.setScalar(radius)
  base.position.y = -height
  const event = tournament(base)
  const floor = new T.Mesh(
    new T.PlaneGeometry(5.12, 5.12),
    new T.MeshStandardMaterial({ map: matArtwork(), roughness: 0.94, envMapIntensity: 0.06 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  base.add(floor)
  const dark = new T.MeshStandardMaterial({ color: "#202631", metalness: 0.45, roughness: 0.46 })
  const black = new T.MeshStandardMaterial({ color: "#0d1115", roughness: 0.79 })
  const silver = new T.MeshStandardMaterial({ color: "#808c99", metalness: 0.72, roughness: 0.35 })
  const railGeometry = new RoundedBoxGeometry(0.96, 0.16, 0.115, 2, 0.018)
  const strip = new T.BoxGeometry(0.85, 0.028, 0.012)
  const foot = new T.BoxGeometry(0.065, 0.043, 0.24)
  const cap = new T.CylinderGeometry(0.012, 0.012, 0.01, 6)
  const signals: T.MeshBasicMaterial[] = []
  for (let i = 0; i < 12; i++) {
    const segment = new T.Group()
    segment.rotation.y = (i * Math.PI) / 6
    base.add(segment)
    const rail = new T.Mesh(railGeometry, dark)
    rail.position.set(0, 0.097, -1.89)
    rail.castShadow = rail.receiveShadow = true
    segment.add(rail)
    const led = new T.MeshBasicMaterial({ toneMapped: false })
    signals.push(led)
    const bar = new T.Mesh(strip, led)
    bar.position.set(0, 0.125, -1.83)
    segment.add(bar)
    for (const side of [-1, 1]) {
      const support = new T.Mesh(foot, black)
      support.position.set(side * 0.405, 0.023, -1.89)
      segment.add(support)
      const bolt = new T.Mesh(cap, silver)
      bolt.position.set(side * 0.405, 0.18, -1.89)
      segment.add(bolt)
    }
  }
  // Low starting console and its power leads sit beyond the playing surface.
  const housing = new T.Mesh(new RoundedBoxGeometry(0.61, 0.119, 0.145, 3, 0.021), black)
  housing.position.set(0, 0.066, -1.43)
  housing.castShadow = true
  base.add(housing)
  const lamps: T.MeshBasicMaterial[] = []
  for (let i = 0; i < 3; i++) {
    const socket = new T.Mesh(new T.CylinderGeometry(0.065, 0.07, 0.035, 32), silver)
    socket.position.set((i - 1) * 0.165, 0.126, -1.383)
    socket.rotation.x = 0.68
    base.add(socket)
    const lamp = new T.MeshBasicMaterial({ toneMapped: false })
    const lens = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.028, 32), lamp)
    lens.position.copy(socket.position)
    lens.rotation.copy(socket.rotation)
    lens.translateY(0.041)
    base.add(lens)
    lamps.push(lamp)
  }
  for (const side of [-1, 1]) {
    const path = new T.CatmullRomCurve3([
      new T.Vector3(0.28 * side, 0.046, -1.44),
      new T.Vector3(0.43 * side, 0.014, -1.45),
      new T.Vector3(0.65 * side, 0.014, -1.39),
      new T.Vector3(0.83 * side, 0.014, -1.74),
    ])
    const lead = new T.Mesh(new T.TubeGeometry(path, 32, 0.012, 8, false), black)
    lead.castShadow = true
    base.add(lead)
  }
  return {
    faceCamera: event.faceCamera,
    signals(sim: Simulation) {
      event.update(sim)
      const { phase, countdown, winner } = sim.status
      const live = phase === "running"
      lamps.forEach((light, i) =>
        light.color.set(
          live ? "#53efae" : phase === "countdown" && i >= countdown - 1 ? "#ff5429" : "#36414c",
        ),
      )
      signals.forEach((light, i) => {
        const team = i < 6 ? 0 : 1
        const pos = sim.bots[team].body.translation()
        const near = live && Math.hypot(pos.x, pos.z) > 0.81 * radius
        light.color
          .set(near ? "#ffc44a" : players[team].color)
          .multiplyScalar(winner !== null && winner !== team ? 0.13 : live || winner !== null ? 1 : 0.55)
      })
    },
  }
}
