import assert from 'node:assert/strict';
import {Group,Vector3,Vector2,PerspectiveCamera} from 'three';
import {Player} from '../../../src/systems/player.js';
import {XRHeight,CHILD_EYE_HEIGHT} from '../../../src/systems/physical/xr-height.mjs';
for(const stature of [1.25,1.65,1.95,2.2]){
 const h=new XRHeight(),rig=new Group();assert.ok(h.calibrate(stature));h.apply(rig);
 assert.ok(Math.abs(stature*rig.scale.y+rig.position.y-CHILD_EYE_HEIGHT)<1e-8);assert.equal(rig.position.y,0);
 const original=rig.scale.clone();for(let i=0;i<20;i++){assert.equal(h.calibrate(stature-.5),false);h.apply(rig);assert.ok(rig.scale.equals(original));assert.equal(rig.position.y,0);}
 assert.ok(Math.abs((stature-.4)*rig.scale.y-CHILD_EYE_HEIGHT+.4*h.scale)<1e-8);
 assert.equal(h.standing,stature);assert.ok(rig.localToWorld(new Vector3(0,0,0)).length()<1e-8);
}
const local=new XRHeight(),fallback=new Group();local.calibrate(0,'local');local.apply(fallback);assert.ok(Math.abs(fallback.localToWorld(new Vector3(0,-1.65,0)).y)<1e-8);assert.ok(Math.abs(fallback.localToWorld(new Vector3()).y-CHILD_EYE_HEIGHT)<1e-8);
console.log('PASS stable floor-anchored XR child scale: short/tall users, scene-independent calibration, physical crouch/stand and local reference fallback');

// Exercise production placement math without DOM or emulated input. Real XR
// origins can be metres away and point in any direction inside a play space.
for(const [x,z,yaw,stature] of [[4.5,-3.5,1.3,1.8],[-2.8,3.2,-1.1,1.65],[5.5,-4.2,.7,2.1]]){
 const p=Object.create(Player.prototype);p.dolly=new Group();p.camera=new PerspectiveCamera();p.dolly.add(p.camera);
 Object.assign(p,{xr:true,xrPoseOK:true,sceneCollision:true,body:new Vector3(),vel:new Vector2(2,2),xrMove:new Vector3(1,0,1),teleportVersion:0,xrPending:{x:50,z:50,yaw:2}});
 const h=new XRHeight();h.calibrate(stature);h.apply(p.dolly);p.camera.position.set(x,stature,z);p.camera.rotation.set(0,yaw,0,'YXZ');
 for(let n=0;n<3;n++){
  p.place(-6.64,1.91,0,1.52);const head=p.headWorld(new Vector3()),forward=p.forward(new Vector3()),body=p.collisionPosition(new Vector3());
  assert.ok(head.distanceTo(new Vector3(-6.64,1.52,1.91))<1e-8);assert.ok(body.distanceTo(head)<1e-8);assert.ok(forward.distanceTo(new Vector3(0,0,-1))<1e-8);assert.equal(p.xrPending,null);assert.equal(p.xrMove.length(),0);assert.equal(p.vel.length(),0);assert.equal(p.dolly.position.y,0);
 }
 // The first uncalibrated pose is deferred, then resolved using the live pose.
 p.xrPoseOK=false;p.place(-6.64,1.91,0,1.52);assert.equal(p.xrPending.x,-6.64);const pending=p.xrPending;p.xrPoseOK=true;p.place(pending.x,pending.z,pending.yaw,pending.eye);assert.equal(p.xrPending,null);assert.ok(p.headWorld(new Vector3()).distanceTo(new Vector3(-6.64,1.52,1.91))<1e-8);
}
console.log('PASS production XR placement: arbitrary room origins/yaw, repeated and deferred spawns, no stale pending/movement, floor and collision-body alignment');

// Use the production XR adapter: short floor-based users must not inherit the
// avatar's fallback stature as their measured standing-head reference.
const {XRRig}=await import('../../../src/systems/xr.js');
const {BeggingPosture}=await import('../../../src/systems/physical/begging.mjs');
for(const [height,origin,space]of [[1.0,0,'local-floor'],[1.15,0,'local-floor'],[1.65,0,'local-floor'],[2.1,0,'local-floor'],[1.65,-1.65,'local'],[1.65,3,'local']]){
 let raw=height+origin;
 const rig=Object.create(XRRig.prototype),dolly=new Group(),camera=new PerspectiveCamera();dolly.add(camera);
 const pose=()=>({transform:{position:{x:0,y:raw,z:0}}});
 Object.assign(rig,{heightAwaitingStart:false,height:new XRHeight(),refSpace:space,renderer:{xr:{getFrame:()=>({getViewerPose:pose}),getReferenceSpace:()=>({})}},camera,player:{dolly,xrPoseOK:true},active:true,blurred:false,endMode:false,hand:[],bodyHeight:1.65});
 // Deliberately wrong rendered eye height: calibration and posture must use the
 // live viewer pose, not camera/child-height offsets.
 camera.position.y=.82;rig._calibrateHeight();
 const scale=dolly.scale.y,floor=dolly.position.y;
 assert.equal(rig.standingHeadY,raw);
 const gate=new BeggingPosture(),sample=()=>({...rig.interactionPose(),hands:[{tracked:true,trigger:1},{tracked:true,trigger:1}]});
 gate.reset(sample());for(let i=0;i<100;i++)assert.equal(gate.update(sample(),.02),false,'standing short user cannot pass using fallback height');
 raw-=height*.55;rig._calibrateHeight();rig.recalibrate();assert.equal(rig.standingHeadY,height+origin,'kneeling never replaces standing reference');
 for(let i=0;i<60;i++)gate.update(sample(),.02);assert.equal(gate.ready,true,'physical drop passes across tracking origins');
 raw=height+origin;assert.equal(gate.update(sample(),.02),false);assert.equal(dolly.scale.y,scale);assert.equal(dolly.position.y,floor);
}
console.log('PASS production XR posture calibration: raw viewer pose, short-player fallback regression, shifted origins, fixed standing reference and unchanged avatar scale/floor');
