import assert from 'node:assert/strict';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
import {readXRRuntime} from '../../helpers/vr.mjs';
const vr=process.argv.includes('vr'),browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:1100,height:750}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 if(vr)await page.addInitScript({content:await readXRRuntime()+`;const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.controlMode='programmatic';d.position.set(0,1.7,0);window.__xrdev=d;`});
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.1');await page.waitForFunction(()=>window.__tlwh?.built===5&&document.querySelector('#title.show'),null,{timeout:240000});
 if(vr){await page.locator('#vr-btn').click();await page.waitForFunction(()=>window.__tlwh.xrRig.endKind==='prologue');await page.evaluate(()=>{const w=window.__tlwh;w.xrRig.finishPrologue();w.ui.clearPrologue();});}
 const result=await page.evaluate(async()=>{
  const w=window.__tlwh;await w.startScene(2);const s=w.world,police=w.pursuit.figs,V=w.camera.position.constructor;
  s.S.phase='idle';w.player.canMove=false;w.player.place(31,4,0,1.52);s.update(.01,0,true);
  const source=s.anchors.vendor.userData.characterRig.action.getClip(),normalize=n=>n.replace(/^mixamorig:?/,'').replace(/_\d+$/,'');
  const starts=police.map(p=>p.position.clone()),head=police.map(p=>p.userData.movingVisual.rig.model.getObjectByName('Head').quaternion.clone());
  let min=Infinity,max=-Infinity,tracksMatch=true;const times=police.map(p=>p.userData.movingVisual.marketIdle.time);
  for(const p of police){const clip=p.userData.movingVisual.marketIdle.getClip();if(clip.duration!==source.duration)tracksMatch=false;
   for(const t of clip.tracks){const original=source.tracks.find(s=>normalize(s.name.split('.')[0])===normalize(t.name.split('.')[0])&&s.name.endsWith('.quaternion'));if(!original||t.values.some((v,i)=>v!==original.values[i]))tracksMatch=false;}
  }
  for(let i=0;i<180;i++){s.update(.05,i*.05,true);if(i%10===0)for(const p of police){const y=p.userData.movingVisual.rig.bounds().min.y;min=Math.min(min,y);max=Math.max(max,y);}}
  const officers=police.map((p,i)=>{const other=police[1-i],toward=new V(other.position.x-p.position.x,0,other.position.z-p.position.z).normalize();return{stationary:p.position.distanceTo(starts[i])<1e-8,facing:Math.sin(p.rotation.y)*toward.x+Math.cos(p.rotation.y)*toward.z,animated:head[i].angleTo(p.userData.movingVisual.rig.model.getObjectByName('Head').quaternion)>.0001,timeAdvanced:p.userData.movingVisual.marketIdle.time!==times[i],model:p.userData.movingVisual.url,scale:p.scale.x};});
  const tape=s.referenceData.dressing.measuringTape,b=s.referenceData.dressing.measuringTape.object;const B=tape.originalBounds.constructor,after=new B().setFromObject(b),beforeSize=tape.originalBounds.getSize(new V()),afterSize=after.getSize(new V()),beforeCenter=tape.originalBounds.getCenter(new V()),afterCenter=after.getCenter(new V());
  const tapeReport={ratio:afterSize.toArray().map((v,i)=>v/beforeSize.toArray()[i]),centerDrift:Math.hypot(afterCenter.x-beforeCenter.x,afterCenter.z-beforeCenter.z),bottomDrift:after.min.y-tape.originalBounds.min.y,size:afterSize.toArray()};
  // The existing pursuit owns the anchor and walking clip as soon as it moves.
  s.S.phase='flee';s.S.enter=false;w.player.place(31,4,0,1.52);w.pursuit.start();
  for(let i=0;i<100;i++)s.update(.05,10+i*.05,true);
  const patrol=police.map((p,i)=>({distance:p.position.distanceTo(starts[i]),idleWeight:p.userData.movingVisual.marketIdle.getEffectiveWeight(),walkTime:p.userData.movingVisual.rig.action.time,clear:s.crowd.policeNavigation.clear(p.position.x,p.position.z)}));
  await w.startScene(3);w.world.update(.05,0,true);const chaseIdle=police.map(p=>p.userData.movingVisual.marketIdle.getEffectiveWeight());
  return{officers,min,max,tracksMatch,tape:tapeReport,patrol,chaseIdle};
 });
 console.log('MARKET IDLE DETAILS',vr?'WebXR':'desktop',JSON.stringify(result));
 assert.equal(result.tracksMatch,true,'same storekeeper rotation animation');
 for(const p of result.officers){assert.equal(p.stationary,true);assert.ok(p.facing>.999);assert.equal(p.animated,true);assert.equal(p.timeAdvanced,true);assert.equal(p.model,'models/characters/police.glb');}
 assert.ok(result.min>-.015&&result.max<.015,'officers grounded throughout idle cycles');
 assert.ok(result.tape.ratio.every(r=>Math.abs(r-2)<.001));assert.ok(result.tape.centerDrift<.00001&&Math.abs(result.tape.bottomDrift)<.00001,'tape retains center and counter contact');
 for(const p of result.patrol){assert.ok(p.distance>1);assert.equal(p.idleWeight,0);assert.ok(p.walkTime>0);assert.equal(p.clear,true);}
 assert.ok(result.chaseIdle.every(v=>v===0),'market idle cannot affect Scene 3');
 for(const [name,x,z,yaw,pitch]of[['conversation',26,8,2.4,0],['tape',28,8.6,Math.PI,-.45]]){
  await page.evaluate(async({x,z,yaw,pitch})=>{const w=window.__tlwh;await w.startScene(2);w.world.S.phase='idle';w.player.place(x,z,yaw,1.52);w.player.pitch=pitch;w.player.apply(0);w.world.update(.1,0,true);document.querySelector('#title').style.display='none';w.ui.fade(false);},{x,z,yaw,pitch});
  await page.screenshot({path:ARTIFACT_DIR+'/market-'+name+'-'+(vr?'vr':'desktop')+'.png',timeout:120000});
 }
 if(vr)await page.evaluate(()=>window.__tlwh.renderer.xr.getSession().end());
 assert.deepEqual(errors,[]);console.log('PASS partner-facing animated officers, original police visuals, movement/chase isolation and enlarged tape with fixed placement');
}finally{await browser.close();}
