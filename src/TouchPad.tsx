import { useEffect, useRef, useState, type PointerEvent } from "react"
import { ChevronsUp, Gauge } from "lucide-react"
import { touchDrive, type Drive } from "./input"

import { display } from "./preferences"
const landscape = matchMedia("(orientation: landscape)")

export function TouchPad({
  player,
  team = player,
  output,
  power,
  slow,
  kick,
}: {
  player: number
  team?: number
  output: Drive[]
  power: number
  slow: number
  kick?: () => void
}) {
  const [prefs] = useState(display)
  const [split, setSplit] = useState(landscape.matches)
  const sticks = useRef<(HTMLDivElement | null)[]>([])
  const state = useRef({ ids: [-1, -1], x: 0, y: 0, boost: -1, slow: -1 })
  const s = state.current
  function send() {
    output[player] = touchDrive(s.y, s.x, s.slow !== -1 ? power * slow : s.boost !== -1 ? 1 : power, split)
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
    const strength = Math.min(1, Math.max(0, (distance / reach - 0.09) / 0.91))
    const dx = (x / Math.max(1, distance)) * strength
    const dy = (y / Math.max(1, distance)) * strength
    if (!split || i === 1) s.x = dx
    if (i === 0) s.y = -dy
    sticks.current[i]!.style.transform = "translate(" + dx * reach + "px," + dy * reach + "px)"
    send()
  }
  return (
    <div
      className={"touch-pad p" + team}
      style={{ opacity: prefs.opacity / 100, paddingInline: prefs.inset }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {(split ? ["Gas", "Belok"] : ["P" + (team + 1)]).map((label, i) => (
        <div
          key={label}
          className="stick"
          style={{ scale: prefs.size / 100, transformOrigin: "bottom center" }}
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
            {label}
          </div>
        </div>
      ))}
      <div className="throttle">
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
