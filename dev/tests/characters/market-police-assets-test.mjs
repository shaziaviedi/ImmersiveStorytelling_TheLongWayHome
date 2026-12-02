import assert from 'node:assert/strict';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
const browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:1100,height:750}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.1');await page.waitForFunction(()=>window.__tlwh?.built===5,null,{timeout:240000});
 const market=await page.evaluate(async()=>{
  const w=window.__tlwh;await w.startScene(2);const s=w.world,V=w.camera.position.constructor,fail=[],check=(v,m)=>{if(!v)fail.push(m);},movers=s.crowd.walkers.filter(a=>!a.userData.idle),types={};
  check(s.crowd.walkers.length===14&&movers.length===12,'reduced moving population');check(s.crowd.walkers.filter(a=>a.userData.idle).every(a=>a.userData.movingVisual),'stationary count preserved with realistic standing visuals');
  for(const a of movers){const m=a.userData.movingVisual;check(!!m,'moving realistic model');types[m.url]=(types[m.url]||0)+1;check(m.old.every(({object})=>!object.visible),'old visual hidden');check(m.height>2.1&&m.height<2.6,'established adult proportions');check(m.metadata.rootMotionRemoved,'in-place clip');check(m.rig.stats.clips.length===2,'walk and stand');
   if(m.url.includes('woman')){const names=[];m.rig.model.traverse(o=>{if(o.isMesh)for(const mat of Array.isArray(o.material)?o.material:[o.material])names.push(mat.name);});check(!names.includes('Kurta')&&names.some(n=>n.startsWith('Skirt'))&&names.some(n=>n.startsWith('Blouse')),'selected sari, excluded green dress');}
  }
  check(Object.values(types).length===3&&Object.values(types).every(n=>n===4),'four of each selected type');
  const a=movers[0],model=a.userData.movingVisual,origin=a.position.clone(),start=model.rig.action.time;for(let i=0;i<100;i++){s.update(.02,i*.02,false);}check(model.rig.action.time!==start,'actual path movement advances gait');
  for(const a of movers){const m=a.userData.movingVisual,hip=m.rig.model.getObjectByName('Hips').getWorldPosition(new V());check(Math.hypot(hip.x-a.position.x,hip.z-a.position.z)<.01,'hips stay on navigation body');const b=m.rig.bounds();check(b.min.y>=-.045&&b.min.y<.045,'grounded moving soles '+b.min.y);}
  check(s.anchors.vendor.userData.characterSource==='models/characters/kurta.glb'&&s.anchors.tailorMan.userData.characterSource==='models/characters/kurta.glb','stationary sellers unchanged');
  const sign=s.referenceData.rotiSign;sign.object.geometry.computeBoundingBox();const box=sign.object.geometry.boundingBox,links=[];
  for(const link of sign.links){const corner=sign.object.localToWorld(new V(link.side<0?box.min.x:box.max.x,box.max.y,(box.min.z+box.max.z)/2)),end=sign.supports.localToWorld(link.bottom.clone());check(corner.distanceTo(end)<.006,'both physical corner attachments');check(!!link.roof&&sign.supports.localToWorld(link.top.clone()).distanceTo(link.roof)<.004,'strand meets actual awning');links.push({corner:corner.toArray(),end:end.toArray()});}
  check(sign.canvas.width/sign.canvas.height===sign.aspect,'sign texture ratio preserved');
  for(const [phase,label,next]of[['toStall','Buy food','counting'],['toScraps','Pick up the scraps','scrapping'],['toTailor','Sell the scraps','refused'],['toBeg','Sit down','sitting'],['toSteal','Take it','stealing']]){s.S.phase=phase;const t=w.interactor.targets.find(t=>t.label===label&&t.enabled());check(!!t,label+' target');t?.onPress();check(s.phase===next,label+' callback');}
  return{fail,types,links,npcCount:s.crowd.walkers.length};
 });assert.deepEqual(market.fail,[]);console.log('PASS attached roti sign, four each elder/man/sari walkers, preserved sellers/navigation and reduced moving population and story callbacks',market);
 for(const[name,x,z,yaw,pitch]of[['front',31,.4,0,.2],['left',29.3,.8,-.67,.18],['right',32.7,.8,.67,.18],['approach',31,2,0,.12]]){
  await page.evaluate(async({x,z,yaw,pitch})=>{const w=window.__tlwh;await w.startScene(2);w.world.S.phase='idle';w.world.crowd.walkers.forEach(a=>a.visible=false);w.player.place(x,z,yaw,1.52);w.player.pitch=pitch;w.player.canMove=false;w.player.apply(0);document.querySelector('#title').style.display='none';w.ui.fade(false);},{x,z,yaw,pitch});await page.screenshot({path:ARTIFACT_DIR+'/roti-attached-'+name+'.png',timeout:120000});
 }
 const police=await page.evaluate(async()=>{
  const w=window.__tlwh;await w.startScene(3);const V=w.camera.position.constructor,fail=[],check=(v,m)=>{if(!v)fail.push(m);};check(w.pursuit.figs.length===2,'original pursuer count');
  for(const a of w.pursuit.figs){const m=a.userData.movingVisual,at=a.position.clone(),yaw=a.rotation.y;check(m?.url==='models/characters/police.glb','new uniform model');check(m.rig.stats.bones===74&&m.rig.stats.skinned===6,'fitted police rig');check(m.metadata.source==='indian_old_man_walking.glb / Scene','requested walk source');check(m.rig.visual.visible&&m.old.every(({object})=>!object.visible),'human stage uses uploaded model');
   a.position.z+=.1;m.update(.05,true);check(a.position.z===at.z+.1&&a.rotation.y===yaw,'visual animation never moves pursuit body');const b=m.rig.bounds();check(Math.abs(b.min.y)<.045,'police feet grounded');
   m.setMonster(1);check(!m.rig.visual.visible&&m.old.some(({object,visible})=>visible&&object.visible),'original monster representation retained');m.setMonster(0);check(m.rig.visual.visible&&m.old.every(({object})=>!object.visible),'reset restores uploaded officer');a.position.copy(at);
  }
  return{fail,count:w.pursuit.figs.length,speed:w.pursuit.speed};
 });assert.deepEqual(police.fail,[]);assert.deepEqual(errors,[]);console.log('PASS police visuals, fitted rig, shared native walk, unchanged pursuit anchors, original monster preservation and visual reset',police);
}finally{await browser.close();}
