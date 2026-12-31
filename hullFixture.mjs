// Four static faces with a translated child node.
export function fixture() {
  const vertices = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1])
  const bin = Buffer.concat([Buffer.from(vertices.buffer), Buffer.from([0, 1, 2, 0, 3, 1, 1, 3, 2, 0, 2, 3])])
  const json = JSON.stringify({
    asset: { version: "2.0" },
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteLength: 48 },
      { buffer: 0, byteOffset: 48, byteLength: 12 },
    ],
    accessors: [
      { bufferView: 0, type: "VEC3", componentType: 5126, count: 4 },
      { bufferView: 1, type: "SCALAR", componentType: 5121, count: 12 },
    ],
    scenes: [{ nodes: [0] }],
    nodes: [{ children: [1] }, { mesh: 0, translation: [2, 1, 0] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
  })
  const padded = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4))
  const words = (...values) => Buffer.from(new Uint32Array(values).buffer)
  const bytes = Buffer.concat([
    words(0x46546c67, 2, 28 + padded.length + bin.length, padded.length, 0x4e4f534a),
    padded,
    words(bin.length, 0x004e4942),
    bin,
  ])
  return bytes
}
