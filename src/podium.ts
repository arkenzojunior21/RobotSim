import * as T from "three"

// Machined display base, modelled at the selected robot's scale.
export function podium(scene: T.Scene, size: number) {
  const root = new T.Group()
  root.scale.setScalar(size)
  scene.add(root)
  const metal = new T.MeshStandardMaterial({ color: "#273452", roughness: 0.42, metalness: 0.63 })
  const top = new T.MeshStandardMaterial({
    color: "#19243f",
    roughness: 0.86,
    metalness: 0.1,
    envMapIntensity: 0.25,
  })
  const black = new T.MeshStandardMaterial({ color: "#0d1225", roughness: 0.55, metalness: 0.62 })
  const light = new T.MeshBasicMaterial({ color: "#779eff", toneMapped: false })
  const white = new T.MeshBasicMaterial({ color: "#cddfff", toneMapped: false })
  function tier(radius: number, y: number, h: number, m: T.Material) {
    const part = new T.Mesh(new T.CylinderGeometry(radius, radius + 0.004, h, 144), m)
    part.position.y = y - h / 2
    part.receiveShadow = true
    root.add(part)
  }
  tier(0.896, -0.002, 0.047, top)
  tier(0.899, -0.049, 0.012, light)
  tier(0.9, -0.061, 0.048, black)
  tier(0.913, -0.109, 0.04, metal)
  tier(0.873, -0.149, 0.07, black)
  function arc(r: number, thickness: number, m: T.Material, start = 0, len = 2 * Math.PI) {
    const line = new T.Mesh(new T.RingGeometry(r - thickness, r, 128, 1, start, len), m)
    line.rotation.x = -Math.PI / 2
    line.position.y = -0.0015
    root.add(line)
  }
  arc(0.883, 0.007, metal)
  arc(0.773, 0.003, metal)
  arc(0.741, 0.002, metal)
  for (let i = 0; i < 4; i++) arc(0.884, 0.008, white, (i * Math.PI) / 2 + 0.08, 0.4)
  const ticks = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), light, 144)
  const dummy = new T.Object3D()
  for (let i = 0; i < 144; i++) {
    const a = (i * Math.PI) / 72
    dummy.position.set(0.827 * Math.sin(a), -0.001, 0.827 * Math.cos(a))
    dummy.rotation.y = a
    dummy.scale.set(i % 6 ? 0.002 : 0.005, 0.002, i % 6 ? 0.016 : 0.044)
    dummy.updateMatrix()
    ticks.setMatrixAt(i, dummy.matrix)
  }
  root.add(ticks)
  const rim = new T.DirectionalLight("#769aff", 3.6)
  rim.position.set(1, 0.55, 1)
  scene.add(rim)
}
