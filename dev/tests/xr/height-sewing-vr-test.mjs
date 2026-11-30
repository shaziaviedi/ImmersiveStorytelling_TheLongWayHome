import assert from 'node:assert/strict';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
import {readXRRuntime} from '../../helpers/vr.mjs';
import {vrFrame,gripButton,handWorld,moveHandWorld} from '../../helpers/physical-vr.mjs';
const browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:900,height:650}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.addInitScript({content:await readXRRuntime()+`;const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.controlMode='programmatic';d.position.set(.4,1.1,-.3);d.quaternion.set(0,.1986693,0,.9800666);d.controllers.left.position.set(.1,1.4,-.5);d.controllers.right.position.set(.6,1.4,-.5);window.__xrdev=d;`});
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.05');await page.waitForFunction(()=>window.__tlwh?.built===5&&document.querySelector('#title.show'),null,{timeout:240000});await page.locator('#vr-btn').click();await page.waitForFunction(()=>window.__tlwh.xrRig.endMode);await vrFrame(page,4);
 await page.evaluate(()=>{const w=window.__tlwh;if(w.xrRig.height.ready)throw Error('calibrated before the user finished preparing');window.__xrdev.position.y=1.95;});await vrFrame(page,4);
 await page.evaluate(()=>{const w=window.__tlwh;w.xrRig.finishPrologue();w.ui.clearPrologue();});
 const snapshot=()=>page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return{head:w.player.headWorld(new V()).toArray(),rig:w.player.dolly.position.toArray(),scale:w.player.dolly.scale.toArray(),floor:new V(0,0,0).applyMatrix4(w.player.dolly.matrixWorld).y,bodyHeight:w.xrRig.bodyHeight,standing:w.xrRig.standingHeadY,foodScale:w.ctx.foodItem.object.getWorldScale(new V()).toArray()};});
 let expectedScale;
 for(const n of [1,2,3,4,1,2,3,4]){
  await page.evaluate(n=>window.__tlwh.startScene(n),n);await vrFrame(page,4);const before=await snapshot();expectedScale??=before.scale;
  assert.ok(Math.abs(before.head[1]-1.52)<.015,JSON.stringify(before));assert.equal(before.floor,0);assert.deepEqual(before.scale,expectedScale);if(n>=3)assert.ok(before.foodScale.every(v=>Math.abs(v-1)<1e-6),'food retains world scale');
  // Change the desktop/cinematic eye repeatedly while physically crouched. None may recalibrate XR.
  await page.evaluate(()=>{const w=window.__tlwh;w.player.eye=.82;w.player.xrRecalibrate=true;window.__xrdev.position.y=1.45;w.xrRig.recalibrate();});await vrFrame(page,4);const crouch=await snapshot();assert.ok(Math.abs(crouch.head[1]-(1.52-.5*expectedScale[0]))<.015);assert.deepEqual(crouch.scale,expectedScale);assert.equal(crouch.floor,0);
  await page.evaluate(()=>{window.__xrdev.position.y=1.95;window.__tlwh.player.eye=1.52;window.__tlwh.xrRig.recalibrate();});await vrFrame(page,4);const end=await snapshot();assert.ok(Math.abs(end.head[1]-1.52)<.015);assert.equal(end.floor,0);console.log('PASS Quest scene',n,'begin/end, physical crouch/stand, scene eye changes and recalibration requests',end);
 }
 // Physical begging must not redefine stature on completion.
 await page.evaluate(async()=>{const w=window.__tlwh;await w.startScene(2);w.world.S.phase='sitting';w.world.S.t=0;w.world.S.enter=true;for(const c of Object.values(window.__xrdev.controllers))c.updateButtonValue('trigger',1);});await vrFrame(page,3);
 await page.evaluate(()=>{window.__xrdev.position.y=1.45;});await page.waitForFunction(()=>window.__tlwh.world.phase==='begging',null,{timeout:30000});
 await page.evaluate(()=>window.__tlwh.world.S.beg=13.1);await page.waitForFunction(()=>window.__tlwh.world.phase==='standUp',null,{timeout:30000});
 await page.evaluate(()=>{window.__xrdev.position.y=1.95;for(const c of Object.values(window.__xrdev.controllers))c.updateButtonValue('trigger',0);});await page.waitForFunction(()=>window.__tlwh.world.phase==='toSteal',null,{timeout:30000});await vrFrame(page,4);assert.ok(Math.abs((await snapshot()).head[1]-1.52)<.015);assert.equal(await page.evaluate(()=>window.__tlwh.player.xrPostureLock),false);console.log('PASS physical begging cannot poison standing height');
 await page.evaluate(()=>window.__tlwh.startScene(1));await page.waitForFunction(()=>window.__tlwh.world.phase==='pick',null,{timeout:120000});
 const anchors=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor,s=w.world;return{pile:s.anchors.leftPile.children.at(-1).getWorldPosition(new V()).toArray(),needle:s.anchors.needle.toArray(),head:w.player.headWorld(new V()).toArray(),spawn:s.anchors.vrSeat};});
 assert.ok(Math.abs(anchors.head[0]-anchors.needle[0])<.01);assert.ok(anchors.head[2]>1.85&&anchors.head[2]<2);assert.ok(Math.hypot(anchors.pile[0]-anchors.head[0],anchors.pile[2]-anchors.head[2])<.7);
 await gripButton(page,'right',0);await handWorld(page,'right',[anchors.pile[0],anchors.pile[1]+.10,anchors.pile[2]]);await gripButton(page,'right',1);assert.equal(await page.evaluate(()=>window.__tlwh.world.phase),'placing');
 const slot=[anchors.needle[0]+.04,anchors.needle[1],anchors.needle[2]+.16];
 // Release a carry before feeding. Its realistic mesh must stay above the machine plate.
 await moveHandWorld(page,'right',[slot[0],slot[1]+.15,slot[2]+.10]);await gripButton(page,'right',0);
 let settled=await page.evaluate(()=>{const w=window.__tlwh,s=w.world,p=s.anchors.piece;p.updateWorldMatrix(true,true);p.geometry.computeBoundingBox();return{y:p.position.y,mode:s.physicalSewing.mode,progress:s.S.progress,position:p.position.toArray()};});assert.ok(settled.y>=anchors.needle[1]-.001);assert.equal(settled.progress,0);
 await handWorld(page,'right',settled.position);await gripButton(page,'right',1);await moveHandWorld(page,'right',slot);await page.waitForFunction(()=>window.__tlwh.world.phase==='push',null,{timeout:10000});const positioned=await page.evaluate(()=>window.__tlwh.world.S.progress);assert.ok(positioned<.3,'positioning alone does not complete sewing');await vrFrame(page,10);assert.equal(await page.evaluate(()=>window.__tlwh.world.S.progress),positioned,'stationary grip does not sew');
 const feedStart=await page.evaluate(()=>window.__tlwh.ctx.xrInput.hands[1].position.toArray());
 await moveHandWorld(page,'right',[feedStart[0],feedStart[1],feedStart[2]-.10]);assert.ok(await page.evaluate(()=>window.__tlwh.world.S.progress)>.3);await moveHandWorld(page,'right',[feedStart[0],feedStart[1],feedStart[2]-.24]);await gripButton(page,'right',0);
 await page.waitForFunction(()=>window.__tlwh.world.S.pieces===1,null,{timeout:30000});const final=await snapshot();assert.ok(Math.abs(final.head[1]-1.52)<.015);await page.screenshot({path:ARTIFACT_DIR+'/child-height-sewing-vr.png',timeout:120000});console.log('PASS close VR workstation, elevated release, guide re-grab, motion-only 22cm feed and one native fabric completion',{anchors,settled,final});
 await page.evaluate(()=>window.__tlwh.renderer.xr.getSession().end());assert.equal(await page.evaluate(()=>window.__tlwh.player.dolly.scale.x),1);assert.deepEqual(errors,[]);
}catch(e){console.log('height/sewing diagnostic',await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return{scene:w.world.name,phase:w.world.phase,head:w.player.headWorld(new V()).toArray(),rig:w.player.dolly.position.toArray(),scale:w.player.dolly.scale.toArray(),sewing:w.spaces[0].physicalSewing,input:w.ctx.xrInput};}).catch(()=>null));throw e;}finally{await browser.close();}
