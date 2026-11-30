import assert from 'node:assert/strict';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
import {readXRRuntime} from '../../helpers/vr.mjs';
import {vrFrame} from '../../helpers/physical-vr.mjs';
const vr=process.argv.includes('vr'),browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:900,height:650}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 if(vr)await page.addInitScript({content:await readXRRuntime()+`;const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.controlMode='programmatic';d.position.set(4.5,1.7,-3.5);d.quaternion.set(0,.1986693,0,.9800666);d.controllers.left.position.set(4.2,1.2,-3.8);d.controllers.right.position.set(4.8,1.2,-3.8);window.__xrdev=d;`});
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.25');await page.waitForFunction(()=>window.__tlwh?.built===5&&document.querySelector('#title.show'),null,{timeout:240000});
 if(vr){await page.locator('#vr-btn').click();await page.waitForFunction(()=>window.__tlwh.xrRig.endMode,null,{timeout:30000});await page.evaluate(()=>{const w=window.__tlwh;w.xrRig.finishPrologue();w.ui.clearPrologue();});}
 await page.evaluate(()=>window.__tlwh.startScene(3));if(vr)await vrFrame(page,4);
 const capture=await page.evaluate(()=>{
  const w=window.__tlwh,s=w.world,p=w.player,V=w.camera.position.constructor,fail=[],check=(v,msg)=>{if(!v)fail.push(msg);},step=()=>{w.ctx.refreshColliders();p.constrainTrackedBody(.025);s.update(.025,0,true);w.ctx.refreshColliders();p.update(.025);};w.ctx.noCatch=false;p.keys={};p.xrMove.set(0,0,0);
  // Natural stationary capture, using real seeded police and production detection.
  let frames=0;for(;frames<1600&&s.phase==='chase';frames++)step();
  check(s.phase==='caught','stationary player is actually caught: '+JSON.stringify({phase:s.phase,body:p.collisionPosition(new V()).toArray(),police:w.pursuit.figs.map(f=>f.position.toArray())}));
  check(s.S.captureCount===1,'one capture event');check(p.canMove===false,'movement frozen during caught fade');
  for(let i=0;i<55;i++)step();
  check(s.phase==='chase','caught resumes chase');check(p.canMove,'movement restored');check(s.S.captureCount===1,'no duplicate reset');
  check(p.collisionPosition(new V()).distanceTo(new V(41.2,p.collisionPosition(new V()).y,8.3))<.08,'correct checkpoint body');
  check(w.pursuit.figs[0].position.distanceTo(new V(41.2,0,8.3))>5,'police safely behind checkpoint');
  const cpChecks=[];
  for(const [cp,x,z,yaw]of [[1,52.7,6.5,0],[2,54.5,-4.7,-Math.PI/2],[3,66.7,-2.5,Math.PI],[4,68.5,12.7,-Math.PI/2]]){
   p.place(x,z,yaw,p.eye);p.constrainTrackedBody();p.update(0);s.S.phase='chase';s.S.cp=cp;s.S.captureGrace=0;s.S.inLoop=false;s.S.hide='none';s.lanes.S.safe=false;
   const point=p.collisionPosition(new V());w.pursuit.trail=[new V(point.x,0,point.z)];w.pursuit.idx=w.pursuit.figs.map(()=>0);w.pursuit.previousBody=null;w.pursuit.figs.forEach(f=>f.position.set(x,0,z));
   const count=s.S.captureCount;step();check(s.phase==='caught','checkpoint '+cp+' capture');
   for(let i=0;i<55;i++)step();
   const body=p.collisionPosition(new V());check(Math.hypot(body.x-x,body.z-z)<.08,'checkpoint '+cp+' reset position');check(s.S.cp===cp,'checkpoint preserved '+cp);check(s.phase==='chase'&&s.S.captureCount===count+1,'checkpoint '+cp+' single reset');check(s.lanes.S.knocks===0&&s.lanes.S.alive,'door interaction re-enabled after catch');check(w.pursuit.figs[0].position.distanceTo(new V(x,0,z))>4,'checkpoint '+cp+' safe pursuer gap');cpChecks.push({cp,body:body.toArray(),police:w.pursuit.figs[0].position.toArray()});
   let recatch=0;for(;recatch<1200&&s.phase==='chase';recatch++)step();check(s.phase==='caught','checkpoint '+cp+' pursuers can catch again along route: '+JSON.stringify(w.pursuit.figs.map(f=>f.position.toArray())));
   for(let i=0;i<55;i++)step();check(s.phase==='chase','checkpoint '+cp+' repeated catch resumes');
  }
  // Resume at first corridor for render/physical collision checks.
  s.S.phase='idle';p.place(46,8.3,-Math.PI/2,1.52);p.canMove=false;p.vel.set(0,0);w.ctx.refreshColliders();p.constrainTrackedBody();p.update(0);
  return{fail,frames,cpChecks};
 });assert.deepEqual(capture.fail,[]);console.log('PASS',vr?'tracked Quest':'desktop','production stationary capture and all five checkpoint resets',capture);
 if(vr){
  await vrFrame(page,3);
  const initial=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return{body:w.player.collisionPosition(new V()).toArray(),head:w.player.headWorld(new V()).toArray(),rig:w.player.dolly.position.toArray()};});assert.ok(Math.hypot(initial.head[0]-initial.rig[0],initial.head[2]-initial.rig[2])>3,'large physical tracking origin');
  const physicalDelta=async(x,z)=>{await page.evaluate(({x,z})=>{const w=window.__tlwh,V=w.camera.position.constructor,delta=new V(x,0,z).applyQuaternion(w.player.dolly.quaternion.clone().invert()).divide(w.player.dolly.scale),d=window.__xrdev;d.position.set(d.position.x+delta.x,d.position.y,d.position.z+delta.z);},{x,z});await vrFrame(page,4);};
  await physicalDelta(0,-6);
  const south=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return{head:w.player.headWorld(new V()).toArray(),body:w.player.collisionPosition(new V()).toArray(),eyes:w.renderer.xr.getCamera().cameras.map(c=>c.matrixWorld.elements.slice(12,15))};});
  assert.ok(south.head[2]>=7.259&&south.head[2]<7.28,JSON.stringify(south));assert.ok(Math.abs(south.head[1]-initial.head[1])<.003);assert.ok(Math.hypot(south.head[0]-south.body[0],south.head[2]-south.body[2])<.002);assert.ok(south.eyes.every(e=>e[2]>7.2),JSON.stringify(south));
  await physicalDelta(0,-3);await physicalDelta(1,0);
  let h=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.player.headWorld(new V()).toArray();});assert.ok(h[0]>46.9&&h[2]>=7.259,'slide physically along wall without crossing');
  await physicalDelta(0,1);h=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.player.headWorld(new V()).toArray();});assert.ok(h[2]>8.2,'moving away from wall releases normally');
  // Genuine tracked stick input into the opposite wall, after room-scale correction.
  await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;w.player.canMove=true;const f=w.camera.getWorldDirection(new V());f.y=0;f.normalize();const right=new V(-f.z,0,f.x),d=new V(0,0,1);window.__xrdev.controllers.left.updateAxes('thumbstick',d.dot(right),-d.dot(f));});
  await page.waitForFunction(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.player.headWorld(new V()).z>9.32;},null,{timeout:30000});await vrFrame(page,4);
  await page.evaluate(()=>window.__xrdev.controllers.left.updateAxes('thumbstick',0,0));await vrFrame(page,3);
  const north=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.player.headWorld(new V()).toArray();});assert.ok(north[2]<=9.341,JSON.stringify(north));
  await page.evaluate(()=>window.__xrdev.controllers.right.updateAxes('thumbstick',1,0));await vrFrame(page,3);await page.evaluate(()=>window.__xrdev.controllers.right.updateAxes('thumbstick',0,0));await vrFrame(page,3);
  const turned=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.player.headWorld(new V()).toArray();});assert.ok(Math.hypot(turned[0]-north[0],turned[2]-north[2])<.03,'snap turning stays anchored near wall');
  await page.evaluate(()=>{window.__tlwh.setMode('paused');});await physicalDelta(0,5);
  const paused=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.player.headWorld(new V()).toArray();});assert.ok(paused[2]<=9.341,'pause cannot bypass wall');
  await page.evaluate(()=>{window.__tlwh.xrRig.blurred=true;});await physicalDelta(0,5);
  const blurred=await page.evaluate(()=>{const w=window.__tlwh,V=w.camera.position.constructor;return w.player.headWorld(new V()).toArray();});assert.ok(blurred[2]<=9.341,'headset menu cannot bypass wall');
  await page.evaluate(()=>{window.__tlwh.xrRig.blurred=false;window.__tlwh.setMode('play');});await vrFrame(page,3);
  await page.screenshot({path:ARTIFACT_DIR+'/chase-collision-vr.png',timeout:120000});console.log('PASS current-frame physical sweeps, >3m tracking origin, no headset/body discrepancy, stereo eyes, wall sliding, stick wall collision and snap turn', {initial,south,north,turned});
  await page.evaluate(()=>window.__tlwh.renderer.xr.getSession().end());
 }else{
  const motor=await page.evaluate(()=>{const w=window.__tlwh,p=w.player,V=w.camera.position.constructor;p.canMove=true;p.yaw=0;p.keys={KeyW:true};p.update(3);const a=p.collisionPosition(new V()).toArray();p.yaw=Math.PI;p.update(3);p.keys={};return{south:a,north:p.collisionPosition(new V()).toArray()};});assert.ok(motor.south[2]>=7.259&&motor.south[2]<7.28);assert.ok(motor.north[2]<=9.341&&motor.north[2]>9.32,JSON.stringify(motor));console.log('PASS desktop large-step sweeps cannot tunnel through alley walls',motor);
  await page.evaluate(()=>window.__tlwh.startScene(3));
  const escape=await page.evaluate(()=>{
   const w=window.__tlwh,p=w.player,s=w.world,V=w.camera.position.constructor,points=[[52.7,8.3],[52.7,-4.7],[66.7,-4.7],[66.7,12.7],[81.3,12.7]];w.ctx.noCatch=false;let index=0,frames=0;
   for(;frames<6000&&index<points.length&&s.phase==='chase';frames++){
    const h=p.collisionPosition(new V()),[x,z]=points[index],dx=x-h.x,dz=z-h.z,d=Math.hypot(dx,dz);if(d<.1){index++;continue;}
    if(s.lanes.S.grab&&!s.lanes.S.grab.free&&frames%4===0)w.interactor.anyPress();
    p.yaw=Math.atan2(-dx,-dz);p.keys={KeyW:true,ShiftLeft:true};w.ctx.refreshColliders();s.update(.025,frames*.025,true);w.ctx.refreshColliders();p.update(Math.min(.025,d/(p.run*p.speedScale)));
   }p.keys={};p.vel.set(0,0);return{index,frames,captures:s.S.captureCount,phase:s.phase,body:p.collisionPosition(new V()).toArray()};
  });assert.equal(escape.index,5,JSON.stringify(escape));assert.equal(escape.captures,0);console.log('PASS desktop running/jogging escapes active pursuers along all five corridors',escape);
  await page.evaluate(()=>{const w=window.__tlwh,t=w.interactor.targets.find(t=>t.label==='Knock'&&t.enabled());if(!t)throw Error('No reachable Home knock target');t.onPress();t.onPress();t.onPress();});
  await page.waitForFunction(()=>window.__tlwh.world.name==='home',null,{timeout:30000});console.log('PASS desktop escape opens Home through existing knock and transition callbacks');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
