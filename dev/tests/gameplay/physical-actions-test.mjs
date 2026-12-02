import assert from 'node:assert/strict';
import {Vector3 as V,Quaternion as Q} from 'three';
import {PhysicalSewing} from '../../../src/systems/physical/sewing.mjs';
import {BeggingPosture} from '../../../src/systems/physical/begging.mjs';
const hand=(position=new V(),squeeze=0)=>({position:position.clone(),quaternion:new Q(),tracked:true,squeeze,trigger:0,local:position.clone()});
const n=new V(-6.64,1.056,1.27),pile=new V(-7.15,.94,1.6),machineX=-6.37;
const sew=new PhysicalSewing(n,pile,machineX),input={valid:true,hands:[hand(new V(0,1,0)),hand(pile)]};
const tick=()=>sew.update(input,.02,pile);
tick();input.hands[1].trigger=1;for(let i=0;i<100;i++)tick();assert.equal(sew.mode,'pick');
input.hands[1].position.set(0,1,0);input.hands[1].squeeze=1;tick();input.hands[1].position.copy(pile);assert.equal(tick().picked,false,'pre-held remote squeeze must not grab on approach');
input.hands[1].squeeze=0;tick();input.hands[1].squeeze=1;assert.equal(tick().picked,true);assert.equal(sew.held,1);
function move(to){const from=input.hands[1].position.clone(),steps=Math.ceil(from.distanceTo(to)/.025);for(let i=1;i<=steps;i++){input.hands[1].position.lerpVectors(from,to,i/steps);tick();}}
move(new V(n.x+.04,n.y,n.z+.16));assert.equal(sew.mode,'feed');
const placed=sew.progress;for(let i=0;i<300;i++)tick();assert.equal(sew.progress,placed,'stationary grip cannot sew');
move(input.hands[1].position.clone().add(new V(0,0,-.10)));assert.ok(sew.progress-placed>.44&&sew.progress-placed<.47);
const at=sew.progress,zBefore=sew.position.z;move(input.hands[1].position.clone().add(new V(0,0,.05)));assert.ok(Math.abs(sew.position.z-zBefore-.05*.34/.22)<.001,'fabric follows a backward hand stroke without adding stitches');move(input.hands[1].position.clone().add(new V(0,0,-.05)));assert.ok(Math.abs(sew.progress-at)<1e-5,'backtracking/jitter cannot farm stitches');
input.hands[1].squeeze=0;tick();const released=sew.position.clone();move(input.hands[1].position.clone().add(new V(0,0,-.15)));assert.deepEqual(sew.position.toArray(),released.toArray());assert.equal(sew.progress,at);
input.hands[1].position.copy(sew.position);tick();input.hands[1].squeeze=1;tick();move(input.hands[1].position.clone().add(new V(0,0,-.25)));assert.equal(sew.progress,1);
sew.reset();input.hands[1]=hand(pile);tick();input.hands[1].squeeze=1;tick();move(new V(n.x+.04,n.y+.3,n.z-.1));assert.ok(sew.position.z>=n.z+.24,'lifted fabric stays in front of machine');
input.valid=false;tick();assert.ok(Math.abs(sew.position.y-n.y)<1e-5,'dropped carry rests on the worktop');assert.equal(sew.position.z,n.z+.18);input.valid=true;tick();assert.equal(sew.held,null,'tracking loss requires release/re-grab');
sew.reset();input.valid=true;input.hands[1]=hand(pile);tick();input.hands[1].squeeze=1;tick();move(new V(n.x+.04,n.y,n.z+.16));move(input.hands[1].position.clone().add(new V(0,0,-.21)));input.hands[1].position.z-=.08;tick();assert.equal(sew.progress,1,'crossing the feed endpoint completes instead of dropping short');
console.log('PASS physical sewing: proximity/edge-grip, carry, collision gate, motion-only feed, jitter, release/re-grab, tracking loss');
function pose(drop=0,extended=true,origin=0,bodyHeight=1.65){
 const head=new V(0,1.52-drop,0),raw=bodyHeight+origin-drop;
 const hands=[-.16,.16].map(x=>{const h=hand(new V(x,head.y-.42,extended?-.36:0));h.local=new V(x,raw-.42,h.position.z);return h;});
 return {valid:true,head,headLocal:new V(0,raw,0),standingHeadY:bodyHeight+origin,bodyHeight,forward:new V(0,0,-1),right:new V(1,0,0),hands};
}
for(const [height,origin]of[[1.65,0],[1.15,-1.15],[2.0,3]]){
 const gate=new BeggingPosture();gate.reset(pose(0,true,origin,height));let p=pose(0,true,origin,height);
 p.hands.forEach(h=>{h.position.y-=.5;h.trigger=1;});for(let i=0;i<200;i++)assert.equal(gate.update(p,.02,true),false,'standing buttons and lowered controllers cannot bypass posture, even with legacy setting');
 p=pose(.3,false,origin,height);p.hands.forEach(h=>h.trigger=1);for(let i=0;i<100;i++)assert.equal(gate.update(p,.02),false,'shallow standing lean rejected');
 p=pose(height*.5,false,origin,height);for(let i=0;i<100;i++)assert.equal(gate.update(p,.02),false,'sitting without buttons rejected');
 p.hands.forEach(h=>h.trigger=1);p.hands[1].tracked=false;for(let i=0;i<100;i++)assert.equal(gate.update(p,.02),false,'both tracked controllers required');
 gate.reset(p);p.hands[1].tracked=true;
 for(let i=0;i<100;i++){p.headLocal.y=gate.baseline-height*.5+(i%2?-.12:.12);assert.equal(gate.update(p,.02),false,'moving lowered headset is not stable posture');}
 p.headLocal.y=gate.baseline-height*.5;gate.reset(p);for(let i=0;i<20;i++)assert.equal(gate.update(p,.02),false,'brief head drop rejected');
 for(let i=0;i<31;i++)gate.update(p,.02);assert.equal(gate.ready,true,'sustained lowered headset plus both buttons');
 p.hands[0].trigger=0;assert.equal(gate.update(p,.02),false,'one released button immediately gates progress');p.hands[0].trigger=1;assert.equal(gate.update(p,.02),true,'confirmed seated posture retained while buttons release');
 p.headLocal.y=gate.baseline;assert.equal(gate.update(p,.02),false,'standing with held buttons rejected');
 gate.update({valid:false},.02);assert.equal(gate.ready,false);
 gate.reset();assert.equal(gate.update({...p,standingHeadY:undefined},.02),false,'missing calibration fails closed');assert.equal(gate.update({...p,headLocal:undefined},.02),false,'missing tracking fails closed');
}
console.log('PASS begging: sustained headset drop AND two held triggers, standing/hands-only/legacy bypass rejection, release, lost tracking, short/tall users and shifted origins');

// Natural kneeling samples between the old 40% and new 35% drop thresholds.
// Tracking origins vary; standing references and avatar transforms stay fixed.
for(const [height,origin,kneelingDrop]of [[1.65,0,.60],[1.15,-1.15,.43],[2.0,3,.74]]){
 const gate=new BeggingPosture();gate.reset(pose(0,true,origin,height));
 let p=pose(kneelingDrop,false,origin,height);
 for(let i=0;i<60;i++)assert.equal(gate.update(p,.02),false,'kneeling alone still requires buttons');
 assert.equal(gate.seated,true,'comfortable kneeling height recognized');
 p.hands[0].trigger=1;assert.equal(gate.update(p,.02),false,'kneeling with one trigger rejected');
 p.hands[1].trigger=1;assert.equal(gate.update(p,.02),true,'kneeling with both triggers accepted');
 p.hands[1].trigger=0;assert.equal(gate.update(p,.02),false,'release invalidates readiness');
 p=pose(0,true,origin,height);p.hands.forEach(h=>h.trigger=1);
 assert.equal(gate.update(p,.02),false,'standing up immediately invalidates kneeling');
 assert.equal(gate.seated,false);assert.equal(gate.baseline,height+origin);
 p=pose(.3,true,origin,height);p.hands.forEach(h=>h.trigger=1);
 for(let i=0;i<60;i++)assert.equal(gate.update(p,.02),false,'slight standing bend still rejected');
 p=pose(height*.55,true,origin,height);p.hands.forEach(h=>h.trigger=1);
 for(let i=0;i<20;i++)assert.equal(gate.update(p,.02),false,'confirmation duration remains mandatory');
 for(let i=0;i<40;i++)gate.update(p,.02);assert.equal(gate.ready,true,'floor sitting remains accepted');
}
console.log('PASS conservative kneeling threshold: higher kneeling samples, floor sitting, standing/bend rejection, two triggers, release/rise invalidation and unchanged confirmation/calibration');
