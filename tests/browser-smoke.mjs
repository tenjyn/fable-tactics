import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd();
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=createServer(async(req,res)=>{
 try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
 const bytes=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(bytes);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
 browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:1440,height:900}});
 await context.route('**/*',r=>r.request().url().startsWith(base)||r.request().url().startsWith('data:')?r.continue():r.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 for(const path of ['index.html','start.html','selector.html','game-setup.html','board-builder.html','unit-icons.html','class-compendium.html']){
  await page.goto(base+path);
  if(path==='game-setup.html')await page.locator('#ftSaveEncounter').waitFor();
  if(path==='board-builder.html')await page.locator('#ftSaveMap').waitFor();
  if(path==='class-compendium.html'){await page.locator('#class-select option').first().waitFor({state:'attached'});assert.equal(await page.locator('#class-select option').count(),58);}
 }
 for(const path of ['combat-sim.html','quickstart.html']){
  await page.goto(base+path+'?seed=browser-smoke');await page.locator('#board .cell').first().waitFor();
  await page.locator('#ftSave').click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ft_unified_save_v1')).version),1);
  await page.locator('#ftLoad').click();
  await page.evaluate(()=>localStorage.setItem('ft_encounter_v1',JSON.stringify({units:[{clazz:'Knight',team:'ally'},{clazz:'Magician',team:'enemy'}]})));
  await page.locator('#ftEncounter').click();await page.locator('#ftSave').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ft_unified_save_v1')).snapshot.units.length),2);
  await page.setViewportSize({width:390,height:844});await page.locator('#board .cell').first().waitFor();await page.setViewportSize({width:1440,height:900});
 }
 assert.deepEqual(errors,[],'browser JavaScript errors');console.log('Browser smoke passed.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
