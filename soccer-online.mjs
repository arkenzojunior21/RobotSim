// Opt-in. Uses real WebRTC connections and the project's PeerJS signalling server.
import { chromium } from "playwright"
import { preview } from "vite"
import assert from "node:assert/strict"

const server = await preview({preview:{host:"127.0.0.1",port:4191,strictPort:true}})
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined,
  args:["--enable-unsafe-swiftshader","--disable-background-timer-throttling"]})
const pages = []
const btn = (p,name) => p.getByRole("button",{name,exact:true})
const errors = []
const visibility = (p, hidden) => p.evaluate(hidden=>{
  if (hidden) Object.defineProperty(document,"hidden",{configurable:true,value:true})
  else delete document.hidden
  document.dispatchEvent(new Event("visibilitychange"))
},hidden)
try {
  for(let i=0;i<4;i++){
    const p=await browser.newPage({hasTouch:i===3,isMobile:i===3,viewport:{width:1100,height:780},deviceScaleFactor:0.35})
    pages.push(p)
    p.setDefaultTimeout(38000)
    p.on("pageerror", e=>errors.push(e.message))
    if(i===0) await p.addInitScript(()=>{
      const pads=Array.from({length:4},(_,index)=>({
        index,connected:true,id:"Test pad "+index,mapping:"standard",axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))
      }))
      Object.defineProperty(navigator,"getGamepads",{value:()=>pads})
    })
    await p.goto("http://127.0.0.1:4191/#soccer")
    await btn(p,"Mulai Soccer").waitFor()
    if(i===0) {
      await btn(p,"Kendali").click()
      for(const player of ["P1","P2","P3","P4"]) {
        await btn(p,player).click()
        const device=p.getByRole("combobox",{name:"Perangkat",exact:true})
        assert.equal(await device.inputValue(),String(Number(player[1])-1))
        if(player==="P3"){
          await device.selectOption("")
          await device.selectOption("2")
        }
        await p.getByLabel("Tombol tendang").selectOption("3")
      }
      await p.keyboard.press("Escape")
      assert.deepEqual(await p.evaluate(()=>[0,1,2,3].map(i=>localStorage.getItem("rs:soccer-kick"+i))),["3","3","3","3"])
      console.log("Independent controls OK")
    }
    if(i===3) await p.setViewportSize({width:390,height:844})
    await btn(p,"Online").click()
  }
  const [host,one,two,three]=pages
  await btn(host,"Buat room").click()
  const code=await host.locator(".soccer-code").innerText()
  for(const i of [3,1,2]){
    const p=pages[i]
    await p.getByLabel("Kode room",{exact:true}).fill(code)
    await p.getByLabel("Pilihan tim").selectOption(String(i))
    await btn(p,"Gabung").click()
    await p.getByText(new RegExp("Kamu P"+(i+1))).first().waitFor()
    assert.ok(await btn(host,"Menunggu pemain").isDisabled())
    await btn(p,"Siap").click()
  }
  await btn(host,"Mulai Soccer").waitFor()
  console.log("Four seats and ready check OK")
  await visibility(three,true)
  await btn(host,"Menunggu pemain").waitFor()
  await visibility(three,false)
  await btn(three,"Siap").click()
  await btn(host,"Mulai Soccer").click()
  await Promise.all(pages.map(p=>p.locator(".football.in-match").waitFor()))
  for(const p of pages) await p.keyboard.down("s")
  await host.waitForFunction(()=>document.querySelector(".football-score time").textContent!=="03:00")
  for(const p of pages) await p.keyboard.up("s")
  await three.setViewportSize({width:844,height:390})
  await visibility(two,true)
  await host.getByText("Menyambungkan pemain…").waitFor()
  await host.waitForTimeout(16500)
  await visibility(two,false)
  await host.getByText("Menyambungkan pemain…").waitFor({state:"hidden"})
  await visibility(host,true)
  await one.getByText("Menyambungkan pemain…").waitFor()
  await one.waitForTimeout(16500)
  await visibility(host,false)
  await one.getByText("Menyambungkan pemain…").waitFor({state:"hidden"})
  assert.equal(await one.getByText(/Host baru/).count(),0)
  console.log("Guest and host visibility recovery OK")
  assert.ok(await three.evaluate(()=>!!sessionStorage.getItem("rs:seat:soccer")))
  await three.reload()
  await three.locator(".football.in-match").waitFor()
  await three.getByText("P4 · Kamu",{exact:true}).waitFor()
  console.log("Guest reload OK")
  await host.close({runBeforeUnload:false})
  await one.getByText(/Host baru/).waitFor({timeout:80000})
  await Promise.all([one,two,three].map(p=>p.getByText("Menyambungkan pemain…").waitFor({state:"hidden"})))
  const stamp=await one.locator(".football-score time").innerText()
  await Promise.all([one,two,three].map(p=>p.waitForFunction(stamp=>document.querySelector(".football.in-match time")?.textContent < stamp,stamp)))
  assert.deepEqual(errors,[])
  console.log("Host migration and clock OK")
} catch(e) {
  for(const p of pages) if(!p.isClosed()) console.log((await p.locator("body").innerText()).replace(/[A-Z2-9]{9}/g,"[code]").slice(-390))
  console.log(errors)
  throw e
} finally {
  await browser.close()
  server.httpServer.close()
}
