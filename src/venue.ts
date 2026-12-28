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

export function venue(scene: T.Scene, radius: number, height: number) {
  const base = new T.Group()
  scene.add(base)
  base.scale.setScalar(radius)
  base.position.y = -height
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
  return (sim: Simulation) => {
    const { phase, countdown, winner } = sim.status
    const live = phase === "running"
    lamps.forEach((light, i) =>
      light.color.set(live ? "#53efae" : phase === "countdown" && i >= countdown - 1 ? "#ff5429" : "#36414c"),
    )
    signals.forEach((light, i) => {
      const team = i < 6 ? 0 : 1
      const pos = sim.bots[team].body.translation()
      const near = live && Math.hypot(pos.x, pos.z) > 0.81 * radius
      light.color
        .set(near ? "#ffc44a" : players[team].color)
        .multiplyScalar(winner !== null && winner !== team ? 0.13 : live || winner !== null ? 1 : 0.55)
    })
  }
}
