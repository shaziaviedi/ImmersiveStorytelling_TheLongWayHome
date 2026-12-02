import assert from 'node:assert/strict';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
import {readXRRuntime,continueVRPrologue} from '../../helpers/vr.mjs';
import {vrFrame,gripButton,handWorld,moveHandWorld} from '../../helpers/physical-vr.mjs';
const beggingOnly=process.argv.includes('begging-only'),standingHeight=process.argv.includes('short')?1.05:1.65;
const b=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage({viewport:{width:800,height:600}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 const runtime=await readXRRuntime();await p.addInitScript({content:runtime+`;const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.controlMode='programmatic';d.position.set(.35,${standingHeight},-.2);d.controllers.left.position.set(.1,1.2,-.4);d.controllers.right.position.set(.6,1.2,-.4);window.__xrdev=d;`});
 await p.goto(TEST_URL+'/?debug&q=low&dtmax=0.05');await p.waitForFunction(()=>window.__tlwh?.built===5&&document.querySelector('#title.show'),null,{timeout:240000});
 const button=await p.locator('#vr-btn').boundingBox();await p.mouse.click(button.x+15,button.y+button.height/2);console.log('Entered simulated Quest prologue',{standingHeight,beggingOnly});
 if(beggingOnly){await p.waitForFunction(()=>window.__tlwh.xrRig.active);await p.evaluate(async()=>{const w=window.__tlwh;w.xrRig.finishPrologue();w.ui.clearPrologue();await w.startScene(2);});}
 else{await continueVRPrologue(p);
 await p.waitForFunction(()=>window.__tlwh.mode==='play'&&window.__tlwh.world.phase==='pick',null,{timeout:180000});
 await p.evaluate(()=>window.__xrdev.controllers.right.updateButtonValue('trigger',1));await vrFrame(p,6);
 assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'pick','trigger cannot pick remotely');
 await p.evaluate(()=>window.__xrdev.controllers.right.updateButtonValue('trigger',0));
 await gripButton(p,'right',1);assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'pick','remote grip cannot pick');await gripButton(p,'right',0);
 const pile=await p.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.world.anchors.leftPile.children.at(-1).getWorldPosition(new V()).toArray();});
 await handWorld(p,'right',pile);await gripButton(p,'right',1);assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'placing');
 const target=await p.evaluate(()=>{const n=window.__tlwh.world.anchors.needle;return[n.x+.04,n.y,n.z+.16];});await moveHandWorld(p,'right',target);
 assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'push');const initial=await p.evaluate(()=>window.__tlwh.world.S.progress);await vrFrame(p,12);
 assert.equal(await p.evaluate(()=>window.__tlwh.world.S.progress),initial,'holding grip without forward movement does not sew');
 await moveHandWorld(p,'right',[target[0],target[1],target[2]-.12]);const partial=await p.evaluate(()=>window.__tlwh.world.S.progress);assert.ok(partial>initial&&partial<1);
 await gripButton(p,'right',0);await vrFrame(p,6);assert.equal(await p.evaluate(()=>window.__tlwh.world.S.progress),partial);
 const position=await p.evaluate(()=>window.__tlwh.world.anchors.piece.position.toArray());await handWorld(p,'right',position);await gripButton(p,'right',1);await moveHandWorld(p,'right',[position[0],position[1],position[2]-.27]);await gripButton(p,'right',0);
 await p.waitForFunction(()=>window.__tlwh.world.S.pieces===1,null,{timeout:30000});
 assert.equal(await p.evaluate(()=>window.__tlwh.world.anchors.rightPile.children[0].children[0].userData.sourceCloth),true);
 console.log('PASS actual XR: remote buttons rejected, proximity grip, carry/place, motion-only sewing, release/re-grab, native fabric completion');
 }
 await p.evaluate(async()=>{const w=window.__tlwh;await w.goTo('street');w.world.S.phase='idle';w.player.place(36.9,10.5,0,1.52);});await vrFrame(p,4);
 await p.evaluate(()=>{const w=window.__tlwh;w.player.settings.hints=false;const s=w.world.S;s.phase='sitting';s.t=0;s.enter=true;});await vrFrame(p,4);
 console.log('Quest begging location reached');
 assert.equal(await p.locator('#hint').textContent(),'Kneel or sit down on the floor to beg.');
 await p.screenshot({path:ARTIFACT_DIR+'/begging-instructions-vr-'+standingHeight+'.png',timeout:120000});
 const base=await p.evaluate(()=>({scale:window.__tlwh.player.dolly.scale.y,standing:window.__tlwh.xrRig.standingHeadY,eye:window.__tlwh.player.eye,y:window.__tlwh.player.dolly.position.y,raw:window.__xrdev.position.y}));
 const seatedDrop=base.raw*.55;
 async function posture(drop,forward=true){await p.evaluate(({drop,forward,raw})=>{const d=window.__xrdev;d.position.y=raw-drop;for(const [name,x]of[['left',-.16],['right',.16]]){d.controllers[name].position.set(d.position.x+x,raw-drop-.42,d.position.z-(forward?.40:0));}},{drop,forward,raw:base.raw});await vrFrame(p,3);}
 const buttons=async(left,right)=>{await p.evaluate(({left,right})=>{window.__xrdev.controllers.left.updateButtonValue('trigger',left);window.__xrdev.controllers.right.updateButtonValue('trigger',right);},{left,right});await vrFrame(p,4);};
 await buttons(1,1);await posture(0,true);await vrFrame(p,25);assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'sitting','standing buttons rejected');
 await p.evaluate(()=>{for(const name of ['left','right'])window.__xrdev.controllers[name].position.y=.1;});await vrFrame(p,25);assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'sitting','lowered controllers alone rejected');
 await p.evaluate(()=>{const w=window.__tlwh;w.player.settings.vrSeatedAlternative=true;w.player.keys.KeyE=true;w.world.setXRBeg(true);w.world.skip();});
 await posture(0,true);await vrFrame(p,25);assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'sitting','saved alternative, desktop E and debug skip do not bypass XR gate');
 await buttons(1,1);await posture(.3,false);await vrFrame(p,25);assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'sitting','shallow standing lean rejected');console.log('PASS simulated Quest standing/desktop/controller-only/shallow-lean rejection');
 await buttons(0,0);await posture(seatedDrop,false);await vrFrame(p,25);assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'sitting','lowered head alone cannot start');
 assert.equal(await p.locator('#hint').textContent(),'Hold both controller buttons to extend your hands.');
 await buttons(1,0);await vrFrame(p,15);assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'sitting','one trigger rejected');console.log('PASS lowered posture alone and one-trigger rejection');
 await buttons(1,1);await p.waitForFunction(()=>window.__tlwh.world.phase==='begging',null,{timeout:30000});
 await p.waitForFunction(()=>window.__tlwh.world.S.beg>.3,null,{timeout:30000});
 assert.equal(await p.evaluate(()=>window.__tlwh.player.dolly.position.y),base.y,'no artificial floor shift while physically sitting');
 assert.equal(await p.evaluate(()=>window.__tlwh.player.eye),base.eye);
 await vrFrame(p,10);assert.equal(await p.evaluate(()=>window.__tlwh.hands.h.every(h=>h.key==='cup')) ,true,'buttons drive existing begging gesture');
 await p.screenshot({path:ARTIFACT_DIR+'/begging-cup-vr-'+standingHeight+'.png',timeout:120000});
 await buttons(0,1);await vrFrame(p,4);assert.equal(await p.evaluate(()=>window.__tlwh.world.S.beg),0,'early release resets full hold');
 await buttons(1,1);await p.waitForFunction(()=>window.__tlwh.world.S.beg>.2);
 await posture(0,true);await vrFrame(p,15);assert.equal(await p.evaluate(()=>window.__tlwh.world.S.beg),0,'standing up resets hold despite both buttons');assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'begging');
 await posture(seatedDrop,false);await p.waitForFunction(()=>window.__tlwh.world.S.beg>.2);
 await p.evaluate(()=>{const w=window.__tlwh,input=w.ctx.xrInput;w.ctx.xrInput=null;w.world.update(.02,0,true);w.ctx.xrInput=input;if(w.world.S.beg!==0||w.world.beggingPosture.ready)throw Error('tracking loss advanced begging');});
 // Advance the production scene clock with the sampled tracked pose. Software
 // rendering can take over two wall-clock minutes to deliver 13 game seconds.
 const held=await p.evaluate(()=>{const s=window.__tlwh.world;for(let i=0;i<360&&s.phase==='begging';i++)s.update(.05,i*.05,true);return{phase:s.phase,beg:s.S.beg,ready:s.beggingPosture.ready};});assert.equal(held.phase,'standUp',JSON.stringify(held));await vrFrame(p,15);assert.equal(await p.evaluate(()=>window.__tlwh.world.phase),'standUp','completion waits for comfortable physical standing');
 await buttons(0,0);await posture(0,false);await p.waitForFunction(()=>window.__tlwh.world.phase==='toSteal',null,{timeout:30000});
 assert.equal(await p.evaluate(()=>window.__tlwh.player.xrPostureLock),false);assert.equal(await p.evaluate(()=>window.__tlwh.player.canMove),true);assert.equal(await p.evaluate(()=>window.__tlwh.player.eye),base.eye);assert.equal(await p.evaluate(()=>window.__tlwh.player.dolly.position.y),base.y);
 assert.equal(await p.evaluate(()=>window.__tlwh.player.dolly.scale.y),base.scale);assert.equal(await p.evaluate(()=>window.__tlwh.xrRig.standingHeadY),base.standing);
 console.log('PASS emulated Quest begging: standing/legacy/desktop bypasses rejected, lowered head AND two triggers, cup gesture, release/standing/tracking-loss reset, completion and normal height');
 // Existing locomotion input cancels without advancing story or moving the camera.
 await p.evaluate(()=>{const s=window.__tlwh.world.S;s.phase='sitting';s.t=0;s.enter=true;});await vrFrame(p,4);
 const beforeCancel=await p.evaluate(()=>window.__tlwh.player.dolly.position.toArray());
 await p.evaluate(()=>window.__xrdev.controllers.left.updateAxes('thumbstick',0,-1));await p.waitForFunction(()=>window.__tlwh.world.phase==='toBeg',null,{timeout:30000});await p.evaluate(()=>window.__xrdev.controllers.left.updateAxes('thumbstick',0,0));await vrFrame(p,3);
 assert.equal(await p.evaluate(()=>window.__tlwh.world.S.beg),0);assert.equal(await p.evaluate(()=>window.__tlwh.player.xrPostureLock),false);assert.equal(await p.evaluate(()=>window.__tlwh.player.canMove),true);
 const afterCancel=await p.evaluate(()=>window.__tlwh.player.dolly.position.toArray());assert.ok(Math.abs(afterCancel[1]-beforeCancel[1])<.001,'cancelling never moves camera height');
 assert.equal(await p.locator('#vr-seated-alternative').count(),0,'contradictory settings option removed');
 console.log('PASS emulated Quest safe cancellation through existing walk stick without narrative advancement');
 // Verify actual locomotion after rising/cancelling, rather than only canMove.
 const beforeWalk=await p.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.player.headWorld(new V()).toArray();});
 await p.evaluate(()=>window.__xrdev.controllers.left.updateAxes('thumbstick',0,-.65));await vrFrame(p,12);
 await p.evaluate(()=>window.__xrdev.controllers.left.updateAxes('thumbstick',0,0));await vrFrame(p,4);
 const afterWalk=await p.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.player.headWorld(new V()).toArray();});
 assert.ok(Math.hypot(afterWalk[0]-beforeWalk[0],afterWalk[2]-beforeWalk[2])>.03,'walk stick moves player after begging');
 assert.ok(Math.abs(afterWalk[1]-beforeWalk[1])<.002,'walking preserves restored standing head height');
 console.log('PASS simulated Quest actual walking after begging with stable headset height');
 await p.evaluate(()=>window.__tlwh.renderer.xr.getSession().end());
 await p.waitForFunction(()=>!window.__tlwh.player.xrPostureLock,null,{timeout:10000});
 await p.waitForFunction(()=>!window.__tlwh.player.xr,null,{timeout:10000});
 const desktop=await p.evaluate(async()=>{
  const w=window.__tlwh;await w.startScene(2);const s=w.world;
  s.S.phase='sitting';s.S.t=0;s.S.enter=true;w.player.keys={};
  for(let i=0;i<40;i++)s.update(.05,i*.05,true);const seated=s.phase;
  w.player.keys.KeyE=true;for(let i=0;i<280&&s.phase==='begging';i++)s.update(.05,i*.05,true);const complete=s.phase;
  w.player.keys.KeyE=false;for(let i=0;i<30&&s.phase==='standUp';i++)s.update(.05,i*.05,true);
  return{seated,complete,phase:s.phase,eye:w.player.eye,canMove:w.player.canMove};
 });assert.deepEqual(desktop,{seated:'begging',complete:'standUp',phase:'toSteal',eye:1.52,canMove:true});
 console.log('PASS desktop existing sit/hold-E/stand narrative path after leaving XR');
 assert.deepEqual(errors,[]);console.log('PASS no runtime errors');
}catch(error){console.log('XR diagnostic',await p.evaluate(()=>{const w=window.__tlwh;return{phase:w?.world?.phase,mode:w?.mode,input:w?.ctx.xrInput,physical:w?.world?.physicalSewing,errors:document.querySelector('#error')?.textContent};}).catch(()=>null));throw error;}finally{await b.close();}
