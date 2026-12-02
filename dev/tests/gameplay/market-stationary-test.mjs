import assert from 'node:assert/strict';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
const browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:1100,height:750}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.1');await page.waitForFunction(()=>window.__tlwh?.built===5,null,{timeout:240000});
 const result=await page.evaluate(async()=>{
  const w=window.__tlwh;await w.startScene(2);const s=w.world,V=w.camera.position.constructor,fail=[],check=(v,m)=>{if(!v)fail.push(m);},mom=w.spaces.find(a=>a.name==='home').anchors.mother,homeRig=mom.userData.characterRig;
  const chai=s.anchors.chaiMan,produce=s.anchors.seller,standing=s.crowd.walkers.filter(a=>a.userData.idle);
  check(chai.userData.characterSource==='models/characters/kurta.glb','chai realistic male');check(chai.position.x===25.5&&chai.position.z===-3.3&&chai.rotation.y===0,'chai anchor preserved');
  check(produce.userData.characterSource==='models/characters/mother.glb'&&produce.userData.characterRig.stats.pose==='seated','produce uses shared seated mother');check(produce.position.x===29&&produce.position.z===6.55&&produce.rotation.y===Math.PI,'produce anchor preserved');
  check(produce.userData.characterRig.model!==homeRig.model&&produce.userData.characterRig.model.getObjectByName('mixamorigHips_067')!==homeRig.model.getObjectByName('mixamorigHips_067'),'independent mother skeleton');check(homeRig.stats.standingHeight===1.68,'Home mother scale unchanged');
  for(const a of[chai,produce]){check(a.children.length===1,'old stallkeeper mesh removed');const b=a.userData.characterRig.bounds();check(Math.abs(b.min.y)<.02,'stallkeeper floor alignment');}
  check(standing.length===2&&s.crowd.walkers.length===14&&s.crowd.walkers.filter(a=>!a.userData.idle).length===12,'population preserved');
  for(const[i,a]of standing.entries()){check(a.userData.movingCharacter===(i===0?'models/characters/woman.glb':'models/characters/crowd-man.glb'),'correct standing model');const toward=new V(31-a.position.x,0,4-a.position.z).normalize(),forward=new V(0,0,1).applyQuaternion(a.quaternion);check(forward.dot(toward)>.99,'stationary character faces open plaza');}
  const nav=s.crowd.navigation,walkers=s.crowd.walkers,cycles=new Map(walkers.map(a=>[a,a.userData.cycles]));let invalid=0,minimum=Infinity,blockedWalking=0;
  const bad=walkers[0];bad.userData.path=[{x:bad.position.x,z:bad.position.z},{x:28,z:11.45}];bad.userData.seg=1;bad.userData.wait=0;
  for(let i=0;i<6000;i++){
   if(i===2000)w.player.place(34,7,0,1.52);if(i===4000)w.player.place(25,3,0,1.52);
   const previous=walkers.map(a=>a.position.clone());s.update(.1,i*.1,false);
   for(let j=0;j<walkers.length;j++){const a=walkers[j];if(!nav.clear(a.position.x,a.position.z))invalid++;if(!a.userData.idle&&a.position.distanceTo(previous[j])<.0001&&a.userData.walk)blockedWalking++;for(let k=0;k<j;k++)minimum=Math.min(minimum,a.position.distanceTo(walkers[k].position));}
  }
  check(invalid===0,'all route positions clear');check(minimum>=.719,'body separation '+minimum);check(blockedWalking===0,'no walking animation at blocked body');check(walkers.filter(a=>!a.userData.idle).every(a=>a.userData.cycles-cycles.get(a)>=3),'multiple full recovered cycles');
  check(s.anchors.vendor.userData.characterSource==='models/characters/kurta.glb'&&s.anchors.tailorMan.userData.characterSource==='models/characters/kurta.glb','working sellers untouched');
  // Exercise the actual market flee update with player chase-collision disabled.
  s.S.phase='flee';s.S.enter=false;w.player.canMove=false;w.player.place(31,-.4,0,1.52);w.pursuit.start();w.pursuit.speed=1.9;const visits=[];let policeInvalid=0;
  for(const[x,z]of[[31,-.4],[35,4.2],[28,8.1],[39,8.3]]){
   w.player.place(x,z,0,1.52);let reached=false;
   for(let i=0;i<1000;i++){s.update(.05,600+i*.05,true);for(const p of w.pursuit.figs)if(!s.crowd.policeNavigation.clear(p.position.x,p.position.z))policeInvalid++;if(w.pursuit.figs.every(p=>Math.hypot(p.position.x-x,p.position.z-z)<1.3)){reached=true;break;}}
   visits.push({x,z,reached,police:w.pursuit.figs.map(p=>p.position.toArray())});
  }
  check(policeInvalid===0,'market police never cross solid footprints');check(visits.every(v=>v.reached),'police route around stalls to player '+JSON.stringify(visits));
  return{fail,invalid,minimum,blockedWalking,cycles:walkers.filter(a=>!a.userData.idle).map(a=>a.userData.cycles-cycles.get(a)),visits,policeInvalid,free:nav.freeCells};
 });console.log('MARKET STATIONARY/RECOVERY',JSON.stringify(result));assert.deepEqual(result.fail,[]);
 for(const[name,x,z,yaw,pitch]of[['chai',25.5,-.5,0,-.1],['produce',29,3.9,Math.PI,-.35],['stationary',35,1,-1.4,0]]){
  await page.evaluate(async({x,z,yaw,pitch})=>{const w=window.__tlwh;await w.startScene(2);w.world.S.phase='idle';w.player.place(x,z,yaw,1.52);w.player.pitch=pitch;w.player.apply(0);document.querySelector('#title').style.display='none';w.ui.fade(false);},{x,z,yaw,pitch});await page.screenshot({path:ARTIFACT_DIR+'/market-stationary-'+name+'.png',timeout:120000});
 }
 assert.deepEqual(errors,[]);console.log('PASS stationary realistic adults, independent seated mother, preserved counts/anchors, 600s crowd recovery, market police detours and collision');
}finally{await browser.close();}
