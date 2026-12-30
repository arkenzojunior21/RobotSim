import { useEffect, useRef, useState, type PointerEvent } from "react"
import { ChevronsUp, Gauge } from "lucide-react"
import { analogAxis, touchDrive, type Drive } from "./input"

import { display } from "./preferences"
const landscape = matchMedia("(orientation: landscape)")

export function TouchPad({
  player,
  team = player,
  output,
  power,
  deadzone,
  slow,
  kick,
}: {
  player: number
  team?: number
  output: Drive[]
  power: number
  deadzone: number
  slow: number
  kick?: () => void
}) {
  const [prefs] = useState(display)
  const [split, setSplit] = useState(landscape.matches)
  const sticks = useRef<(HTMLDivElement | null)[]>([])
  const state = useRef({ ids: [-1, -1], x: 0, y: 0, boost: -1, slow: -1 })
  const s = state.current
  const labels = useRef<(HTMLSpanElement | null)[]>([])
  function send() {
    output[player] = touchDrive(s.y, s.x, s.slow !== -1 ? power * slow : s.boost !== -1 ? 1 : power, deadzone)
    if (prefs.showPower) {
      const [gas, , turn] = touchDrive(s.y, s.x, 1, deadzone)
      const axis = (n: number) => Math.round(Math.abs(n) * 100) + "%"
      const a = labels.current[0],
        b = labels.current[1]
      if (a)
        a.textContent = split
          ? s.ids[0] < 0
            ? "Gas"
            : axis(s.y ? gas : 0)
          : s.ids[0] < 0
            ? "P" + (team + 1)
            : axis(Math.max(Math.abs(gas), Math.abs(turn ?? 0)))
      if (b) b.textContent = s.ids[1] < 0 ? "Belok" : axis(analogAxis(s.x,deadzone))
    }
  }
  function center(i: number) {
    s.ids[i] = -1
    if (i === 0) s.y = 0
    if (!split || i === 1) s.x = 0
    const knob = sticks.current[i]
    if (knob) knob.style.transform = ""
    send()
  }
  useEffect(() => {
    const stop = () => {
      s.slow = s.boost = -1
      center(0)
      center(1)
    }
    const rotate = () => {
      stop()
      setSplit(landscape.matches)
    }
    landscape.addEventListener("change", rotate)
    window.addEventListener("blur", stop)
    document.addEventListener("visibilitychange", stop)
    return () => {
      stop()
      landscape.removeEventListener("change", rotate)
      window.removeEventListener("blur", stop)
      document.removeEventListener("visibilitychange", stop)
    }
  }, [split])
  function move(event: PointerEvent<HTMLDivElement>, i: number) {
    if (s.ids[i] !== event.pointerId) return
    const r = event.currentTarget.getBoundingClientRect()
    const x = split && i === 0 ? 0 : event.clientX - r.x - r.width / 2,
      y = split && i === 1 ? 0 : event.clientY - r.y - r.height / 2
    const reach = r.width * 0.33
    const distance = Math.hypot(x, y)
    const radius = Math.max(reach, distance)
    const dx = x / radius
    const dy = y / radius
    if (!split || i === 1) s.x = dx
    if (i === 0) s.y = -dy
    sticks.current[i]!.style.transform = "translate(" + dx * reach + "px," + dy * reach + "px)"
    send()
  }
  return (
    <div
      className={"touch-pad p" + team}
      data-mirror={prefs.mirror}
      style={{ paddingInline: prefs.inset }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {(split ? ["Gas", "Belok"] : ["P" + (team + 1)]).map((label, i) => (
        <div
          key={label}
          className="stick"
          style={{
            opacity: prefs.opacity / 100,
            scale: prefs.size / 100,
            transformOrigin: "bottom center",
            translate: split
              ? ((i === 0) !== prefs.mirror ? 1 : -1) * (i === 0 ? prefs.gasX : prefs.turnX) +
                "px -" +
                (i === 0 ? prefs.gasY : prefs.turnY) +
                "px"
              : undefined,
          }}
          aria-label={label + " · Stik pemain " + (team + 1)}
          onPointerDown={(e) => {
            if (s.ids[i] !== -1) return
            s.ids[i] = e.pointerId
            e.currentTarget.setPointerCapture(e.pointerId)
            move(e, i)
          }}
          onPointerMove={(e) => move(e, i)}
          onLostPointerCapture={(e) => {
            if (e.pointerId === s.ids[i]) center(i)
          }}
        >
          <div
            ref={(el) => {
              sticks.current[i] = el
            }}
          >
            <span
              ref={(el) => {
                labels.current[i] = el
              }}
            >
              {label}
            </span>
          </div>
        </div>
      ))}
      <div className="throttle" style={{ opacity: prefs.buttons / 100 }}>
        {kick && <button onPointerDown={kick}>Tendang</button>}
        {(["slow", "boost"] as const).map((key) =>
          kick && key === "slow" ? null : (
            <button
              key={key}
              onPointerDown={(e) => {
                if (s[key] !== -1) return
                e.currentTarget.setPointerCapture(e.pointerId)
                s[key] = e.pointerId
                send()
              }}
              onLostPointerCapture={(e) => {
                if (s[key] !== e.pointerId) return
                s[key] = -1
                send()
              }}
            >
              {key === "slow" ? (
                <>
                  {split ? <b>L1</b> : <Gauge />}
                  Pelan
                </>
              ) : (
                <>
                  {split ? <b>R1</b> : <ChevronsUp />}
                  Boost
                </>
              )}
            </button>
          ),
        )}
      </div>
    </div>
  )
}
