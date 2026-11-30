// Bake the supplied elder's motion onto compatible anatomical chains. Target
// translations/lengths stay authored; world-space swing mapping handles differing
// rest poses and bone axes. No navigation/root translation is exported.
import fs from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),base='_raw_assets/characters/derived/';
const chains={Spine:'Spine1',Spine1:'Spine2',Spine2:'Neck'};
for(const side of ['Left','Right'])Object.assign(chains,{[side+'Shoulder']:side+'Arm',[side+'Arm']:side+'ForeArm',[side+'ForeArm']:side+'Hand',[side+'Hand']:side+'HandMiddle1',[side+'UpLeg']:side+'Leg',[side+'Leg']:side+'Foot',[side+'Foot']:side+'ToeBase'});
const core=new Set(['Hips','Head','Neck',...Object.keys(chains),...Object.values(chains)]);
function name(n){const s=n.replace(/^mixamorig:?/,'').replace(/_\d+$/,'');return core.has(s)?s:null;}
async function read(n){const d=await io.read(base+n+'.glb');for(const skin of d.getRoot().listSkins())for(const j of skin.listJoints()){const s=name(j.getName());if(s)j.setName(s);}return d;}
async function three(d){const copy=await io.readBinary(await io.writeBinary(d));for(const t of copy.getRoot().listTextures())t.dispose();const bytes=await io.writeBinary(copy);return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');}
const v=()=>new T.Vector3(),q=()=>new T.Quaternion();
function bounds(scene){scene.updateMatrixWorld(true);scene.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();}});return new T.Box3().setFromObject(scene);}
function bones(scene){const b={};scene.traverse(o=>{if(o.isBone&&core.has(o.name))b[o.name]=o;});return b;}
function basis(b){const x=b.LeftUpLeg.getWorldPosition(v()).sub(b.RightUpLeg.getWorldPosition(v())).normalize(),y=b.Spine2.getWorldPosition(v()).sub(b.Hips.getWorldPosition(v())).normalize(),z=x.clone().cross(y).normalize();y.copy(z).cross(x);return q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));}
const sourceDoc=await read('elder'),src=await three(sourceDoc),sb=bones(src.scene),clip=src.animations[0],mixer=new T.AnimationMixer(src.scene);mixer.clipAction(clip).play();mixer.setTime(0);src.scene.updateMatrixWorld(true);
const duration=clip.duration,sourceHeight=bounds(src.scene).getSize(v()).y,startHip=sb.Hips.getWorldPosition(v());mixer.setTime(duration-1e-5);src.scene.updateMatrixWorld(true);const endHip=sb.Hips.getWorldPosition(v()),travel=Math.hypot(endHip.x-startHip.x,endHip.z-startHip.z);
const reports=[];
function addTrack(doc,anim,node,path,values,times,type){const buffer=doc.getRoot().listBuffers()[0],input=doc.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer),output=doc.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer),sampler=doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');anim.addSampler(sampler);anim.addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));}
function idleFromWalk(doc,walk){const idle=doc.createAnimation('Stand');for(const c of walk.listChannels()){const path=c.getTargetPath(),arr=c.getSampler().getOutput().getArray(),size=path==='rotation'?4:3,mean=new Array(size).fill(0);for(let i=0;i<arr.length;i+=size){const sign=path==='rotation'&&arr[i]*arr[0]+(path==='rotation'?arr[i+1]*arr[1]+arr[i+2]*arr[2]+arr[i+3]*arr[3]:0)<0?-1:1;for(let j=0;j<size;j++)mean[j]+=arr[i+j]*sign;}if(size===4){const norm=Math.hypot(...mean);for(let j=0;j<4;j++)mean[j]/=norm;}else for(let j=0;j<3;j++)mean[j]/=arr.length/3;addTrack(doc,idle,c.getTargetNode(),path,[...mean,...mean],[0,1],path==='rotation'?'VEC4':'VEC3');}return idle;}
for(const kind of ['elder','crowd-man','woman','police']){
 const d=kind==='elder'?sourceDoc:await read(kind),target=await three(d),tb=bones(target.scene);target.scene.updateMatrixWorld(true);let nativeHeight=bounds(target.scene).getSize(v()).y;
 let walk;
 if(kind==='elder'){
  walk=d.getRoot().listAnimations()[0];walk.setName('SharedElderWalk');
  for(const c of [...walk.listChannels()])if(c.getTargetPath()==='translation'){
   if(c.getTargetNode().getName()!=='Hips'){walk.removeChannel(c);continue;}
   const arr=c.getSampler().getOutput().getArray().slice();for(let i=0;i<arr.length;i+=3){arr[i]=arr[0];arr[i+2]=arr[2];}c.getSampler().getOutput().setArray(arr);
  }
  // Ground the native cycle and set its default pose to frame zero. The source
  // has a collapsed non-animated bind preview; animation itself is sound.
  const grounded=await three(d),gb=bones(grounded.scene),gm=new T.AnimationMixer(grounded.scene);gm.clipAction(grounded.animations[0]).play();
  const hc=walk.listChannels().find(c=>c.getTargetNode().getName()==='Hips'&&c.getTargetPath()==='translation'),ht=hc.getSampler().getInput().getArray(),hv=hc.getSampler().getOutput().getArray().slice();
  for(let i=0;i<ht.length;i++){gm.setTime(Math.min(ht[i],duration-1e-5));const lift=-bounds(grounded.scene).min.y,local=new T.Vector3(0,lift,0).applyQuaternion(gb.Hips.parent.getWorldQuaternion(q()).invert()).divide(gb.Hips.parent.getWorldScale(v()));for(let k=0;k<3;k++)hv[i*3+k]+=local.getComponent(k);if(i===0)nativeHeight=bounds(grounded.scene).getSize(v()).y;}hc.getSampler().getOutput().setArray(hv);
  const first=await three(d),fm=new T.AnimationMixer(first.scene);fm.clipAction(first.animations[0]).play();fm.update(0);
  for(const c of walk.listChannels()){const bone=first.scene.getObjectByName(c.getTargetNode().getName());if(!bone)continue;if(c.getTargetPath()==='rotation')c.getTargetNode().setRotation(bone.quaternion.toArray());if(c.getTargetPath()==='translation')c.getTargetNode().setTranslation(bone.position.toArray());}
 }else{
  for(const a of [...d.getRoot().listAnimations()])a.dispose();walk=d.createAnimation('SharedElderWalk');
  const rest=new Map();target.scene.traverse(o=>{if(o.isBone)rest.set(o,{p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()});});
  const restBasis=basis(tb),hipRest=tb.Hips.position.clone(),rotations=Object.fromEntries(Object.keys(tb).map(n=>[n,[]])),hips=[],times=[],count=Math.round(duration*30);
  for(let f=0;f<=count;f++){
   const t=duration*f/count;times.push(t);mixer.setTime(Math.min(t,duration-1e-5));src.scene.updateMatrixWorld(true);
   for(const[o,r]of rest){o.position.copy(r.p);o.quaternion.copy(r.q);o.scale.copy(r.s);}target.scene.updateMatrixWorld(true);
   const root=tb.Hips,delta=basis(sb).multiply(restBasis.clone().invert()),world=root.getWorldQuaternion(q()).premultiply(delta),parent=root.parent.getWorldQuaternion(q());root.quaternion.copy(parent.invert().multiply(world));
   const bob=(sb.Hips.getWorldPosition(v()).y-startHip.y)*nativeHeight/sourceHeight,local=new T.Vector3(0,bob,0).applyQuaternion(root.parent.getWorldQuaternion(q()).invert()).divide(root.parent.getWorldScale(v()));root.position.copy(hipRest).add(local);root.updateWorldMatrix(false,true);
   for(const[n,next]of Object.entries(chains))if(tb[n]&&tb[next]&&sb[n]&&sb[next]){
    const bone=tb[n],a=bone.getWorldPosition(v()),current=tb[next].getWorldPosition(v()).sub(a).normalize(),desired=sb[next].getWorldPosition(v()).sub(sb[n].getWorldPosition(v())).normalize(),swing=q().setFromUnitVectors(current,desired),wanted=bone.getWorldQuaternion(q()).premultiply(swing);bone.quaternion.copy(bone.parent.getWorldQuaternion(q()).invert().multiply(wanted));bone.updateWorldMatrix(false,true);
   }
   const lift=-bounds(target.scene).min.y,correction=new T.Vector3(0,lift,0).applyQuaternion(root.parent.getWorldQuaternion(q()).invert()).divide(root.parent.getWorldScale(v()));root.position.add(correction);
   for(const[n,b]of Object.entries(tb))rotations[n].push(...b.quaternion.toArray());hips.push(...root.position.toArray());
  }
  for(const[n,values]of Object.entries(rotations))addTrack(d,walk,d.getRoot().listNodes().find(nod=>nod.getName()===n),'rotation',values,times,'VEC4');addTrack(d,walk,d.getRoot().listNodes().find(n=>n.getName()==='Hips'),'translation',hips,times,'VEC3');
 }
 const idle=idleFromWalk(d,walk),standing=await three(d),ib=bones(standing.scene),im=new T.AnimationMixer(standing.scene);im.clipAction(standing.animations.find(a=>a.name==='Stand')).play();im.update(0);const lift=-bounds(standing.scene).min.y,correction=new T.Vector3(0,lift,0).applyQuaternion(ib.Hips.parent.getWorldQuaternion(q()).invert()).divide(ib.Hips.parent.getWorldScale(v()));
 const ic=idle.listChannels().find(c=>c.getTargetNode().getName()==='Hips'&&c.getTargetPath()==='translation'),iv=ic.getSampler().getOutput().getArray().slice();for(let i=0;i<iv.length;i++)iv[i]+=correction.getComponent(i%3);ic.getSampler().getOutput().setArray(iv);
 const metadata={source:'indian_old_man_walking.glb / Scene',duration,sourceTravel:travel,sourceHeight,nativeHeight,distance:travel*nativeHeight/sourceHeight,rootMotionRemoved:true,mapping:kind==='elder'?'native rotations':'anatomical world swing; preserved target bone translations'};
 for(const s of d.getRoot().listScenes())s.setExtras({...s.getExtras(),walking:metadata,characterKind:kind});
 await fs.writeFile(base+kind+'-walk.glb',await io.writeBinary(d));reports.push({kind,...metadata,triangles:d.getRoot().listMeshes().reduce((sum,m)=>sum+m.listPrimitives().reduce((sum,p)=>sum+(p.getIndices()?.getCount()||p.getAttribute('POSITION').getCount())/3,0),0),joints:d.getRoot().listSkins().map(s=>s.listJoints().length)});console.log(reports.at(-1));
}
await fs.writeFile(base+'walking-report.json',JSON.stringify(reports,null,2)+'\n');
