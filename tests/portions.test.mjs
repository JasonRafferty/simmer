import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';import {spawn} from 'node:child_process';import {DatabaseSync} from 'node:sqlite';
import {withServings,statedServings,countedServings} from '../lib/portions.js';import {openCatalogue,publishRecipe} from '../lib/catalogue.js';
const recipe=(extra={})=>({name:'Dish',ingredients:['1 onion'],instructions:'Cook.',styles:['Stews'],servings:2,yieldUnverified:true,...extra});
test('portions come from the method, then from counted pieces, then a careful guess',()=>{
 assert.equal(statedServings({instructions:'Divide among 6 plates and serve.'}),6);assert.equal(statedServings({instructions:'Serves four.'}),4);assert.equal(statedServings({instructions:'Whisk in 2 bowls. Bake on 2 baking sheets.'}),null);
 for(const [line,n]of [['4 6-ounce salmon fillets',4],['6 brioche buns',6],['8 bone-in chicken thighs',4],['2 cups rice',null]])assert.equal(countedServings({ingredients:[line]}),n,line);
 const stated=withServings(recipe({instructions:'Divide among 6 plates.'}));assert.equal(stated.servings,6);assert.equal(stated.servingsEstimated,false);assert.equal(stated.yieldUnverified,false);
 assert.equal(withServings(recipe()).servingsEstimated,true);assert.ok(withServings(recipe({ingredients:['1 (14-pound) whole turkey']})).servings>=6);
 const known=recipe({yieldUnverified:false,servings:3});assert.equal(withServings(known),known);
});
test('saved recipes move to portions without changing any amount, and the ideas page comes in one answer',async()=>{
 const data=mkdtempSync(join(tmpdir(),'simmer-portions-')),port=String(45000+Math.floor(Math.random()*9000));let server;
 const start=async()=>{server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:port,DATA_DIR:data},stdio:['ignore','pipe','inherit']});await new Promise(done=>server.stdout.on('data',x=>String(x).includes('Simmer on')&&done()));},stop=()=>new Promise(done=>{server.on('exit',done);server.kill();}),get=async path=>(await fetch(`http://127.0.0.1:${port}${path}`)).json();
 try{
  mkdirSync(join(data,'catalogue-images'));mkdirSync(join(data,'catalogue-thumbs'));const image=n=>'/catalogue-images/'+String(n).repeat(64)+'.jpg';
  const db=openCatalogue(data);[['1','Beef Stew','Stews'],['2','Tomato Soup','Soups'],['3','Lamb Curry','Curries']].forEach(([id,name,style])=>{writeFileSync(join(data,image(id)),'full photo '+id);publishRecipe(db,{providerId:id,name,ingredients:['1 lb beef','1 onion '+id],instructions:'Cook for 10 minutes. Divide among 4 plates. '+id,image:image(id),categories:['Beef'],cuisines:['British'],styles:[style],yieldUnverified:true,servings:2});});db.close();
  writeFileSync(join(data,'catalogue-thumbs','1'.repeat(64)+'.jpg'),'small');
  await start();await stop();const saved=new DatabaseSync(join(data,'simmer.db'));saved.prepare('INSERT INTO recipes VALUES(?,?)').run('a',JSON.stringify(recipe({id:'a',instructions:'Divide among 4 plates.',ingredients:['200g rice']})));saved.prepare("INSERT INTO meals(slot,recipe,servings,name) VALUES('2026-12-28:dinner','a',1.5,'')").run();saved.close();
  for(let i=0;i<2;i++){await start();const state=await get('/api/state');assert.equal(state.recipes[0].servings,4);assert.equal(state.recipes[0].yieldUnverified,false);assert.equal(state.meals[0].servings,6);if(!i)await stop();}
  const ideas=await get('/api/discover/home?seed=x');assert.deepEqual(ideas.mains.map(r=>r.name).sort(),['Beef Stew','Lamb Curry']);assert.equal(ideas.browse.total,3);assert.equal(ideas.quick.length,2);
  assert.deepEqual(ideas.browse.recipes,(await get('/api/discover?q=&seed=x')).recipes);
  for(let i=0;i<8;i++)assert.notEqual((await get('/api/discover/surprise?mains=1')).filters.style,'Soups');
  assert.equal((await get('/api/discover/recipe?id=1')).servings,4);
  const photo=async path=>(await fetch(`http://127.0.0.1:${port}${path}`)).text(),small=n=>image(n).replace('images','thumbs');assert.equal(await photo(small(1)),'small');assert.equal(await photo(small(2)),'full photo 2');assert.equal((await fetch(`http://127.0.0.1:${port}${small(9)}`)).status,404);
 }finally{await stop();rmSync(data,{recursive:true,force:true});}
});
