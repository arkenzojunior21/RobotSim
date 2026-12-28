// Aitumega rise/run in millimetres. The smaller robots keep their own deck positions.
export const faceSlope = 59 / 46
export const lipSlope = 4.2 / 34

// Side outline in metres (Z, Y). The shoe is followed by a ramp and a vertical return.
export function bladeOutline(weight: "500 g" | "1 kg") {
  const mini = weight === "500 g"
  const tip = mini ? -0.05 : -0.074
  const joint = mini ? -0.018 : -0.014
  const sole = mini ? 0.001 : 0.0015
  const edge = sole + 0.0015
  const fold = tip + (mini ? 0.0135 : 0.0255)
  const foldY = edge + (fold - tip) * lipSlope
  const shoulder = foldY + (joint - fold) * faceSlope
  return [
    [tip, sole],
    [joint, sole],
    [joint, shoulder],
    [fold, foldY],
    [tip, edge],
  ] as const
}
