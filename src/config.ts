export const classes = ["500 g", "1 kg", "3 kg"] as const
export type WeightClass = (typeof classes)[number]
export const diameters = [77, 120, 150] as const
export type Diameter = (typeof diameters)[number]
export const modes = ["Analog", "Motor individual", "Tombol", "Custom"] as const
export type Mode = (typeof modes)[number]
export const modesHelp: Record<Mode, string> = {
  Analog: "Stik kiri mengatur gas. Miringkan stik kanan sedikit untuk belok landai atau penuh untuk belok lebih tajam. Lepas gas untuk berputar di tempat.",
  "Motor individual": "D-pad atas dan bawah mengatur motor kiri. Segitiga dan silang mengatur motor kanan. R1 untuk boost.",
  Tombol: "R2 dan L2 untuk maju dan mundur. D-pad kiri dan kanan untuk putar. R1 untuk boost.",
  Custom: "Stik kiri mengatur gas dan belok secara proporsional. R1 untuk boost.",
}

export const surfaces = {
  hpl: { label: "HPL hitam", color: "#282b2b", edge: "#e6e3db", roughness: .68, grip: .80 },
  acrylic: { label: "Akrilik", color: "#525458", edge: "#eae8e0", roughness: .24, grip: .67 },
  melamine: { label: "Melamin", color: "#363f4e", edge: "#ffffff", roughness: .45, grip: .74 },
} as const
export type Surface = keyof typeof surfaces

export const shells = { baja:"RS Baja", saga:"RS Saga", arang:"RS Arang", nila:"RS Nila" } as const
export type Shell = keyof typeof shells
export function modelName(p: MotorProfile) {
  if(p.robotName?.trim())return p.robotName.trim()
  return p.weight==="3 kg" ? shells[p.shell??"baja"] : robots[p.weight].name
}
export interface MotorProfile {
  shell?:Shell
  brake:number
  sag:number
  stallAmps:number
  compound:number
  id: string
  name: string
  weight: WeightClass
  rpm: number
  torque: number
  wheel: number
  gearing: number
  grip: number
  response: number
  power: number
  bladeAngle: number
  thickness: number
  offset: number
  rimColor?: string
  robotName?: string
  visual?: string
  orientation?: number
  clearance?: number
  balance: number
  battery: number
  paint?:string
  tireColor?:string
}

export const robots = {
  "500 g": { name: "RS Kila", mass: .5, width: .097, length: .10, height: .05, axles: 1, radius: 34, torque: 2, diameter: 77, surface: "hpl" },
  "1 kg": { name: "RS Gada", mass: 1, width: .15, length: .148, height: .075, axles: 1, radius: 48, torque: 30, diameter: 120, surface: "acrylic" },
  "3 kg": { name: "RS Baja", mass: 3, width: .18, length: .18, height: .07, axles: 2, radius: 40, torque: 7.4, diameter: 150, surface: "melamine" },
} as const

export function defaultProfile(weight: WeightClass): MotorProfile {
  const highTorque = {"500 g":4,"1 kg":30,"3 kg":15}
  const gearing = {"500 g":1.2,"1 kg":1.5,"3 kg":1}
  return {...referenceProfile(weight),id:"default",name:"Torsi tinggi",torque:highTorque[weight],
    gearing: gearing[weight], power:80, response:weight === "1 kg" ? .115 : .09}
}

export function referenceProfile(weight:WeightClass):MotorProfile {
  const robot = robots[weight]
  return {brake:100,sag:4,stallAmps:5,compound:0,id: "reference", name: "Acuan", weight, rpm: 500, torque: robot.torque, wheel: robot.radius, gearing: 1, grip: 1, response: .12, power: 70, thickness:0.3,offset:0,bladeAngle: 7, balance:0,battery:100 }
}

export const profileFields = [
  {key:"brake",label:"Motor braking",unit:"%",min:0,max:150,step:5},
  {key:"stallAmps",label:"Stall current per motor",unit:"A",min:.5,max:60,step:.5},
  {key:"sag",label:"Voltage sag saat stall",unit:"%",min:0,max:25,step:1},
  {key:"compound",label:"Kompon ban",unit:"−1 keras, 0 standar, 1 lunak",min:-1,max:1,step:1},
  { key:"balance",label:"Bias massa belakang",unit:"%",min:-20,max:20,step:1 },
  { key:"battery",label:"Tegangan relatif",unit:"%",min:60,max:100,step:1 },
  {key:"offset",label:"Posisi blade",unit:"mm",min:-4,max:8,step:1},
  {key:"thickness",label:"Baja spring",unit:"mm",min:0.2,max:0.8,step:0.1},
  { key: "bladeAngle", label: "Sudut blade", unit: "°", min: 2, max: 14, step: 1 },
  { key: "rpm", label: "RPM tanpa beban", unit: "rpm", min: 50, max: 3000, step: 1 },
  { key: "torque", label: "Torsi stall per motor", unit: "kgf·cm", min: .1, max: 100, step: .1 },
  { key: "wheel", label: "Diameter roda", unit: "mm", min: 12, max: 70, step: 1 },
  { key: "gearing", label: "Rasio reduksi tambahan", unit: ":1", min: .5, max: 10, step: .1 },
  { key: "grip", label: "Pengali traksi ban", unit: "×", min: .2, max: 2, step: .05 },
  { key: "response", label: "Respons motor", unit: "s", min: .02, max: 1, step: .005 },
  { key: "power", label: "Daya normal", unit: "%", min: 10, max: 100, step: 1 },
] as const satisfies ReadonlyArray<{key: keyof MotorProfile; label: string; unit: string; min: number; max: number; step: number}>

export function loadProfiles(): MotorProfile[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem("sumo-sim-motors") ?? "[]")
    if (!Array.isArray(saved)) return []
    return saved.map(withBladeAngle).filter((p): p is MotorProfile =>
      p && typeof p.id === "string" && typeof p.name === "string" && classes.includes(p.weight) && validColors(p) && (p.weight !== "500 g" || p.wheel<=42) &&
      profileFields.every(({key, min, max}) => typeof p[key] === "number" && p[key] >= min && p[key] <= max),
    )
  } catch { return [] }
}

export const players = [
  { name: "Pemain 1", color: "#a7baff", keys: "W A S D · Shift kiri" },
  { name: "Pemain 2", color: "#e6cdf7", keys: "Tombol panah · Shift kanan" },
] as const

// Profiles saved before the adjustable shoe used the factory angle.
export function withBladeAngle(p: MotorProfile): MotorProfile {
  return p && {...p,thickness:p.thickness??0.3,offset:p.offset??0,brake:p.brake??100,sag:p.sag??4,stallAmps:p.stallAmps??5,compound:p.compound??0, bladeAngle:p.bladeAngle??7,balance:p.balance??0,battery:p.battery??100}
}

export function validColors(p:MotorProfile){
 return (p.shell===undefined || (p.weight==="3 kg" && typeof p.shell==="string" && Object.hasOwn(shells,p.shell))) && (p.robotName===undefined || (typeof p.robotName==="string"&&p.robotName.length<=24)) &&
 [p.orientation??0,p.clearance??0].every((v,i)=>Number.isInteger(v)&&v>=0&&v<=(i?8:127)) &&
 (p.visual===undefined || (typeof p.visual==="string"&&/^[a-f0-9-]{36}$/.test(p.visual))) &&
 [p.paint,p.tireColor,p.rimColor].every(v=>v===undefined||(typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)))
}
