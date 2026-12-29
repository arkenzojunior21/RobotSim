import { useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowRight,
  ArrowDown,
  Box,
  Play,
  Scan,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
} from "lucide-react"
import { classes, robots, defaultProfile, type WeightClass } from "./config"
import { Garage } from "./Garage"
import { mount } from "./runtime"
import type { Drive } from "./input"
import type { Simulation } from "./simulation"
import "./home.css"
import { Offline } from "./Offline"
import {read} from "./preferences"
import { historyList } from "./record"

function Demo() {
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<ReturnType<typeof mount> | null>(null)
  const [sim, ready] = useState<Simulation>()
  const [overhead, view] = useState(false)
  const [label, notify] = useState("Siap")
  const [failed, fail] = useState(false)
  useEffect(() => {
    const el = host.current!
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || engine.current) return
        const p = defaultProfile("1 kg")
        const inputs: Drive[] = [
          [0.8, 0.8],
          [0, 0],
        ]
        try {
          engine.current = mount(
            el,
            { diameter: 120, surface: "hpl", profiles: [p, p] },
            null,
            inputs,
            (state) =>
              notify(
                state.phase === "countdown"
                  ? String(state.countdown)
                  : state.phase === "running"
                    ? "Mendorong"
                    : state.phase === "round"
                      ? "Keluar ring"
                      : "Siap",
              ),
            ready,
            () => fail(true),
          )
        } catch {
          fail(true)
        }
      },
      { rootMargin: "100px" },
    )
    observer.observe(el)
    return () => {
      observer.disconnect()
      engine.current?.dispose()
      engine.current = null
    }
  }, [])
  return (
    <div className="demo">
      <div ref={host} className="demo-canvas" />
      <span className="demo-state">{failed ? "WebGL tidak tersedia" : label}</span>
      <div className="demo-actions">
        <button
          disabled={!sim}
          onClick={() => {
            sim?.reset()
            sim?.start(true)
          }}
        >
          {label === "Siap" ? <Play /> : <RotateCcw />}
          {label === "Siap" ? "Putar demo" : "Ulangi demo"}
        </button>
        <button
          disabled={!sim}
          onClick={() => {
            engine.current?.view(!overhead, false)
            view(!overhead)
          }}
        >
          {overhead ? <Box /> : <Scan />}
          {overhead ? "3D" : "Atas"}
        </button>
      </div>
    </div>
  )
}

export function Dashboard({
  enter,
  selected,
  resume,
  practice,
  garage,
  help,
}: {
  enter: (weight: WeightClass) => void
  resume?: () => void
  selected: WeightClass
  practice: (weight: WeightClass) => void
  garage: (w: WeightClass) => void
  help: () => void
}) {
  const [index, choose] = useState(classes.indexOf(selected))
  const [football, switchGame] = useState(() => historyList()[0]?.game === "Soccer")
  const latest = historyList()[0]
  function select(i: number) {
    switchGame(false)
    choose(i)
  }
  const weight = classes[index]
  const robot = robots[weight]
  const profile = useMemo(() => defaultProfile(weight), [weight])
  return (
    <main className="home">
      <section className="hero" data-game={football ? "soccer" : "sumo"}>
        <div className="hero-copy">
          <div className="discipline" aria-label="Pratinjau robot">
            <button aria-pressed={!football} onClick={() => switchGame(false)}>
              Sumo
            </button>
            <button aria-pressed={football} onClick={() => switchGame(true)}>
              Soccer
            </button>
          </div>
          <h2>
            Robot
            <br /> {football ? "Soccer" : "Sumo"}
            <span>.</span>
          </h2>
          <p>
            {football
              ? "Rebut bola, buka ruang, dan cetak gol. Main 1 lawan 1 atau berpasangan dalam tim."
              : "Pilih kelas robot dan dorong lawan keluar ring. Raih dua poin untuk menang."}
          </p>
          <div className="hero-buttons">
            <button
              className="primary enter"
              onClick={() => (football ? (location.hash = "soccer") : enter(weight))}
            >
              {football ? "Main Soccer" : "Main Sumo"} <ArrowRight />
            </button>
            <button
              className="soccer-enter"
              onClick={() => (football ? enter(weight) : (location.hash = "soccer"))}
            >
              {football ? "Main Sumo" : "Main Soccer"}
            </button>
          </div>
          <div className="shortcuts">
            {football ? (
              <button className="practice-enter" onClick={() => (location.hash = "soccer?online=1")}>
                Duel online <ArrowRight />
              </button>
            ) : (
              <>
                <button className="practice-enter" onClick={() => practice(weight)}>
                  <Play />
                  Latihan bot diam
                </button>
                {resume && (
                  <button className="practice-enter" onClick={resume}>
                    <RotateCcw />
                    Setelan terakhir
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <div className="exhibit">
          <Garage profile={profile} exhibit football={football} />
          <div className="hero-model">
            {football ? (
              <button className="model-details" onClick={() => (location.hash = "soccer")}>
                {read<boolean[]>("soccer-model",[])?.[0]?"RS Laju":"RS Arus"} · 1,2 kg <Box />
              </button>
            ) : (
              <>
                <span>0{index + 1} / 03</span>
                <button className="model-details" onClick={() => garage(weight)}>
                  {robot.name} · {weight}
                  <Box />
                </button>
              </>
            )}
          </div>
        </div>
      </section>
      {latest && (
        <div className="recent-match">
          <span>
            Laga terakhir · {latest.game} · {latest.mode}
          </span>
          <strong>
            {latest.score.join(" – ")} ·{" "}
            {latest.winner < 0 ? "Seri" : latest.winner === latest.side ? "Menang" : "Kalah"}
          </strong>
        </div>
      )}
      <section className="lineup" aria-label="Koleksi robot">
        <div className="line-title">
          <div className="eyebrow">Kelas Sumo</div>
          <div>
            <button aria-label="Robot sebelumnya" onClick={() => select((index + 2) % 3)}>
              <ChevronLeft />
            </button>
            <button aria-label="Robot berikutnya" onClick={() => select((index + 1) % 3)}>
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="machines">
          {classes.map((w, i) => (
            <button
              aria-pressed={w === weight}
              key={w}
              onClick={() => select(i)}
              data-hint={"Lihat " + robots[w].name + " " + w}
            >
              <img src={"./robot-" + i + ".png"} alt="" />
              <span>
                {robots[w].name}
                <b>{w}</b>
              </span>
            </button>
          ))}
        </div>
        <dl className="data" aria-live="polite">
          <div>
            <dt>Tapak</dt>
            <dd>
              {[robot.length, robot.width]
                .map((v) => (v * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 }))
                .join(" × ")}{" "}
              cm
            </dd>
          </div>
          <div>
            <dt>Roda</dt>
            <dd>
              {robot.axles * 2} × Ø{profile.wheel} mm
            </dd>
          </div>
        </dl>
        <button
          className="learn"
          aria-label="Tentang robot sumo"
          onClick={() => document.getElementById("sumo")?.scrollIntoView()}
        >
          <ArrowDown />
        </button>
      </section>
      <section id="sumo" className="lesson">
        <div>
          <div className="eyebrow">Dasar pertandingan</div>
          <h2>Apa itu robot sumo?</h2>
          <p>
            Dua robot beradu di arena bundar yang disebut <em>dohyo</em>. Tujuannya sederhana, dorong lawan
            keluar sambil menjaga roda sendiri tetap di arena.
          </p>
          <p>
            Perhatikan pelat depan atau <em>blade</em>. Jika masuk ke bawah lawan, pelat ini bisa mengangkat
            roda lawan sehingga daya dorongnya berkurang.
          </p>
          <button onClick={help}>
            Baca panduan <ArrowRight />
          </button>
        </div>
        <Demo />
      </section>
      <section className="about-sim">
        <div className="eyebrow">Tentang RobotSim</div>
        <h2>Dua arena, dua strategi.</h2>
        <div className="topics">
          <article>
            <b>01</b>
            <h3>Duel lokal</h3>
            <p>
              Main berdua di satu layar atau latih manuver melawan bot Easy, Medium, dan Hard. Gunakan
              keyboard, stik, atau kontrol sentuh.
            </p>
          </article>
          <article>
            <b>02</b>
            <h3>Eksperimen lintas kelas</h3>
            <p>
              Hadapkan 500 g, 1 kg, dan 3 kg dalam kombinasi apa pun. Ubah torsi, ukuran roda, atau permukaan
              ring untuk membandingkan respons robot.
            </p>
          </article>
          <article>
            <b>03</b>
            <h3>Soccer 1v1 & 2v2</h3>
            <p>
              Di Arena Lintas, main lokal atau online dengan maksimal empat pemain. Cetak gol sebanyak
              mungkin dalam tiga menit sebelum waktu habis.
            </p>
          </article>
        </div>
        <Offline />
        <div className="home-end">
          <p>
            RobotSim memakai model fisika perkiraan untuk latihan. Hasilnya bisa berbeda dari robot fisik.
          </p>
          <button className="primary" onClick={() => enter(weight)}>
            Atur pertandingan <ChevronsRight />
          </button>
        </div>
      </section>
      <footer className="about-footer">
        <strong>RobotSim</strong> · Simulator robot komunitas
        <details>
          <summary>Privasi & koneksi</summary>
          <p>
            Setelan, profil, hasil dan peringkat disimpan di browser. Untuk cadangan akun, login Google
            diproses melalui Supabase. Nama, tim, negara, kontrol dan profil motor diunggah hanya saat kamu
            memilih cadangan. Keluar dari akun tidak menghapus setelan lokal.
          </p>
          <p>
            PeerJS membantu menemukan lawan. WebRTC dapat memperlihatkan alamat IP ke pemain lain. Gunakan
            undangan pribadi untuk teman. Jika kamu memilih lobi publik, kode room terlihat oleh pengguna lobi
            selama maksimal tiga menit tiap kali ditampilkan. Host menjalankan simulasi dan menentukan hasil.
            Jangan gunakan data pribadi sebagai nama robot.
          </p>
        </details>
        <a href="https://github.com/arkenzojunior21/RobotSim/issues/new" target="_blank" rel="noreferrer">
          Laporkan masalah ↗
        </a>
      </footer>
    </main>
  )
}
