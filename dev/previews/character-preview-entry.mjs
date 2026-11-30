import * as THREE from 'three';
import {createImportedCharacter} from '../../src/characters/imported-character.js';
import {loadGltf} from '../../src/world/gltf-assets.js';
(async()=>{
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(1100,750);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x555b61);scene.add(new THREE.HemisphereLight(0xffffff,0x655541,3));const sun=new THREE.DirectionalLight(0xffe8d0,3);sun.position.set(3,5,4);scene.add(sun);
const camera=new THREE.PerspectiveCamera(40,1100/750,.01,100);const actors=[],reports=[];
for(const [i,name]of ['mother','brother','kurta'].entries()){
 const g=await loadGltf('models/characters/'+name+'.glb'),o=g.scene,mixer=new THREE.AnimationMixer(o);for(const a of g.animations)mixer.clipAction(a).play();mixer.update(.01);o.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(o),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3()),pivot=new THREE.Group();pivot.add(o);pivot.scale.setScalar(1.7/Math.max(size.x,size.y,size.z));o.position.sub(new THREE.Vector3(center.x,b.min.y,center.z));pivot.position.x=(i-1)*2.2;scene.add(pivot);actors.push({name,o,pivot,mixer});
 reports.push({name,size:size.toArray(),center:center.toArray(),minimum:b.min.toArray(),clips:g.animations.map(a=>({name:a.name,duration:a.duration,tracks:a.tracks.map(t=>t.name)})),skinned:0});o.traverse(x=>{if(x.isSkinnedMesh){reports.at(-1).skinned++;x.frustumCulled=false;}});
}
const seated=await createImportedCharacter({url:'models/characters/mother.glb',height:1.68,pose:'seated'});actors[0].pivot.visible=false;seated.visual.position.x=-2.2;scene.add(seated.visual);reports[0].seatedBounds=seated.bounds().getSize(new THREE.Vector3()).toArray();
camera.position.set(0,2.2,8);camera.lookAt(0,.7,0);window.__characters={renderer,scene,camera,actors,reports,step:t=>{for(const a of actors)a.mixer.setTime(t);renderer.render(scene,camera);}};window.__characters.step(0);

})();
