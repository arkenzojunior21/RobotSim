import * as T from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { paint } from "./venue"
import { heading, pitch, walls, type SoccerGame } from "./soccer"

const teams = ["#ff423f", "#307bff"]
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
        g.fillStyle = s < 0 ? "#ed3743" : "#2264cc"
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
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.domElement.setAttribute("aria-label", "Harpastum Arena dengan empat robot dan bola")
  host.append(renderer.domElement)
  scene.background = new T.Color("#10192b")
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
    new T.PlaneGeometry(6, 6),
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
    box(root, black, -0.012, 0.022, 0, 0.156, 0.014, 0.146, 0.006)
    box(root, team, -0.074, 0.048, 0, 0.03, 0.064, 0.15, 0.006)
    box(root, team, 0.055, 0.042, 0, 0.022, 0.074, 0.155, 0.004)
    box(root, steel, 0.067, 0.032, 0, 0.004, 0.04, 0.116)
    const wheels = []
    for (const s of [-1, 1]) {
      box(root, team, 0.02, 0.043, s * 0.076, 0.14, 0.077, 0.015, 0.006)
      box(root, team, 0.079, 0.04, s * 0.076, 0.022, 0.068, 0.028, 0.005)
      box(root, yellow, -0.077, 0.102, s * 0.056, 0.007, 0.103, 0.007, 0.002)
      box(root, steel, -0.035, 0.048, s * 0.034, 0.04, 0.036, 0.056, 0.007)
      const wheel = new T.Group()
      root.add(wheel)
      wheels.push(wheel)
      wheel.position.set(-0.035, 0.035, s * 0.086)
      mesh(wheel, new T.CylinderGeometry(0.035, 0.035, 0.019, 32), black, 0, 0, 0).rotation.x = Math.PI / 2
      for (const [r, z, m] of [
        [0.024, 0.011, yellow],
        [0.013, 0.013, steel],
        [0.006, 0.015, black],
      ] as const)
        mesh(wheel, new T.CylinderGeometry(r, r, 0.004, 20), m, 0, 0, s * z).rotation.x = Math.PI / 2
      box(wheel, white, 0.017, 0, s * 0.014, 0.009, 0.004, 0.002)
      const line = new T.CatmullRomCurve3([
        new T.Vector3(-0.068, 0.069, s * 0.04),
        new T.Vector3(-0.04, 0.098, s * 0.048),
        new T.Vector3(0.009, 0.067, s * 0.03),
      ])
      mesh(root, new T.TubeGeometry(line, 14, 0.0022, 6, false), s < 0 ? black : yellow, 0, 0, 0)
    }
    box(root, material("#106650"), 0.004, 0.055, 0, 0.077, 0.006, 0.105)
    box(root, black, 0.003, 0.066, 0, 0.046, 0.016, 0.042)
    box(root, steel, 0.011, 0.077, 0, 0.022, 0.006, 0.028)
    for (let j = 0; j < 6; j++) box(root, yellow, -0.025 + j * 0.01, 0.063, 0.041, 0.005, 0.011, 0.009)
    const arrow = new T.Shape()
    arrow.moveTo(0.094, 0)
    arrow.lineTo(0.048, 0.034)
    arrow.lineTo(0.06, 0)
    arrow.lineTo(0.048, -0.034)
    mesh(
      root,
      new T.ShapeGeometry(arrow),
      new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
      0,
      0.086,
      0,
    ).rotation.x = -Math.PI / 2
    root.traverse((m) => {
      if (m instanceof T.Mesh) m.castShadow = true
    })
    const tag = document.createElement("span")
    tag.className = "football-label"
    tag.style.background = i % 2 ? "#1648ad" : "#b22632"
    host.append(tag)
    return { root, wheels, tag }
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
  const reset = () => {
    const aspect = host.clientWidth / Math.max(1, host.clientHeight)
    const d = Math.max(3.9, 5.75 / aspect)
    camera.position.set(0, d * 0.83, d * 0.558)
    orbit.target.set(0, 0, 0)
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
  orbit.addEventListener("change", () => (dirty = true))
  function draw(seconds: number) {
    if (!dirty && !seconds) return
    dirty = false
    const view = overhead ? top : camera
    const pos = game.ball.translation(),
      vel = game.ball.linvel()
    ball.position.set(pos.x, radius, pos.z)
    ball.rotation.z -= (vel.x * seconds) / radius
    ball.rotation.x += (vel.z * seconds) / radius
    models.forEach(({ root, wheels, tag }, i) => {
      const robot = game.robots[i],
        p = robot.translation(),
        angle = heading(robot)
      root.position.set(p.x, 0, p.z)
      root.rotation.y = -angle
      const v = robot.linvel()
      wheels.forEach(
        (wheel, j) =>
          (wheel.rotation.z -=
            ((v.x * Math.cos(angle) + v.z * Math.sin(angle) + (j ? 1 : -1) * 0.086 * robot.angvel().y) *
              seconds) /
            0.035),
      )
      const label = new T.Vector3(p.x, 0.165, p.z).project(view)
      tag.textContent = i === 0 ? "P1" : i === 1 && !game.solo ? "P2" : "BOT"
      tag.style.left = (label.x + 1) * 50 + "%"
      tag.style.top = (1 - label.y) * 50 + "%"
    })
    renderer.render(scene, view)
  }
  return {
    draw,
    reset,
    setView(value: boolean, locked: boolean) {
      overhead = value
      orbit.enabled = !locked && !value
      dirty = true
    },
    dispose() {
      observer.disconnect()
      orbit.dispose()
      models.forEach((m) => m.tag.remove())
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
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
