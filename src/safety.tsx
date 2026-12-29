import { useEffect, useState, useLayoutEffect } from "react"

let confirmRoute: (e: HashChangeEvent) => boolean = () => true
export function allowed(e: HashChangeEvent) {
  return confirmRoute(e)
}
export function useMatchGuard(active: boolean, host: boolean, pause: () => void) {
  useLayoutEffect(() => {
    if (!active) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    function back(e: HashChangeEvent) {
      pause()
      if (
        confirm(
          host ? "Keluar dan hentikan pertandingan untuk semua pemain?" : "Tinggalkan pertandingan ini?",
        )
      )
        return true
      e.stopImmediatePropagation()
      history.replaceState(null, "", e.oldURL)
      return false
    }
    window.addEventListener("beforeunload", warn)
    confirmRoute = back
    return () => {
      window.removeEventListener("beforeunload", warn)
      confirmRoute = () => true
    }
  }, [active, host, pause])
}
export function checkpoint<T>(key: string, value?: T | null): T | undefined {
  try {
    const id = "rs:resume:" + key
    if (value === null) sessionStorage.removeItem(id)
    else if (value !== undefined) sessionStorage.setItem(id, JSON.stringify({ at: Date.now(), value }))
    else {
      const entry = JSON.parse(sessionStorage.getItem(id) ?? "null")
      if (entry && Date.now() - entry.at < 3600000) return entry.value
    }
  } catch {
    /* Playing without storage is supported. */
  }
}
export function Restore({ resume, cancel }: { resume: () => void; cancel: () => void }) {
  return (
    <div className="rs-restore">
      <strong>Laga lokal terputus</strong>
      <button onClick={resume}>Pulihkan laga</button>
      <button onClick={cancel}>Abaikan</button>
    </div>
  )
}
export function GraphicsError() {
  const gl = !!document.createElement("canvas").getContext("webgl2")
  return (
    <div className="overlay">
      <div className="rs-retry" role="alert">
        <strong>Simulator belum siap</strong>
        <p>
          {gl
            ? "Periksa koneksi dan muat ulang untuk memulihkan tampilan."
            : "WebGL 2 tidak tersedia. Aktifkan akselerasi grafis atau coba browser lain."}
        </p>
        <button onClick={() => location.reload()}>Muat ulang</button>
      </div>
    </div>
  )
}
export function useCompactHud(playing: boolean) {
  const [hidden, hide] = useState(false)
  useEffect(() => {
    if (!playing) {
      hide(false)
      return
    }
    let timer = 0
    const reveal = () => {
      hide(false)
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (!document.activeElement?.closest(".tools:focus-within")) hide(true)
      }, 4000)
    }
    reveal()
    const tools = document.querySelector(".in-match .tools")
    tools?.addEventListener("pointerdown", reveal)
    tools?.addEventListener("focusout", reveal)
    window.addEventListener("rs-camera", reveal)
    return () => {
      clearTimeout(timer)
      tools?.removeEventListener("pointerdown", reveal)
      tools?.removeEventListener("focusout", reveal)
      window.removeEventListener("rs-camera", reveal)
    }
  }, [playing])
  return playing && hidden
}
export function ShowCamera() {
  return (
    <button className="rs-camera" onClick={() => window.dispatchEvent(new Event("rs-camera"))}>
      Kamera
    </button>
  )
}
