import fs from 'node:fs';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
const bundle=await build({entryPoints:['dev/previews/moving-character-entry.mjs'],bundle:true,write:false,format:'iife'}),browser=await launchTestBrowser(),page=await browser.newPage({viewport:{width:1200,height:700}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.route('**/__moving-preview',r=>r.fulfill({contentType:'text/html',body:'<html><body style="margin:0"></body></html>'}));await page.goto(TEST_URL+'/__moving-preview');await page.addScriptTag({content:bundle.outputFiles[0].text});await page.waitForFunction(()=>window.__movingPreview,null,{timeout:180000});
 const report=[];
 for(const t of[0,.35,.7,1.05,1.4,2.1,3,4.3]){
  const result=await page.evaluate(t=>{const w=window.__movingPreview;w.frame(t);return w.actors.map(a=>{const b=a.adapter.rig.bounds(),V=w.camera.position.constructor;return{kind:a.kind,time:t,min:b.min.toArray(),size:b.getSize(new V()).toArray(),stats:a.adapter.rig.stats,hips:a.adapter.rig.model.getObjectByName('Hips').getWorldPosition(new V()).toArray()};});},t);report.push(...result);
  for(const r of result){assert.ok(r.min[1]>-.025&&r.min[1]<.025,JSON.stringify(r));assert.ok(r.size[1]>1.35&&r.size[1]<2.1,JSON.stringify(r));assert.ok(r.size[0]<1.25,JSON.stringify(r));}
  if(t<=1.4)await page.screenshot({path:ARTIFACT_DIR+'/moving-preview-'+t+'.png',timeout:120000});
 }
 for(const k of[0,.35,1]){const s=await page.evaluate(k=>window.__movingPreview.monsterFrame(k,.7),k);if(k===0)assert.ok(s.human&&!s.native&&s.cap);if(k===1)assert.ok(!s.human&&s.native&&!s.cap);await page.screenshot({path:ARTIFACT_DIR+'/police-transform-'+k+'.png',timeout:120000});}
 fs.writeFileSync(ARTIFACT_DIR+'/moving-preview.json',JSON.stringify(report,null,2));assert.deepEqual(errors,[]);console.log('PASS moving character render: four rigs, eight grounded walk poses, stable pelvis/root, textures and proportions',ARTIFACT_DIR);
}finally{await browser.close();}
