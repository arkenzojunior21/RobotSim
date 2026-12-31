import {channels} from "./livery"
import {graphics,read} from "./preferences"
import { podium } from "./podium"
import { useEffect, useRef, useState } from "react"
import * as T from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { RotateCcw, Rotate3D, Plus, Minus, Play, Pause } from "lucide-react"
import {soccerModel} from "./soccerModel"
import { robotModel } from "./robot"
import { type MotorProfile, robots, modelName } from "./config"

export function Garage({ profile, exhibit = false, football=false, player }: {player?:number;football?:boolean; profile: MotorProfile; exhibit?: boolean }) {
  const [spinning, setSpin] = useState(false)
  const spin = useRef(false)
  const zoom = useRef((factor: number) => {})
  const [failed, setFailed] = useState(false)
  function toggle(value: boolean) {
    spin.current = value
    setSpin(value)
  }
  const [choice, setVariant] = useState(0)
  const variant=player??choice
  const update=useRef<(p:MotorProfile)=>void>(()=>{})
  useEffect(()=>update.current(profile),[profile])
  const kilo = !football && profile.weight === "1 kg"
  const ref = useRef<HTMLDivElement>(null)
  const reset = useRef(() => {})
  const robot = robots[profile.weight]
  useEffect(() => {
    const host = ref.current
    if (!host) return
    let renderer: T.WebGLRenderer
    try {
      renderer = new T.WebGLRenderer({ antialias: graphics().shadows, alpha: true })
    } catch {
      setFailed(true)
      return
    }

    const quality = graphics()
    renderer.setPixelRatio(Math.min(devicePixelRatio,quality.ratio))
    renderer.shadowMap.enabled = quality.shadows
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = kilo && !variant ? 0.82 : 1.08
    host.appendChild(renderer.domElement)
    const scene = new T.Scene()
    const generator = new T.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const studio = generator.fromScene(room, 0.025)
    scene.environment = studio.texture
    scene.environmentIntensity = 0.68
    room.dispose()
    generator.dispose()
    const size = football?0.2:robot.length
    let body:T.Group
    function release(object:T.Object3D){
      const materials = new Set<T.Material>()
      object.traverse(o=>{
        if(o instanceof T.InstancedMesh)o.dispose()
        if(o instanceof T.Mesh){
          o.geometry.dispose()
          for(const m of [o.material].flat())materials.add(m)
        }
      })
      materials.forEach(m=>{
        for(const texture of Object.values(m))if(texture instanceof T.Texture)texture.dispose()
        m.dispose()
      })
    }
    if(football){
      const {root,marker}=soccerModel(0,read<boolean[]>("soccer-model",[])?.[0]===true)
      marker.visible=false
      root.rotation.y=Math.PI/2
      const ball=new T.Mesh(new T.SphereGeometry(0.0325,32,20),new T.MeshStandardMaterial({color:"#e4fb32",roughness:0.7}))
      ball.position.set(-0.042,0.0325,-0.128)
      ball.castShadow=true
      scene.add(root,ball)
    }else {
      let current=profile
      const paints = new Map<string,Set<T.MeshStandardMaterial>>()
      const replace=(p:MotorProfile)=>{
        paints.clear()
        if(body){scene.remove(body);release(body)}
        body=robotModel(p,player??(kilo?variant:0)).group
        body.traverse(obj=>{
          if (!(obj instanceof T.Mesh)) return
          for(const m of [obj.material].flat()){
            const channel=m.userData.channel
            if(!channel)continue
            if(!paints.has(channel))paints.set(channel,new Set())
            paints.get(channel)!.add(m)
          }
        })
        scene.add(body)
      }
      replace(profile)
      // Skip physics-only edits and update paint in place. Some stock rims
      // share the chassis material, so adding a custom rim needs one rebuild.
      const geometry = ["weight","shell","wheel","offset","thickness","bladeAngle","visual","orientation","clearance"] as const
      update.current=p=>{
        const colors=channels.filter(k=>p[k]!==current[k])
        if(geometry.some(k=>p[k]!==current[k]) || colors.some(k=>!p[k]||!paints.has(k))) replace(p)
        else if(colors.length) {
          for(const k of colors) paints.get(k)!.forEach(m=>m.color.set(p[k]!))
          if(colors.includes("paint"))body.getObjectByName("ROBOT SIM")?.userData.updateContrast?.()
        } else return
        current=p
        draw()
      }
    }
    const key = new T.DirectionalLight(0xfffaf3, 3.1)
    key.position.set(-size * 1.7, size * 3, -size * 2)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    Object.assign(key.shadow.camera, {
      near: 0.01,
      far: size * 9,
      left: -size,
      right: size,
      top: size,
      bottom: -size,
    })
    key.shadow.normalBias = 0.0004
    const edge = new T.DirectionalLight(0xb4dcff, 2.1)
    edge.position.set(1, 1, 1)
    scene.add(key, edge, new T.HemisphereLight(0xffffff, 0x778899, 1.35))
    const plane = new T.Mesh(
      new T.PlaneGeometry(size * 12, size * 12),
      new T.ShadowMaterial({ opacity: 0.36 }),
    )
    plane.receiveShadow = true
    plane.rotation.x = -Math.PI / 2
    plane.position.y = -0.0006
    if (exhibit) {
      podium(scene, size)
      plane.geometry.dispose()
      plane.material.dispose()
    } else scene.add(plane)
    const cam = new T.PerspectiveCamera(29, 1, 0.003, 5)
    const orbit = new OrbitControls(cam, renderer.domElement)
    orbit.minDistance = size * 0.88
    orbit.maxDistance = size * 7
    if (exhibit) {
      orbit.enableZoom = false
      orbit.minDistance = size * 1.7
      orbit.autoRotateSpeed = 1.5
    }
    orbit.enablePan = false
    orbit.maxPolarAngle = Math.PI * 0.49
    orbit.rotateSpeed = 0.7
    orbit.target.set(0, size * (kilo && variant ? 0.4 : robot.axles === 2 ? 0.335 : 0.23), 0)
    if (exhibit) orbit.target.y = size * (robot.axles === 2 ? 0.22 : 0.18)
    zoom.current = (factor) => {
      cam.position.sub(orbit.target).multiplyScalar(factor).add(orbit.target)
      orbit.update()
    }
    function draw() {
      renderer.render(scene, cam)
    }
    reset.current = () => {
      cam.position
        .copy(orbit.target)
        .add(
          (player!==undefined ? new T.Vector3(-1,.32,-.65) : exhibit
            ? new T.Vector3(-0.87, 0.52, -1)
            : kilo || profile.weight === "500 g"
              ? new T.Vector3(-0.76, 0.81, -1)
              : new T.Vector3(-0.97, 0.235, -0.49)
          )
            .normalize()
            .multiplyScalar(
              size *
                (exhibit
                  ? 3.5 * Math.max(1, 1.23 / cam.aspect)
                  : (kilo && variant ? 3.32 : 2.92) * Math.max(1, 1.33 / cam.aspect)),
            ),
        )
      orbit.update()
      draw()
    }
    let frame = 0
    let visible = true
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
    })
    if (exhibit) {
      observer.observe(host)
      orbit.addEventListener("start", () => toggle(false))
      let last = performance.now()
      const tick = (time: number) => {
        frame = requestAnimationFrame(tick)
        if (visible && spin.current) {
          orbit.autoRotate = true
          orbit.update(Math.min((time - last) / 1000, 0.05))
          orbit.autoRotate = false
        }
        last = time
      }
      frame = requestAnimationFrame(tick)
    }
    window.addEventListener("rs-redraw",draw)
    orbit.addEventListener("change", draw)
    const resize = new ResizeObserver(() => {
      if (!host.clientWidth || !host.clientHeight) return
      renderer.setSize(host.clientWidth, host.clientHeight, false)
      cam.aspect = host.clientWidth / host.clientHeight
      cam.updateProjectionMatrix()
      reset.current()
    })
    resize.observe(host)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener("rs-redraw",draw)
      orbit.dispose()
      update.current=()=>{}
      release(scene)
      key.shadow.dispose()
      studio.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [player, robot, variant, kilo, exhibit,football])
  if (failed)
    return (
      <img
        className="fallback-robot"
        alt={modelName(profile)}
        src={"./robot-" + (kilo ? 1 : robot.axles === 2 ? 2 : 0) + ".png"}
      />
    )
  if (player!==undefined) return <div className="blade-view">
    <div ref={ref} className="turntable" aria-label={"Pratinjau "+modelName(profile)} />
    <button type="button" aria-label="Sudut awal pratinjau" onClick={()=>reset.current()}><RotateCcw/></button>
    <span>{modelName(profile)} · Seret untuk memutar</span>
  </div>
  if (exhibit)
    return (
      <div className="showroom">
        <div className="turntable" ref={ref} aria-label={"Model interaktif " + (football?"Soccer":robot.name)} />
        <div className="orbit-bar">
          <span>
            <Rotate3D />
            Seret untuk memutar
          </span>
          <button
            aria-label={spinning ? "Hentikan putaran" : "Putar otomatis"}
            aria-pressed={spinning}
            onClick={() => toggle(!spinning)}
          >
            {spinning ? <Pause /> : <Play />}
          </button>
          <button aria-label="Perkecil model" onClick={() => zoom.current(1.12)}>
            <Minus />
          </button>
          <button aria-label="Perbesar model" onClick={() => zoom.current(0.89)}>
            <Plus />
          </button>
          <button
            aria-label="Sudut awal"
            onClick={() => {
              toggle(false)
              reset.current()
            }}
          >
            <RotateCcw />
          </button>
        </div>
      </div>
    )
  return (
    <>
      {kilo && (
        <div className="tabs">
          {["P1 · Putih", "P2 · Hitam"].map((label, i) => (
            <button key={label} aria-pressed={i === variant} onClick={() => setVariant(i)}>
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="studio">
        <div ref={ref} className="turntable" />
        <button title="Sudut awal" aria-label="Sudut awal" onClick={() => reset.current()}>
          <RotateCcw />
        </button>
        <span>
          <Rotate3D /> Seret untuk memutar · Cubit atau gulir untuk zoom
        </span>
      </div>
      <div className="specs">
        {[
          ["Kelas", profile.weight],
          [
            "Tapak",
            [robot.length, robot.width]
              .map((m) => (m * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 }))
              .join(" × ") + " cm",
          ],
          ["Roda", robot.axles * 2 + " × Ø" + profile.wheel + " mm"],
          ["Motor", profile.rpm + " rpm"],
        ].map(([key, value]) => (
          <div key={key}>
            <small>{key}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
    </>
  )
}
