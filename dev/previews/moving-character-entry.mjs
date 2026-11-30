import * as THREE from 'three';
import {attachMovingCharacter} from '../../src/characters/moving-character.js';
import {makePolice,setMonster,animateWalk} from '../../src/characters/people.js';
import {MOVING_CHARACTER_ASSETS} from '../../src/config/scene-assets.mjs';
(async()=>{
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(1200,700);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(.2,.22,.24);scene.add(new THREE.HemisphereLight(0xffffff,0x665544,3));const sun=new THREE.DirectionalLight(0xffffff,3);sun.position.set(2,5,4);scene.add(sun);
const camera=new THREE.PerspectiveCamera(38,1200/700,.01,100);camera.position.set(0,2.8,9);camera.lookAt(0,1,0);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.MeshStandardMaterial({color:0x444444,roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);
const actors=[];
for(const [i,[kind,url]]of Object.entries(MOVING_CHARACTER_ASSETS).entries()){
 const anchor=new THREE.Group();anchor.position.x=(i-1.5)*1.8;scene.add(anchor);const adapter=await attachMovingCharacter(anchor,{url,height:1.8,phase:0});actors.push({kind,anchor,adapter});
}
const monster=makePolice(0);scene.add(monster);const monsterRig=await attachMovingCharacter(monster,{url:MOVING_CHARACTER_ASSETS.police,height:monster.userData.police.height,police:true});monster.visible=false;
function frame(time){monster.visible=false;for(const a of actors)a.anchor.visible=true;for(const a of actors){const r=a.adapter.rig;r.action.time=time%r.action.getClip().duration;r.action.setEffectiveWeight(1);for(const clip of r.mixer._actions)if(clip!==r.action)clip.setEffectiveWeight(0);r.mixer.update(0);r.visual.updateMatrixWorld(true);}renderer.render(scene,camera);}
function monsterFrame(k,time){actors.forEach(a=>a.anchor.visible=false);monster.visible=true;setMonster(monster,k);animateWalk(monster,time*2.2,1);const r=monsterRig.rig;r.action.time=time;r.action.setEffectiveWeight(1);for(const a of r.mixer._actions)if(a!==r.action)a.setEffectiveWeight(0);r.mixer.update(0);renderer.render(scene,camera);return{human:r.visual.visible,native:monsterRig.old.some(o=>o.object.visible),scale:monster.scale.toArray(),cap:monster.userData.police.cap.visible,k:monster.userData.police.k};}
window.__movingPreview={actors,renderer,scene,camera,frame,monsterFrame};frame(0);

})();
