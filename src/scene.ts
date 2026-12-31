import {frameDiagnostic} from "./diagnostics"
import {stageQuality,poolPrimitives} from "./renderBudget"
import {resolutionBudget} from "./preferences"
import {graphics} from "./preferences"
import * as T from "three"
import { freeCamera } from "./freeCamera"
import { robotModel } from "./robot"
import { venue } from "./venue"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"

import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { robots, surfaces, type Surface } from "./config"
import { ringHeight, ringLine, type Setup } from "./simulation"

const mat = (color: T.ColorRepresentation, roughness: number, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })

function box(
  parent: T.Object3D,
  width: number,
  height: number,
  depth: number,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function disk(radius: number, thickness: number, material: T.Material, y: number) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, thickness, 128), material)
  mesh.position.y = y
  mesh.receiveShadow = true
  mesh.castShadow = true
  return mesh
}

function surfaceTexture(surface: Surface) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 512
  const g = canvas.getContext("2d")!
  const image = g.createImageData(512, 512)
  let state = 1023
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      const i = (y * 512 + x) * 4
      const grain = surface === "melamine" ? Math.sin(x * 0.22 + Math.sin(y * 0.018) * 2) * 0.9 : 0
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 237 + (state % 17) + grain
      image.data[i + 3] = 255
    }
  }
  g.putImageData(image, 0, 0)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export function createScene(element: HTMLDivElement, setup: Setup) {
  const renderer = new T.WebGLRenderer({ antialias: graphics().shadows, alpha: false })
  const quality = stageQuality(renderer)
  renderer.setPixelRatio(Math.min(devicePixelRatio,quality.ratio))
  const budget=resolutionBudget(renderer)
  renderer.shadowMap.enabled = quality.shadows
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.domElement.setAttribute("aria-label", "Visualisasi arena dan kedua robot")
  element.appendChild(renderer.domElement)

  const scene = new T.Scene()
  scene.background = new T.Color("#0a101b")
  const radius = setup.diameter / 200
  scene.fog = new T.FogExp2("#0a101b", 0.06 / radius)
  const height = ringHeight[setup.diameter]
  const line = ringLine[setup.diameter]
  const surface = surfaces[setup.surface]
  const texture = surfaceTexture(setup.surface)
  const ringMat = mat(surface.color, surface.roughness, 0.09)
  ringMat.map = texture
  const bandMat = mat(surface.edge, 0.63)
  const rimMat = mat("#303644", 0.62, 0.27)
  scene.add(disk(radius, height, rimMat, -height / 2))
  const ringBand = new T.Mesh(new T.RingGeometry(radius - line, radius, 128), bandMat)
  const top = new T.Mesh(new T.CircleGeometry(radius - line, 128), ringMat)
  for (const mesh of [ringBand, top]) {
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = 0.0002
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  const startLine =
    setup.diameter === 77
      ? { length: 0.1, width: 0.01, gap: 0.1 }
      : setup.diameter === 120
        ? { length: 0.25, width: 0.02, gap: 0.2 }
        : { length: 0.2, width: 0.05, gap: 0.2 }
  for (const side of [-1, 1]) {
    box(scene, startLine.width, 0.0005, startLine.length, bandMat, (side * startLine.gap) / 2, 0.0005)
  }
  const floor = new T.Mesh(new T.PlaneGeometry(30, 30), mat("#101521", 0.87))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -height - 0.001
  floor.receiveShadow = true
  scene.add(floor)
  const {signals, faceCamera} = venue(scene, radius, height)
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const studio = pmrem.fromScene(room, 0.035)
  room.dispose()
  pmrem.dispose()
  scene.environment = studio.texture
  scene.environmentIntensity = 0.52
  scene.add(new T.HemisphereLight("#eef6ff", "#4a4236", 2.0))
  const light = new T.DirectionalLight("#fff2dd", 2.55)
  light.position.set(-radius * 2, radius * 3.6, radius * 2)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.camera.left = light.shadow.camera.bottom = -radius * 1.8
  light.shadow.camera.right = light.shadow.camera.top = radius * 1.8
  light.shadow.camera.far = radius * 11
  light.shadow.normalBias = 0.0015
  light.shadow.radius = 2
  scene.add(light)
  const fill = new T.DirectionalLight("#a7d8ff", 0.85)
  fill.position.set(radius * 3, radius * 1.5, -radius * 2)
  scene.add(fill)
  const models = [robotModel(setup.profiles[0], 0), robotModel(setup.profiles[1], 1)]
  scene.add(...models.map((model) => model.group))

  const camera = new T.PerspectiveCamera(39, 1, 0.015, 24)
  const overhead = new T.OrthographicCamera(-1, 1, 1, -1, 0.015, 24)
  overhead.up.set(0, 0, -1)
  overhead.position.set(0, 3, 0)
  overhead.lookAt(0, 0, 0)
  const controls = new OrbitControls(camera, renderer.domElement)
  const free = freeCamera(renderer.domElement, radius, () => controls.dispatchEvent({ type: "change" }))
  controls.enableDamping = !matchMedia("(prefers-reduced-motion: reduce)").matches
  controls.dampingFactor = 0.12
  controls.enablePan = false
  controls.minPolarAngle = 0.14
  controls.maxPolarAngle = 1.2
  controls.minDistance = radius * 1.45
  controls.maxDistance = radius * 5.8
  controls.rotateSpeed = 0.65
  let fit = 1
  const restoreCamera = () => {
    camera.position.set(radius * 1.05, radius * 1.36, radius * 2.22).multiplyScalar(fit * 1.13)
    controls.target.set(0, 0, 0)
    controls.update()
  }
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = element
    if (!width || !height) return
    renderer.setSize(width, height, false)
    const aspect = width / height
    camera.aspect = aspect
    free.camera.aspect = aspect
    free.camera.updateProjectionMatrix()
    camera.setViewOffset(
      width,
      height,
      width > 900 ? -width * 0.035 : 0,
      height * 0.04,
      width,
      height,
    )
    camera.updateProjectionMatrix()
    // Leave room for the score and camera controls on short landscape screens.
    const spread = radius * (aspect > 1 && height < 550 ? Math.max(1.23, height / Math.max(180, height - 120)) : 1.23)
    const horizontal = spread * Math.max(1, aspect)
    const vertical = spread * Math.max(1, 1 / aspect)
    overhead.left = -horizontal
    overhead.right = horizontal
    overhead.top = vertical
    overhead.bottom = -vertical
    overhead.updateProjectionMatrix()
    const previous = fit
    fit = Math.max(1, 1.27 / aspect)
    camera.position.multiplyScalar(fit / previous)
    controls.maxDistance = radius * 5.8 * fit
  }
  const labels = models.map((model, i) => {
    const tag = document.createElement("span")
    tag.className = "marker p" + i
    tag.textContent = setup.profiles[i].robotName || (i === 1 && setup.bot ? "BOT" : "P" + (i + 1))
    if(i===1 && setup.bot==="Practice" && setup.free){model.group.visible=false;tag.style.display="none"}
    element.appendChild(tag)
    const robot = robots[setup.profiles[i].weight]
    const handle = setup.profiles[i].weight === "1 kg" && i === 1
    const crown = new T.Vector3()
    const middle = new T.Vector3()
    return (cam: T.Camera) => {
      const { position, quaternion } = model.group
      middle.copy(position).project(cam)
      tag.hidden = middle.z < -1 || middle.z > 1
      crown
        .set(
          0,
          handle ? 0.136 : robot.axles === 2 ? 0.151 : robot.height,
          handle ? 0.026 : robot.length * 0.29,
        )
        .applyQuaternion(quaternion)
        .add(position)
        .project(cam)
      const x = (middle.x + 1) * element.clientWidth * 0.5
      const y = (1 - Math.max(crown.y, middle.y)) * element.clientHeight * 0.5
      const gap =
        (robot.length * element.clientWidth * 0.1) /
        (cam === overhead ? overhead.right : camera.aspect * Math.max(0.2, cam.position.distanceTo(position)) * 0.355)
      tag.style.transform =
        "translate(" + Math.round(x) + "px," + Math.round(y - gap - 9) + "px) translate(-50%,-100%)"
    }
  })

  let previousView = false
  poolPrimitives(scene)
  const observer = new ResizeObserver(resize)
  observer.observe(element)
  resize()
  restoreCamera()

  return {
    signals,
    free,
    models,
    controls,
    restoreCamera,
    adjust(scale: number, angle: number) {
      camera.position.applyAxisAngle(new T.Vector3(0, 1, 0), angle).multiplyScalar(scale)
      controls.update()
    },
    draw: (topView: boolean, roaming: boolean) => {
      if (previousView !== topView && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        renderer.domElement.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 180 })
      }
      previousView = topView
      if (controls.enabled) controls.update()
      const view = topView ? overhead : roaming ? free.camera : camera
      faceCamera(view)
      budget();frameDiagnostic(performance.now());renderer.render(scene, view)
      labels.forEach((position) => position(view))
    },
    dispose: () => {
      element.querySelectorAll(".marker").forEach((tag) => tag.remove())
      observer.disconnect()
      controls.dispose()
      free.dispose()
      const geometries = new Set<T.BufferGeometry>()
      const materials = new Set<T.Material>()
      scene.traverse((object) => {
        if (object instanceof T.InstancedMesh) object.dispose()
        if (object instanceof T.Mesh || object instanceof T.LineSegments) {
          geometries.add(object.geometry)
          for (const material of Array.isArray(object.material) ? object.material : [object.material])
            materials.add(material)
        }
      })
      geometries.forEach((geometry) => geometry.dispose())
      materials.forEach((material) => material.dispose())
      studio.dispose()
      materials.forEach((m) => {
        if (m instanceof T.MeshStandardMaterial || m instanceof T.MeshBasicMaterial) m.map?.dispose()
      })
      light.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
