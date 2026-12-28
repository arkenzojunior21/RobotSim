import { Garage } from "./Garage"
import { TouchPad } from "./TouchPad"
import type { Drive } from "./input"
import { actions, bind, buttons, choices, forMode, labels, loadBinding, type Binding } from "./bindings"
import { levels } from "./bot"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import {
  BookOpen,
  Box,
  CircleDot,
  Gamepad2,
  Keyboard,
  Lock,
  LockOpen,
  Play,
  RotateCcw,
  Scan,
  Settings2,
  SlidersHorizontal,
  X,
  Trophy,
  Crosshair,
  ChevronRight,
} from "lucide-react"
import {
  classes,
  defaultProfile,
  referenceProfile,
  diameters,
  loadProfiles,
  modes,
  modesHelp,
  players,
  profileFields,
  robots,
  surfaces,
  type MotorProfile,
  type Surface,
} from "./config"
import { initialStatus, type Setup, type Simulation } from "./simulation"
import { getPads, mount, type Controller } from "./runtime"
import "@fontsource-variable/inter/index.css"
import "@fontsource/barlow-condensed/latin-700.css"
import "@fontsource/barlow-condensed/latin-700-italic.css"
import "./style.css"

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Tutup" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  )
}
function App() {
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<ReturnType<typeof mount> | null>(null)
  const [sim, setSim] = useState<Simulation>()
  const [status, publish] = useState(initialStatus)
  const [error, setError] = useState(false)
  const touch = useRef<Drive[]>([
    [0, 0],
    [0, 0],
  ])
  const [top, setTop] = useState(false)
  const [locked, setLock] = useState(false)
  const [profiles, setProfiles] = useState(loadProfiles)
  const [setup, setSetup] = useState<Setup>({
    bot: matchMedia("(pointer: coarse)").matches ? "Easy" : undefined,
    diameter: 77,
    surface: "hpl",
    profiles: [defaultProfile("500 g"), defaultProfile("500 g")],
  })
  const [inspect, setInspect] = useState<(typeof classes)[number]>("3 kg")
  const [modal, show] = useState<"garage" | "help" | "pad" | number | null>(null)
  const [padEditor, setPadEditor] = useState(0)
  const [draft, edit] = useState<MotorProfile>()
  const [storageError, warn] = useState(false)
  const [pads, setPads] = useState(getPads)
  const [controls, setControls] = useState<Controller[]>(() =>
    players.map((_, i) => ({
      mode: "Analog",
      binding: loadBinding(i, "Analog"),
      deadzone: 0.12,
      invert: false,
      pad: pads[i]?.index ?? null,
    })),
  )
  const current = useRef(controls)
  useEffect(() => {
    current.current = controls
  }, [controls])
  useEffect(() => {
    const update = () => {
      const next = getPads()
      setPads(next)
      setControls((old) => {
        const free = next.filter((p) => !old.some((c) => c.pad === p.index))
        return old.map((c) =>
          next.some((p) => p.index === c.pad) ? c : { ...c, pad: free.shift()?.index ?? null },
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
    publish(initialStatus())
    try {
      engine.current = mount(host.current!, setup, current, touch.current, publish, setSim, () =>
        setError(true),
      )
      return () => engine.current?.dispose()
    } catch {
      setError(true)
    }
  }, [setup])
  useEffect(() => {
    engine.current?.view(top, locked)
  }, [top, locked, setup])
  const names = ["Pemain 1", setup.bot ? "Bot" : "Pemain 2"]
  const weight = setup.profiles[0].weight
  const robot = robots[weight]
  const { phase, score, time, winner, reason, rounds } = status
  const playing = phase === "countdown" || phase === "running"
  const result = phase === "round" || phase === "finished"
  const final = score.includes(2)
  const changeProfile = (i: number, p: MotorProfile) => {
    setSetup({
      ...setup,
      profiles: [
        i === 0 || setup.profiles[0].id === p.id ? p : setup.profiles[0],
        i === 1 || setup.profiles[1].id === p.id ? p : setup.profiles[1],
      ],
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
          ? { ...c, pad: null }
          : j === i
            ? { ...c, ...patch, ...(patch.mode ? { binding: loadBinding(i, patch.mode) } : {}) }
            : c,
      ),
    )
  const active = controls[padEditor]
  function changeBinding(binding: Binding) {
    update(padEditor, { binding })
    try {
      localStorage.setItem("sumo-pad-" + padEditor + "-" + active.mode, JSON.stringify(binding))
      warn(false)
    } catch {
      warn(true)
    }
  }
  return (
    <>
      <header className="nav">
        <h1>
          <svg viewBox="0 0 46 36" fill="currentColor">
            <path d="M11 2h34l-5 8H16l-2 4h23l-11 20H0l5-8h16l2-4H0z" />
          </svg>
          SUMO <em>SIM</em>
        </h1>
        <button
          className="garage-link"
          disabled={playing}
          onClick={() => {
            setInspect("3 kg")
            show("garage")
          }}
        >
          <Box /> Garasi
        </button>
        <button
          className="pad-link"
          disabled={playing}
          onClick={() => {
            setPadEditor(0)
            show("pad")
          }}
        >
          <Gamepad2 />
          Gamepad
        </button>
        <button onClick={() => show("help")} disabled={playing}>
          <BookOpen /> Panduan
        </button>
      </header>
      <main className={playing ? "in-match" : ""}>
        <section className="arena">
          <div className="score">
            {players.map((_, i) => (
              <div className={"team p" + i} key={i}>
                <strong>{names[i]}</strong>
                <b>{score[i]}</b>
              </div>
            ))}
            <div className="clock">
              <small>RONDE {rounds + (result ? 0 : 1)}</small>
              <b>{time === 60 ? "01:00" : "00:" + String(time).padStart(2, "0")}</b>
            </div>
          </div>
          <div className="stage">
            <div ref={host} className="canvas" data-view={top ? "top" : "orbit"} />
            <div className="tools">
              <div className="tabs">
                <button onClick={() => setTop(false)} aria-pressed={!top}>
                  <Box />
                  3D
                </button>
                <button onClick={() => setTop(true)} aria-pressed={top}>
                  <Scan />
                  Atas
                </button>
              </div>
              {!top && (
                <>
                  <button
                    aria-label={locked ? "Buka kamera" : "Kunci kamera"}
                    title={locked ? "Buka kamera" : "Kunci kamera"}
                    aria-pressed={locked}
                    onClick={() => setLock(!locked)}
                  >
                    {locked ? <Lock /> : <LockOpen />}
                  </button>
                  <button
                    aria-label="Atur ulang kamera"
                    title="Atur ulang kamera"
                    disabled={locked}
                    onClick={() => engine.current?.home()}
                  >
                    <Crosshair />
                  </button>
                </>
              )}
            </div>
            {playing && (
              <div className={"touch-controls " + (setup.bot ? "solo" : "duo")}>
                {setup.profiles.map((profile, i) =>
                  i === 1 && setup.bot ? null : (
                    <TouchPad
                      key={i}
                      player={i}
                      output={touch.current}
                      power={profile.power / 100}
                      slow={controls[i].binding.percent / 100}
                    />
                  ),
                )}
              </div>
            )}
            {error && <div className="overlay">Arena gagal dimuat. Periksa WebGL 2 lalu muat ulang.</div>}
            {phase === "countdown" && (
              <div key={status.countdown} className="count">
                {status.countdown}
              </div>
            )}
            {result && (
              <div className="overlay" role="status">
                <small>{final ? "HASIL PERTANDINGAN" : "HASIL RONDE " + rounds}</small>
                <h2 className={"p" + winner}>
                  {winner !== null ? (
                    <>
                      <Trophy /> {names[winner]} menang
                    </>
                  ) : (
                    "Seri"
                  )}
                </h2>
                {reason}
              </div>
            )}
          </div>
          <footer>
            {!playing && (
              <button
                className="jump"
                onClick={() => document.querySelector("aside")?.scrollIntoView({ block: "start" })}
              >
                <SlidersHorizontal />
                Pengaturan
              </button>
            )}
            <span>
              <CircleDot /> Ø {setup.diameter} cm · {surfaces[setup.surface].label}
            </span>
            {playing ? (
              <button className="cancel-match" onClick={() => sim?.reset()}>
                <RotateCcw />
                Batalkan laga
              </button>
            ) : (
              <button
                className="primary"
                disabled={!sim || error || (phase === "round" && final)}
                onClick={() => {
                  window.scrollTo(0, 0)
                  sim?.start()
                }}
              >
                <Play fill="currentColor" />
                {!sim ? "Memuat arena" : final ? "Main lagi" : result ? "Ronde berikutnya" : "Mulai tanding"}
              </button>
            )}
            <span>
              {result ? (
                <button onClick={() => sim?.reset()}>
                  <RotateCcw />
                  Atur ulang
                </button>
              ) : (
                "2 poin untuk menang"
              )}
            </span>
          </footer>
        </section>
        <aside>
          <h2>
            <SlidersHorizontal /> Atur pertandingan
          </h2>
          <fieldset disabled={playing || phase === "round"}>
            <div className="match-summary">
              {weight} · Ø {setup.diameter} cm · {surfaces[setup.surface].label}
            </div>
            <div className="tabs">
              <button
                aria-pressed={!setup.bot}
                onClick={() => setup.bot && setSetup({ ...setup, bot: undefined })}
              >
                Pemain vs Pemain
              </button>
              <button
                aria-pressed={!!setup.bot}
                onClick={() => !setup.bot && setSetup({ ...setup, bot: "Medium" })}
              >
                Pemain vs Bot
              </button>
            </div>
            <label>Kelas robot</label>
            <div className="tabs">
              {classes.map((w) => (
                <button
                  key={w}
                  aria-pressed={w === weight}
                  onClick={() =>
                    w !== weight &&
                    setSetup({
                      ...setup,
                      diameter: robots[w].diameter,
                      surface: robots[w].surface,
                      profiles: [defaultProfile(w), defaultProfile(w)],
                    })
                  }
                >
                  {w}
                </button>
              ))}
            </div>
            <p>
              {robot.name} · {Math.round(robot.length * 1000) / 10} × {Math.round(robot.width * 1000) / 10} cm
            </p>
            <label>
              Preset arena
              <select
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
                <option value="500 g">Technocorner UGM 2026</option>
                <option value="1 kg">BARONAS ITS 2025</option>
                <option value="3 kg">JRC XIV Colosseum Clash</option>
              </select>
            </label>
            <div className="row">
              <label>
                Diameter
                <select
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
                Permukaan
                <select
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
            {players.map((p, i) => {
              const c = controls[i],
                motor = setup.profiles[i]
              return (
                <article className={"p" + i} key={i}>
                  <h3>
                    {names[i]}
                    {i === 1 && setup.bot ? (
                      <span>{setup.bot}</span>
                    ) : (
                      <span>
                        <Keyboard />
                        {p.keys}
                      </span>
                    )}
                  </h3>
                  {i === 1 && setup.bot ? (
                    <>
                      <label>Tingkat kesulitan</label>
                      <div className="tabs">
                        {levels.map((level) => (
                          <button
                            key={level}
                            aria-pressed={setup.bot === level}
                            onClick={() => setSetup({ ...setup, bot: level })}
                          >
                            {level}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="row">
                        <label>
                          Gamepad
                          <select
                            value={c.pad ?? ""}
                            onChange={(e) =>
                              update(i, { pad: e.target.value === "" ? null : Number(e.target.value) })
                            }
                          >
                            <option value="">Keyboard</option>
                            {pads.map((pad) => (
                              <option
                                key={pad.index}
                                value={pad.index}
                                disabled={controls[1 - i].pad === pad.index}
                              >
                                {pad.index + 1} · {pad.id}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Mode stik
                          <select
                            value={c.mode}
                            onChange={(e) => update(i, { mode: e.target.value as Controller["mode"] })}
                          >
                            {modes.map((m) => (
                              <option key={m}>{m}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      {c.mode === "Custom" && (
                        <div className="custom">
                          <label>
                            Zona mati {Math.round(c.deadzone * 100)}%
                            <input
                              type="range"
                              min=".02"
                              max=".5"
                              step=".01"
                              value={c.deadzone}
                              onChange={(e) => update(i, { deadzone: +e.target.value })}
                            />
                          </label>
                          <label>
                            <input
                              type="checkbox"
                              checked={c.invert}
                              onChange={(e) => update(i, { invert: e.target.checked })}
                            />{" "}
                            Balik gas
                          </label>
                        </div>
                      )}
                    </>
                  )}
                  <label>Profil motor</label>
                  <div className="motor">
                    <select
                      aria-label={"Profil motor " + names[i]}
                      value={motor.id}
                      onChange={(e) =>
                        changeProfile(
                          i,
                          e.target.value === "reference"
                            ? referenceProfile(weight)
                            : (profiles.find((m) => m.id === e.target.value) ?? defaultProfile(weight)),
                        )
                      }
                    >
                      <option value="default">Torsi tinggi · {defaultProfile(weight).torque} kgf·cm</option>
                      <option value="reference">Acuan · {robot.torque} kgf·cm</option>
                      {profiles
                        .filter((m) => m.weight === weight)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                    </select>
                    <button
                      aria-label={"Atur motor " + names[i]}
                      title="Atur motor"
                      onClick={() => {
                        show(i)
                        edit(motor)
                      }}
                    >
                      <Settings2 />
                    </button>
                  </div>
                </article>
              )
            })}
          </fieldset>
          {phase === "round" ? (
            <button onClick={() => sim?.reset()}>
              Ubah pengaturan dan reset skor <ChevronRight />
            </button>
          ) : (
            <p className="hint">
              <Gamepad2 />
              {pads.length ? pads.length + " gamepad terhubung" : "Tekan tombol stik untuk menghubungkan"}
            </p>
          )}
          <button className="jump back" onClick={() => window.scrollTo(0, 0)}>
            Kembali ke arena
          </button>
        </aside>
      </main>
      {modal === "pad" && (
        <Modal title="Pengaturan gamepad" close={close}>
          <div className="tabs">
            {players.map((p, i) => (
              <button
                key={i}
                disabled={!!setup.bot && i === 1}
                aria-pressed={padEditor === i}
                onClick={() => setPadEditor(i)}
              >
                {p.name}
              </button>
            ))}
          </div>
          <label>
            Perangkat
            <select
              value={active.pad ?? ""}
              onChange={(e) => update(padEditor, { pad: e.target.value === "" ? null : +e.target.value })}
            >
              <option value="">Keyboard</option>
              {pads.map((p) => (
                <option
                  key={p.index}
                  value={p.index}
                  disabled={controls[1 - padEditor].pad === p.index && !setup.bot}
                >
                  {p.index + 1} · {p.id}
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
            <button onClick={() => changeBinding(forMode(active.mode))}>Pulihkan bawaan</button>
            <button className="primary" onClick={close}>
              Selesai
            </button>
          </div>
        </Modal>
      )}
      {modal === "garage" && (
        <Modal title={robots[inspect].name + " · " + inspect} close={close}>
          <div className="tabs">
            {classes.map((c) => (
              <button key={c} aria-pressed={inspect === c} onClick={() => setInspect(c)}>
                {c}
              </button>
            ))}
          </div>
          <Garage profile={inspect === weight ? setup.profiles[0] : defaultProfile(inspect)} />
        </Modal>
      )}
      {modal === "help" && (
        <Modal title="Panduan tanding" close={close}>
          <p>
            Dorong lawan hingga menyentuh lantai di luar arena. Satu ronde berlangsung 60 detik. Raih dua poin
            untuk menang.
          </p>
          <h3>Pemain vs Bot</h3>
          <p>
            Easy menunggu dan memberi jeda tanpa boost. Medium sesekali menyerang dari samping. Hard
            mengantisipasi gerak, mengecoh, dan menjaga jarak dari tepi.
          </p>
          <h3>Layar sentuh</h3>
          <p>
            Geser stik untuk maju, mundur, atau berbelok. Tahan Pelan atau Boost dengan jari kedua. Dalam duel
            lokal, tiap pemain punya stik sendiri.
          </p>
          <h3>Keyboard</h3>
          <p>
            W/S atau ↑/↓ untuk maju dan mundur. A/D atau ←/→ untuk berputar. Tahan Shift kiri (P1) atau kanan
            (P2) untuk daya penuh.
          </p>
          <h3>Stik PS4 / PS3 · Setelan awal</h3>
          <p>
            Setelan awal memakai L1 untuk pelan dan R1 untuk boost. Ubah tombol di menu Gamepad. Stik PS3
            mungkin perlu driver. Keyboard tetap aktif.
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
      {typeof modal === "number" && draft && (
        <Modal title={"Motor · " + players[modal].name} close={close}>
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
              changeProfile(modal, p)
              close()
            }}
          >
            <p>
              {robot.name} {weight} ·{" "}
              <a href={robot.source} target="_blank" rel="noreferrer">
                {weight === "3 kg" ? "Acuan Pololu 25D HP (estimasi)" : "Spesifikasi Ichibot"}
              </a>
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
                  />
                </label>
              ))}
            </div>
            <p>
              RPM dan torsi mengacu pada keluaran gearbox. Perubahan berlaku untuk semua pemain yang memakai
              profil ini.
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
createRoot(document.getElementById("root")!).render(<App />)
