import { useEffect, useRef, type PointerEvent } from "react"
import { ChevronsUp, Gauge } from "lucide-react"
import type { Drive } from "./input"

export function TouchPad({
  player,
  output,
  power,
  slow,
}: {
  player: number
  output: Drive[]
  power: number
  slow: number
}) {
  const stick = useRef<HTMLDivElement>(null)
  const state = useRef({ id: -1, x: 0, y: 0, boost: false, slow: false })
  const s = state.current
  function send() {
    const left = s.y + s.x,
      right = s.y - s.x
    const scale = (s.slow ? power * slow : s.boost ? 1 : power) / Math.max(1, Math.abs(left), Math.abs(right))
    output[player] = [left * scale, right * scale]
  }
  function center() {
    s.id = -1
    s.x = s.y = 0
    if (stick.current) stick.current.style.transform = ""
    send()
  }
  useEffect(() => {
    const stop = () => {
      s.slow = s.boost = false
      center()
    }
    window.addEventListener("blur", stop)
    document.addEventListener("visibilitychange", stop)
    return () => {
      stop()
      window.removeEventListener("blur", stop)
      document.removeEventListener("visibilitychange", stop)
    }
  }, [])
  function move(event: PointerEvent<HTMLDivElement>) {
    if (s.id !== event.pointerId) return
    const r = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - r.x - r.width / 2,
      y = event.clientY - r.y - r.height / 2
    const reach = r.width * 0.33
    const distance = Math.hypot(x, y)
    const strength = Math.min(1, Math.max(0, (distance / reach - 0.09) / 0.91))
    s.x = (x / Math.max(1, distance)) * strength
    s.y = (-y / Math.max(1, distance)) * strength
    stick.current!.style.transform = "translate(" + s.x * reach + "px," + -s.y * reach + "px)"
    send()
  }
  return (
    <div className={"touch-pad p" + player} onContextMenu={(e) => e.preventDefault()}>
      <div
        className="stick"
        aria-label={"Stik pemain " + (player + 1)}
        onPointerDown={(e) => {
          if (s.id !== -1) return
          s.id = e.pointerId
          e.currentTarget.setPointerCapture(s.id)
          move(e)
        }}
        onPointerMove={move}
        onLostPointerCapture={(e) => {
          if (e.pointerId === s.id) center()
        }}
      >
        <div ref={stick}>P{player + 1}</div>
      </div>
      <div className="throttle">
        {(["slow", "boost"] as const).map((key) => (
          <button
            key={key}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              s[key] = true
              send()
            }}
            onLostPointerCapture={() => {
              s[key] = false
              send()
            }}
          >
            {key === "slow" ? (
              <>
                <Gauge />
                Pelan
              </>
            ) : (
              <>
                <ChevronsUp />
                Boost
              </>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
