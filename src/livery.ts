import type {MeshStandardMaterial} from "three"
export const channels = ["paint","tireColor","rimColor"] as const
export function tint(material: MeshStandardMaterial, channel: typeof channels[number]) {
  material.userData.channel = channel
  return material
}
