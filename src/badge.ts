import * as T from "three"

// Original cut-corner capitals in a 10-unit cap height. Paths after the
// first contour are counters, so the chassis shows through R, O and B.
const outlines = {
  R: ["0 0 0 10 6 10 8 8 8 5 6 3.5 8 0 5 0 3 3.5 2.5 3.5 2.5 0", "2.5 5.7 5.5 5.7 5.5 7.7 2.5 7.7"],
  O: ["0 2 0 8 2 10 6 10 8 8 8 2 6 0 2 0", "2.5 2.3 5.5 2.3 5.5 7.7 2.5 7.7"],
  B: [
    "0 0 0 10 6.3 10 8 8.3 8 6.1 6.9 5 8 3.9 8 1.7 6.3 0",
    "2.5 2.1 5.5 2.1 5.5 3.95 2.5 3.95",
    "2.5 6.05 5.5 6.05 5.5 7.9 2.5 7.9",
  ],
  T: ["0 10 8 10 8 7.6 5.3 7.6 5.3 0 2.7 0 2.7 7.6 0 7.6"],
  S: [
    "0 0 0 2.3 5.5 2.3 5.5 3.9 1.7 3.9 0 5.6 0 8.3 1.7 10 8 10 8 7.7 2.5 7.7 2.5 6.1 6.3 6.1 8 4.4 8 1.7 6.3 0",
  ],
  I: ["0 0 0 10 2.6 10 2.6 0"],
  M: ["0 0 0 10 2.6 10 5 5.8 7.4 10 10 10 10 0 7.5 0 7.5 5.6 5 1.7 2.5 5.6 2.5 0"],
}
function lettering() {
  let cursor = 0
  const shapes = []
  for (const letter of "ROBOT SIM") {
    if (letter === " ") {
      cursor += 3
      continue
    }
    const paths = outlines[letter as keyof typeof outlines].map((path) => {
      const coords = path.split(" ").map(Number)
      const points = []
      for (let i = 0; i < coords.length; i += 2)
        points.push(new T.Vector2(cursor + coords[i] + coords[i + 1] * 0.14, coords[i + 1]))
      return points
    })
    const shape = new T.Shape(paths[0])
    for (const points of paths.slice(1)) shape.holes.push(new T.Path(points))
    shapes.push(shape)
    cursor += (letter === "M" ? 10 : letter === "I" ? 2.6 : 8) + 1.7
  }
  const geo = new T.ExtrudeGeometry(shapes, {
    depth: 0.06,
    bevelSize: 0.34,
    bevelThickness: 0.18,
    bevelSegments: 1,
  })
  geo.computeBoundingBox()
  const box = geo.boundingBox!
  const size = box.max.x - box.min.x
  geo.translate(-(box.min.x + box.max.x) / 2, -5, -0.06)
  geo.scale(1 / size, 1 / size, 1 / size)
  // Shade the bevel inward like a milled edge. No rectangular backing,
  // alpha blending or changes to the load-bearing panel and its collider.
  const normals = geo.getAttribute("normal")
  for (let i = 0; i < normals.count; i++) {
    const x = normals.getX(i),
      y = normals.getY(i),
      z = normals.getZ(i)
    normals.setXYZ(i, -x, -y, z)
  }
  return geo
}

let master: T.BufferGeometry | undefined
export function badge(
  parent: T.Object3D,
  w: number,
  x: number,
  y: number,
  z: number,
  tilt = 0,
  soccer = false,
  panel?: T.MeshStandardMaterial,
) {
  master ??= lettering()
  const mark = new T.Mesh(
    master.clone(),
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.32,
      roughness: 0.43,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  )
  const normals = mark.geometry.getAttribute("normal")
  const colors = new T.BufferAttribute(new Float32Array(normals.count * 3), 3)
  mark.geometry.setAttribute("color", colors)
  const graphite = new T.Color("#101928"),
    silver = new T.Color("#edf6ff")
  let previous: boolean | undefined
  const contrast = () => {
    const c = panel?.color
    const lightInk = !!c && c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722 < 0.35
    if (previous === lightInk) return
    previous = lightInk
    for (let i = 0; i < colors.count; i++) {
      const ink = normals.getZ(i) > 0.99 === lightInk ? silver : graphite
      colors.setXYZ(i, ink.r, ink.g, ink.b)
    }
    colors.needsUpdate = true
  }
  contrast()
  if (panel?.userData.channel) mark.userData.updateContrast = contrast
  mark.name = "ROBOT SIM"
  mark.scale.setScalar(w)
  mark.rotation.set(tilt, soccer ? Math.PI / 2 : Math.PI, 0)
  mark.position.set(x, y, z)
  parent.add(mark)
}
