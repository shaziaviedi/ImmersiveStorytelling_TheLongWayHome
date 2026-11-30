import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
import {readXRRuntime,continueVRPrologue} from '../../helpers/vr.mjs';
import {vrFrame,gripButton,placeFoodVR} from '../../helpers/physical-vr.mjs';
const vr=process.argv.includes('vr'),browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:1100,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 if(vr)await page.addInitScript({content:await readXRRuntime()+`;const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.controlMode='programmatic';d.position.set(4.5,1.8,-3.5);d.quaternion.set(0,Math.sin(.65),0,Math.cos(.65));window.__xrdev=d;`});
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.1');await page.waitForFunction(()=>window.__tlwh?.built===5&&document.querySelector('#title.show'),null,{timeout:240000});
 if(vr){await page.locator('#vr-btn').click();await continueVRPrologue(page);await page.waitForFunction(()=>window.__tlwh.mode==='play',null,{timeout:30000});}
 else{await page.evaluate(()=>document.querySelector('#scenes [data-n="1"]').click());await page.waitForFunction(()=>window.__tlwh.mode==='play');}
 const spawn=()=>page.evaluate(()=>{const w=window.__tlwh,p=w.player,s=w.world,V=w.camera.position.constructor;
  const bench=s.referenceData.desks[0].object;bench.updateWorldMatrix(true,true);
  // Use the geometry's own bounding box constructor via the imported model helper.
  let minZ=Infinity,maxZ=-Infinity;bench.traverse(o=>{if(o.isMesh){o.geometry.computeBoundingBox();const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);minZ=Math.min(minZ,b.min.z);maxZ=Math.max(maxZ,b.max.z);}});
  return{head:p.headWorld(new V()).toArray(),body:p.collisionPosition(new V()).toArray(),forward:p.forward(new V()).toArray(),needle:s.anchors.needle.toArray(),pile:s.anchors.leftPile.children.at(-1).getWorldPosition(new V()).toArray(),bench:[minZ,maxZ],radius:p.radius,pending:p.xrPending,scale:p.dolly.scale.toArray(),floor:p.dolly.position.y};});
 const checkSpawn=s=>{assert.ok(Math.abs(s.head[0]-s.needle[0])<.01,JSON.stringify(s));assert.ok(s.head[2]-s.radius>s.bench[1]+.045,JSON.stringify(s));assert.ok(s.forward[2]<-.999&&Math.abs(s.forward[0])<.01);assert.ok(Math.hypot(s.pile[0]-s.head[0],s.pile[2]-s.head[2])<.7);assert.ok(Math.hypot(s.needle[0]-s.head[0],s.needle[2]+.16-s.head[2])<.55);assert.ok(Math.hypot(s.body[0]-s.head[0],s.body[2]-s.head[2])<.001);assert.ok(Math.abs(s.head[1]-1.52)<.02);assert.equal(s.floor,0);assert.equal(s.pending,null);};
 if(vr){await vrFrame(page,4);checkSpawn(await spawn());console.log('PASS new-game XR spawn, large tracked offset/yaw, front clearance, reach, child height and body alignment',await spawn());
  for(const [x,z,yaw]of [[-2.8,3.2,-1.1],[5.5,-4.2,.7]]){
   await page.evaluate(({x,z,yaw})=>{const w=window.__tlwh;window.__xrdev.position.set(x,1.8,z);window.__xrdev.quaternion.set(0,Math.sin(yaw/2),0,Math.cos(yaw/2));w.player.xrMove.set(1,0,1);w.player.vel.set(2,2);w.player.xrPending={x:50,z:50,yaw:2};},{x,z,yaw});await vrFrame(page,3);
   await page.evaluate(()=>{const w=window.__tlwh;w.setMode('title');document.querySelector('#scenes [data-n="1"]').click();});await page.waitForFunction(()=>window.__tlwh.mode==='play');await vrFrame(page,4);checkSpawn(await spawn());
  }console.log('PASS direct Scene 1 menu loading after changed room origins, yaw and stale movement/pending offsets');
 }
 for(const edition of ['normal','extra']){
  await page.evaluate(async edition=>{const w=window.__tlwh;w.ctx.edition=edition;w.ui.show('endcard',false);await w.startScene(4);},edition);
  await page.waitForFunction(()=>window.__tlwh.world.phase==='toTable',null,{timeout:120000});
  if(vr){await page.evaluate(()=>{const w=window.__tlwh,t=w.world.placementSurface;w.player.place(t.minX-.3,(t.minZ+t.maxZ)/2,-Math.PI/2,1.52);});await vrFrame(page,3);await placeFoodVR(page);}
  else await page.evaluate(()=>{const w=window.__tlwh;w.interactor.targets.find(t=>t.label==='Put the food down'&&t.enabled()).onPress();});
  await page.evaluate(()=>{const w=window.__tlwh;let t=0;for(let k=0;k<700&&w.world.phase!=='rest';k++){if(w.world.phase==='toMat')w.interactor.targets.find(t=>t.label==='Lie down'&&t.enabled()).onPress();w.world.update(.1,t+=.1,true);}});
  assert.equal(await page.evaluate(()=>window.__tlwh.ctx.foodItem.state),'placed');assert.equal(await page.evaluate(()=>window.__tlwh.world.phase),'rest');
  if(vr){await gripButton(page,'left',1);await gripButton(page,'right',1);}else await page.evaluate(()=>window.__tlwh.player.keys.KeyC=true);
  await page.evaluate(()=>{const w=window.__tlwh;for(let k=0;k<120&&w.mode==='play';k++)w.world.update(.1,k*.1,true);});
  await page.waitForFunction(()=>window.__tlwh.mode==='end'&&document.querySelector('#endcard.show'),null,{timeout:15000});
  if(vr){
   // Reproduce the failure dependency: the 2D surface's CSS transitions do not
   // advance. XR must still draw its fades, rather than copying zero opacity.
   await page.evaluate(()=>{document.querySelectorAll('#endcard .end-stat,#stat-src,#stat-fin').forEach(e=>{e.style.transition='none';e.style.opacity='0';});const r=window.__tlwh.xrRig;r.endBoard.userData.draws=0;r.endBoard.onAfterRender=()=>r.endBoard.userData.draws++;});
   await page.waitForFunction(()=>window.__tlwh.xrRig.endLayout?.blocks.some(b=>b.id==='stat-0a'&&b.a>.15),null,{timeout:10000});
   const early=await page.evaluate(()=>{const r=window.__tlwh.xrRig;return r.endLayout.blocks.find(b=>b.id==='stat-0a').a;});assert.ok(early>0&&early<1,'actual fade-in');
   await page.waitForFunction(()=>window.__tlwh.xrRig.endReady,null,{timeout:30000});await vrFrame(page,3);
   const card=await page.evaluate(()=>{const w=window.__tlwh,r=w.xrRig,V=w.camera.position.constructor,g=r.endCanvas.getContext('2d'),pixels=g.getImageData(0,0,1024,1024).data;let ink=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>32)ink++;return{ids:[...new Set(r.endLayout.blocks.map(b=>b.id))],alpha:r.endLayout.blocks.filter(b=>b.id!=='exit-cue').map(b=>b.a),css:Number(getComputedStyle(document.querySelector('#stat-1')).opacity),ink,draws:r.endBoard.userData.draws,pos:w.camera.worldToLocal(r.endBoard.getWorldPosition(new V())).toArray(),parent:r.endBoard.parent===w.camera,visible:r.endBoard.visible,order:r.endBoard.renderOrder,veil:r.veil.renderOrder,min:Math.min(...r.endLayout.blocks.map(b=>b.y)),max:Math.max(...r.endLayout.blocks.map(b=>b.y+b.height)),png:r.endCanvas.toDataURL(),fault:r.faulted||false};});
   assert.ok(card.ink>15000,JSON.stringify({...card,png:null}));assert.ok(card.draws>10);assert.equal(card.css,0);assert.ok(card.alpha.every(a=>a===1));assert.equal(card.visible,true);assert.equal(card.parent,true);assert.ok(card.order>card.veil);assert.ok(card.min>=40&&card.max<=984);assert.ok(card.pos.every((v,i)=>Math.abs(v-[0,0,-1.9][i])<.002));assert.equal(card.fault,false);
   fs.writeFileSync(ARTIFACT_DIR+'/ending-real-sequence-'+edition+'.png',Buffer.from(card.png.split(',')[1],'base64'));delete card.png;
   console.log('PASS actual Home placement through ending, XR rendered text despite stalled desktop opacity, timed fade/hold, centered plane and safe bounds',edition,card);
   await page.evaluate(()=>{document.querySelectorAll('#endcard [style]').forEach(e=>e.removeAttribute('style'));window.__xrdev.controllers.right.updateButtonValue('trigger',1);});await page.waitForFunction(()=>!window.__tlwh.renderer.xr.isPresenting,null,{timeout:10000});
   assert.equal(await page.evaluate(()=>document.querySelector('#endcard').classList.contains('show')),true);
   // A second complete ending uses a fresh immersive session and sequence clock.
   if(edition==='normal'){await page.evaluate(()=>{window.__tlwh.setMode('title');window.__tlwh.ui.show('endcard',false);document.querySelector('#title').classList.add('show');});await page.locator('#vr-btn').click({force:true});await page.waitForFunction(()=>window.__tlwh.xrRig.endKind==='prologue');await page.evaluate(()=>{window.__tlwh.xrRig.finishPrologue();window.__tlwh.ui.clearPrologue();window.__xrdev.controllers.right.updateButtonValue('trigger',0);});}
  }else{
   await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('#stat-fin')).opacity)===1,null,{timeout:30000});await page.waitForTimeout(500);
   assert.equal(await page.evaluate(()=>document.querySelector('#fade').classList.contains('on')),false);await page.screenshot({path:ARTIFACT_DIR+'/ending-desktop-sequence-'+edition+'.png',timeout:120000});console.log('PASS desktop',edition,'food placement to ending, all text fades in, outer fade lifts and end card remains visible');
  }
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
