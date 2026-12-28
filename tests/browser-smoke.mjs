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
 await page.goto(base+'class-compendium.html');await page.locator('#class-select option').first().waitFor({state:'attached'});
 await page.locator('#class-select').selectOption('class:knight');assert.ok((await page.locator('#class-detail').innerText()).includes('Taunt'));
 await page.goto(base+'character-workshop.html');await page.locator('#classId option').first().waitFor({state:'attached'});
 await page.locator('#name').fill('Smoke Test Knight');await page.locator('#classId').selectOption('class:knight');await page.locator('#save-character').click();
 await page.locator('#xp').fill('1000');await page.locator('#adjust-xp').click();
 assert.ok((await page.locator('#preview').innerText()).includes('proposed level 5'));
 await page.locator('#advanced').selectOption('advanced:knight/crusader');await page.locator('#save-path').click();
 await page.locator('#add-party').click();assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('ft_setup')).allies.some(u=>u.name==='Smoke Test Knight'&&u.tpl==='Knight')));
 await page.reload();await page.locator('#roster option').nth(1).waitFor({state:'attached'});await page.locator('#roster').selectOption({label:'Smoke Test Knight'});
 assert.ok((await page.locator('#preview').innerText()).includes('XP 1000'));assert.equal(await page.locator('#advanced').inputValue(),'advanced:knight/crusader');
 await page.setViewportSize({width:390,height:844});assert.ok(await page.locator('#character-form').isVisible());await page.setViewportSize({width:1440,height:900});
 for(const path of ['combat-sim.html','quickstart.html']){
  await page.goto(base+path+'?seed=browser-smoke');await page.locator('#board .cell').first().waitFor();
  await page.locator('#ftSave').click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ft_unified_save_v1')).version),1);
  await page.locator('#ftLoad').click();
  await page.evaluate(()=>localStorage.setItem('ft_encounter_v1',JSON.stringify({units:[{clazz:'Knight',team:'ally'},{clazz:'Magician',team:'enemy'}]})));
  await page.locator('#ftEncounter').click();await page.locator('#ftSave').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ft_unified_save_v1')).snapshot.units.length),2);
  await page.setViewportSize({width:390,height:844});await page.locator('#board .cell').first().waitFor();await page.setViewportSize({width:1440,height:900});
 }
 await page.goto(base+'playtest.html');
 await page.locator('#ally option').first().waitFor({state:'attached'});
 await page.locator('#start').click();
 await page.locator('#board polygon').first().waitFor();assert.equal(await page.locator('#board polygon').count(),64);assert.ok((await page.locator('#actor').innerText()).includes('AP 2'));
 await page.locator('#ai-step').click();await page.locator('#save').click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ft_playtest_replay_v01')));assert.equal(saved.version,'0.1-playtest.1');assert.equal(saved.commands.length,1);
 await page.reload();await page.locator('#ally option').first().waitFor({state:'attached'});await page.locator('#load').click();assert.ok((await page.locator('#status').innerText()).includes('Verified replay'));
 await page.locator('#undo').click();await page.locator('#save').click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ft_playtest_replay_v01')).commands.length),0);
 await page.locator('#ai-battle').click();assert.ok((await page.locator('#battle-title').innerText()).includes('Result:'));
 await page.setViewportSize({width:390,height:844});assert.ok(await page.locator('#board').isVisible());
 await page.goto(base+'martial-playtest.html');await page.locator('#ally option').first().waitFor({state:'attached'});
 assert.equal(await page.locator('#ally option').count(),18);
 await page.locator('#ally').selectOption('Knight');await page.locator('#ally2').selectOption('');await page.locator('#enemy').selectOption('Fighter');await page.locator('#enemy2').selectOption('');
 await page.locator('#start').click();await page.locator('#board polygon').first().waitFor();assert.equal(await page.locator('#board polygon').count(),64);
 await page.locator('#ai-step').click();await page.locator('#save').click();
 const martial=await page.evaluate(()=>JSON.parse(localStorage.getItem('ft_martial_replay_v01')));assert.equal(martial.version,'0.1-martial.1');assert.equal(martial.commands.length,1);
 await page.reload();await page.locator('#ally option').first().waitFor({state:'attached'});await page.locator('#load').click();assert.ok((await page.locator('#status').innerText()).includes('Verified replay'));
 await page.locator('#ai-battle').click();assert.ok((await page.locator('#battle-title').innerText()).includes('Result:'));
 await page.setViewportSize({width:390,height:844});assert.ok(await page.locator('#board').isVisible());
 await page.goto(base+'demo.html');await page.locator('#ally option').first().waitFor({state:'attached'});await page.locator('#start').click();await page.locator('#board polygon').first().waitFor();assert.ok((await page.locator('#result').innerText()).includes('Encounter 1'));assert.equal(await page.locator('#board polygon').count(),64);await page.locator('#save').click();await page.reload();await page.locator('#load').click();assert.ok((await page.locator('#status').innerText()).includes('Verified replay'));assert.deepEqual(errors,[],'browser JavaScript errors');console.log('Browser smoke passed.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
