import * as T from "three"
// Local +Z faces the viewer. Orient the plate toward the front of each chassis.
export function badge(
  parent: T.Object3D,
  w: number,
  x: number,
  y: number,
  z: number,
  tilt = 0,
  soccer = false,
) {
  if (typeof document === "undefined") return
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 104
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#101929"
  ctx.fillRect(0, 0, 512, 104)
  ctx.fillStyle = "#f7fcff"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = "italic 900 77px Arial, sans-serif"
  ctx.fillText("ROBOT SIM", 256, 55, 474)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  const plate = new T.Mesh(
    new T.PlaneGeometry(w, (w * 104) / 512),
    new T.MeshBasicMaterial({ map: texture, toneMapped: false }),
  )
  plate.name = "ROBOT SIM"
  plate.rotation.order = "XYZ"
  plate.rotation.set(tilt, soccer ? Math.PI / 2 : Math.PI, 0)
  plate.position.set(x, y, z)
  parent.add(plate)
}
