import { useEffect, useState } from "react"
type InstallEvent = Event & { prompt: () => Promise<void> }
let available: InstallEvent | undefined
window.addEventListener("beforeinstallprompt", (e) => {
  available = e as InstallEvent
  window.dispatchEvent(new Event("rs-install"))
})
export function Offline() {
  const [install, set] = useState(available),
    [status, show] = useState(""),
    [busy, wait] = useState(false)
  useEffect(() => {
    const refresh = () => set(available)
    window.addEventListener("rs-install", refresh)
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker
        .getRegistration()
        .then((r) => {
          if (r?.active) show("Permainan lokal siap offline.")
        })
        .catch(() => {})
    return () => window.removeEventListener("rs-install", refresh)
  }, [])
  async function download() {
    wait(true)
    show("Mengunduh Sumo dan Soccer…")
    try {
      const r = await navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
      await r.update()
      const worker = r.installing
      if (worker)
        await new Promise<void>((yes, no) => {
          const check = () => {
            if (["activated", "installed"].includes(worker.state)) yes()
            else if (worker.state === "redundant") no()
          }
          worker.addEventListener("statechange", check)
          check()
        })
      await navigator.serviceWorker.ready
      show(
        r.waiting ? "Tutup semua tab RobotSim untuk menerapkan pembaruan." : "Permainan lokal siap offline.",
      )
    } catch {
      show("Gagal menyimpan. Cek koneksi atau ruang perangkat.")
    } finally {
      wait(false)
    }
  }
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return null
  return (
    <section className="offline">
      <div>
        <h3>Main tanpa internet</h3>
        <p role="status">
          {status || "Simpan Sumo dan Soccer di perangkat ini. Akun dan duel online memerlukan internet."}
        </p>
      </div>
      <button disabled={busy} onClick={download}>
        Simpan offline
      </button>
      {install && (
        <button
          onClick={() => {
            void install.prompt()
            available = undefined
            set(undefined)
          }}
        >
          Pasang aplikasi
        </button>
      )}
    </section>
  )
}
