import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
import {marketNavigation} from '../../../src/world/market-navigation.mjs';
import {readXRRuntime} from '../../helpers/vr.mjs';
import {exerciseCrowd} from './market-crowd-test.mjs';
const xr=process.argv.includes('vr');
const browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:1100,height:750}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 if(xr){const runtime=await readXRRuntime();await page.addInitScript({content:runtime+`;const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.controlMode='programmatic';d.position.set(0,1.7,0);window.__xrdev=d;`});}
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.1');await page.waitForFunction(()=>window.__tlwh?.built===5,null,{timeout:240000});if(xr){
  await page.locator('#vr-btn').click();await page.waitForFunction(()=>window.__tlwh.xrRig.endKind==='prologue',null,{timeout:30000});
  await page.evaluate(()=>{const w=window.__tlwh;w.xrRig.finishPrologue();w.ui.clearPrologue();w.setMode('play');w.setExplore(true);});
 }
 await page.evaluate(()=>window.__tlwh.startScene(2));
 const placement=await page.evaluate(()=>{
  const w=window.__tlwh,s=w.world,V=w.camera.position.constructor,pole=s.referenceData.find('ElectricPole_NW').getWorldPosition(new V());
  return{xr:w.player.xr,pole:pole.toArray(),officers:w.pursuit.figs.map(p=>({position:p.position.toArray(),yaw:p.rotation.y,walk:p.userData.walk,clear:s.crowd.policeNavigation.clear(p.position.x,p.position.z),ground:p.userData.movingVisual.rig.bounds().min.y})),idle:s.crowd.walkers.filter(p=>p.userData.idle).length};
 });
 assert.equal(placement.xr,xr);assert.equal(placement.idle,2);
 for(const p of placement.officers){assert.ok(p.clear);assert.equal(p.walk,0);assert.ok(Math.abs(p.ground)<.045,'grounded officer');assert.ok(Math.hypot(p.position[0]-placement.pole[0],p.position[2]-placement.pole[2])<3,'beside hardware/kirana pole');const other=placement.officers.find(o=>o!==p);assert.ok(Math.cos(p.yaw)*(other.position[2]-p.position[2])+Math.sin(p.yaw)*(other.position[0]-p.position[0])>0,'facing partner');}
 assert.ok(Math.hypot(placement.officers[0].position[0]-placement.officers[1].position[0],placement.officers[0].position[2]-placement.officers[1].position[2])>1,'officers spaced apart');
 console.log('PASS',xr?'WebXR':'desktop','idle corner officers grounded, spaced, facing partner, outside central pedestrian routes',placement);
 await page.evaluate(()=>{const w=window.__tlwh;w.world.S.phase='idle';w.player.place(26,8,2.4,1.52);w.player.pitch=0;w.player.apply(0);document.querySelector('#title').style.display='none';w.ui.fade(false);});
 await page.screenshot({path:ARTIFACT_DIR+'/market-police-corner-'+(xr?'vr':'desktop')+'.png',timeout:120000});
 const map=await page.evaluate(()=>{const n=window.__tlwh.world.crowd.navigation;if(n.freeCells<1500)throw Error('open plaza incorrectly blocked');if(!n.clear(31,4))throw Error('laundry still blocks the plaza');return n.boxes;});fs.writeFileSync(ARTIFACT_DIR+'/market-crowd-obstacles.json',JSON.stringify(map));
 const actual=exerciseCrowd(marketNavigation(map,{radius:0}),900);console.log('PASS real imported market footprint, fifteen-minute crowd simulation',actual);
 const result=await page.evaluate(()=>{
  const w=window.__tlwh,s=w.world,walkers=s.crowd.walkers,nav=s.crowd.navigation,V=w.camera.position.constructor;
  s.S.phase='idle';w.player.canMove=false;w.player.place(31,4,0,1.52);let minimum=Infinity,invalid=0;const start=walkers.map(o=>o.userData.distance),cycles=walkers.map(o=>o.userData.cycles),begin=performance.now();
  for(let i=0;i<6000;i++){
   if(i===2000)w.player.place(34,7,0,1.52);if(i===4000)w.player.place(25,3,0,1.52);
   s.update(.1,i*.1,false);
   for(let a=0;a<walkers.length;a++){const p=walkers[a].position;if(!nav.clear(p.x,p.z))invalid++;for(let b=0;b<a;b++){const q=walkers[b].position;minimum=Math.min(minimum,Math.hypot(p.x-q.x,p.z-q.z));}}
  }
  const elapsed=performance.now()-begin;
  return{invalid,minimum,count:walkers.length,elapsed,cycles:walkers.filter(o=>!o.userData.idle).map((o,i)=>o.userData.cycles-cycles[i]),distance:walkers.filter(o=>!o.userData.idle).map((o,i)=>o.userData.distance-start[i]),reservations:s.referenceData.pedestrianReservations,paths:walkers.filter(o=>!o.userData.idle).map(o=>o.userData.path),player:w.player.headWorld(new V()).toArray()};
 });assert.equal(result.invalid,0);assert.ok(result.minimum>=.579,JSON.stringify(result));assert.equal(result.count,14);assert.ok(Math.min(...result.cycles)>=3,JSON.stringify(result));assert.ok(Math.min(...result.distance)>50);console.log('PASS integrated animated crowd, full cycles, reduced moving population, no overlaps, reserved interactions',{...result,paths:undefined});
 // Observe the actual rendered marketplace at several points in the cycle.
 await page.evaluate(()=>{const w=window.__tlwh;w.player.place(31,2,0,1.52);w.player.pitch=-.1;w.player.apply(0);w.ui.fade(false);});
 for(let i=0;i<3;i++){await page.evaluate(i=>{const w=window.__tlwh;for(let k=0;k<70;k++)w.world.update(.1,600+i*7+k*.1,false);},i);await page.screenshot({path:ARTIFACT_DIR+'/market-crowd-'+i+'.png',timeout:120000});}
 if(xr)await page.evaluate(()=>window.__tlwh.renderer.xr.getSession().end());
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
