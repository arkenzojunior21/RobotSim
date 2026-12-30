import {frameDiagnostic} from "./diagnostics"
import {stageQuality,poolPrimitives} from "./renderBudget"
import { resolutionBudget } from "./preferences"
import { graphics } from "./preferences"
import { soccerVenue } from "./soccerVenue"
import * as T from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"

import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { paint } from "./venue"
import { heading, pitch, walls, type SoccerGame } from "./soccer"

import { soccerModel, teams, material, steel, black, navy, white, mesh, box } from "./soccerModel"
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
  const renderer = new T.WebGLRenderer({ antialias: graphics().shadows })
  const quality = stageQuality(renderer)
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality.ratio))
  const budget = resolutionBudget(renderer)
  renderer.shadowMap.enabled = quality.shadows
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.domElement.setAttribute("aria-label", "Arena Lintas dengan robot dan bola")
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
    const compact = game.chassis[i]
    const { root, wheels, marker } = soccerModel(i, compact)
    scene.add(root)
    const tag = document.createElement("span")
    tag.className = "football-label"
    tag.style.background = i % 2 ? "#6828ac" : "#184acc"
    host.append(tag)
    return { root, wheels, tag, marker, compact }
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
  poolPrimitives(scene)
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  const redraw = () => {
    dirty = true
  }
  window.addEventListener("rs-redraw", redraw)
  orbit.addEventListener("change", redraw)
  const temp=new T.Vector3()
  function draw(seconds: number, force = false, lead = 0, drive?: import("./input").Drive) {
    if (inspecting && game.phase !== "ready") reset()
    models.forEach((old, i) => {
      const compact = game.chassis[i]
      if (old.compact === compact) return
      scene.remove(old.root)
      old.root.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose()
          obj.material.map?.dispose()
          obj.material.dispose()
        }
      })
      const model = soccerModel(i, compact)
      poolPrimitives(model.root)
      models[i] = { ...model, compact, tag: old.tag }
      scene.add(model.root)
      dirty = true
    })
    if(document.hidden&&!force){dirty=true;return}
    if (!dirty && !seconds && !force) return
    dirty = false
    const view = overhead ? top : camera
    const pos = game.ball.translation(),
      vel = game.ball.linvel()
    ball.scale.setScalar(camera.aspect < 0.8 ? 1.15 : 1)
    const alpha = lead ? 1 - Math.exp(-seconds / 0.018) : 1
    ball.position.lerp(temp.set(pos.x + vel.x * lead, radius, pos.z + vel.z * lead), alpha)
    ball.rotation.y += game.ball.angvel().y * seconds
    ball.rotation.z -= (vel.x * seconds) / radius
    ball.rotation.x += (vel.z * seconds) / radius
    const labels: { x: number; y: number }[] = []
    models.forEach(({ root, wheels, tag, marker, compact }, i) => {
      const modelName = compact ? "RS Laju · 4 roda" : "RS Arus · 2 roda"
      if (tag.title !== modelName) tag.title = modelName
      marker.visible = !inspecting
      root.visible = i < game.count
      tag.hidden = inspecting || !root.visible
      if (!root.visible) return
      const robot = game.robots[i],
        p = robot.translation(),
        angle = heading(robot)
      const v = robot.linvel()
      // Predict the local input only for display. The host owns collisions and scoring.
      let advance = 0, yaw = robot.angvel().y
      const c = Math.cos(angle), s = Math.sin(angle)
      if (lead && drive && i === game.localSlot) {
        const error = (drive[0] + drive[1]) * 0.77 - v.x*c - v.z*s
        advance = 0.5 * Math.max(-9, Math.min(9, error*14)) * lead * lead
        const desired = -7.4 * (drive[2] ?? (drive[0]-drive[1])/2)
        yaw += Math.max(-39*lead, Math.min(39*lead, desired-yaw))
      }
      root.position.lerp(temp.set(p.x + v.x * lead + c*advance, 0, p.z + v.z * lead + s*advance), alpha)
      const target = -angle + yaw * lead
      const diff = target - root.rotation.y
      root.rotation.y = lead ? root.rotation.y + Math.atan2(Math.sin(diff), Math.cos(diff))*alpha : target
      wheels.forEach(
        (wheel, j) =>
          (wheel.rotation.z -=
            ((v.x * Math.cos(angle) +
              v.z * Math.sin(angle) +
              Math.sign(wheel.position.z) * Math.abs(wheel.position.z) * robot.angvel().y) *
              seconds) /
            (compact ? 0.029 : 0.035)),
      )
      const label = temp.set(root.position.x, 0.165, root.position.z).project(view)
      const text =
        game.humans & (1 << i)
          ? "P" + (i + 1) + (i === game.localSlot && game.localSlot > 0 ? " · Kamu" : "")
          : "BOT"
      if(tag.textContent!==text)tag.textContent=text
      const x = ((label.x + 1) * host.clientWidth) / 2
      let y = ((1 - label.y) * host.clientHeight) / 2
      while (labels.some((l) => Math.abs(l.x - x) < 42 && Math.abs(l.y - y) < 20)) y -= 21
      labels.push({ x, y })
      tag.style.left = x + "px"
      tag.style.top = "calc(" + y + "px - " + (overhead ? Math.round(host.clientHeight * 0.045) : 5) + "px)"
    })
    venue(game, view, inspecting)
    budget()
    frameDiagnostic(performance.now());renderer.render(scene, view)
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
      camera.position.set(p.x + (team % 2 ? 0.27 : -0.27), 0.31, p.z + 0.32)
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
