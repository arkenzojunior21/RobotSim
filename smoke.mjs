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
    await open("#lab")
    await button("Buat bagan").click()
    await button("Buka Sumo").waitFor()
    await button("Line Follower").click()
    await button("Mulai uji").click()
    await page.locator(".lab-body[data-running=true]").waitFor()
    assert.ok((await page.locator(".lab-view").boundingBox()).height > 145)
    await page.locator(".lab-row").first().waitFor()
    await open("#tanding")
    await button("Latihan bot diam").click()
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
    await open("#soccer")
    await button("1 vs 1").click()
    await button("Mulai Soccer").click()
    await page.locator(".count").waitFor()
    assert.equal(await page.locator(".football-label:visible").count(), 2)
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1))
    assert.deepEqual(errors, [])
    await page.close()
    console.log("Arena+, Sumo and Soccer passed", width, height)
  }
} finally {
  await browser?.close()
  await server.close()
}
