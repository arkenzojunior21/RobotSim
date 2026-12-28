import * as T from "three"
import { venue, paint } from "./venue"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { players, surfaces, type Surface } from "./config"
import { layout, ringHeight, ringLine, wedgeVertices, type Setup } from "./simulation"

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
      const grain = surface === "melamine" ? Math.sin(x * 0.22 + Math.sin(y * 0.018) * 2) * 8 : 0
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

function robotModel(profile: Setup["profiles"][number], index: number) {
  const group = new T.Group()
  const {
    width: w,
    length: l,
    height: fullHeight,
    bodyBottom: bottom,
    radius,
    tire,
    axleX,
    wheelZ,
  } = layout(profile)
  const h = fullHeight - 0.0095
  const color = players[index].color
  const isHeavy = profile.weight === "3 kg"
  const panel = mat(isHeavy ? "#5e6367" : "#40444a", 0.42, 0.52)
  const top = mat(isHeavy ? "#858a89" : "#6b6e70", 0.36, 0.64)
  const black = mat("#171a1c", 0.69, 0.18)
  const bladeMat = mat("#9caaad", 0.29, 0.82)
  bladeMat.map = paint(256, 256, (ctx) => {
    for (let y = 0; y < 256; y++) {
      const v = 215 + Math.floor(32 * Math.abs(Math.sin(y * 413.92)))
      ctx.fillStyle = "rgb(" + [v, v, v].join(",") + ")"
      ctx.fillRect(0, y, 256, 1)
    }
  })
  const accent = mat(color, 0.48, 0.23)
  const screw = mat("#d3d3cc", 0.31, 0.7)
  const led = new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.65, roughness: 0.5 })
  const coverY = bottom + (h - bottom) * 0.5
  const chassis = new T.Mesh(new RoundedBoxGeometry(w * 0.74, h - bottom, l * 0.69, 3, 0.004), panel)
  chassis.position.set(0, coverY, l * 0.14)
  chassis.castShadow = chassis.receiveShadow = true
  group.add(chassis)
  box(group, w * 0.73, 0.004, l * 0.61, top, 0, h + 0.003, l * 0.14)
  box(group, w * 0.72, 0.005, l * 0.17, accent, 0, h + 0.006, l * 0.35)
  box(group, w * 0.69, 0.004, l * 0.09, black, 0, h + 0.006, -l * 0.085)
  box(group, w * 0.21, 0.003, l * 0.033, led, 0, h + 0.008, -l * 0.085)

  for (let slot = -3; slot <= 3; slot++) {
    box(group, w * 0.033, 0.002, l * 0.18, black, w * 0.068 * slot, h + 0.005, l * 0.106)
  }
  for (const side of [-1, 1]) {
    box(group, w * 0.058, 0.003, l * 0.34, accent, side * w * 0.315, h + 0.005, l * 0.105)
    box(group, 0.002, h * 0.16, l * 0.32, accent, side * w * 0.401, h * 0.69, l * 0.117)
  }
  const wedge = new T.BufferGeometry()
  wedge.setAttribute(
    "position",
    new T.BufferAttribute(wedgeVertices(l, w - 2 * tire - 0.002, bottom, fullHeight), 3),
  )
  wedge.setIndex([
    0, 1, 7, 0, 7, 6, 6, 7, 5, 6, 5, 4, 0, 6, 4, 0, 4, 2, 1, 3, 5, 1, 5, 7, 2, 4, 5, 2, 5, 3, 0, 2, 3, 0, 3,
    1,
  ])
  const faces = wedge.index!.array
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i]
    faces[i] = faces[i + 2]
    faces[i + 2] = a
  }
  const flatWedge = wedge.toNonIndexed()
  wedge.dispose()
  const coords = flatWedge.getAttribute("position")
  const uv = []
  for (let j = 0; j < coords.count; j++) uv.push(0.5 + coords.getX(j) / w, (0.5 + coords.getZ(j) / l) * 3)
  flatWedge.setAttribute("uv", new T.Float32BufferAttribute(uv, 2))
  flatWedge.computeVertexNormals()
  const blade = new T.Mesh(flatWedge, bladeMat)
  blade.castShadow = blade.receiveShadow = true
  group.add(blade)
  for (const side of [-1, 1]) {
    box(group, 0.0035, (h - bottom) * 0.74, l * 0.57, black, side * w * 0.386, coverY, l * 0.14)
    for (const z of [-l * 0.1, l * 0.39]) {
      const bolt = new T.Mesh(new T.CylinderGeometry(0.0029, 0.0029, 0.0015, 6), screw)
      bolt.position.set(side * w * 0.3, h + 0.006, z)
      group.add(bolt)
    }
  }
  const wheels: [T.Group[], T.Group[]] = [[], []]
  const rubber = mat(isHeavy ? "#131518" : "#24252a", 0.84)
  const hub = mat("#969a97", 0.35, 0.65)
  const tireGeometry = new T.CylinderGeometry(radius, radius, tire, 32)
  const hubGeometry = new T.CylinderGeometry(radius * 0.54, radius * 0.54, 0.002, 24)
  for (const side of [0, 1] as const) {
    const sign = side === 0 ? -1 : 1
    for (const z of wheelZ) {
      const wheel = new T.Group()
      wheel.position.set(sign * axleX, radius, z)
      const tyreMesh = new T.Mesh(tireGeometry, rubber)
      tyreMesh.rotation.z = Math.PI / 2
      tyreMesh.castShadow = true
      const hubMesh = new T.Mesh(hubGeometry, hub)
      hubMesh.rotation.z = Math.PI / 2
      hubMesh.position.x = sign * (tire / 2 + 0.0006)
      wheel.add(tyreMesh, hubMesh)
      const rim = new T.Mesh(new T.TorusGeometry(radius * 0.61, radius * 0.065, 8, 36), accent)
      rim.rotation.y = Math.PI / 2
      rim.position.x = sign * (tire / 2 + 0.0004)
      wheel.add(rim)
      const nut = new T.Mesh(new T.CylinderGeometry(radius * 0.21, radius * 0.21, 0.003, 6), black)
      nut.rotation.z = Math.PI / 2
      nut.position.x = sign * (tire / 2 + 0.002)
      wheel.add(nut)
      box(wheel, 0.001, 0.0025, radius * 0.34, screw, sign * (tire / 2 + 0.002), radius * 0.22)
      for (let tread = 0; tread < 20; tread++) {
        const angle = (tread * Math.PI) / 10
        box(
          wheel,
          tire * 0.94,
          0.0007,
          0.001,
          tread === 0 ? accent : black,
          0,
          radius * Math.cos(angle),
          radius * Math.sin(angle),
        ).rotation.x = angle
      }
      group.add(wheel)
      wheels[side].push(wheel)
    }
  }
  const idPlate = mat("#ffffff", 0.45, 0.15)
  idPlate.map = paint(384, 112, (ctx) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 384, 112)
    ctx.fillStyle = "#131820"
    ctx.font = "italic 900 90px Arial"
    ctx.textAlign = "center"
    ctx.fillText("0" + (index + 1), 192, 91)
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(12 + 26 * i, 14, 13, 84)
      ctx.fillRect(307 + 26 * i, 14, 13, 84)
    }
  })
  const plate = new T.Mesh(new T.PlaneGeometry(w * 0.59, l * 0.158), idPlate)
  plate.rotation.x = -Math.PI / 2
  plate.position.set(0, h + 0.009, l * 0.35)
  group.add(plate)
  if (isHeavy) {
    for (const sign of [-1, 1]) {
      box(group, 0.008, 0.009, l * 0.6, black, sign * w * 0.345, h + 0.002, l * 0.14)
      for (let n = 0; n < 3; n++) {
        const fastener = new T.Mesh(new T.CylinderGeometry(0.003, 0.003, 0.002, 6), screw)
        fastener.position.set(sign * w * 0.345, h + 0.007, l * (n * 0.23 - 0.08))
        group.add(fastener)
      }
      const shield = new T.Mesh(new RoundedBoxGeometry(0.006, h * 0.48, l * 0.19, 2, 0.002), panel)
      shield.position.set(sign * w * 0.415, h * 0.48, l * 0.045)
      group.add(shield)
    }
  }
  const lip = box(group, w, 0.0026, l * 0.085, bladeMat, 0, 0.003, -l * 0.4575)
  lip.rotation.x = -0.08
  const leading = box(group, w, 0.0012, 0.002, screw, 0, 0.0021, -l * 0.494)
  leading.rotation.x = -0.18
  for (const sign of [-1, 1]) {
    const shaft = new T.Mesh(new T.CylinderGeometry(0.003, 0.003, w * 0.88, 12), hub)
    shaft.rotation.z = Math.PI / 2
    shaft.position.set(0, radius, wheelZ[sign === -1 ? 0 : 1])
    group.add(shaft)
    for (const z of [-0.11, 0.22]) {
      const head = new T.Mesh(new T.CylinderGeometry(0.002, 0.002, 0.0015, 6), screw)
      head.position.set(sign * w * 0.315, h + 0.007, z * l)
      group.add(head)
    }
  }
  return { group, wheels }
}

export function createScene(element: HTMLDivElement, setup: Setup) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7))
  renderer.shadowMap.enabled = true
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
  const rimMat = mat("#333633", 0.62, 0.27)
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
  const signals = venue(scene, radius, height)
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
    camera.position.set(radius * 0.5, radius * 1.55, radius * 2.1).multiplyScalar(fit)
    controls.target.set(0, 0, 0)
    controls.update()
  }
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = element
    if (!width || !height) return
    renderer.setSize(width, height, false)
    const aspect = width / height
    camera.aspect = aspect
    camera.setViewOffset(width, height, 0, height * 0.065, width, height)
    camera.updateProjectionMatrix()
    const spread = radius * 1.23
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
  let previousView = false
  const observer = new ResizeObserver(resize)
  observer.observe(element)
  resize()
  restoreCamera()

  return {
    signals,
    models,
    controls,
    restoreCamera,
    draw: (topView: boolean) => {
      if (previousView !== topView && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        renderer.domElement.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 180 })
      }
      previousView = topView
      if (controls.enabled) controls.update()
      renderer.render(scene, topView ? overhead : camera)
    },
    dispose: () => {
      observer.disconnect()
      controls.dispose()
      const geometries = new Set<T.BufferGeometry>()
      const materials = new Set<T.Material>()
      scene.traverse((object) => {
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
        if (m instanceof T.MeshStandardMaterial) m.map?.dispose()
      })
      light.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
