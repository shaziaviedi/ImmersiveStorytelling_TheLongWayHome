import * as THREE from 'three';
import {createImportedCharacter} from './imported-character.js';
import {loadGltf} from '../world/gltf-assets.js';

// Visual adapter only: the existing crowd and pursuit own the anchor transforms.
export async function attachMovingCharacter(anchor,{url,height,phase=0,police=false}){
  const old=anchor.children.map(object=>({object,visible:object.visible}));
  anchor.updateMatrixWorld(true);
  const worldScale=police?anchor.userData.police.base:anchor.getWorldScale(new THREE.Vector3()).y;
  const rig=await createImportedCharacter({url,height:height/worldScale,phase,animatedBounds:true});
  const gltf=await loadGltf(url),metadata=gltf.scene.userData.walking;
  if(!metadata?.rootMotionRemoved||!gltf.animations.some(a=>a.name==='Stand'))throw Error('Prepared walking/standing clips missing: '+url);
  const walk=rig.action,stand=rig.mixer.clipAction(gltf.animations.find(a=>a.name==='Stand'));
  stand.play();stand.setEffectiveWeight(1);walk.setEffectiveWeight(0);rig.mixer.update(0);
  anchor.add(rig.visual);anchor.updateMatrixWorld(true);
  const hip=rig.model.getObjectByName('Hips'),head=rig.model.getObjectByName('Head');
  const center=anchor.worldToLocal(hip.getWorldPosition(new THREE.Vector3()));
  rig.visual.position.x-=center.x;rig.visual.position.z-=center.z;
  // All primitives in each supplied file use the same skin. Share the palette
  // across those primitives while retaining an independent skeleton per actor.
  let shared;
  rig.model.traverse(o=>{if(o.isSkinnedMesh){if(!shared)shared=o.skeleton;else if(o.skeleton.bones.every((b,i)=>b===shared.bones[i]))o.skeleton=shared;}});
  const oldMaterials=new Map(),newMaterials=new Map();
  if(police){
    for(const {object}of old)object.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])oldMaterials.set(m,{opacity:m.opacity,depth:m.depthWrite});});
    rig.model.traverse(o=>{if(o.isMesh){const clone=m=>{const c=m.clone();newMaterials.set(c,{opacity:c.opacity,depth:c.depthWrite});return c;};o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);}});
    for(const m of [...oldMaterials.keys(),...newMaterials.keys()]){m.transparent=true;m.needsUpdate=true;}
  }
  old.forEach(({object})=>object.visible=false);
  const last=anchor.position.clone(),offset=rig.model.parent,baseY=offset.position.y;
  const feet=['LeftFoot','RightFoot'].map(n=>rig.model.getObjectByName(n)).filter(Boolean);
  let time=phase,blend=0,idle=null,idleFootHeight;
  const adapter={rig,url,metadata,height,old,
  setMarketIdle(clip){
    if(idle)return;
    // These two supplied models share bone axes; retain the police proportions
    // and root position, mapping only the storekeeper's animated rotations.
    const normalize=n=>n.replace(/^mixamorig:?/,'').replace(/_\d+$/,'');
    const bones=new Map();rig.model.traverse(o=>{if(o.isBone)bones.set(normalize(o.name),o.name);});
    const tracks=clip.tracks.filter(t=>t.name.endsWith('.quaternion')&&bones.has(normalize(t.name.split('.')[0]))).map(t=>{const copy=t.clone();copy.name=bones.get(normalize(t.name.split('.')[0]))+'.quaternion';return copy;});
    idle=rig.mixer.clipAction(new THREE.AnimationClip('market-storekeeper-idle',clip.duration,tracks));
    idle.play();idle.time=phase%clip.duration;idle.setEffectiveWeight(0);adapter.marketIdle=idle;
  },update(dt,moving,marketIdle=false){
    const distance=Math.hypot(anchor.position.x-last.x,anchor.position.z-last.z);last.copy(anchor.position);
    const step=distance<2?distance:0; // checkpoints/teleports are not walking steps
    const scale=rig.visual.getWorldScale(new THREE.Vector3()).z;
    if(step>0)time+=step/(metadata.distance*scale)*walk.getClip().duration;
    blend+=(moving&&step>1e-6?1-blend:-blend)*Math.min(1,dt*8);
    const idling=!!idle&&marketIdle&&!moving;
    walk.time=time%walk.getClip().duration;walk.setEffectiveWeight(blend);stand.setEffectiveWeight(idling?0:1-blend);
    if(idle){idle.setEffectiveWeight(idling?1-blend:0);if(idling)idle.time=(idle.time+dt)%idle.getClip().duration;}
    offset.position.y=baseY;
    // Sole grounding is baked from the skinned vertices. Do not apply the
    // standing-vendor foot-joint correction to this moving cycle.
    rig.mixer.update(0);
    if(idling&&feet.length){
      rig.visual.updateWorldMatrix(true,true);
      const floor=anchor.getWorldPosition(new THREE.Vector3()).y,now=Math.min(...feet.map(f=>f.getWorldPosition(new THREE.Vector3()).y));
      // Measure the new pose once; subsequent frames use its foot joints.
      idleFootHeight??=now-rig.bounds().min.y;
      offset.position.y+=(floor+idleFootHeight-now)/rig.visual.getWorldScale(new THREE.Vector3()).y;
    }
    if(head){head.rotation.y+=anchor.userData.look||0;head.rotation.x+=anchor.userData.lookPitch||0;}
    rig.visual.updateMatrixWorld(true);
  },setMonster(k){
    if(!police)return;
    const t=THREE.MathUtils.clamp((k-.2)/.35,0,1),fade=t*t*(3-2*t);
    old.forEach(({object,visible})=>object.visible=visible&&fade>.001);
    rig.visual.visible=fade<.999;
    for(const[m,s]of oldMaterials){m.opacity=s.opacity*fade;m.depthWrite=s.depth&&fade>.99;}
    for(const[m,s]of newMaterials){m.opacity=s.opacity*(1-fade);m.depthWrite=s.depth&&fade<.01;}
  }};
  Object.defineProperty(anchor.userData,'movingVisual',{value:adapter,configurable:true,enumerable:false});
  anchor.userData.movingCharacter=url;
  adapter.update(0,false);if(police)adapter.setMonster(anchor.userData.police.k);
  return adapter;
}
