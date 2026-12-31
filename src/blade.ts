// RS Baja rise/run in millimetres. The smaller robots keep their own deck positions.
export const faceSlope = 59 / 46
export const lipSlope = 4.2 / 34

// Side outline in metres (Z, Y). The shoe is followed by a ramp and a vertical return.
export function bladeOutline(
  weight: "500 g" | "1 kg" | "3 kg",
  angle = 7,
  settings: { offset?: number; thickness?: number } = {},
) {
  const mini = weight === "500 g"
  const heavy = weight === "3 kg"
  const stock = heavy ? -0.09 : mini ? -0.05 : -0.074
  const tip = stock - (settings.offset ?? 0) / 1000
  const joint = heavy ? -0.01 : mini ? -0.018 : -0.014
  const sole = heavy ? 0.0012 : mini ? 0.001 : 0.0015
  const edge = ((settings.thickness ?? 0.3) - 0.3) / 1000 + sole + (heavy ? 0.0012 : 0.0015)
  const fold = stock + (heavy ? 0.034 : mini ? 0.0135 : 0.0255)
  const foldY = edge + (fold - tip) * Math.tan((angle * Math.PI) / 180)
  // The shoulder stays bolted to the chassis when the leading shoe tilts.
  const shoulder = heavy ? 0.065 : sole + 0.0015 + (fold - stock) * lipSlope + (joint - fold) * faceSlope
  return [
    [tip, sole],
    [joint, sole],
    [joint, shoulder],
    [fold, foldY],
    [tip, edge],
  ] as const
}
