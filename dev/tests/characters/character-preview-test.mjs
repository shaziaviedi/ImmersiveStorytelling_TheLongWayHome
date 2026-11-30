import fs from 'node:fs';
import {build} from 'esbuild';
import {launchTestBrowser,TEST_URL,ARTIFACT_DIR} from '../../helpers/browser.mjs';
const bundle=await build({entryPoints:['dev/previews/character-preview-entry.mjs'],bundle:true,write:false,format:'iife'}),browser=await launchTestBrowser(),page=await browser.newPage({viewport:{width:1100,height:750}});
try{
 await page.route('**/__character-preview',r=>r.fulfill({contentType:'text/html',body:'<html><body style="margin:0"></body></html>'}));await page.goto(TEST_URL+'/__character-preview');await page.addScriptTag({content:bundle.outputFiles[0].text});await page.waitForFunction(()=>window.__characters?.reports.length===3,null,{timeout:180000});
 const report=await page.evaluate(()=>window.__characters.reports);console.log('CHARACTER preview',JSON.stringify(report));fs.writeFileSync(ARTIFACT_DIR+'/characters-preview.json',JSON.stringify(report,null,2));
 for(const t of [0,1,2]){await page.evaluate(t=>window.__characters.step(t),t);await page.screenshot({path:ARTIFACT_DIR+'/characters-preview-'+t+'.png',timeout:120000});}
}finally{await browser.close();}
