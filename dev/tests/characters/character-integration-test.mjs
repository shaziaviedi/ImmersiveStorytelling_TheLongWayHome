import assert from 'node:assert/strict';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
const browser=await launchTestBrowser({args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage({viewport:{width:1100,height:750}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.goto(TEST_URL+'/?debug&q=low&dtmax=.1');await page.waitForFunction(()=>window.__tlwh?.built===5,null,{timeout:240000});
 const result=await page.evaluate(async()=>{
  const w=window.__tlwh,V=w.camera.position.constructor;await w.startScene(2);const s=w.world,box=w.spaces.find(s=>s.name==='home').referenceData.box,fail=[],check=(v,m)=>{if(!v)fail.push(m);},actors=[s.anchors.vendor,s.anchors.tailorMan],info=[];
  for(const [i,a]of actors.entries()){
   const r=a.userData.characterRig;check(!!r,'vendor imported');check(r.stats.bones===74&&r.stats.skinned===11,'vendor skin/joints preserved');check(r.stats.clips.length===1,'native idle clip');check(a.position.x===[31,28][i]&&a.position.z===[-3.25,11.45][i],'seller anchors preserved');check(a.children.length===1,'no visible original mesh');
   const initial=a.position.clone(),head=r.model.getObjectByName('Head_08'),q=head.quaternion.clone(),minimum=[];
   for(let k=0;k<120;k++){r.update(.05,a);if(k%10===0)minimum.push(r.bounds().min.y);}
   check(a.position.equals(initial),'idle cannot displace actor');check(Math.max(...minimum)<.05&&Math.min(...minimum)>-.03,'feet grounded over idle cycles '+minimum);check(q.angleTo(head.quaternion)>.0001,'native bone animation advances');
   let maps=0;r.model.traverse(o=>{if(o.isMesh){check(!!o.geometry.attributes.skinWeight&&!!o.geometry.attributes.skinIndex,'skin attributes');for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.map){maps++;check(m.map.image?.width>0,'decoded original texture');}}});check(maps>=8,'vendor textures');info.push({name:a.name,stats:r.stats,bounds:r.bounds().getSize(new V()).toArray(),feet:minimum});
  }
  const av=actors[0].userData.characterRig,at=actors[1].userData.characterRig;check(av.model.getObjectByName('Head_08')!==at.model.getObjectByName('Head_08'),'cloned independent skeletons');check(av.action.time!==at.action.time,'different idle phases');
  s.S.phase='toTailor';w.interactor.targets.find(t=>t.label==='Sell the scraps'&&t.enabled()).onPress();check(s.phase==='refused','selling interaction');s.update(1.5,1.5,true);
  s.S.phase='toStall';w.interactor.targets.find(t=>t.label==='Buy food'&&t.enabled()).onPress();check(s.phase==='counting','food purchasing');
  await w.startScene(4);const h=w.world,m=h.anchors.mother,b=h.anchors.brother;check(m.userData.characterRig.stats.bones===79,'mother source rig');check(b.userData.characterRig.stats.bones===74,'brother source rig');check(m.position.x>84&&m.position.x<86&&m.position.z>16,'mother source position retained');
  const mb=m.userData.characterRig.bounds(),bb=b.userData.characterRig.bounds(),matBox=box(h.anchors.mat),table=box(h.anchors.table);
  check(Math.abs(mb.min.y)<.006,'seated mother on floor '+mb.min.y);check(mb.max.y>.8&&mb.max.y<1.25,'adult seated proportions');check(bb.min.y>=.025&&bb.min.y<.25,'brother on bedding');check(bb.getSize(new V()).x>1&&bb.getSize(new V()).x<1.1,'child-sized reclining span');check(bb.min.x>=matBox.min.x-.05&&bb.max.x<=matBox.max.x+.05,'child inside mat length');check(!mb.intersectsBox(table)&&!bb.intersectsBox(table),'characters leave the food table clear');
  for(const a of [m,b]){let maps=0;a.traverse(o=>{if(o.isMesh){if(o.material.map){maps++;check(o.material.map.image?.width>0,'Home decoded texture');}check(o.geometry.attributes.skinWeight&&o.geometry.attributes.skinIndex,'Home skinned geometry');}});check(maps>5,'Home source textured materials');check(a.children.length===1,'Home placeholder removed');}
  h.S.phase='toTable';w.interactor.targets.find(t=>t.label==='Put the food down'&&t.enabled()).onPress();h.update(.01,1,true);h.update(1,2,true);check(w.ctx.foodItem.state==='placed'&&h.anchors.meal.children.length===1,'same single meal placed with new actors');check(h.phase==='giving','Home narrative handoff');
  return{fail,vendors:info,mother:{stats:m.userData.characterRig.stats,bounds:{min:mb.min.toArray(),max:mb.max.toArray()}},brother:{stats:b.userData.characterRig.stats,bounds:{min:bb.min.toArray(),max:bb.max.toArray()},mat:{min:matBox.min.toArray(),max:matBox.max.toArray()}}};
 });if(result.fail.length)console.log('CHARACTER BOUNDS',JSON.stringify(result));assert.deepEqual(result.fail,[]);console.log('PASS imported character skins, textures, grounded animation, original anchors and narrative targets',JSON.stringify(result));
 for(const [name,scene,point,yaw,pitch]of [['mother',4,[85.2,17.8],.084,-.35],['brother',4,[86.6,14.6],-Math.PI/2,-.65],['food-seller',2,[31,-.3],0,0],['fabric-seller',2,[28,7.2],Math.PI,0]]){
  await page.evaluate(async({scene,point,yaw,pitch})=>{const w=window.__tlwh;await w.startScene(scene);w.world.S.phase=scene===4?'toTable':'idle';if(scene===4){w.world.S.calmT=10;w.world.update(.016,10,true);}document.querySelector('#title').style.display='none';w.player.place(...point,yaw,1.52);w.player.pitch=pitch;w.player.canMove=false;w.player.apply(0);w.ui.fade(false);},{scene,point,yaw,pitch});await page.screenshot({path:ARTIFACT_DIR+'/new-character-'+name+'.png',timeout:120000});
 }
 assert.deepEqual(errors,[]);
}catch(e){console.log('CHARACTERS diagnostic',await page.evaluate(()=>{const w=window.__tlwh;return{built:w.built,scene:w.world.name,error:document.querySelector('#error')?.textContent};}).catch(()=>null));throw e;}finally{await browser.close();}
