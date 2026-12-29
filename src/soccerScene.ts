import { graphics } from "./preferences"
import { soccerVenue } from "./soccerVenue"
import * as T from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { paint } from "./venue"
import { heading, pitch, walls, type SoccerGame } from "./soccer"

const teams = ["#285bff", "#9945ed"]
const { x: X, z: Z, mouth: M, depth: D, height: H, radius: radius } = pitch
function artwork() {
  return paint(2400, 1400, (g) => {
    g.scale(800, 800)
    g.translate(X, Z)
    g.fillStyle = "#12805a"
    g.fillRect(-X, -Z, 3, 1.75)
    g.strokeStyle = "#f2fff7"
    g.lineWidth = 0.011
    const rect = (x: number, z: number, w: number, h: number, r: number, fill = false) => {
      g.beginPath()
      g.roundRect(x, z, w, h, r)
      if (fill) g.fill()
      g.stroke()
    }
    const circle = (x: number, r: number) => {
      g.beginPath()
      g.arc(x, 0, r, 0, 2 * Math.PI)
      g.stroke()
    }
    circle(0, 0.4)
    for (const s of [-1, 1]) {
      rect(s < 0 ? -1.56 : 1, -0.42, 0.56, 0.84, 0.09)
      g.fillStyle = "white"
      circle(s, 0.016)
      g.fill()
      for (const t of [-1, 1]) {
        const z = t < 0 ? -Z : Z - 0.3
        g.fillStyle = teams[s < 0 ? 0 : 1]
        rect(s < 0 ? -X : 1.2, z, 0.3, 0.3, 0.02, true)
        g.fillStyle = "#f4fbf7"
        rect(s < 0 ? -0.3 : 0, z, 0.3, 0.3, 0.035, true)
      }
    }
    g.fillStyle = "#103e33"
    g.fillRect(-0.006, -Z, 0.012, 0.3)
    g.fillRect(-0.006, Z - 0.3, 0.012, 0.3)
    g.fillStyle = "#fff"
    g.fillRect(-0.006, -Z + 0.3, 0.012, 1.15)
  })
}
export function soccerScene(host: HTMLDivElement, game: SoccerGame) {
  const scene = new T.Scene()
  const renderer = new T.WebGLRenderer({ antialias: true })
  const quality = graphics()
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality.ratio))
  renderer.shadowMap.enabled = quality.shadows
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.domElement.setAttribute("aria-label", "Harpastum Arena dengan robot dan bola")
  host.append(renderer.domElement)
  scene.background = new T.Color("#10192b")
  const venue = soccerVenue(scene, teams)
  const pm = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment(),
    studio = pm.fromScene(room, 0.04)
  room.dispose()
  pm.dispose()
  scene.environment = studio.texture
  scene.environmentIntensity = 0.42
  scene.add(new T.HemisphereLight("#f2f8ff", "#b0bacc", 1.48))
  const sun = new T.DirectionalLight("#fffaf1", 2.05)
  sun.position.set(-2, 5, 2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = 0.002
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 })
  sun.shadow.camera.updateProjectionMatrix()
  scene.add(sun)
  const material = (color: string, metalness = 0.15) =>
    new T.MeshStandardMaterial({ color, roughness: 0.5, metalness })
  const steel = material("#a5b1c3", 0.82),
    black = material("#10141c"),
    navy = material("#27344d"),
    white = material("#eff6ff"),
    yellow = material("#ffba29")
  function mesh(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  function box(
    p: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    return mesh(p, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
  }
  const pitchSurface = mesh(
    scene,
    new T.PlaneGeometry(3, 1.75),
    new T.MeshStandardMaterial({ map: artwork(), roughness: 0.82 }),
    0,
    0,
    0,
  )
  pitchSurface.rotation.x = -Math.PI / 2
  pitchSurface.receiveShadow = true
  box(scene, black, 0, -0.045, 0, 3.4, 0.088, 1.85, 0.03)
  box(scene, navy, 0, -0.1, 0, 3.68, 0.032, 2.1, 0.016)
  const surround = paint(1024, 1024, (g) => {
    g.fillStyle = "#131f34"
    g.fillRect(0, 0, 1024, 1024)
    g.strokeStyle = "#23334a"
    g.lineWidth = 2
    for (let i = 0; i < 1024; i += 128) g.strokeRect(i, 0, 128, 1024)
    for (let i = 0; i < 1024; i += 128) g.strokeRect(0, i, 1024, 128)
    g.strokeStyle = "#30435d"
    g.beginPath()
    g.arc(512, 512, 466, 0, Math.PI * 2)
    g.stroke()
  })
  const floor = mesh(
    scene,
    new T.PlaneGeometry(10, 10),
    new T.MeshBasicMaterial({ map: surround }),
    0,
    -0.125,
    0,
  )
  floor.rotation.x = -Math.PI / 2
  for (const side of [-1, 1]) {
    for (let k = -3; k <= 3; k++) {
      const x = k * 0.57
      box(scene, black, x, -0.038, side * 1.19, 0.55, 0.173, 0.09, 0.012)
      box(scene, navy, x, 0.049, side * 1.19, 0.54, 0.009, 0.083)
      box(
        scene,
        material(k === 0 ? "#f0f4ff" : teams[k < 0 ? 0 : 1]),
        x,
        0.018,
        side * 1.14,
        0.456,
        0.018,
        0.008,
      )
    }
  }
  const net = paint(128, 128, (g) => {
    g.strokeStyle = "#deebff"
    g.lineWidth = 3
    g.strokeRect(0, 0, 128, 128)
  })
  net.wrapS = net.wrapT = T.RepeatWrapping
  net.repeat.set(13, 7)
  const nylon = new T.MeshBasicMaterial({
    map: net,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    opacity: 0.73,
  })
  for (const [x, z, w, d] of walls) {
    const inside = Math.abs(x) > X && Math.abs(z) < M + 0.05
    const h = inside ? 0.038 : 0.065
    box(scene, navy, x, h / 2, z, w * 2, h, d * 2, 0.004)
    box(scene, steel, x, h, z, w * 2, 0.003, d * 2)
  }
  for (const s of [-1, 1]) {
    const team = material(teams[s < 0 ? 0 : 1])
    box(scene, team, s * (X + D / 2), 0, 0, D, 0.002, M * 2)
    box(scene, white, s * (X + 0.008), H + 0.008, 0, 0.016, 0.016, 2 * M + 0.032, 0.003)
    mesh(scene, new T.PlaneGeometry(M * 2, H), nylon, s * (X + D), H / 2, 0).rotation.y = Math.PI / 2
    for (const side of [-1, 1]) {
      box(scene, white, s * (X + 0.008), H / 2, side * (M + 0.008), 0.016, H, 0.016, 0.003)
      box(scene, team, s * (X + D), H / 2, side * (M + 0.008), 0.012, H, 0.012)
      box(scene, team, s * (X + D / 2), H, side * (M + 0.008), D, 0.01, 0.01)
      mesh(scene, new T.PlaneGeometry(D, H), nylon, s * (X + D / 2), H / 2, side * M)
      box(scene, team, s * 0.76, 0.07, side * (Z + 0.015), 1.48, 0.008, 0.021)
    }
  }
  const ball = mesh(scene, new T.SphereGeometry(radius, 32, 20), material("#edff32"), 0, radius, 0)
  ball.castShadow = true
  const seam = new T.CatmullRomCurve3(
    Array.from({ length: 48 }, (_, i) => {
      const t = (i * Math.PI) / 24
      return new T.Vector3(Math.cos(t), 0.56 * Math.cos(2 * t), Math.sin(t))
        .normalize()
        .multiplyScalar(radius)
    }),
    true,
  )
  mesh(ball, new T.TubeGeometry(seam, 80, 0.0012, 6, true), white, 0, 0, 0)
  const models = game.robots.map((_, i) => {
    const root = new T.Group(),
      team = material(teams[i % 2])
    scene.add(root)
    // Open twin-rail chassis, bent side guides and an exposed controller deck.
    const rail = material("#eabd23", 0.46),
      rubber = material("#17225d")
    box(root, rail, -0.012, 0.023, 0, 0.144, 0.009, 0.135, 0.003)
    box(root, team, 0.061, 0.052, 0, 0.01, 0.098, 0.178, 0.002)
    box(root, rail, 0.049, 0.064, 0, 0.012, 0.011, 0.164)
    box(root, black, -0.079, 0.084, 0, 0.008, 0.011, 0.135)
    for (let j = -5; j <= 5; j++) box(root, steel, -0.079, 0.084, j * 0.011, 0.009, 0.005, 0.005)
    function plate(points: number[][], z: number, thickness: number, m: T.Material) {
      const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
      mesh(
        root,
        new T.ExtrudeGeometry(shape, {
          depth: thickness,
          bevelThickness: 0.0006,
          bevelSize: 0.0006,
          bevelSegments: 1,
        }),
        m,
        0,
        0,
        z - thickness / 2,
      )
    }
    const wheels = []
    for (const s of [-1, 1]) {
      plate(
        [
          [0.002, 0.006],
          [0.09, 0.006],
          [0.09, 0.104],
          [0.023, 0.104],
          [0.002, 0.052],
        ],
        s * 0.086,
        0.006,
        team,
      )
      plate(
        [
          [-0.089, 0.029],
          [0.053, 0.029],
          [0.053, 0.057],
          [-0.055, 0.057],
          [-0.077, 0.151],
          [-0.088, 0.151],
        ],
        s * 0.061,
        0.009,
        rail,
      )
      box(root, team, 0.078, 0.038, s * 0.077, 0.024, 0.009, 0.02)
      box(root, steel, -0.045, 0.044, s * 0.035, 0.04, 0.031, 0.046, 0.004)
      const wheel = new T.Group()
      root.add(wheel)
      wheels.push(wheel)
      wheel.position.set(-0.035, 0.035, s * 0.084)
      mesh(wheel, new T.CylinderGeometry(0.035, 0.035, 0.024, 32), rubber, 0, 0, 0).rotation.x = Math.PI / 2
      for (const [r, z, m] of [
        [0.027, 0.012, rail],
        [0.011, 0.014, team],
        [0.006, 0.015, black],
      ] as const)
        mesh(wheel, new T.CylinderGeometry(r, r, 0.004, 20), m, 0, 0, s * z).rotation.x = Math.PI / 2
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5
        box(
          wheel,
          navy,
          0.019 * Math.cos(a),
          0.019 * Math.sin(a),
          s * 0.014,
          0.012,
          0.002,
          0.001,
        ).rotation.z = a
      }
      for (const x of [0.033, 0.078])
        mesh(root, new T.CylinderGeometry(0.0028, 0.0028, 0.002, 6), steel, x, 0.092, s * 0.09).rotation.x =
          Math.PI / 2
      for (let j = 0; j < 8; j++) box(root, rail, -0.017 + j * 0.0055, 0.066, s * 0.021, 0.002, 0.003, 0.006)
      const line = new T.CatmullRomCurve3([
        new T.Vector3(-0.06, 0.053, s * 0.04),
        new T.Vector3(-0.04, 0.098, s * 0.048),
        new T.Vector3(0.009, 0.056, s * 0.03),
      ])
      mesh(root, new T.TubeGeometry(line, 14, 0.0022, 6, false), s < 0 ? black : yellow, 0, 0, 0)
    }
    box(root, material("#132739"), 0.004, 0.055, 0, 0.077, 0.006, 0.105)
    box(root, black, 0.003, 0.066, 0, 0.046, 0.016, 0.042)
    box(root, steel, 0.011, 0.077, 0, 0.022, 0.006, 0.028)
    for (let j = 0; j < 6; j++) box(root, yellow, -0.025 + j * 0.01, 0.063, 0.041, 0.005, 0.011, 0.009)
    for (const x of [-0.029, 0.036])
      for (const z of [-0.043, 0.043])
        mesh(root, new T.CylinderGeometry(0.003, 0.003, 0.014, 8), steel, x, 0.056, z)
    for (let j = 0; j < 4; j++) box(root, navy, -0.021 + j * 0.014, 0.062, -0.036, 0.01, 0.011, 0.013)
    const arrow = new T.Shape()
    arrow.moveTo(0.094, 0)
    arrow.lineTo(0.048, 0.034)
    arrow.lineTo(0.06, 0)
    arrow.lineTo(0.048, -0.034)
    const marker = mesh(
      root,
      new T.ShapeGeometry(arrow),
      new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
      0,
      0.106,
      0,
    )
    marker.rotation.x = -Math.PI / 2
    root.traverse((m) => {
      if (m instanceof T.Mesh) m.castShadow = true
    })
    const tag = document.createElement("span")
    tag.className = "football-label"
    tag.style.background = i % 2 ? "#6828ac" : "#184acc"
    host.append(tag)
    return { root, wheels, tag, marker }
  })
  const camera = new T.PerspectiveCamera(39, 1, 0.01, 40),
    top = new T.OrthographicCamera(-2, 2, 1, -1, 0.01, 40)
  top.up.set(0, 0, -1)
  top.position.set(0, 5, 0)
  top.lookAt(0, 0, 0)
  const orbit = new OrbitControls(camera, renderer.domElement)
  orbit.minDistance = 1
  orbit.maxDistance = 12
  orbit.minPolarAngle = 0.03
  orbit.maxPolarAngle = 1.35
  orbit.enablePan = false
  let overhead = false,
    dirty = true
  let inspecting = false
  const reset = () => {
    inspecting = false
    orbit.minDistance = 1
    orbit.maxDistance = 24
    const aspect = host.clientWidth / Math.max(1, host.clientHeight)
    const d = Math.max(4.32, (aspect < 0.8 ? 5.38 : 5.75) / aspect)
    camera.position.set(0, d * (aspect < 0.8 ? 0.97 : 0.83), d * (aspect < 0.8 ? 0.24 : 0.558))
    orbit.target.set(0, 0, -0.125)
    orbit.update()
    dirty = true
  }
  const resize = () => {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const v = Math.max(1.32, (1.78 * h) / w)
    top.left = (-v * w) / h
    top.right = -top.left
    top.bottom = -v
    top.top = v
    top.updateProjectionMatrix()
    reset()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  const redraw = () => {
    dirty = true
  }
  window.addEventListener("rs-redraw", redraw)
  orbit.addEventListener("change", redraw)
  function draw(seconds: number, force = false, lead = 0) {
    if (inspecting && game.phase !== "ready") reset()
    if (!dirty && !seconds && !force) return
    dirty = false
    const view = overhead ? top : camera
    const pos = game.ball.translation(),
      vel = game.ball.linvel()
    ball.scale.setScalar(camera.aspect < 0.8 ? 1.15 : 1)
    const alpha = lead ? 1 - Math.exp(-seconds / 0.018) : 1
    ball.position.lerp(new T.Vector3(pos.x + vel.x * lead, radius, pos.z + vel.z * lead), alpha)
    ball.rotation.z -= (vel.x * seconds) / radius
    ball.rotation.x += (vel.z * seconds) / radius
    const labels: { x: number; y: number }[] = []
    models.forEach(({ root, wheels, tag, marker }, i) => {
      marker.visible = !inspecting
      root.visible = i < game.count
      tag.hidden = inspecting || !root.visible
      if (!root.visible) return
      const robot = game.robots[i],
        p = robot.translation(),
        angle = heading(robot)
      const v = robot.linvel()
      root.position.lerp(new T.Vector3(p.x + v.x * lead, 0, p.z + v.z * lead), alpha)
      root.rotation.y = -angle + robot.angvel().y * lead
      wheels.forEach(
        (wheel, j) =>
          (wheel.rotation.z -=
            ((v.x * Math.cos(angle) + v.z * Math.sin(angle) + (j ? 1 : -1) * 0.086 * robot.angvel().y) *
              seconds) /
            0.035),
      )
      const label = new T.Vector3(root.position.x, 0.165, root.position.z).project(view)
      tag.textContent =
        game.humans & (1 << i)
          ? "P" + (i + 1) + (i === game.localSlot && game.localSlot > 0 ? " · Kamu" : "")
          : "BOT"
      const x = ((label.x + 1) * host.clientWidth) / 2
      let y = ((1 - label.y) * host.clientHeight) / 2
      while (labels.some((l) => Math.abs(l.x - x) < 42 && Math.abs(l.y - y) < 20)) y -= 21
      labels.push({ x, y })
      tag.style.left = x + "px"
      tag.style.top = "calc(" + y + "px - " + (overhead ? Math.round(host.clientHeight * 0.045) : 5) + "px)"
    })
    venue(game, view, inspecting)
    renderer.render(scene, view)
  }
  return {
    draw,
    reset,
    inspect(team: number) {
      const p = game.robots[team].translation()
      inspecting = true
      overhead = false
      orbit.minDistance = 0.29
      orbit.target.set(p.x, 0.06, p.z)
      camera.position.set(p.x + (team ? 0.27 : -0.27), 0.31, p.z + 0.32)
      orbit.update()
      dirty = true
    },
    setView(value: boolean, locked: boolean) {
      if (value && inspecting) reset()
      overhead = value
      orbit.enabled = !locked && !value
      dirty = true
    },
    dispose() {
      observer.disconnect()
      window.removeEventListener("rs-redraw", redraw)
      orbit.dispose()
      models.forEach((m) => m.tag.remove())
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          if (obj instanceof T.InstancedMesh) obj.dispose()
          obj.geometry.dispose()
          obj.material.map?.dispose()
          obj.material.dispose()
        }
      })
      sun.shadow.dispose()
      studio.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
