import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { createHash } from "node:crypto"
// Keep incomplete releases out of the active cache. Only static, same-origin
// assets from this build are eligible, never auth callbacks or API responses.
const files = readdirSync("dist", { recursive: true })
  .filter((f) => /\.(html|js|css|woff2|svg|png|mp3|webmanifest)$/.test(f) && f !== "sw.js")
  .map((f) => f.replaceAll("\\", "/"))
  .sort()
const hash = createHash("sha256")
for (const file of files) hash.update(file).update(readFileSync("dist/" + file))
hash.update(readFileSync("offline.mjs"))
const version = hash.digest("hex").slice(0, 16)
writeFileSync(
  "dist/sw.js",
  `
const key="robotsim-offline-${version}"
const assets=${JSON.stringify(files)}.map(path=>new URL(path,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(key)
 await cache.addAll(assets.map(url=>new Request(url,{cache:"reload"})))
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const old of await caches.keys()) if(old.startsWith("robotsim-offline-")&&old!==key)await caches.delete(old)
 await self.clients.claim()
})()))
self.addEventListener("fetch",e=>{
 const r=e.request
 if(r.method!=="GET"||r.headers.has("range"))return
 const url=new URL(r.url)
 if(url.origin!==self.location.origin)return
 const home=new URL("index.html",self.registration.scope).href
 if(r.mode==="navigate"&&(url.href===self.registration.scope||url.href===home)){
  e.respondWith(fetch(r).then(res=>{if(!res.ok)throw Error();return res}).catch(()=>caches.match(home,{cacheName:key})))
 }else if(assets.includes(url.href)&&url.href!==home){
  e.respondWith(caches.match(url.href,{cacheName:key,ignoreVary:true}).then(hit=>hit||fetch(r)))
 }
})
`,
)
