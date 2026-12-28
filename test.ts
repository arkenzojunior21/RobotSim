import {strict as assert} from 'node:assert'
import {Simulation,initPhysics} from './src/simulation'
import {classes,defaultProfile,robots,diameters,surfaces,type Surface} from './src/config'
import {padDrive, keyboardDrive} from './src/input'
await initPhysics()
const idle = [0,0] as const
for(const weight of classes){
 const p = defaultProfile(weight)
 const sim=new Simulation({profiles:[p,p], diameter:robots[weight].diameter,surface:robots[weight].surface},()=>{})
 for(let i=1;i<=2;i++){
 sim.start()
 for(let t=0;t<1200 && sim.status.phase!=='round';t++)sim.tick([[1,1],idle])
 assert.ok(sim.bots[1].body.translation().y < 0)
 assert.equal(sim.status.score[0],i)
 }
 for(let t=0;t<150;t++)sim.tick([idle,idle])
 assert.equal(sim.status.phase,'finished')
 sim.dispose()
}
const p = defaultProfile("500 g")
for (const diameter of diameters) for (const surface of Object.keys(surfaces) as Surface[]) {
  const sim = new Simulation({profiles:[p,p], diameter, surface},()=>{})
  sim.start()
  for (let frame=0;frame<800 && sim.status.phase!=="round";frame++)
    sim.tick([[-1,-1],idle])
  assert.equal(sim.status.winner,1)
  sim.reset()
  assert.deepEqual(sim.status.score,[0,0])
  sim.dispose()
}
const timeout = new Simulation({profiles:[p,p], diameter:77,surface:"hpl"},()=>{})
timeout.start()
for(let frame=0;frame<7600;frame++) timeout.tick([idle,idle])
assert.equal(timeout.status.reason,"Waktu habis")
timeout.dispose()
const pad = {axes:[1,-1,0],buttons:Array.from({length:16},(_,i)=>({pressed:[12,0,7].includes(i)}))} as Gamepad
assert.deepEqual(padDrive(pad,"Motor individual",.7,.1,false),[.7,-.7])
assert.deepEqual(padDrive(pad,"Analog",.7,.1,false),[.7,.7])
assert.deepEqual(padDrive(pad,"Tombol",.7,.1,false),[1,1])
assert.deepEqual(padDrive(pad,"Custom",.7,.1,false),[.7,0])
assert.deepEqual(keyboardDrive(new Set(["ArrowUp","ShiftRight"]),1,.7),[1,1])
console.log("Passed: 3 classes, 9 arenas, scoring, timeout and controls")
