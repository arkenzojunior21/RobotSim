import { Garage } from "./Garage"
import { shells, profileFields, type MotorProfile, type Shell } from "./config"
import "./bladeControl.css"

type Props = { profile: MotorProfile; change: (p: MotorProfile) => void }
export function ShellPicker({ profile, change }: Props) {
  if (profile.weight !== "3 kg") return null
  return (
    <div role="group" aria-label="Model 3 kg" className="shell-picker">
      {(Object.keys(shells) as Shell[]).map((shell) => (
        <button
          key={shell}
          type="button"
          aria-pressed={(profile.shell ?? "baja") === shell}
          onClick={() => change({ ...profile, shell })}
        >
          {shells[shell]}
        </button>
      ))}
    </div>
  )
}
const { min, max, step } = profileFields.find((f) => f.key === "bladeAngle")!
export function BladeControl({ profile, change, player, name }: Props & { player: number; name: string }) {
  return (
    <section className="blade-live">
      <ShellPicker profile={profile} change={change} />
      <Garage profile={profile} player={player} />
      <label>
        Sudut blade terhadap arena <output>{profile.bladeAngle}°</output>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          aria-label={"Sudut blade " + name}
          aria-valuetext={profile.bladeAngle + " derajat"}
          value={profile.bladeAngle}
          onChange={(e) => change({ ...profile, bladeAngle: e.target.valueAsNumber })}
        />
      </label>
      <div>
        <span>{min}°</span>
        <button type="button" onClick={() => change({ ...profile, bladeAngle: 7 })}>
          Kembali ke 7°
        </button>
        <span>{max}°</span>
      </div>
    </section>
  )
}
