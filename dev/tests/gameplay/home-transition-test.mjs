import assert from 'node:assert/strict';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
import {readXRRuntime} from '../../helpers/vr.mjs';
import {vrFrame} from '../../helpers/physical-vr.mjs';
const vr=process.argv.includes('vr');
const browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1000,height:750}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 if(vr)await page.addInitScript({content:await readXRRuntime()+`;const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.controlMode='programmatic';d.position.set(0,1.7,0);window.__xrdev=d;`});
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.1');await page.waitForFunction(()=>window.__tlwh?.built===5&&document.querySelector('#title.show'),null,{timeout:240000});
 if(vr){await page.locator('#vr-btn').click();await page.waitForFunction(()=>window.__tlwh.xrRig.endKind==='prologue');await page.evaluate(()=>{const w=window.__tlwh;w.xrRig.finishPrologue();w.ui.clearPrologue();});await vrFrame(page,3);}
 await page.evaluate(async()=>{
  const w=window.__tlwh,a=w.ctx.audio;await a.init();await a.rest;
  window.__sounds=[];
  for(const method of ['loop','oneShot']){const original=a[method].bind(a);a[method]=(name,options)=>{const sound=original(name,options);if(sound)window.__sounds.push({sound,name,scene:w.world?.name,method,source:sound.source});return sound;};}
 });
 const mother=await page.evaluate(async()=>{
  const w=window.__tlwh;await w.startScene(4);const h=w.world,m=h.anchors.mother,r=m.userData.characterRig,V=w.camera.position.constructor;
  const hip=r.model.getObjectByName('mixamorigHips_067'),start=m.position.toArray(),bottom=[],pelvis=[];
  for(let i=0;i<180;i++){r.update(.05,m);if(i%15===0){bottom.push(r.bounds().min.y);pelvis.push(hip.getWorldPosition(new V()).y);}}
  const b=r.bounds(),table=h.referenceData.box(h.anchors.table);
  return{bottom,pelvis,height:b.max.y,stature:r.stats.standingHeight,bones:r.stats.bones,textures:r.stats.textures,clips:r.stats.clips.length,stationary:start.every((v,i)=>v===m.position.toArray()[i]),tableClear:!b.intersectsBox(table),brotherStature:h.anchors.brother.userData.characterRig.stats.standingHeight};
 });
 assert.ok(mother.bottom.every(y=>Math.abs(y)<.006),'seated mesh stays on floor across idle updates');
 assert.ok(mother.pelvis.every(y=>y>.12&&y<.27),'hips settle into a floor seat instead of hovering');
 assert.equal(mother.stature,1.68);assert.equal(mother.bones,79);assert.ok(mother.textures>0);assert.equal(mother.stationary,true);assert.equal(mother.tableClear,true);assert.ok(mother.brotherStature>1.3&&mother.brotherStature<1.35);
 console.log('PASS',vr?'WebXR':'desktop','grounded mother, natural floor-seat height, preserved scale/rig/materials/brother/table access',mother);
 await page.evaluate(()=>{const w=window.__tlwh;w.setMode('play');w.setExplore(true);for(let i=0;i<30;i++)w.world.update(.1,i*.1,true);w.player.place(85.2,17.8,.084,1.3);w.player.pitch=-.35;w.player.apply(0);document.querySelector('#title').style.display='none';w.ui.fade(false);});
 await page.screenshot({path:ARTIFACT_DIR+'/home-mother-'+(vr?'vr':'desktop')+'.png',timeout:120000});
 const direct=await page.evaluate(async()=>{const w=window.__tlwh;await w.startScene(4);return window.__sounds.filter(x=>x.scene==='nightmare').length;});
 assert.equal(direct,0,'direct Home entry never starts chase audio');
 for(let replay=0;replay<2;replay++){
  const playing=await page.evaluate(async()=>{
   const w=window.__tlwh;w.setExplore(false);await w.startScene(3);w.ctx.noCatch=true;
   w.player.place(68,8,Math.PI,1.52);const s=w.world;s.S.whistleT=0;s.S.yellT=0;s.S.thunderAt=.01;s.update(.1,0,true);
   const sounds=window.__sounds.filter(x=>x.scene==='nightmare'&&x.sound.isPlaying);window.__chase=sounds;
   return sounds.map(x=>x.name);
  });
  for(const name of ['wind','drone','whispers','heartbeat','yells','sewing','factory','whistle','thunder'])assert.ok(playing.includes(name),'tracked chase source '+name);
  await page.evaluate(()=>{const w=window.__tlwh,s=w.world;s.lanes.forceOpen();w.player.place(81.4,12.7,-Math.PI/2,1.52);s.update(.025,1,true);});
  await page.waitForFunction(()=>window.__tlwh.world.name==='home');
  await page.waitForFunction(()=>window.__chase.every(x=>!x.sound.isPlaying),null,{timeout:10000}).catch(async e=>{console.log('AUDIO DIAGNOSTIC',await page.evaluate(()=>({clock:window.__tlwh.ctx.audio.ctx.currentTime,state:window.__tlwh.ctx.audio.ctx.state,sounds:window.__chase.map(x=>({name:x.name,playing:x.sound.isPlaying,gain:x.sound.getVolume(),end:!!x.sound.source.onended,parent:!!x.sound.parent}))})));throw e;});
  const result=await page.evaluate(()=>{
   const w=window.__tlwh,prior=window.__sounds.filter(x=>x.scene==='nightmare').length;
   for(let i=0;i<100;i++)w.spaces[2].update(.1,i*.1,false);
   return{active:window.__sounds.filter(x=>x.scene==='nightmare'&&x.sound.isPlaying).map(x=>x.name),attached:window.__chase.filter(x=>x.sound.parent).length,restarted:window.__sounds.filter(x=>x.scene==='nightmare').length-prior,home:window.__sounds.filter(x=>x.scene==='home'&&x.sound.isPlaying&&x.method==='loop').map(x=>x.name),done:w.spaces[2].phase};
  });
  assert.deepEqual(result.active,[]);assert.equal(result.attached,0);assert.equal(result.restarted,0);assert.equal(result.done,'done');
  for(const name of ['fire','drip','wind','heartbeat','homeBgm','yells'])assert.ok(result.home.includes(name),'preserved Home audio '+name);
  console.log('PASS',vr?'WebXR':'desktop','chase arrival/replay audio isolation',replay,result);
 }
 // Restart directly in Home while the chase is active.
 await page.evaluate(async()=>{const w=window.__tlwh;await w.startScene(3);await w.startScene(4);});
 await page.waitForFunction(()=>window.__sounds.filter(x=>x.scene==='nightmare').every(x=>!x.sound.isPlaying),null,{timeout:3000});
 console.log('PASS direct Home launch, normal completion, house entry, replay and restart audio lifecycle');
 if(vr)await page.evaluate(()=>window.__tlwh.renderer.xr.getSession().end());
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
