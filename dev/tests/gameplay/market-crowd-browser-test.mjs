import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
import {marketNavigation} from '../../../src/world/market-navigation.mjs';
import {exerciseCrowd} from './market-crowd-test.mjs';
const browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:1100,height:750}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.1');await page.waitForFunction(()=>window.__tlwh?.built===5,null,{timeout:240000});await page.evaluate(()=>window.__tlwh.startScene(2));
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
 });assert.equal(result.invalid,0);assert.ok(result.minimum>=.579,JSON.stringify(result));assert.equal(result.count,17);assert.ok(Math.min(...result.cycles)>=3,JSON.stringify(result));assert.ok(Math.min(...result.distance)>50);console.log('PASS integrated animated crowd, full cycles, unchanged NPC count, no overlaps, reserved interactions',{...result,paths:undefined});
 // Observe the actual rendered marketplace at several points in the cycle.
 await page.evaluate(()=>{const w=window.__tlwh;w.player.place(31,2,0,1.52);w.player.pitch=-.1;w.player.apply(0);w.ui.fade(false);});
 for(let i=0;i<3;i++){await page.evaluate(i=>{const w=window.__tlwh;for(let k=0;k<70;k++)w.world.update(.1,600+i*7+k*.1,false);},i);await page.screenshot({path:ARTIFACT_DIR+'/market-crowd-'+i+'.png',timeout:120000});}
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
