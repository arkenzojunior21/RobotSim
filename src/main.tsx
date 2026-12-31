import { initDiagnostics } from "./diagnostics"
import { Invitations, SharedCard } from "./Social"
import { takeSeat } from "./quality"
import "./matchUX.css"
import {
  allowed,
  useMatchGuard,
  checkpoint,
  Restore,
  GraphicsError,
  useCompactHud,
  ShowCamera,
} from "./safety"
import { BladeControl, ShellPicker } from "./BladeControl"
import { muted, setMuted } from "./matchAudio"
import { Dashboard } from "./Dashboard"
import { lazy, Suspense } from "react"
import { steering, save, read } from "./preferences"
import { Quick } from "./Quick"
import { Lobby } from "./Lobby"
import { Watch, Invite, invitation } from "./watch"
import { Replay } from "./Replay"
const Player=lazy(()=>import("./Hub").then(m=>({default:m.Player})))
const Engineering=lazy(()=>import("./MotorCharts").then(m=>({default:m.Engineering})))
const Bench=lazy(()=>import("./Bench").then(m=>({default:m.Bench})))
const Preview=lazy(()=>import("./Bench").then(m=>({default:m.Preview})))
const Guide=lazy(()=>import("./Guide").then(m=>({default:m.Guide})))
import { Settings } from "./Settings"
const Cup=lazy(()=>import("./Cup").then(m=>({default:m.Cup})))
const Soccer = lazy(() => import("./SoccerMatch").then((m) => ({ default: m.Soccer })))
import { Profiles, returning, useAccountSync } from "./Profiles"
import { newCode, Room, validMotor } from "./online"
import { useMenu } from "./menu"
import { Garage } from "./Garage"
import { TouchPad } from "./TouchPad"
import type { Drive } from "./input"
import { soccerKick, actions, bind, buttons, choices, forMode, labels, loadBinding, type Binding } from "./bindings"
import { levels } from "./bot"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { flushSync } from "react-dom"
import {
  Menu,
  Target,
  Maximize,
  Volume2,
  VolumeX,
  Minimize,
  Pause,
  Play,
  BookOpen,
  Box,
  CircleSlash,
  Minus,
  Plus,
  RotateCw,
  ArrowRight,
  ChevronDown,
  Gamepad2,
  Users,
  Bot,
  Lock,
  LockOpen,
  RotateCcw,
  Scan,
  Settings2,
  X,
  Trophy,
  Globe,
} from "lucide-react"
import {
  classes,
  defaultProfile,
  referenceProfile,
  diameters,
  loadProfiles,
  modes,
  modesHelp,
  profileFields,
  withBladeAngle,
  modelName,
  shells,
  type Shell,
  robots,
  surfaces,
  type MotorProfile,
  type Surface,
} from "./config"
import { initialStatus, type Setup, type Simulation } from "./simulation"
import { getPads, mount, type Controller } from "./runtime"
import "@fontsource-variable/inter/index.css"
import "@fontsource-variable/space-grotesk/index.css"
import "./style.css"
import "./extras.css"

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  function dismiss() {
    const panel = ref.current
    if (!panel || matchMedia("(prefers-reduced-motion: reduce)").matches) return close()
    if (panel.dataset.closing) return
    panel.dataset.closing = "true"
    panel.inert = true
    panel.animate([{ opacity: 1 }, { opacity: 0, translate: "0 6px" }], {
      duration: 110,
      fill: "forwards",
    }).onfinish = () => {
      if (panel.isConnected) close()
    }
  }
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      aria-label={title}
    >
      <header>
        <h2>{title}</h2>
        <button aria-label="Tutup" onClick={dismiss}>
          <X />
        </button>
      </header>
      <Suspense fallback={<p role="status">Menyiapkan panel…</p>}>{children}</Suspense>
    </dialog>
  )
}
function App() {
  useMenu()
  const [routeHash, setRouteHash] = useState(location.hash)
  const soccer = routeHash.split("?")[0] === "#soccer"
  const home = !soccer && routeHash.split("?")[0] !== "#tanding"
  const [expanded, expand] = useState(!matchMedia("(max-width: 660px)").matches)
  const enter = () => {
    location.hash = "tanding"
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const changePage = () => {
      if (matchMedia("(max-width:760px)").matches) expand(false)
      leaveRoom()
      edit(undefined)
      setPadEditor(0)
      setRouteHash(location.hash)
      show(null)
      window.scrollTo(0, 0)
    }
    let transition: ViewTransition | undefined
    const route = (e: HashChangeEvent) => {
      if (!allowed(e)) return
      if (
        document.startViewTransition &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches &&
        !document.querySelector(".in-match")
      ) {
        transition?.skipTransition()
        const next = document.startViewTransition(() => flushSync(changePage))
        transition = next
        // A replacement navigation or viewport resize can skip the animation.
        // Callback failures still propagate through finished.
        void next.ready.catch((err: unknown) => {
          if (err instanceof DOMException && ["AbortError", "InvalidStateError"].includes(err.name)) return
          throw err
        })
        void next.finished.then(() => {
          if (transition === next) transition = undefined
        })
      } else changePage()
    }
    window.addEventListener("hashchange", route)
    return () => window.removeEventListener("hashchange", route)
  }, [])
  useEffect(() => {
    const refreshBuild = (e:Event)=>{
      if(!document.querySelector(".in-match")&&confirm("Modul tidak tersedia. Muat ulang versi terbaru RobotSim?")){
        e.preventDefault(); location.reload()
      }
    }
    window.addEventListener("vite:preloadError",refreshBuild)
    const recover = (e: Event) => {
      if (!(e.target instanceof HTMLCanvasElement) || !e.target.isConnected) return
      e.preventDefault()
      e.target.parentElement?.classList.add("lost-context")
      if (e.target.closest(".in-match")) window.dispatchEvent(new Event("blur"))
    }
    const restored = (e: Event) => {
      if (e.target instanceof HTMLCanvasElement) e.target.parentElement?.classList.remove("lost-context")
      window.dispatchEvent(new Event("rs-redraw"))
    }
    document.addEventListener("webglcontextlost", recover, true)
    document.addEventListener("webglcontextrestored", restored, true)
    return () => {
      window.removeEventListener("vite:preloadError",refreshBuild)
      document.removeEventListener("webglcontextlost", recover, true)
      document.removeEventListener("webglcontextrestored", restored, true)
    }
  }, [])
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [fullError, setFullError] = useState(false)
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", sync)
    return () => document.removeEventListener("fullscreenchange", sync)
  }, [])
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setFullError(true)
      setTimeout(() => setFullError(false), 3200)
    }
  }
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<ReturnType<typeof mount> | null>(null)
  const [sim, setSim] = useState<Simulation>()
  const [status, publish] = useState(initialStatus)
  const [error, setError] = useState(false)
  const touch = useRef<Drive[]>([
    [0, 0],
    [0, 0],
  ])
  const [camera, setCamera] = useState<"orbit" | "free" | "top">("orbit")
  const top = camera === "top"
  const [locked, setLock] = useState(false)
  const [profiles, setProfiles] = useState(loadProfiles)
  useAccountSync(profiles, setProfiles)
  const [lastSetup, setLastSetup] = useState(() => {
    const saved = read<Setup | null>("recent", null)
    if (saved && Array.isArray(saved.profiles) && saved.profiles.length === 2)
      saved.profiles = [withBladeAngle(saved.profiles[0]), withBladeAngle(saved.profiles[1])]
    return saved
  })
  const validLast =
    lastSetup &&
    Array.isArray(lastSetup.profiles) &&
    lastSetup.profiles.length === 2 &&
    lastSetup.profiles.every(validMotor) &&
    diameters.includes(lastSetup.diameter) &&
    Object.hasOwn(surfaces, lastSetup.surface) &&
    (!lastSetup.bot || lastSetup.bot === "Practice" || levels.includes(lastSetup.bot))
  function preset(w: MotorProfile["weight"], i: number) {
    const p = defaultProfile(w)
    const shell = read<Shell>("shell" + i, "baja")
    if (w === "3 kg" && typeof shell === "string" && Object.hasOwn(shells, shell)) p.shell = shell
    return p
  }
  const [setup, setSetup] = useState<Setup>(() => ({
    bot: matchMedia("(pointer: coarse)").matches ? "Easy" : undefined,
    diameter: 150,
    surface: "melamine",
    profiles: [preset("3 kg", 0), preset("3 kg", 1)],
  }))
  useEffect(() => {
    setup.profiles.forEach((p, i) => {
      if (p.weight === "3 kg") save("shell" + i, p.shell ?? "baja")
    })
  }, [setup.profiles])
  useEffect(() => {
    if (!routeHash.startsWith("#robot=")) return
    try {
      if (routeHash.length > 4096) throw Error()
      const p = withBladeAngle(JSON.parse(decodeURIComponent(routeHash.slice(7))))
      if (!validMotor(p) || !p.name.trim()) throw Error()
      const clean = defaultProfile(p.weight)
      for (const f of profileFields) clean[f.key] = p[f.key]
      edit({
        ...clean,
        id: crypto.randomUUID(),
        name: p.name,
        paint: p.paint,
        tireColor: p.tireColor, rimColor:p.rimColor, robotName:p.robotName,
        shell: p.shell,
      })
      show("tune")
    } catch {
      window.alert("Tautan robot tidak valid.")
    }
    history.replaceState(null, "", location.pathname + "#beranda")
  }, [routeHash])
  const [preview, setPreview] = useState(() => setup.profiles[0])
  const inspect = preview.weight
  const setInspect = (w: typeof inspect) =>
    setPreview(setup.profiles.find((p) => p.weight === w) ?? defaultProfile(w))
  const [modal, show] = useState<
    "cup" | "player" | "profiles" | "online" | "pause" | "garage" | "tune" | "help" | "pad" | number | null
  >(returning ? "profiles" : null)
  const link = useRef<Room | null>(null)
  const [session, connect] = useState<{ room: Room; setup: Setup }>()
  const [reloadSeat] = useState(() => takeSeat("sumo"))
  useEffect(() => {
    if (reloadSeat && !home && !soccer) {
      show("online")
      openRoom(false, reloadSeat.code, reloadSeat.token)
    }
  }, [])
  const [code, setCode] = useState("")
  useEffect(() => {
    const join = invitation("Sumo")
    if (join) {
      setCode(join)
      show("online")
    }
  }, [routeHash])
  const [message, notify] = useState("")
  const [waiting, wait] = useState(false)
  const [remoteReady, acknowledge] = useState(false)
  const [ping, report] = useState<number>()
  const room = session?.room
  const match = session?.setup ?? setup
  // Keep the arena still while the separate model viewer previews edits.
  const lastMounted = useRef(match)
  const sceneSetup = modal === "pad" && !room ? lastMounted.current : match
  const practice = match.bot === "Practice"
  const soloPractice=practice&&match.free
  const touchscreen = matchMedia("(pointer: coarse)").matches
  function fromHome(w: typeof inspect, train: boolean) {
    const [player, opponent] = setup.profiles
    setSetup({
      ...setup,
      bot: train ? "Practice" : practice ? (touchscreen ? "Easy" : undefined) : setup.bot,
      profiles: [player.weight === w ? player : preset(w, 0), opponent],
    })
    enter()
  }
  function leaveRoom() {
    link.current?.close()
    link.current = null
    connect(undefined)
    report(undefined)
    wait(false)
    acknowledge(false)
    notify("")
    show(null)
  }
  useEffect(() => {
    const stop = (e:PageTransitionEvent) => {
      if(e.persisted) return
      link.current?.park()
      leaveRoom()
    }
    const visibility = () => link.current?.visibility(document.hidden)
    document.addEventListener("visibilitychange", visibility)
    window.addEventListener("pagehide", stop)
    return () => {
      document.removeEventListener("visibilitychange", visibility)
      window.removeEventListener("pagehide", stop)
      link.current?.close()
    }
  }, [])
  function openRoom(hosting: boolean, autoCode?: string, token?: string) {
    if (link.current) return
    notify("Menghubungkan…")
    const r = new Room(hosting, autoCode ?? (hosting ? newCode() : code), setup, {
      waiting: () => {
        wait(true)
        notify("Menunggu teman bergabung…")
      },
      connected: (s) => {
        show(null)
        connect({ room: r, setup: s })
        window.scrollTo(0, 0)
      },
      ready: () => acknowledge(true),
      ping: report,
      error: (msg) => {
        leaveRoom()
        show("online")
        notify(msg)
      },
    })
    if (token) r.resume(token)
    link.current = r
    void r.open()
  }
  const [backupPage, setBackupPage] = useState<"player" | "garage">("garage")
  const [padEditor, setPadEditor] = useState(0)
  const [draft, edit] = useState<MotorProfile>()
  const [storageError, warn] = useState(false)
  const [pads, setPads] = useState(getPads)
  const [controls, setControls] = useState<Controller[]>(() =>
    [0, 1, 2, 3].map((i) => ({
      kick: read<number>("soccer-kick" + i, 2),
      ...steering(i),
      binding: loadBinding(i, steering(i).mode),
      pad: pads[i]?.index ?? null,
    })),
  )
  const current = useRef(controls)
  useEffect(() => {
    current.current = controls
    controls.forEach(({ arc, pivot, fine, deadzone, mode, invert }, i) =>
      save("control" + i, { arc, pivot, fine, deadzone, mode, invert }),
    )
  }, [controls])
  useEffect(() => {
    const update = () => {
      const next = getPads()
      setPads(next)
      setControls((old) => {
        const free = next.filter((p) => !old.some((c) => c.pad === p.index))
        return old.map((c) =>
          c.keyboardOnly || next.some((p) => p.index === c.pad)
            ? c
            : { ...c, pad: free.shift()?.index ?? null },
        )
      })
    }
    window.addEventListener("gamepadconnected", update)
    window.addEventListener("gamepaddisconnected", update)
    return () => {
      window.removeEventListener("gamepadconnected", update)
      window.removeEventListener("gamepaddisconnected", update)
    }
  }, [])
  useEffect(() => {
    setSim(undefined)
    setError(false)
    publish(initialStatus())
    if (home || soccer) return
    try {
      lastMounted.current = sceneSetup
      engine.current = mount(
        host.current!,
        sceneSetup,
        current,
        touch.current,
        publish,
        setSim,
        () => setError(true),
        room,
      )
      return () => {
        engine.current?.dispose()
        engine.current = null
      }
    } catch {
      setError(true)
    }
  }, [sceneSetup, home, room, soccer])
  useEffect(() => {
    engine.current?.view(top, locked, camera === "free")
  }, [camera, top, locked, sceneSetup, home])
  const names = soccer
    ? ["Pemain 1", "Pemain 2", "Pemain 3", "Pemain 4"]
    : room
      ? room.side===0
        ? ["Kamu · P1", "P2"]
        : ["P1", "Kamu · P2"]
      : ["Pemain 1", practice ? soloPractice?"Tanpa lawan":"Bot diam" : setup.bot ? "Bot" : "Pemain 2"]
  const weight = draft?.weight ?? setup.profiles[soccer ? 0 : padEditor].weight
  const { phase, score, time, winner, reason, rounds } = status
  const playing = phase === "countdown" || phase === "running"
  const result = phase === "round" || phase === "finished"
  const final = score.includes(2)
  const trialKey = "trial:" + [...match.profiles.map(p=>p.weight), match.diameter, match.surface,...(match.startPose??[])].join(":")
  const bestTime = practice && !soloPractice && !playing ? read<number>(trialKey, 0) : 0
  useEffect(() => {
    if (!practice || !result || winner !== 0 || !sim || sim.practiceTime <= 0) return
    if (!Number.isFinite(bestTime) || bestTime <= 0 || sim.practiceTime < bestTime)
      save(trialKey, sim.practiceTime)
  }, [practice, result, winner, sim, trialKey, bestTime])
  const changeProfile = (i: number, p: MotorProfile, shared = false) => {
    const assigned = (slot: number) => {
      const current = setup.profiles[slot]
      if (slot === i) return p
      if (!shared || current.id !== p.id) return current
      return { ...p, shell: current.shell, bladeAngle: current.bladeAngle, thickness:current.thickness, offset:current.offset, visual:current.visual, orientation:current.orientation, clearance:current.clearance, robotName:current.robotName }
    }
    setSetup({
      ...setup,
      profiles: [assigned(0), assigned(1)],
    })
  }
  const close = () => {
    show(null)
    edit(undefined)
    warn(false)
  }
  const update = (i: number, patch: Partial<Controller>) =>
    setControls((old) =>
      old.map((c, j) =>
        j !== i && patch.pad != null && c.pad === patch.pad
          ? { ...c, pad: old[i].pad, keyboardOnly: old[i].keyboardOnly }
          : j === i
            ? {
                ...c,
                ...patch,
                ...("pad" in patch ? { keyboardOnly: patch.pad === null } : {}),
                ...(patch.mode ? { binding: loadBinding(i, patch.mode) } : {}),
              }
            : c,
      ),
    )
  const active = controls[padEditor]
  const kickOptions = buttons.map((_, i) => i).filter(i => !actions(active.mode).some(k => choices(k) === buttons && active.binding[k] === i))
  function changeBinding(binding: Binding) {
    update(padEditor, { binding })
    try {
      localStorage.setItem("sumo-pad-" + padEditor + "-" + active.mode, JSON.stringify(binding))
      warn(false)
    } catch {
      warn(true)
    }
  }
  const motor = setup.profiles[soccer ? 0 : padEditor]
  const garageOptions = [
    defaultProfile(inspect),
    referenceProfile(inspect),
    ...profiles
      .filter((p) => p.weight === inspect)
      .sort((a, b) => Number(b.id === read("favorite", "")) - Number(a.id === read("favorite", ""))),
  ]
  const garage = () => {
    setInspect(setup.profiles[0].weight)
    show("garage")
  }
  const settings = () => {
    setPadEditor(0)
    show("pad")
  }
  const [silent, silence] = useState(muted)
  const fullButton = (
    <>
      <button
        className="audio-toggle"
        aria-label={silent ? "Aktifkan suara" : "Matikan suara"}
        aria-pressed={!silent}
        onClick={() => {
          setMuted(!silent)
          silence(!silent)
        }}
      >
        {silent ? <VolumeX /> : <Volume2 />}
      </button>
      <button
        className="fullscreen"
        aria-label={full ? "Keluar layar penuh" : "Layar penuh"}
        onClick={fullscreen}
      >
        {full ? <Minimize /> : <Maximize />}
      </button>
    </>
  )
  useEffect(() => {
    engine.current?.pause(modal === "pause")
  }, [modal])
  const hideCamera = useCompactHud(playing)
  const [backup, backupSet] = useState(() => {
    const saved=checkpoint<{ setup: Setup; state: ReturnType<Simulation["checkpoint"]> }>("sumo")
    if(Array.isArray(saved?.setup?.profiles)&&saved.setup.profiles.length===2)
      saved.setup.profiles=[withBladeAngle(saved.setup.profiles[0]),withBladeAngle(saved.setup.profiles[1])]
    return saved
  })
  const restore = useRef<typeof backup>(undefined)
  useMatchGuard(playing || !!room, !!room?.host, () => {
    if (playing && !room) show("pause")
  })
  useEffect(() => {
    if (!sim || room || soccer || home) return
    if (restore.current && sim.setup === restore.current.setup) {
      sim.recover(restore.current.state)
      restore.current = undefined
    }
    if (!playing) return
    backupSet(undefined)
    const write = () => {
      if (["running", "countdown"].includes(sim.status.phase))
        checkpoint("sumo", { setup: sim.setup, state: sim.checkpoint() })
      else checkpoint("sumo", null)
    }
    write()
    const timer = setInterval(write, 1000)
    const pause = () => {
      write()
      show("pause")
    }
    window.addEventListener("blur", pause)
    window.addEventListener("pagehide", write)
    return () => {
      clearInterval(timer)
      window.removeEventListener("blur", pause)
      window.removeEventListener("pagehide", write)
      if (!["running", "countdown"].includes(sim.status.phase)) checkpoint("sumo", null)
    }
  }, [sim, playing, room, soccer, home])
  const busy = playing || result || !!room
  function deviceName(i: number) {
    if (i === 1 && setup.bot && !soccer) return "Atur motor"
    const pad = controls[i].pad
    if (pad !== null) return "Stik " + (pad + 1)
    if (soccer) return "Keyboard · " + ["WASD", "↑↓", "IJKL", "TFGH"][i]
    if (touchscreen) return "Layar sentuh"
    return !soccer && (setup.bot || controls[1 - i].pad !== null)
      ? "Keyboard · WASD / ↑↓"
      : i === 0
        ? "Keyboard · WASD"
        : "Keyboard · ↑↓"
  }
  useEffect(() => {
    if (result) document.querySelector<HTMLButtonElement>(".verdict .primary")?.focus()
  }, [result, phase])
  return (
    <>
      <SharedCard key={routeHash} hash={routeHash} />
      <header className="nav" data-expanded={expanded}>
        <h1>
          <img src="./robotsim.svg" alt="" />
          ROBOT<em>SIM</em>
        </h1>
        <button
          className="nav-trigger"
          aria-controls="site-nav"
          aria-expanded={expanded}
          aria-label={expanded ? "Tutup navigasi" : "Buka navigasi"}
          onClick={() => expand(!expanded)}
        >
          {expanded ? <X /> : <Menu />} Menu
        </button>
        <nav id="site-nav" aria-label="Navigasi utama" hidden={!expanded}>
          <button
            aria-current={home ? "page" : undefined}
            onClick={() => {
              location.hash = "beranda"
              window.scrollTo(0, 0)
            }}
          >
            Beranda
          </button>
          <button aria-current={!home && !soccer ? "page" : undefined} onClick={enter}>
            <CircleSlash />
            Sumo
          </button>
          <button aria-current={soccer ? "page" : undefined} onClick={() => (location.hash = "soccer")}>
            Soccer
          </button>
          <button disabled={busy} onClick={() => show("cup")}>
            Piala
          </button>
          {!soccer && (
            <button data-hint="Putar dan periksa robot dari dekat" disabled={playing} onClick={garage}>
              <Box />
              Garasi
            </button>
          )}
          <button data-hint="Atur stik, tombol, dan profil motor" disabled={busy} onClick={settings}>
            <Gamepad2 />
            <span>Kendali</span>{" "}
            {pads.length > 0 && (
              <span aria-hidden="true" className="pad-count">
                {pads.length}
              </span>
            )}
          </button>
          <button onClick={() => show("player")}>Profil</button>
        </nav>
        <button disabled={playing} onClick={() => show("help")}>
          <BookOpen />
          Panduan
        </button>
      </header>
      {soccer ? (
        <Suspense fallback={<p role="status">Menyiapkan lapangan…</p>}>
          <Soccer controls={controls} fullButton={fullButton} help={() => show("help")} />
        </Suspense>
      ) : home ? (
        <Dashboard
          resume={
            validLast
              ? () => {
                  setSetup(lastSetup!)
                  enter()
                }
              : undefined
          }
          selected={setup.profiles[0].weight}
          enter={(w) => fromHome(w, false)}
          practice={(w) => fromHome(w, true)}
          garage={(w) => {
            setInspect(w)
            show("garage")
          }}
          help={() => show("help")}
        />
      ) : (
        <main className={busy ? "in-match" : "preparation"}>
          {backup &&
            !busy &&
            sim &&
            Array.isArray(backup.setup?.profiles) &&
            backup.setup.profiles.length === 2 &&
            backup.setup.profiles.every(validMotor) &&
            diameters.includes(backup.setup.diameter) &&
            Object.hasOwn(surfaces, backup.setup.surface) && (
              <Restore
                resume={() => {
                  restore.current = backup
                  setSetup(backup.setup)
                  backupSet(undefined)
                }}
                cancel={() => {
                  checkpoint("sumo", null)
                  backupSet(undefined)
                }}
              />
            )}
          <section className="stage">
            <div ref={host} className="canvas" data-view={camera} />
            {!sim && !error && (
              <span className="rs-loading" role="status">
                Menyiapkan arena…
              </span>
            )}
            <div className="stage-actions">
              {room && (
                <>
                  <span
                    className="latency"
                    data-link={room.stats.read().level}
                    title={room.stats.read().detail}
                    data-high={ping !== undefined && ping >= 120}
                  >
                    {ping === undefined ? "Online" : ping < 0 ? "Menyambung…" : ping + " ms"}
                  </span>
                  <button
                    aria-label="Keluar room"
                    data-hint="Keluar room"
                    onClick={() => {
                      if (
                        !playing ||
                        confirm(room?.host ? "Tutup room untuk semua pemain?" : "Keluar dari duel?")
                      )
                        leaveRoom()
                    }}
                  >
                    <X />
                  </button>
                </>
              )}
              {practice && playing && (
                <button
                  aria-label="Ulangi latihan"
                  data-hint="Kembali ke posisi awal"
                  onClick={() => {
                    sim?.reset()
                    sim?.start(true)
                  }}
                >
                  <RotateCcw />
                </button>
              )}
              {playing && !room && (
                <button
                  className="pause"
                  data-options={
                    !controls.some(
                      (c, i) =>
                        c.pad !== null &&
                        !(setup.bot && i === 1) &&
                        actions(c.mode).some((action) => c.binding[action] === 9),
                    )
                  }
                  aria-label="Jeda"
                  data-hint="Jeda pertandingan · Options"
                  onClick={() => show("pause")}
                >
                  <Pause />
                </button>
              )}
              {fullButton}
            </div>
            {fullError && modal !== "pause" && (
              <span className="full-error" role="status">
                Layar penuh tidak tersedia. Coba klik langsung di browser.
              </span>
            )}
            <div className="hud">
              <small>{playing ? "Tanding" : result ? "Hasil tanding" : "Persiapan tanding"}</small>
              <h2>
                {practice ? "Latihan" : "Duel"}
                <br />
                {practice ? "bebas" : setup.bot ? "bot" : "lokal"}
              </h2>
              {practice ? (
                <div className="practice-goal">
                  <Target /> {soloPractice?"Tanpa lawan":"Bot diam · Target 5 dtk"}
                  {Number.isFinite(bestTime) && bestTime > 0 && <span>Terbaik {bestTime.toFixed(2)} dtk</span>}
                  {playing && <span className="practice-drive" />}
                </div>
              ) : (
                <div className="score">
                  {names.map((name, i) => (
                    <div className={"team p" + i} key={i}>
                      <strong>{name}</strong>
                      <b>{score[i]}</b>
                    </div>
                  ))}
                  <div className="clock">
                    <small>RONDE {rounds + (result ? 0 : 1)}</small>
                    <b>{time === 60 ? "01:00" : "00:" + String(time).padStart(2, "0")}</b>
                  </div>
                </div>
              )}
            </div>
            {!busy && pads.length > 0 && (
              <div className="pad-guide">
                <Gamepad2 />
                D-pad Pilih <span>✕ Konfirmasi</span>
                <span>○ Kembali</span>
                <span>Options Mulai</span>
              </div>
            )}
            {hideCamera && <ShowCamera />}
            <div className="tools" data-compact={hideCamera}>
              <button
                data-hint="Seret untuk memutar · Gulir untuk zoom"
                onClick={() => setCamera("orbit")}
                aria-pressed={camera === "orbit"}
              >
                <Box />
                Orbit
              </button>
              <button
                data-hint={
                  touchscreen
                    ? "Seret untuk melihat · Dua jari untuk geser dan zoom"
                    : "Seret untuk melihat · IJKL bergerak · U/O turun dan naik"
                }
                onClick={() => setCamera("free")}
                aria-pressed={camera === "free"}
              >
                Free Roam
              </button>
              <button
                data-hint="Lihat ring tegak lurus dari atas"
                onClick={() => setCamera("top")}
                aria-pressed={top}
              >
                <Scan />
                Atas
              </button>
              <button
                disabled={locked || top}
                aria-label="Perkecil"
                onClick={() => engine.current?.adjust(1.15, 0)}
              >
                <Minus />
              </button>
              <button
                disabled={locked || top}
                aria-label="Perbesar"
                onClick={() => engine.current?.adjust(1 / 1.15, 0)}
              >
                <Plus />
              </button>
              <button
                disabled={locked || top}
                aria-label="Putar kamera"
                onClick={() => engine.current?.adjust(1, Math.PI / 8)}
              >
                <RotateCw />
              </button>
              <button
                aria-label={locked ? "Buka kamera" : "Kunci kamera"}

                disabled={top}
                aria-pressed={locked}
                onClick={() => setLock(!locked)}
              >
                {locked ? <Lock /> : <LockOpen />}
              </button>
              <button
                aria-label="Atur ulang kamera"

                onClick={() => {
                  if (top) setCamera("orbit")
                  engine.current?.home()
                }}
              >
                <RotateCcw />
              </button>
            </div>
            {playing && (
              <div className={"touch-controls " + (setup.bot || room ? "solo" : "duo")}>
                {match.profiles.map((profile, i) =>
                  i === 1 && (setup.bot || room) ? null : (
                    <TouchPad
                      key={i}
                      player={i}
                      team={room?.side??i}
                      deadzone={controls[i].deadzone}
                      output={touch.current}
                      power={(room ? match.profiles[room.side] : profile).power / 100}
                      slow={controls[i].binding.percent / 100}
                    />
                  ),
                )}
              </div>
            )}
            {error && <GraphicsError />}
            {phase === "countdown" && (
              <div className="count" role="status" aria-live="polite">
                <div>
                  <small>
                    {practice
                      ? soloPractice?"Latihan bebas":"Latihan bot diam"
                      : room
                        ? "Duel online"
                        : match.bot
                          ? "Lawan bot · " + match.bot
                          : "Duel lokal"}
                  </small>
                  <strong>Siap di arena</strong>
                  <span>
                    Ø {match.diameter} cm · {surfaces[match.surface].label}
                  </span>
                </div>
                <b key={status.countdown}>{status.countdown}</b>
              </div>
            )}
            {room && ping === -1 && playing && (
              <div className="overlay verdict">
                <h2>Menunggu sambungan</h2>
                <p>Permainan dijeda hingga 60 detik.</p>
              </div>
            )}
            {room && phase === "ready" && !error && (
              <div className="overlay verdict">
                <small>DUEL ONLINE · {room.side===0 ? "KAMU P1" : "KAMU P2"}</small>
                <h2>
                  {match.profiles[0].weight} vs {match.profiles[1].weight}
                </h2>
                <p>
                  Ø {match.diameter} cm · {surfaces[match.surface].label}
                </p>
                <small data-link={room.stats.read().level}>{room.stats.read().detail}</small>
                {room.host ? (
                  <button className="primary" disabled={!sim || !remoteReady} onClick={() => sim?.start()}>
                    {remoteReady ? "Mulai duel" : "Menunggu lawan…"}
                  </button>
                ) : (
                  <p>Menunggu host memulai duel…</p>
                )}
              </div>
            )}
            {result && (
              <div className="overlay verdict" role="status">
                <small>{practice ? "LATIHAN" : final ? "HASIL PERTANDINGAN" : "HASIL RONDE " + rounds}</small>
                <h2 className={"p" + winner}>
                  {practice ? (
                    winner === 0 ? (
                      "Bot keluar ring"
                    ) : winner === 1 ? (
                      "Kamu keluar ring"
                    ) : (
                      "Keduanya keluar"
                    )
                  ) : winner !== null ? (
                    <>
                      <Trophy /> {names[winner]} menang
                    </>
                  ) : (
                    "Seri"
                  )}
                </h2>
                {practice && sim && !soloPractice && <p>
                  {winner===0?(sim.practiceTime<=5?"Target tercapai":"Coba lagi di bawah 5 detik"):"Jaga jarak dari tepi dan luruskan blade sebelum boost."}
                  {sim.practiceTime>0&&<> · {sim.practiceTime.toFixed(2)} dtk dari input pertama · kontak {sim.contactTime.toFixed(2)} dtk</>}
                </p>}
                {sim&&!soloPractice&&<Comparison sim={sim}/>}
                {!practice && (
                  <p>
                    {reason} · {score.join(" – ")}
                  </p>
                )}
                {room && !room.host ? (
                  <p>Menunggu host…</p>
                ) : (
                  <button
                    className="primary"
                    disabled={final && phase === "round"}
                    onClick={() => sim?.start(practice)}
                  >
                    {practice ? "Ulangi latihan" : final ? "Main lagi" : "Mulai ronde selanjutnya"}{" "}
                    <ArrowRight />
                  </button>
                )}
                {engine.current && <Replay game="Sumo" record={engine.current.record} />}
                <button onClick={() => (room ? leaveRoom() : sim?.reset())}>
                  {room ? "Tinggalkan duel" : "Kembali ke persiapan"}
                </button>
              </div>
            )}
          </section>
          {!busy && (
            <aside>
              <div className="rs-jump">
                {["Mode main", "Kelas robot", "Arena"].map((label, i) => (
                  <button
                    key={label}
                    onClick={(e) => {
                      const options = e.currentTarget.parentElement!.nextElementSibling!
                      options.children[i].scrollIntoView({ block: "start" })
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="rs-options">
                <fieldset>
                  <legend>Mode main</legend>
                  {setup.bot && !practice && (
                    <select
                      className="level"
                      aria-label="Tingkat bot"
                      value={setup.bot}
                      onChange={(e) => setSetup({ ...setup, bot: e.target.value as Setup["bot"] })}
                    >
                      {levels.map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </select>
                  )}
                  <div className="mode-grid">
                    <button
                      aria-label="Latihan bot diam"
                      data-hint="Latihan bebas dengan bot diam"
                      aria-pressed={practice}
                      onClick={() => setSetup({ ...setup, bot: "Practice" })}
                    >
                      <Target />
                      Latihan
                    </button>
                    <button
                      aria-label="Lawan bot"
                      data-hint="Pilih tingkat Easy, Medium atau Hard"
                      aria-pressed={!!setup.bot && !practice}
                      onClick={() => {
                        if (!setup.bot || practice) setSetup({ ...setup, bot: "Easy" })
                      }}
                    >
                      <Bot />
                      Lawan bot
                    </button>
                    <button
                      data-hint="Dua pemain di satu perangkat"
                      aria-pressed={!setup.bot}
                      onClick={() => setSetup({ ...setup, bot: undefined })}
                    >
                      <Users />
                      Berdua
                    </button>
                    <button
                      aria-label="Duel online"
                      data-hint="Buat ruang atau masukkan kode teman"
                      disabled={!sim || error}
                      onClick={() => show("online")}
                    >
                      <Globe />
                      Online
                    </button>
                  </div>
                  {practice&&<label className="bot-strategy">Latihan
                    <select value={soloPractice?"free":"target"} onChange={e=>setSetup({...setup,free:e.target.value==="free"})}>
                      <option value="target">Dorong bot diam</option><option value="free">Tanpa lawan</option>
                    </select>
                  </label>}
                  {setup.bot && !practice && (
                    <label className="bot-strategy">
                      Gaya bot
                      <select
                        value={setup.strategy ?? "Adaptif"}
                        onChange={(e) =>
                          setSetup({ ...setup, strategy: e.target.value as Setup["strategy"] })
                        }
                      >
                        {["Adaptif", "Agresif", "Bertahan", "Serang sisi", "Balas serang"].map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </fieldset>
                <fieldset disabled={busy}>
                  <legend>Kelas robot</legend>
                  <button className="model" onClick={garage}>
                    Lihat 3D <Box />
                  </button>
                  <div className="match-picks">
                    {setup.profiles.map((p, i) => (
                      <div key={i}>
                        <label>
                          <img
                            src={
                              "./robot-" +
                              (p.shell && p.shell !== "baja" ? p.shell : classes.indexOf(p.weight)) +
                              ".png"
                            }
                            alt=""
                          />
                          <span title={modelName(p)}>{names[i]}</span>
                          <select
                            aria-label={"Kelas " + names[i]}
                            value={p.weight}
                            onChange={(e) => changeProfile(i, preset(e.target.value as typeof weight, i))}
                          >
                            {classes.map((w) => (
                              <option key={w}>{w}</option>
                            ))}
                          </select>
                        </label>
                        <button
                          onClick={() => {
                            setPadEditor(i)
                            show("pad")
                          }}
                        >
                          <Settings2 />
                          {deviceName(i)}
                        </button>
                      </div>
                    ))}
                  </div>
                </fieldset>
                <fieldset disabled={busy}>
                  <legend>Arena</legend>
                  <label className="preset">
                    <CircleSlash />
                    <ChevronDown />
                    <select
                      aria-label="Preset arena"
                      value={
                        classes.find(
                          (w) => robots[w].diameter === setup.diameter && robots[w].surface === setup.surface,
                        ) ?? ""
                      }
                      onChange={(e) => {
                        const arena = robots[e.target.value as typeof weight]
                        setSetup({ ...setup, diameter: arena.diameter, surface: arena.surface })
                      }}
                    >
                      <option disabled value="">
                        Kombinasi khusus
                      </option>
                      <option value="500 g">Ring Karsa</option>
                      <option value="1 kg">Ring Loka</option>
                      <option value="3 kg">Ring Nusa</option>
                    </select>
                  </label>
                  <div className="row">
                    <label>
                      Ø
                      <select
                        aria-label="Diameter"
                        value={setup.diameter}
                        onChange={(e) =>
                          setSetup({ ...setup, diameter: Number(e.target.value) as Setup["diameter"] })
                        }
                      >
                        {diameters.map((d) => (
                          <option key={d} value={d}>
                            {d} cm
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <select
                        aria-label="Permukaan"
                        value={setup.surface}
                        onChange={(e) => setSetup({ ...setup, surface: e.target.value as Surface })}
                      >
                        {Object.entries(surfaces).map(([id, s]) => (
                          <option key={id} value={id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </fieldset>
              </div>
              <div className="launch">
                <button
                  className="primary"
                  data-hint={
                    practice ? soloPractice?"Latihan tanpa lawan":"Dorong bot keluar ring" : "60 detik per ronde · Raih 2 poin untuk menang"
                  }
                  disabled={!sim || error}
                  onClick={() => {
                    save("recent", setup)
                    setLastSetup(setup)
                    window.scrollTo(0, 0)
                    sim?.start()
                  }}
                >
                  {!sim ? "Memuat arena" : practice ? "Mulai latihan" : "Mulai tanding"}
                  <ArrowRight />
                </button>
                <p aria-live="polite">
                  {practice
                    ? soloPractice?"Uji kendali tanpa lawan dan tanpa batas waktu.":"Dorong bot dalam 5 detik dari input pertama. Tanpa batas waktu."
                    : setup.bot
                      ? "Lawan bot " + setup.bot + ". Raih 2 poin untuk menang."
                      : "Main berdua di satu perangkat. Raih 2 poin."}
                </p>
              </div>
            </aside>
          )}
        </main>
      )}
      {modal === "online" && (
        <Modal title="Duel online" close={leaveRoom}>
          <p>
            Gunakan robot dan kendali P1 di perangkatmu. Host memilih arena. Bagikan kode hanya kepada teman
            yang kamu percaya.
          </p>
          <h3>
            {setup.profiles[0].weight} · {setup.profiles[0].name} · {setup.profiles[0].rpm} rpm
          </h3>
          {waiting && (
            <div className="room-code">
              <strong>{link.current?.code}</strong>
              <Invite game="Sumo" code={link.current!.code} />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link.current!.code)
                    notify("Kode disalin. Menunggu teman…")
                  } catch {
                    notify("Pilih dan salin kode di atas.")
                  }
                }}
              >
                Salin kode
              </button>
            </div>
          )}
          {waiting && <Lobby game="Sumo" code={link.current?.code} />}
          {message && <p role="status">{message}</p>}
          {!link.current ? (
            <>
              <button className="primary" onClick={() => openRoom(true)}>
                Buat room
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (code.length === 9) openRoom(false)
                }}
              >
                <label>
                  Kode room
                  <input
                    autoComplete="off"
                    placeholder="9 karakter"
                    value={code}
                    onChange={(e) =>
                      setCode(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-HJ-NP-Z2-9]/g, "")
                          .slice(0, 9),
                      )
                    }
                  />
                </label>
                <button className="primary" disabled={code.length !== 9}>
                  Gabung
                </button>
                <Watch code={code} game="Sumo" />
              </form>
              <Quick pool={"sumo-" + setup.profiles[0].weight.replace(" ", "")} join={openRoom} />
              <Lobby game="Sumo" pick={setCode} />
            </>
          ) : (
            <button onClick={leaveRoom}>Batalkan</button>
          )}
          <p>
            WebRTC mengutamakan koneksi langsung. Alamat IP bisa terlihat oleh lawan. Biarkan tab aktif selama
            duel.
          </p>
        </Modal>
      )}
      {modal === "pause" && (
        <Modal title={practice ? "Latihan dijeda" : "Pertandingan dijeda"} close={close}>
          {sim&&!soloPractice&&<Comparison sim={sim}/>}
          <div className="row">
            <button className="primary resume" onClick={close}>
              <Play />
              Lanjutkan
            </button>
            <button
              onClick={() => {
                sim?.reset()
                close()
              }}
            >
              <RotateCcw />
              {practice ? "Akhiri latihan" : "Batalkan laga"}
            </button>
          </div>
          <button className="full-row" onClick={fullscreen}>
            {full ? <Minimize /> : <Maximize />}
            {full ? "Keluar layar penuh" : "Layar penuh"}
          </button>
          {fullError && <p role="status">Layar penuh tidak tersedia. Coba klik langsung di browser.</p>}
        </Modal>
      )}
      {modal === "pad" && (
        <Modal title={soccer ? "Kendali Soccer" : "Kendali & motor"} close={close}>
          <p role="status">
            {controls.slice(0, names.length)
              .map(
                (c, i) =>
                  names[i] +
                  " · " +
                  (i === 1 && setup.bot && !soccer
                    ? "Otomatis"
                    : c.pad === null
                      ? "Keyboard"
                      : "Stik " + (c.pad + 1)),
              )
              .join("　/　")}
          </p>
          <div className="tabs">
            {names.map((_, i) => (
              <button key={i} aria-pressed={padEditor === i} onClick={() => setPadEditor(i)}>
                {soccer ? "P" + (i + 1) : names[i]}
              </button>
            ))}
          </div>
          <Settings control={active} change={(patch) => update(padEditor, patch)} />
          {soccer ? (
            <label>Tendang · {["WASD + Spasi", "Panah + Enter", "IJKL + U", "TFGH + R"][padEditor]}
              <select aria-label="Tombol tendang" value={soccerKick(active)}
                onChange={e => {
                  update(padEditor, {kick: +e.target.value})
                  save("soccer-kick" + padEditor, +e.target.value)
                }}>
                {kickOptions.map(j => <option key={j} value={j}>{buttons[j]}</option>)}
              </select>
              <small>Online memakai pengaturan P1 di perangkat ini. Tombol yang sudah dipakai akan dilewati.</small>
            </label>
          ) : (
            <>
              <h3>Motor & blade · {weight}</h3>
              <div className="motor">
                <select
                  aria-label={"Profil motor " + names[padEditor]}
                  value={motor.id}
                  onChange={(e) =>
                    changeProfile(
                      padEditor,
                      e.target.value === "reference"
                        ? { ...referenceProfile(weight), shell: motor.shell }
                        : (profiles.find((m) => m.id === e.target.value) ?? preset(weight, padEditor)),
                    )
                  }
                >
                  <option value="default">Torsi tinggi · {defaultProfile(weight).torque} kgf·cm</option>
                  <option value="reference">Acuan · {robots[weight].torque} kgf·cm</option>
                  {profiles
                    .filter((m) => m.weight === weight)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
                <button
                  aria-label={"Atur motor " + names[padEditor]}
                  title="Atur motor"
                  onClick={() => {
                    show(padEditor)
                    edit(motor)
                  }}
                >
                  <Settings2 />
                </button>
              </div>

              <BladeControl
                profile={motor}
                player={padEditor}
                name={names[padEditor]}
                change={(p) => changeProfile(padEditor, p)}
              />
              <details className="blade-settings">
                <summary>Posisi awal lokal · {names[padEditor]}</summary>
                {[padEditor,padEditor+2].map(i=><label key={i}>
                  {i<2?"Geser melintang":"Rotasi"} · {setup.startPose?.[i]??0}{i<2?"% radius":"°"}
                  <input type="range" min="-30" max="30" value={setup.startPose?.[i]??0} onChange={e=>{
                    const startPose:NonNullable<Setup["startPose"]>=[...(setup.startPose??[0,0,0,0])]
                    startPose[i]=e.target.valueAsNumber
                    setSetup({...setup,startPose:startPose.some(Boolean)?startPose:undefined})
                  }}/>
                </label>)}
                <button type="button" onClick={()=>setSetup({...setup,startPose:undefined})}>Reset kedua posisi</button>
              </details>
              <p>Berlaku untuk {names[padEditor]}. Pilih Atur motor untuk menyimpan setelan robot ke profil.</p>
            </>
          )}
          {!soccer && setup.bot && padEditor === 1 ? (
            <button className="primary" onClick={close}>
              Selesai
            </button>
          ) : (
            <>
              <p>
                {active.pad === null
                  ? touchscreen
                    ? "Geser stik layar untuk bergerak. Putar HP ke posisi horizontal untuk memakai dua stik."
                    : deviceName(padEditor) + " · " + ["Shift kiri","Shift kanan","O","Y"][padEditor] + " untuk boost"
                  : "Stik aktif. Keyboard tersedia untuk pemain lain."}
              </p>
              <label>
                Perangkat
                <select
                  aria-label="Perangkat"
                  value={active.pad ?? ""}
                  onChange={(e) => update(padEditor, { pad: e.target.value === "" ? null : +e.target.value })}
                >
                  <option value="">Keyboard</option>
                  {pads.map((p) => (
                    <option key={p.index} value={p.index}>
                      Stik {p.index + 1} · {p.id}{" "}
                      {controls.some((c,j) => j !== padEditor && c.pad === p.index) ? "(pindahkan)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              {!pads.length && <p>Hubungkan stik, lalu tekan salah satu tombolnya.</p>}
              <label>
                Mode stik
                <select
                  value={active.mode}
                  onChange={(e) => update(padEditor, { mode: e.target.value as Controller["mode"] })}
                >
                  {modes.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              {(active.mode === "Custom" || active.mode === "Analog") && (
                <div className="custom">
                  <label>
                    Zona mati {Math.round(active.deadzone * 100)}%
                    <input
                      type="range"
                      min=".02"
                      max=".5"
                      step=".01"
                      value={active.deadzone}
                      onChange={(e) => update(padEditor, { deadzone: +e.target.value })}
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={active.invert}
                      onChange={(e) => update(padEditor, { invert: e.target.checked })}
                    />{" "}
                    Balik gas
                  </label>
                </div>
              )}
              <div className="fields">
                {actions(active.mode).map((k) => (
                  <label key={k}>
                    {labels[k]}
                    <select
                      value={active.binding[k]}
                      onChange={(e) => changeBinding(bind(active.mode, active.binding, k, +e.target.value))}
                    >
                      {choices(k).map((name, j) => (
                        <option key={j} value={j}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label>
                Daya pelan · {active.binding.percent}% dari daya normal
                <input
                  type="range"
                  min="5"
                  max="90"
                  step="5"
                  value={active.binding.percent}
                  onChange={(e) => changeBinding({ ...active.binding, percent: +e.target.value })}
                />
              </label>
              <p>
                Tahan {buttons[active.binding.slow]} untuk bergerak pelan, termasuk saat berbelok. Lepas untuk
                kembali normal. Tombol yang sama akan bertukar fungsi.
              </p>
              {storageError && <p>Setelan hanya berlaku sampai halaman dimuat ulang.</p>}
              <div className="row">
                <button onClick={() => {
                  changeBinding(forMode(active.mode))
                  if (soccer) {
                    update(padEditor, {kick:2})
                    save("soccer-kick" + padEditor, 2)
                  }
                }}>Pulihkan bawaan</button>
                <button className="primary" onClick={close}>
                  Selesai
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
      {modal === "cup" && (
        <Modal title="Piala RobotSim" close={close}>
          <Cup onOpen={close} />
        </Modal>
      )}
      {modal === "player" && (
        <Modal title="Profil pemain" close={close}>
          <Player
            backup={() => {
              setBackupPage("player")
              show("profiles")
            }}
          />
        </Modal>
      )}
      {modal === "profiles" && (
        <Modal title="Cadangan profil" close={() => show(backupPage)}>
          <Profiles
            profiles={profiles}
            update={(next) => {
              setProfiles(next)
              const missing = (p: MotorProfile) =>
                profiles.some((x) => x.id === p.id) && !next.some((x) => x.id === p.id)
              if (missing(preview)) setPreview(defaultProfile(inspect))
              const keep = (p: MotorProfile) => (missing(p) ? defaultProfile(p.weight) : p)
              if (setup.profiles.some(missing))
                setSetup({ ...setup, profiles: [keep(setup.profiles[0]), keep(setup.profiles[1])] })
            }}
          />
        </Modal>
      )}
      {modal === "garage" && (
        <Modal title={modelName(preview) + " · " + inspect} close={close}>
          <div className="tabs">
            {classes.map((c) => (
              <button key={c} aria-pressed={inspect === c} onClick={() => setInspect(c)}>
                {c}
              </button>
            ))}
          </div>
          <ShellPicker profile={preview} change={setPreview} />
          <Garage profile={preview} />
          <section className="garage-motor">
            <Engineering key={JSON.stringify(preview)} p={preview} />
            <Bench key={preview.id + preview.weight} p={preview} options={garageOptions} />
            <h3>Profil motor · Blade {preview.bladeAngle}°</h3>
            <div className="motor">
              <select
                aria-label="Profil motor garasi"
                value={preview.id}
                onChange={(e) => setPreview(garageOptions[e.target.selectedIndex])}
              >
                {garageOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.torque} kgf·cm
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  edit(preview)
                  show("tune")
                }}
              >
                <Settings2 /> Atur motor
              </button>
            </div>
            <p>Profil tersimpan di browser ini. Pilih pemain untuk memakai robot dan profilnya.</p>
            <div className="row">
              {names.map((name, i) => {
                const p = setup.profiles[i]
                const selected =
                  p.weight === inspect &&
                  p.id === preview.id &&
                  p.bladeAngle === preview.bladeAngle &&
                  modelName(p) === modelName(preview)
                return (
                  <button key={name} onClick={() => changeProfile(i, preview)} aria-pressed={selected}>
                    {selected ? "Aktif · " : "Pakai · "}
                    {name}
                  </button>
                )
              })}
            </div>
            <button
              className="backup-link"
              onClick={() => {
                setBackupPage("garage")
                show("profiles")
              }}
            >
              Cadangan profil <ArrowRight />
            </button>
          </section>
        </Modal>
      )}
      {modal === "help" && soccer && (
        <Modal title="Panduan Soccer" close={close}>
          <Guide soccer />
          <h3>Arena Lintas · 1 vs 1 dan 2 vs 2</h3>
          <p>
            Biru (P1 dan P3) menyerang ke kanan dan ungu (P2 dan P4) ke kiri pada kamera Atas. Robot mulai
            membelakangi bola. Putar dulu, lalu kejar bola. Untuk main online, buat room dan bagikan kodenya.
            Pilih slot, lalu tekan Siap. Host bisa memulai setelah semua tamu siap. Slot kosong diisi bot.
            Pindah tab menjeda pertandingan hingga 60 detik. Kembali ke tab yang sama untuk melanjutkan.
          </p>
          <h3>Kendali</h3>
          <p>
            Online memakai WASD dan Spasi atau kontrol sentuh. Lokal memakai WASD dan Spasi untuk P1, panah
            dan Enter untuk P2, IJKL dan U untuk P3, TFGH dan R untuk P4. Layar sentuh lokal mendukung dua
            pemain. Buka Kendali untuk memetakan stik P1–P4. Online memakai setelan P1 di perangkat masing-masing.
            Secara default, analog kiri untuk gas, analog kanan untuk belok, kotak untuk menendang,
            L1 untuk pelan dan R1 untuk boost. Di HP gunakan tombol Tendang.
          </p>
          <p>
            Dekati bola dari belakang dan arahkan bagian depan robot ke gawang. Hanya bola yang sepenuhnya
            melewati garis di antara tiang yang menghasilkan gol.
          </p>
          <p>
            Setelah gol, robot kembali ke pojok. Jika kedua tim menahan bola lebih dari 5 detik atau bola
            macet di dinding selama 6 detik, permainan dimulai lagi dari zona putih. Skor tertinggi setelah 3
            menit menang.
          </p>
        </Modal>
      )}
      {modal === "help" && !soccer && (
        <Modal title="Panduan tanding" close={close}>
          <Guide launch={!busy?()=>{close();fromHome(setup.profiles[0].weight,true)}:undefined}/>
          <h3>Pertama kali main?</h3>
          <p>
            Pilih Latihan, lalu Mulai latihan. Kamu mengendalikan P1. Dekati bot diam dari depan dan dorong
            sampai keluar ring. Tekan Ulangi latihan untuk mengembalikan kedua robot ke posisi awal. Latihan
            tidak dibatasi waktu. Target 5 detik dihitung sejak input pertama dan tidak memengaruhi skor.
          </p>
          <h3>Pertandingan</h3>
          <p>
            Dorong lawan hingga menyentuh lantai di luar arena. Satu ronde berlangsung 60 detik. Raih dua poin
            untuk menang.
          </p>
          <h3>Lawan bot</h3>
          <p>
            Easy menunggu dan memberi jeda tanpa boost. Medium sesekali menyerang dari samping. Hard
            mengantisipasi gerak, mengecoh, dan menjaga jarak dari tepi.
          </p>
          <h3>Kamera</h3>
          <p>
            Orbit memutar pandangan mengelilingi ring. Di Free Roam, seret untuk melihat sekeliling, gulir
            untuk maju atau mundur, dan seret dengan klik kanan untuk bergeser. I/K untuk maju atau mundur,
            J/L untuk kiri atau kanan, U/O untuk turun atau naik. Di HP, geser dua jari untuk berpindah dan
            cubit untuk mengatur jarak. Pilih Atas untuk melihat seluruh ring.
          </p>
          <h3>Menu dengan stik</h3>
          <p>
            Gerakkan stik kiri atau D-pad. L1 dan R1 berpindah berurutan. Tekan silang untuk memilih, lalu
            arah untuk mengubah nilai dan silang untuk selesai. Lingkaran untuk kembali. Options memulai,
            menjeda atau melanjutkan laga.
          </p>
          <p>
            Tekan tombol pada masing-masing stik untuk menghubungkan. Di duel lokal, dua stik otomatis mengisi
            slot pemain yang tersedia. Periksa pembagian di Kendali.
          </p>
          <h3>Layar sentuh</h3>
          <p>
            Di HP horizontal, stik kiri mengatur gas dan stik kanan mengatur belokan. Tahan L1 untuk pelan
            atau R1 untuk boost. Di posisi tegak, satu stik mengatur kedua arah.
          </p>
          <h3>Keyboard</h3>
          <p>
            W/S atau ↑/↓ untuk maju dan mundur. A/D atau ←/→ untuk berputar. Tahan Shift kiri (P1) atau kanan
            (P2) untuk daya penuh.
          </p>
          <h3>Stik PS4 / PS3 · Setelan awal</h3>
          <p>
            Setelan awal memakai L1 untuk pelan dan R1 untuk boost. Ubah tombol di menu Kendali. Stik PS3
            mungkin perlu driver. Jika satu pemain memakai stik, pemain keyboard bisa memakai WASD atau tombol
            panah.
          </p>
          {modes.map((m) => (
            <p key={m}>
              <strong>{m}</strong> — {modesHelp[m]}
            </p>
          ))}
          <h3>Kamera</h3>
          <p>
            Seret arena 3D untuk memutar dan gulir untuk zoom. Kunci sudut dengan ikon gembok atau pilih Atas
            untuk tampilan tetap.
          </p>
        </Modal>
      )}
      {(typeof modal === "number" || modal === "tune") && draft && (
        <Modal
          title={"Motor & blade · " + (modal === "tune" ? weight : names[modal])}
          close={() => {
            close()
            if (modal === "tune") show("garage")
          }}
        >
          <ShellPicker profile={draft} change={edit} />
          <Preview profile={draft} />
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const p = { ...draft, name: String(data.get("name")).trim() }
              for (const { key } of profileFields) p[key] = Number(data.get(key))
              if (
                p.id === "default" ||
                p.id === "reference" ||
                (e.nativeEvent as SubmitEvent).submitter?.id === "copy"
              )
                p.id = crypto.randomUUID()
              const saved = [...profiles.filter((m) => m.id !== p.id), p]
              try {
                localStorage.setItem("sumo-sim-motors", JSON.stringify(saved))
              } catch {
                warn(true)
                return
              }
              setProfiles(saved)
              close()
              if (modal === "tune") {
                setPreview(p)
                show("garage")
                const player = setup.profiles.findIndex((m) => m.id === p.id)
                if (player >= 0) changeProfile(player, p, true)
              } else changeProfile(modal, p, true)
            }}
          >
            <p>
              {modelName(draft)} {weight} ·{" "}
              <span>Parameter simulasi · {weight === "3 kg" ? "motor estimasi" : "profil acuan"}</span>
            </p>
            <label>
              Nama profil
              <input
                name="name"
                required
                pattern=".*\S.*"
                maxLength={32}
                defaultValue={
                  draft.id === "default" || draft.id === "reference" ? "Motor " + weight : draft.name
                }
              />
            </label>
            <div className="fields">
              {(["paint", "tireColor","rimColor"] as const).map((k) => (
                <label key={k}>
                  {k === "paint" ? "Cat bodi / cover" : k==="rimColor"?"Warna velg":"Warna ban"}
                  <input
                    type="color"
                    value={draft[k] ?? (k === "paint" ? "#222435" : "#14151a")}
                    onChange={(e) => edit({ ...draft, [k]: e.target.value })}
                  />
                </label>
              ))}
              {profileFields.map((f) => (
                <label key={f.key}>
                  {f.label} ({f.unit})
                  <input
                    name={f.key}
                    type="number"
                    required
                    min={f.min}
                    max={f.key === "wheel" && weight === "500 g" ? 42 : f.max}
                    step={f.step}
                    defaultValue={draft[f.key]}
                    onChange={(e) => {
                      if (e.target.validity.valid) edit({ ...draft, [f.key]: +e.target.value })
                    }}
                  />
                </label>
              ))}
            </div>
            <p>
              Motor braking 0% memakai coast. Stall current dan voltage sag adalah parameter estimasi.
              Sesuaikan dengan pengukuran motor. Sudut blade diukur dari lantai arena ke pelat depan. RPM dan
              torsi mengacu pada keluaran gearbox. Perubahan berlaku untuk semua pemain yang memakai profil
              ini.
            </p>
            {storageError && <p>Browser gagal menyimpan profil. Periksa penyimpanan lokal.</p>}
            <div className="row">
              <button className="primary">Simpan profil</button>
              {draft.id !== "default" && draft.id !== "reference" && (
                <button id="copy">Simpan salinan</button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
initDiagnostics()
createRoot(document.getElementById("root")!).render(<Invitations><App /></Invitations>)

function Comparison({sim}:{sim:import("./simulation").Simulation}){
  if(!sim.contacts.length)return null
  return <details className="contact-log" open={sim.setup.bot==="Practice"}>
    <summary>Analisis kontak · {sim.contacts.length} terakhir</summary>
    {sim.setup.profiles.map((p,i)=><div key={i}>P{i+1} · {p.bladeAngle}° · {p.thickness} mm · offset {p.offset} mm</div>)}
    <div>Puncak masuk / angkat lawan (mm), terbaru di atas</div>
    {[...sim.contacts].reverse().map(({depth,lift,travel},i)=>{
      const [a,b]=depth.map((d,k)=>Math.min(d,lift[k]))
      const label=Math.max(a,b)>=.5?Math.abs(a-b)<.4?"Seimbang":a>b?"Blade P1":"Blade P2":
        travel>5&&Math.max(...lift)<.5?"Dorongan tanpa angkat":"Belum jelas"
      return <div key={i}><strong>{label}</strong> · {depth.map((d,j)=>'P'+(j+1)+' '+d.toFixed(1)+' / '+lift[j].toFixed(1)).join(' · ')}</div>
    })}
  </details>
}
