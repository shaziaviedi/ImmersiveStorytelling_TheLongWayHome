import * as THREE from 'three';
import {clone as cloneSkeleton} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {loadGltf} from '../world/gltf-assets.js';
const V=()=>new THREE.Vector3();
function bounds(object){object.updateWorldMatrix(true,true);object.updateMatrixWorld(true);object.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();}});return new THREE.Box3().setFromObject(object);}
function joint(model,name){let found=null;model.traverse(o=>{if(o.isBone&&new RegExp(name+'(?:_|$)').test(o.name))found??=o;});return found;}
function aim(bone,tip,direction){
 if(!bone||!tip)return;
 const a=bone.getWorldPosition(V()),b=tip.getWorldPosition(V()),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion()),delta=new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(),direction.clone().normalize());
 bone.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));bone.updateWorldMatrix(false,true);
}
// Adapt the existing seated narrative action, not a new animation clip. The
// source FBX has a named humanoid rig but no exported sitting animation take.
function seat(model,floorSeated=false){
 // Home's floor sit keeps knees raised and soles level. Dangling feet in the
 // generic seated pose otherwise ground the mesh before the hips can settle.
 for(const [side,sign]of [['Left',1],['Right',-1]]){
  aim(joint(model,side+'UpLeg'),joint(model,side+'Leg'),new THREE.Vector3(sign*.85,floorSeated?.5:-.08,.7));
  aim(joint(model,side+'Leg'),joint(model,side+'Foot'),new THREE.Vector3(-sign,floorSeated?-.2:0,.18));
  if(floorSeated)aim(joint(model,side+'Foot'),joint(model,side+'ToeBase'),new THREE.Vector3(sign*.5,0,.8));
  aim(joint(model,side+'Arm'),joint(model,side+'ForeArm'),new THREE.Vector3(sign*.3,-.8,.25));
  aim(joint(model,side+'ForeArm'),joint(model,side+'Hand'),new THREE.Vector3(-sign*.18,-.3,.75));
 }
}
export async function createImportedCharacter({url,height,span,standingReference,animatedBounds=false,pose='standing',floorSeated=false,phase=0,timeScale=1}){
 const gltf=await loadGltf(url),model=cloneSkeleton(gltf.scene),offset=new THREE.Group(),visual=new THREE.Group();offset.add(model);visual.add(offset);
 if(animatedBounds&&gltf.animations.length){const sizing=new THREE.AnimationMixer(model);sizing.clipAction(gltf.animations[0]).play();sizing.update(0);}
 const original=bounds(model),size=original.getSize(V());
 // A reclining pose's vertical extent is not its stature. The brother shares
 // the kurta rig's source units, so use that upright source as the height ruler.
 const sourceStandingHeight=standingReference?bounds(cloneSkeleton((await loadGltf(standingReference)).scene)).getSize(V()).y:size.y;
 visual.scale.setScalar(height?height/sourceStandingHeight:span/Math.max(size.x,size.z));
 if(pose==='seated')seat(model,floorSeated);
 if(pose==='lying')visual.rotation.y=Math.PI/2;
 let mixer=null,action=null;
 if(gltf.animations.length){
  mixer=new THREE.AnimationMixer(model);const clip=gltf.animations[0].clone();clip.name='supplied-standing-idle';
  // Retain breathing/weight shifts; stop root travel from moving the vendor.
  for(const track of clip.tracks)if(/Hips.*\.position$/.test(track.name)){for(let i=0;i<track.values.length;i+=3){track.values[i]=track.values[0];track.values[i+2]=track.values[2];}}
  action=mixer.clipAction(clip);action.play();action.time=phase%clip.duration;action.timeScale=timeScale;mixer.update(0);
 }
 const b=bounds(visual),c=b.getCenter(V()),s=visual.scale.y;
 // The offset is translated in the visual's rotated local axes.
 const shift=new THREE.Vector3(-c.x,-b.min.y,-c.z).applyQuaternion(visual.quaternion.clone().invert()).divideScalar(s);offset.position.copy(shift);
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}if(o.isSkinnedMesh)o.frustumCulled=false;});
 const feet=[joint(model,'LeftFoot'),joint(model,'RightFoot')].filter(Boolean),baseY=offset.position.y;
 visual.updateWorldMatrix(true,true);visual.updateMatrixWorld(true);const footHeight=feet.length?Math.min(...feet.map(f=>f.getWorldPosition(V()).y)):0;
 const stats={url,pose,standingHeight:height||null,sourceStandingHeight,sourceSize:size.toArray(),bones:0,skinned:0,textures:0,clips:gltf.animations.map(a=>({name:a.name,duration:a.duration})),triangles:0};const textures=new Set();
 model.traverse(o=>{if(o.isBone)stats.bones++;if(o.isSkinnedMesh)stats.skinned++;if(o.isMesh){stats.triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;for(const m of Array.isArray(o.material)?o.material:[o.material])for(const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'])if(m[key])textures.add(m[key]);}});stats.textures=textures.size;
 const rig={visual,model,mixer,action,stats,bounds:()=>bounds(visual),update(dt,anchor,gesture=null){
  if(!mixer)return;
  offset.position.y=baseY;mixer.update(dt);visual.updateWorldMatrix(true,true);
  if(feet.length){const floor=anchor.getWorldPosition(V()).y,now=Math.min(...feet.map(f=>f.getWorldPosition(V()).y));offset.position.y+=(floor+footHeight-now)/visual.getWorldScale(V()).y;}
  if(gesture){const world=anchor.getWorldQuaternion(new THREE.Quaternion());aim(joint(model,'RightArm'),joint(model,'RightForeArm'),new THREE.Vector3(-.25,.12,1).applyQuaternion(world));aim(joint(model,'RightForeArm'),joint(model,'RightHand'),new THREE.Vector3(gesture==='dismiss'?-.5:0,.1,1).applyQuaternion(world));}
 }};
 return rig;
}
export async function replaceCharacter(anchor,options){
 const rig=await createImportedCharacter(options);anchor.clear();anchor.scale.setScalar(1);anchor.add(rig.visual);Object.defineProperty(anchor.userData,'characterRig',{value:rig,writable:true,configurable:true,enumerable:false});anchor.userData.gltf=true;anchor.userData.characterSource=options.url;return rig;
}
