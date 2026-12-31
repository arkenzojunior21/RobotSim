import {fixture} from "./hullFixture.mjs"
import assert from "node:assert/strict"
import { chromium } from "playwright"
import { preview } from "vite"

const server = await preview({ preview: { host: "127.0.0.1", port: 4188 } })
let browser
try {
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || undefined,
    args: ["--enable-unsafe-swiftshader"],
  })
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
    [844, 390],
  ]) {
    const errors = []
    const page = await browser.newPage({
      viewport: { width, height },
      // Keep CSS layout intact while reducing raster work on software-only CI.
      deviceScaleFactor: process.env.CI ? 0.35 : 1,
      hasTouch: width < 1000,
      isMobile: width < 1000,
    })
    if (process.env.CI) {
      await page.addInitScript(() => {
        localStorage.setItem("rs:screen", JSON.stringify({ quality: "Hemat", fps: 30 }))
      })
      page.setDefaultTimeout(120_000)
    }
    page.on("pageerror", (e) => errors.push(e.message))
    const open = async (route) => page.goto(server.resolvedUrls.local[0] + route)
    const button = (name) => page.getByRole("button", { name, exact: true })
    const checkLayout = async () => {
      assert.ok(
        await page.evaluate(() => {
          const panel = document.querySelector(".rs-options")?.getBoundingClientRect()
          const launch = document.querySelector(".launch")?.getBoundingClientRect()
          return (
            document.body.scrollWidth <= innerWidth + 1 &&
            !!panel &&
            !!launch &&
            (innerWidth >= 1000 || (panel.bottom <= launch.top + 2 && launch.bottom <= innerHeight + 2))
          )
        }),
        "Setup panel should not overlap the launch controls",
      )
    }
    await open("#lab")
    if (width === 1366) {
      await button("Profil").click()
      await button("Akun & cadangan").click()
      const library = page.locator("details").filter({ hasText: "Teman & riwayat lintas perangkat" }).last()
      await library.locator("summary").click()
      const snapshot = { version: 1, contacts: [], scores: [[Date.now() - 500, 0, 0, 0, 2, 1]] }
      page.once("dialog", (d) => d.accept())
      await library.locator("input[type=file]").setInputFiles({
        name: "robot.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(snapshot)),
      })
      await library.getByText(/Data digabungkan/).waitFor()
      const download = page.waitForEvent("download")
      await button("Ekspor teman & skor").click()
      const data = await (await download).createReadStream()
      const chunks = []
      for await (const chunk of data) chunks.push(chunk)
      assert.deepEqual(JSON.parse(Buffer.concat(chunks).toString()), snapshot)
      await page.keyboard.press("Escape")
      await button("Akun & cadangan").waitFor()
      await page.keyboard.press("Escape")
      await page.locator("dialog[open]").waitFor({ state: "hidden" })
      await open("#tanding")
      await page.locator("aside .launch").waitFor()
      await open("#soccer")
      await page.setViewportSize({width: 844, height: 390})
      await open("#lab")
      await page.setViewportSize({width, height})
      await button("Main Sumo").waitFor()
    }
    if (!(await button("Piala").isVisible())) await button("Buka navigasi").click()
    await button("Piala").click()
    await button("Buat bagan").click()
    await button("Buka Sumo").waitFor()
    await button("Buka Sumo").click()
    await button("Latihan bot diam").click()
    const training=page.locator(".bot-strategy select").filter({has:page.locator('option[value="free"]')})
    await training.selectOption("free")
    await page.locator(".marker.p1").waitFor({state:"hidden"})
    await training.selectOption("target")
    await page.locator(".marker.p1").waitFor({state:"visible"})
    if (width === 1366) {
      await button("Kendali").click()
      await button("Garasi · Pemain 1").click()
      await page.getByText(/Nama & bodi lokal/).click()
      const upload=page.locator('input[accept=".glb"]')
      await upload.setInputFiles({name:"bad.glb",mimeType:"model/gltf-binary",buffer:Buffer.alloc(12)})
      await page.getByText(/Gunakan GLB/).waitFor()
      await upload.setInputFiles({name:"sample.glb",mimeType:"model/gltf-binary",buffer:fixture()})
      await button("Pitch 0°").click()
      await button("Pitch 90°").waitFor()
      await button("Ratakan ke lantai").click()
      await page.getByText(/Penampang & dudukan/).click()
      await page.getByLabel(/Posisi blade ·/).press("End")
      await page.getByText(/offset 8 mm/).waitFor()
      await button("Reset dudukan").click()
      await button("RS Saga").click()
      const slider = page.locator(".blade-live input")
      const canvas = await page.locator(".studio canvas").elementHandle()
      await slider.press("End")
      assert.equal(await slider.inputValue(), "14")
      assert.ok(await canvas.evaluate((node) => node.isConnected))
      await button("Motor & warna").click()
      await page.getByText(/Pratinjau 3D/).first().click()
      await page.locator("dialog .studio canvas").waitFor()
      const editor=page.locator(".motor-editor")
      assert.equal(await editor.locator("input[name=rpm]").evaluate(n=>getComputedStyle(n).color),"rgb(20, 32, 66)")
      await editor.locator('input[type=color]').first().fill("#3e754e")
      await button("Simpan profil").click()
      await button("Pakai · Pemain 1").click()
      await button("Aktif · Pemain 1").waitFor()
      await button("Pakai · Bot diam").waitFor()
      const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("sumo-sim-motors")).at(-1))
      assert.equal(saved.paint,"#3e754e")
      assert.equal(saved.bladeAngle,14)
      await page.keyboard.press("Escape")
      await page.locator('.match-picks img[src$="robot-saga.png"]').waitFor()
    }
    await checkLayout()
    await button("Mulai latihan").click()
    await page.locator(".count").waitFor()
    await page.locator(".count").waitFor({ state: "hidden" })
    const robot = page.locator(".marker.p0")
    const start = await robot.boundingBox()
    await page.keyboard.down("w")
    await page.waitForFunction(
      (x) => Math.abs(document.querySelector(".marker.p0").getBoundingClientRect().x - x) > 6,
      start.x,
    )
    await page.keyboard.up("w")
    page.once("dialog", (d) => d.dismiss())
    await page.evaluate(() => {
      location.hash = "soccer"
    })
    await page.waitForFunction(() => location.hash === "#tanding")
    assert.equal(await page.locator(".in-match").count(), 1)
    await button("Lanjutkan").click()
    page.once("dialog", (d) => d.accept())
    await open("#soccer")
    await button("Model robot").click()
    await button("RS Laju · 4 roda").first().click()
    await button("Lihat P1 ↗").click()
    await page.locator('.football-label[title^="RS Laju"]').first().waitFor({ state: "attached" })
    await button("1 vs 1").click()
    await checkLayout()
    await button("Mulai Soccer").click()
    await page.locator(".count").waitFor()
    await page.waitForFunction(() => document.querySelectorAll(".football-label:not([hidden])").length === 2)
    assert.equal(await page.locator(".football-label:visible").count(), 2)
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1))
    assert.deepEqual(errors, [])
    await page.close()
    console.log("Piala, Sumo and Soccer passed", width, height)
  }
} finally {
  await browser?.close()
  await server.close()
}
