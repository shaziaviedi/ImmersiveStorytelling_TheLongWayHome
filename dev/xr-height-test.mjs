import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {XRHeight,CHILD_EYE_HEIGHT} from '../src/systems/physical/xr-height.mjs';
for(const stature of [1.25,1.65,1.95,2.2]){
 const h=new XRHeight(),rig=new Group();assert.ok(h.calibrate(stature));h.apply(rig);
 assert.ok(Math.abs(stature*rig.scale.y+rig.position.y-CHILD_EYE_HEIGHT)<1e-8);assert.equal(rig.position.y,0);
 const original=rig.scale.clone();for(let i=0;i<20;i++){assert.equal(h.calibrate(stature-.5),false);h.apply(rig);assert.ok(rig.scale.equals(original));assert.equal(rig.position.y,0);}
 assert.ok(Math.abs((stature-.4)*rig.scale.y-CHILD_EYE_HEIGHT+.4*h.scale)<1e-8);
 assert.equal(h.standing,stature);assert.ok(rig.localToWorld(new Vector3(0,0,0)).length()<1e-8);
}
const local=new XRHeight(),fallback=new Group();local.calibrate(0,'local');local.apply(fallback);assert.ok(Math.abs(fallback.localToWorld(new Vector3(0,-1.65,0)).y)<1e-8);assert.ok(Math.abs(fallback.localToWorld(new Vector3()).y-CHILD_EYE_HEIGHT)<1e-8);
console.log('PASS stable floor-anchored XR child scale: short/tall users, scene-independent calibration, physical crouch/stand and local reference fallback');
