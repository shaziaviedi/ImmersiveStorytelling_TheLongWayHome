import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
console.log('Corner render artifacts:',ARTIFACT_DIR);
const browser=await launchTestBrowser(),page=await browser.newPage({viewport:{width:1000,height:750}});
try{
 await page.goto(TEST_URL+'/?debug&q=low');await page.waitForFunction(()=>window.__tlwh?.built===5,null,{timeout:240000});
 const result=await page.evaluate(async()=>{
  const w=window.__tlwh;await w.startScene(3);w.ctx.noCatch=true;const s=w.world,V=w.camera.position.constructor,ray=new w.interactor.ray.constructor(),misses=[],samples=[];
  s.root.updateMatrixWorld(true);ray.camera=w.camera;
  // These are solid inside-corner returns, not the openings between corridors.
  for(const edge of [{name:'first-inner-return',x0:40,x1:51.4,z:7,nz:-1},{name:'second-inner-return',x0:54,x1:65.4,z:-3.4,nz:1},{name:'final-inner-return',x0:68,x1:81,z:11.4,nz:-1}]){
   for(let x=edge.x0+.3;x<edge.x1;x+=.5){for(const y of[1.05,1.52,2.4]){
    ray.set(new V(x,y,edge.z-edge.nz*.25),new V(0,0,edge.nz));ray.far=.5;
    const hits=ray.intersectObject(s.root,true).filter(h=>{let visible=true;for(let o=h.object;o;o=o.parent)if(!o.visible)visible=false;const m=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material;return visible&&m?.visible!==false;});
    const sample={edge:edge.name,x,y,z:edge.z,hit:hits[0]?.object.name||null};samples.push(sample);if(!hits.length)misses.push(sample);
   }}
  }
  const returns=s.referenceData.boundaries.walls.filter(o=>o.name==='source-concrete-corner-return'),fail=[];
  for(const wall of returns){const region=s.blockRegions.find(r=>r.originalBlock===wall.userData.originalBlock);wall.geometry.computeBoundingBox();const b=wall.geometry.boundingBox.clone().applyMatrix4(wall.matrixWorld);if(b.min.x<region.x0-.001||b.max.x>region.x1+.001||b.min.z<region.z0-.001||b.max.z>region.z1+.001)fail.push('wall outside original solid plot');}
  w.ctx.refreshColliders();w.player.canMove=true;
  for(const [x,z,yaw,edge,side]of [[50,8.3,0,7,1],[60,-4.7,Math.PI,-3.4,-1],[75,12.7,0,11.4,1]]){
   w.player.place(x,z,yaw,1.52);w.player.keys={KeyW:true};for(let k=0;k<80;k++)w.player.update(.025);const body=w.player.collisionPosition(new V());if(side*(body.z-edge)<w.player.radius-.001)fail.push('collision crossed repaired face '+edge);
  }w.player.keys={};
  return{misses,samples,returns:returns.length,fail};
 });fs.writeFileSync(ARTIFACT_DIR+'/chase-corner-coverage.json',JSON.stringify(result,null,2));console.log('CORNER WALL COVERAGE',JSON.stringify(result));
 assert.equal(result.misses.length,0,'solid inside corners must have visible walls');assert.equal(result.returns,3);assert.deepEqual(result.fail,[]);console.log('PASS three visible corner returns, original collider alignment and clear route openings');
 for(const [name,x,z,yaw]of[['first',50.5,8.3,-Math.PI/2],['second',52.7,-3.7,-Math.PI/2],['last',67,12.7,-Math.PI/2]]){
  await page.evaluate(({x,z,yaw})=>{const w=window.__tlwh;w.player.place(x,z,yaw,1.52);w.player.canMove=false;w.ui.fade(false);document.querySelector('#title').style.display='none';},{x,z,yaw});await page.screenshot({path:ARTIFACT_DIR+'/chase-corner-'+name+'.png',timeout:120000});
 }
}finally{await browser.close();}
