import assert from 'node:assert/strict';
import {atHomeArrival,HOME} from '../../../src/config/home-layout.js';
import {withinFoodPlacement} from '../../../src/systems/physical/food-placement.mjs';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
import {readXRRuntime} from '../../helpers/vr.mjs';
import {vrFrame,gripButton,handWorld} from '../../helpers/physical-vr.mjs';
for(const y of [.4,1.52,2.1]){assert.ok(atHomeArrival({x:80.6,z:12.7,y}));assert.ok(atHomeArrival({x:HOME.x0+.7,z:12.7,y}));assert.ok(atHomeArrival({x:HOME.x0+2,z:14,y}));assert.ok(!atHomeArrival({x:HOME.x0-4,z:12.7,y}));}
assert.ok(withinFoodPlacement({x:0,z:0,y:1.1},{minX:-.3,maxX:.3,minZ:-.3,maxZ:.3,y:.4}));assert.ok(!withinFoodPlacement({x:1,z:0,y:1},{minX:-.3,maxX:.3,minZ:-.3,maxZ:.3,y:.4}));
const vr=process.argv.includes('vr'),browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:900,height:650}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 if(vr)await page.addInitScript({content:await readXRRuntime()+`;const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.controlMode='programmatic';d.position.set(4.5,1.7,-3.5);d.quaternion.set(0,.1986693,0,.9800666);d.controllers.left.position.set(4.2,1.2,-3.8);d.controllers.right.position.set(4.8,1.2,-3.8);window.__xrdev=d;`});
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.25');await page.waitForFunction(()=>window.__tlwh?.built===5&&document.querySelector('#title.show'),null,{timeout:240000});
 if(vr){await page.locator('#vr-btn').click();await page.waitForFunction(()=>window.__tlwh.xrRig.endMode,null,{timeout:30000});await page.evaluate(()=>{const w=window.__tlwh;w.xrRig.finishPrologue();w.ui.clearPrologue();});}
 for(const [x,z,rawY]of [[81.4,12.4,1.7],[82.65,12.95,1.1],[83.1,14.1,2.05]]){
  if(vr)await page.evaluate(y=>{window.__xrdev.position.y=y;},rawY);
  await page.evaluate(()=>window.__tlwh.startScene(3));if(vr)await vrFrame(page,3);
  const before=await page.evaluate(async({x,z})=>{
   const w=window.__tlwh,s=w.world,food=w.ctx.foodItem;w.ctx.noCatch=false;
   const uuid=food.object.uuid;s.lanes.forceOpen();s.lanes.S.safe=false;
   w.player.place(x,z,-Math.PI/2,1.52);w.player.vel.set(0,0);w.pursuit.figs.forEach(f=>f.position.set(x,0,z));
   s.update(.025,0,true);const immediately={ended:s.S.ended,phase:s.phase,active:w.pursuit.active,visible:w.pursuit.figs.some(f=>f.visible),trail:w.pursuit.trail.length};
   return{uuid,immediately};
  },{x,z});
  assert.deepEqual(before.immediately,{ended:true,phase:'done',active:false,visible:false,trail:0});
  await page.waitForFunction(()=>window.__tlwh.world.name==='home');if(vr)await vrFrame(page,3);
  const after=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;for(let i=0;i<30;i++)w.world.update(.025,i*.025,true);return{body:w.player.headWorld(new V()).toArray(),active:w.pursuit.active,capture:w.pursuit.canCapture(),trail:w.pursuit.trail.length,visible:w.pursuit.figs.some(f=>f.visible),uuid:w.ctx.foodItem.object.uuid,food:w.ctx.foodItem.state,done:w.spaces[2].S.ended,phase:w.spaces[2].phase,grace:w.spaces[2].S.captureGrace};});
  assert.equal(after.food,'carried');assert.equal(after.uuid,before.uuid);assert.equal(after.done,true);assert.equal(after.phase,'done');assert.equal(after.active,false);assert.equal(after.capture,false);assert.equal(after.trail,0);assert.equal(after.visible,false);assert.equal(after.grace,0);assert.ok(after.body[0]>82.6&&after.body[0]<83.1);assert.ok(Math.abs(after.body[2]-12.64974)<.1);console.log('PASS',vr?'Quest':'desktop','arrival from approach/inside, escape before capture, completed chase, correct spawn and retained meal',{x,z,after});
 }
 if(vr){
  await page.evaluate(()=>{window.__xrdev.position.y=1.7;});await vrFrame(page,3);
  for(const edition of ['normal','extra']){
   await page.evaluate(async edition=>{const w=window.__tlwh;w.ctx.edition=edition;await w.startScene(4);w.world.S.phase='arrive';w.world.S.t=.8;w.world.S.enter=false;w.player.eye=1.52;w.player.canMove=true;},edition);await vrFrame(page,3);
   const initial=await page.evaluate(()=>{const w=window.__tlwh,f=w.ctx.foodItem,V=w.camera.position.constructor;return{uuid:f.object.uuid,materials:f.materials.map(m=>m.uuid),head:w.player.headWorld(new V()).toArray(),surface:w.world.placementSurface,target:w.world.anchors.meal.getWorldPosition(new V()).toArray()};});
   assert.equal(await page.evaluate(()=>{const w=window.__tlwh;return w.ctx.foodItem.object.parent===w.hands.xr.grips[0];}),true);
   // A release far from the table never places the meal.
   await handWorld(page,'left',[initial.head[0]+.15,1.05,initial.head[2]]);
   await gripButton(page,'left',1);await gripButton(page,'left',0);assert.equal(await page.evaluate(()=>window.__tlwh.ctx.foodItem.state),'carried');
   // Put the actual plate over an off-centre part of the table at normal standing hand height.
   await page.evaluate(surface=>{const w=window.__tlwh;w.player.place(surface.minX-.29,(surface.minZ+surface.maxZ)/2,-Math.PI/2,1.52);},initial.surface);await vrFrame(page,3);
   const target=[initial.surface.minX+.08,Math.max(initial.surface.y+.1,1.05),initial.target[2]+.1];
   // Move the real tracked controller by the measured plate offset, including its native grip pose.
   await page.evaluate(target=>{const w=window.__tlwh,V=w.camera.position.constructor;w.ctx.foodItem.update();const delta=new V(...target).sub(w.ctx.foodItem.object.getWorldPosition(new V())).applyQuaternion(w.player.dolly.quaternion.clone().invert()),c=window.__xrdev.controllers.left;c.position.set(c.position.x+delta.x,c.position.y+delta.y,c.position.z+delta.z);},target);await vrFrame(page,3);await gripButton(page,'left',1);await vrFrame(page,3);
   const ready=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return{cue:w.world.anchors.placementCue.visible,near:w.ctx.foodItem.near(w.world.anchors.meal,w.world.placementSurface),plate:w.ctx.foodItem.object.getWorldPosition(new V()).toArray(),head:w.player.headWorld(new V()).toArray(),rig:w.player.dolly.position.toArray()};});assert.equal(ready.near,true,JSON.stringify({initial,ready}));assert.equal(ready.cue,true);assert.ok(Math.hypot(...ready.plate.map((v,i)=>v-ready.head[i]))<.85,'standing hand remains within normal arm reach');assert.ok(Math.abs(ready.head[1]-initial.head[1])<.01,'no physical crouch or height change');
   await page.screenshot({path:ARTIFACT_DIR+'/food-standing-ready-'+edition+'.png',timeout:120000});
   await gripButton(page,'left',0);await vrFrame(page,3);
   const placed=await page.evaluate(()=>{const w=window.__tlwh,f=w.ctx.foodItem,V=w.camera.position.constructor;for(let i=0;i<30;i++)w.world.update(.02,i*.02,true);f.update();const g=f.model.children.find(o=>o.isMesh)||f.model;g.geometry?.computeBoundingBox();const B=w.world.referenceData.box;return{uuid:f.object.uuid,state:f.state,materials:f.materials.map(m=>m.uuid),parent:f.object.parent===w.world.anchors.meal,count:w.world.anchors.meal.children.length,phase:w.world.phase,head:w.player.headWorld(new V()).toArray(),rig:w.player.dolly.position.toArray(),bottom:B(f.object).min.y,surface:w.world.placementSurface.y,cue:w.world.anchors.placementCue.visible,police:w.pursuit.figs.some(f=>f.visible),active:w.pursuit.active};});
   assert.equal(placed.state,'placed');assert.equal(placed.parent,true);assert.equal(placed.count,1);assert.equal(placed.uuid,initial.uuid);assert.deepEqual(placed.materials,initial.materials);assert.equal(placed.phase,'giving');assert.equal(placed.cue,false);assert.equal(placed.police,false);assert.equal(placed.active,false);assert.ok(placed.bottom>=placed.surface-.001);assert.ok(ready.rig.every((v,i)=>Math.abs(v-placed.rig[i])<.002));console.log('PASS Quest',edition,'standing off-centre grip-release placement during arrival, cue, original asset/materials, correct surface, one narrative handoff', {initial,ready,placed});
  }
  await page.evaluate(()=>window.__tlwh.renderer.xr.getSession().end());
 }else{
  await page.evaluate(()=>{const w=window.__tlwh;w.world.S.phase='toTable';w.interactor.targets.find(t=>t.label==='Put the food down'&&t.enabled()).onPress();w.world.update(.01,0,true);w.world.update(1,1,true);});
  assert.equal(await page.evaluate(()=>window.__tlwh.ctx.foodItem.state),'placed');console.log('PASS desktop original food handoff');
 }
 assert.deepEqual(errors,[]);
}catch(e){console.log('HOME diagnostic',await page.evaluate(()=>{const w=window.__tlwh;return{scene:w.world.name,phase:w.world.phase,food:w.ctx.foodItem.state,input:w.ctx.xrInput,surface:w.spaces.find(s=>s.name==='home').placementSurface};}).catch(()=>null));throw e;}finally{await browser.close();}
