import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdir,readFile,readdir} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';
import {fetchRecipePage,extractRecipe} from './lib/import.js';
import {homeKey,homeName,showAmount,addAmounts} from './lib/shopping.js';
import {openCatalogue,configureCatalogue,searchCataloguePage,surpriseCatalogue,homeCatalogue,pantryCatalogue,getCatalogueRecipe,catalogueStatus,catalogueFilters,catalogueIdeas,localImageExists,removeCatalogueRecipe} from './lib/catalogue.js';
import {manualClassification,classificationChanges,applyClassificationChanges} from './lib/manual-classification.js';
import {estimateMinutes} from './lib/catalogue-index.js';
import {britishRecipe} from './lib/british.js';
import {withServings} from './lib/portions.js';
const PORT=Number(process.env.PORT||4195),HOST=process.env.HOST||'127.0.0.1',PASSWORD=process.env.SIMMER_PASSWORD||'',DATA=resolve(process.env.DATA_DIR||'data'),ROOT=resolve('public');
// Running without a password on a reachable address has to be a deliberate choice.
if(!['127.0.0.1','::1','localhost'].includes(HOST)&&!PASSWORD&&process.env.ALLOW_NO_PASSWORD!=='1')throw Error('Set SIMMER_PASSWORD, or ALLOW_NO_PASSWORD=1 to let anyone who can reach Simmer use it.');
const expectedAuth=Buffer.from('Basic '+Buffer.from('simmer:'+PASSWORD).toString('base64'));
const authorized=req=>{if(!PASSWORD)return true;const provided=Buffer.from(req.headers.authorization||'');return provided.length===expectedAuth.length&&timingSafeEqual(provided,expectedAuth);};
await mkdir(DATA,{recursive:true});const catalogue=openCatalogue(DATA);
// Reviewed tags only replace placeholders, so applying them on every start is safe and survives retagging.
{const manual=manualClassification(),changes=classificationChanges(catalogue,manual);if(changes.length){const backup=join(DATA,'catalogue-before-manual-classification-'+Date.now()+'.db');catalogue.prepare('VACUUM INTO ?').run(backup);applyClassificationChanges(catalogue,changes);console.log(`Applied reviewed tags to ${changes.length} catalogue recipes (backup: ${backup})`);}configureCatalogue(catalogue,{hidden:new Set(manual.hidden),hasImage:image=>localImageExists(DATA,image)});}
// Cloudflare lets browsers keep code and style files for hours. Every address carries a version made from the files
// themselves, so a page can never be paired with files from another release.
const shared={'/ingredients.js':'lib/ingredients.js','/steps.js':'lib/steps.js','/shopping.js':'lib/shopping.js'};
const versionHash=createHash('sha256');for(const file of [...(await readdir(ROOT)).filter(name=>/\.(?:html|css|js)$/.test(name)).sort().map(name=>join(ROOT,name)),...Object.values(shared)])versionHash.update(await readFile(file));
const VERSION=versionHash.digest('hex').slice(0,12);
const versioned=(source,type)=>type==='.html'?source.replace(/((?:href|src)="[\w./-]+\.(?:css|js))"/g,`$1?v=${VERSION}"`):type==='.js'?source.replace(/(from\s*'[\w./-]+\.js)'/g,`$1?v=${VERSION}'`).replace("const VERSION='dev'",`const VERSION='${VERSION}'`):source;
const filterKeys=['category','cuisine','style','effort','time'],filtersFrom=params=>Object.fromEntries(filterKeys.map(key=>[key,params.getAll(key).filter(Boolean).slice(0,40)]));
await mkdir(DATA,{recursive:true});const db=new DatabaseSync(join(DATA,'simmer.db'));db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS recipes(id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS meals(slot TEXT PRIMARY KEY, recipe TEXT NOT NULL, servings REAL NOT NULL); CREATE TABLE IF NOT EXISTS sends(id TEXT PRIMARY KEY, data TEXT NOT NULL);');
if(!db.prepare('PRAGMA table_info(meals)').all().some(c=>c.name==='name'))db.exec("ALTER TABLE meals ADD COLUMN name TEXT NOT NULL DEFAULT ''");
// Recipes saved before portions were estimated kept their amounts as "1x the original". Turn those into portions once,
// and their planned meals with them, so every shopping amount stays exactly the same.
{const old=db.prepare('SELECT id,data FROM recipes').all().map(r=>JSON.parse(r.data)).filter(r=>r.yieldUnverified);
if(old.length){db.exec('BEGIN IMMEDIATE');try{for(const r of old){const next=withServings(r);db.prepare('UPDATE recipes SET data=? WHERE id=?').run(JSON.stringify(next),r.id);db.prepare('UPDATE meals SET servings=min(100,servings*?) WHERE recipe=?').run(next.servings,r.id);}db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}}
db.exec('CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
// What is always in the cupboard, shared by both phones. Null until somebody has chosen.
const atHome=()=>{const row=db.prepare("SELECT value FROM settings WHERE key='home'").get();return row?JSON.parse(row.value):null;};
// A plain list was chosen in Settings. One wrapped in {items} was only built up from the shopping list, a tap at a time.
const homeState=()=>{const kept=atHome();return {home:Array.isArray(kept)?kept:kept?.items??[],homeChosen:Array.isArray(kept)};};
const state=()=>({...homeState(),recipes:db.prepare('SELECT data FROM recipes ORDER BY rowid DESC').all().map(r=>{const recipe=JSON.parse(r.data);return recipe.providerId?britishRecipe(recipe):recipe;}),meals:db.prepare('SELECT slot,recipe,servings,name FROM meals').all()});
db.exec('CREATE TABLE IF NOT EXISTS undos(id TEXT PRIMARY KEY,data TEXT NOT NULL)');
const pruneUndos=()=>db.prepare("DELETE FROM undos WHERE CAST(json_extract(data,'$.expires') AS INTEGER) < ?").run(Date.now());
pruneUndos();const undoCleanup=setInterval(pruneUndos,60*60*1000);undoCleanup.unref();
const recordUndo=data=>{const id=randomUUID();db.prepare('INSERT INTO undos VALUES(?,?)').run(id,JSON.stringify({...data,expires:Date.now()+60000}));return id;};
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const text=(s,max=20000)=>String(s??'').trim().slice(0,max);
const validSlot=s=>/^\d{4}-\d{2}-\d{2}:(lunch|dinner)$/.test(s)&&!Number.isNaN(Date.parse(s.slice(0,10)));
const tallyURL=process.env.TALLY_URL||'http://127.0.0.1:4188';
async function tally(path,body){const r=await fetch(tallyURL+path,{method:body?'POST':'GET',headers:{'X-Who':'jason',...(body?{'Content-Type':'application/json'}:{}),...(process.env.TALLY_COOKIE?{Cookie:process.env.TALLY_COOKIE}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});if(!r.ok){const data=await r.json().catch(()=>({}));const e=Error(r.status===409?data.error:'Tally is unavailable or requires sign-in. Retry this send when it reconnects.');e.status=r.status===409?409:502;throw e;}return r.json();}
async function deliver(requestId,payload){const result=await tally('/api/integrations/simmer',payload);db.prepare('UPDATE sends SET data=? WHERE id=?').run(JSON.stringify(result),requestId);return result;}
function preview(body,lists){
  if(!Array.isArray(body.ingredients)||body.ingredients.length>200)throw Error('Select up to 200 ingredients.');
  const rows=new Map();
  for(const i of body.ingredients){
    if(!i||!text(i.name,180)||!(i.amount===null||(Number.isFinite(i.amount)&&i.amount>0&&i.amount<=100000)))throw Error('Check the ingredient names and amounts.');
    const row={name:text(i.name,180),amount:i.amount,unit:text(i.unit,20),quantityText:text(i.quantityText,40)},id=homeKey(row.name),same=rows.get(id);
    rows.set(id,same?{...same,amount:null,unit:'',quantityText:addAmounts(showAmount(same),row)}:row);
  }
  const list=body.listId?lists.find(l=>l.id===body.listId&&l.kind==='shopping'&&l.shared):null;
  if(body.listId&&!list)throw Error('Choose a shared shopping list.');
  // "Onion" tops up "Onions" already on the list. Something already ticked off in Tally is left alone.
  const open=new Map();for(const item of list?.items.filter(x=>!x.done)??[]){const id=homeKey(item.text);if(!open.has(id))open.set(id,item);}
  return [...rows].map(([id,i])=>{const existing=open.get(id);return {...i,qty:showAmount(i),existing:existing?{id:existing.id,qty:existing.qty??'',text:existing.text}:null,merged:existing?addAmounts(existing.qty,i):null,action:existing?'merge':'add'};});
}
// The page arrives with its styles and first content inside it, so opening Simmer takes fewer trips to the server. A first
// visit also gets a set of ideas, made ahead of time; after that each phone keeps its own next set.
let nextIdeas=null;
const makeIdeas=()=>homeCatalogue(catalogue,randomUUID().slice(0,10));
function firstIdeas(){const ideas=nextIdeas??makeIdeas();nextIdeas=null;setTimeout(()=>{try{nextIdeas??=makeIdeas();}catch{}},20).unref();return ideas;}
async function page(req){
  let html=versioned(await readFile(join(ROOT,'index.html'),'utf8'),'.html');
  for(const [link,name]of [...html.matchAll(/<link rel="stylesheet" href="([\w-]+\.css)\?v=[^"]*">/g)]){const css=await readFile(join(ROOT,name),'utf8');html=html.replace(link,()=>`<style>${css}</style>`);}
  const boot={state:state()};if(!/(?:^|;\s*)simmer-seen=1/.test(req.headers.cookie??''))boot.ideas=firstIdeas();
  return html.replace('<!--boot-->',()=>`<script type="application/json" id="boot">${JSON.stringify(boot).replace(/</g,'\\u003c')}</script>`);
}
const server=createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://localhost');
  if(!authorized(req)&&url.pathname!=='/api/health'){res.writeHead(401,{'WWW-Authenticate':'Basic realm="Simmer"','Cache-Control':'no-store'});return res.end('Sign in to Simmer.');}
  // Cards ask for a small copy of the photo. Most photos are already small, so those are sent as they are.
  if(url.pathname.startsWith('/catalogue-thumbs/')&&req.method==='GET'){
    const original=url.pathname.replace('/catalogue-thumbs/','/catalogue-images/');if(!localImageExists(DATA,original))return send(res,404,{error:'Photo not found'});
    let file=join(DATA,url.pathname.slice(1).replace(/\.\w+$/,'.jpg')),photo=await readFile(file).catch(()=>null);if(!photo){file=join(DATA,original.slice(1));photo=await readFile(file);}
    res.writeHead(200,{'Content-Type':{'.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'}[extname(file)],'Cache-Control':'public,max-age=2592000','X-Content-Type-Options':'nosniff'});return res.end(photo);
  }
  if(url.pathname.startsWith('/catalogue-images/')&&req.method==='GET'){
    if(!localImageExists(DATA,url.pathname))return send(res,404,{error:'Photo not found'});
    const file=join(DATA,url.pathname.slice(1));res.writeHead(200,{'Content-Type':{'.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'}[extname(file)],'Cache-Control':'public,max-age=31536000,immutable','X-Content-Type-Options':'nosniff'});return res.end(await readFile(file));
  }
  if(shared[url.pathname]&&req.method==='GET'){res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-cache'});return res.end(versioned(await readFile(shared[url.pathname],'utf8'),'.js'));}
  if(url.pathname.startsWith('/api/')){
    if(req.method==='POST'&&req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`&&req.headers.origin!==`https://${req.headers.host}`)return send(res,403,{error:'Cross-origin writes are not allowed.'});
    let body={};if(req.method==='POST'){let raw='';for await(const part of req){raw+=part;if(raw.length>500000)return send(res,413,{error:'Request too large'});}body=JSON.parse(raw||'{}');}
    if(url.pathname==='/api/state'&&req.method==='GET')return send(res,200,state());
    if(url.pathname==='/api/catalogue/status'&&req.method==='GET')return send(res,200,catalogueStatus(catalogue));
    if(url.pathname==='/api/health'&&req.method==='GET')return send(res,200,{ok:true,recipes:catalogueStatus(catalogue).ready});
    if(url.pathname==='/api/discover'&&req.method==='GET'){
      const filters=filtersFrom(url.searchParams),offset=Math.max(0,Math.min(100000,Number(url.searchParams.get('offset'))||0)),seed=text(url.searchParams.get('seed'),40)||randomUUID(),query=text(url.searchParams.get('q'),80),mains=url.searchParams.get('mains')==='1';
      const page=searchCataloguePage(catalogue,query,filters,{offset,limit:48,seed,mains});
      return send(res,200,{...page,seed,filters:offset?undefined:catalogueFilters(catalogue,filters,page.corrected??query,{mains}),catalogueReady:catalogueStatus(catalogue).ready,version:'filters-v4'});
    }
    if(url.pathname==='/api/discover/home'&&req.method==='GET')return send(res,200,homeCatalogue(catalogue,text(url.searchParams.get('seed'),40)||randomUUID()));
    if(url.pathname==='/api/discover/filters'&&req.method==='GET')return send(res,200,catalogueFilters(catalogue));
    if(url.pathname==='/api/discover/ideas'&&req.method==='GET')return send(res,200,{ideas:catalogueIdeas(catalogue)});
    if(url.pathname==='/api/discover/surprise'&&req.method==='GET')return send(res,200,surpriseCatalogue(catalogue,filtersFrom(url.searchParams),{avoid:url.searchParams.getAll('avoid').slice(0,12),mains:url.searchParams.get('mains')==='1'})??{filters:null});
    if(url.pathname==='/api/discover/pantry'&&req.method==='GET'){const have=url.searchParams.getAll('have').map(h=>text(h,60)).filter(Boolean).slice(0,30);return send(res,200,pantryCatalogue(catalogue,have,{assumeStaples:url.searchParams.get('staples')!=='0',offset:Math.max(0,Number(url.searchParams.get('offset'))||0)}));}
    if(url.pathname==='/api/discover/remove'&&req.method==='POST'){removeCatalogueRecipe(catalogue,text(body.providerId,80));return send(res,200,{removed:true});}
    if(url.pathname==='/api/discover/recipe'&&req.method==='GET'){const recipe=getCatalogueRecipe(catalogue,url.searchParams.get('id')??'');if(!localImageExists(DATA,recipe.image))throw Error('This recipe photo is unavailable.');return send(res,200,{...britishRecipe(withServings(recipe)),estimatedMinutes:estimateMinutes(recipe)});}
    if(url.pathname==='/api/recipe'&&req.method==='POST'){
      if(!text(body.name,180)||!Array.isArray(body.ingredients)||!body.ingredients.length||body.ingredients.length>100||!Number.isFinite(Number(body.servings))||Number(body.servings)<1||Number(body.servings)>100)throw Error('Add a name, valid portions and ingredients.');
      const safeURL=s=>{try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}};
      const providerId=/^(?:\d{1,12}|(?:epic|nlg|tasty)-[a-f0-9]{24})$/.test(body.providerId??'')?body.providerId:null;
      const existing=providerId?state().recipes.find(r=>r.providerId===providerId):null;
      const recipe={id:body.id&&/^[\w-]{1,64}$/.test(body.id)?body.id:existing?.id??randomUUID(),name:text(body.name,180),servings:Number(body.servings),ingredients:body.ingredients.map(s=>text(s,500)).filter(Boolean),instructions:text(body.instructions),prep:Math.max(0,Math.min(1440,Number(body.prep)||0)),cook:Math.max(0,Math.min(1440,Number(body.cook)||0)),estimatedMinutes:Math.max(0,Math.min(2880,Math.round(Number(body.estimatedMinutes)||0))),source:safeURL(body.source),image:localImageExists(DATA,body.image)?body.image:safeURL(body.image),...(providerId?{providerId,provider:providerId.startsWith('tasty-')?'Tasty':providerId.startsWith('epic-')?'Epicurious':providerId.startsWith('nlg-')?'RecipeNLG':'TheMealDB',providerURL:providerId.startsWith('tasty-')?'https://tasty.co/':providerId.startsWith('epic-')?'https://www.epicurious.com/':providerId.startsWith('nlg-')?'https://recipenlg.cs.put.poznan.pl/':'https://www.themealdb.com',yieldUnverified:!!body.yieldUnverified}:{})};
      recipe.yieldUnverified=!!body.yieldUnverified;if(body.servingsEstimated&&!recipe.yieldUnverified)recipe.servingsEstimated=true;
      if(!recipe.ingredients.length)throw Error('Add an ingredient.');db.prepare('INSERT INTO recipes VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(recipe.id,JSON.stringify(recipe));return send(res,200,recipe);
    }
    if(url.pathname==='/api/recipe/delete'&&req.method==='POST'){let undoToken;db.exec('BEGIN');try{const recipe=db.prepare('SELECT data FROM recipes WHERE id=?').get(text(body.id));if(recipe)undoToken=recordUndo({recipe:JSON.parse(recipe.data),meals:db.prepare('SELECT * FROM meals WHERE recipe=?').all(text(body.id))});db.prepare('DELETE FROM meals WHERE recipe=?').run(text(body.id));db.prepare('DELETE FROM recipes WHERE id=?').run(text(body.id));db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return send(res,200,{...state(),undoToken});}
    if(url.pathname==='/api/undo'&&req.method==='POST'){
      const row=db.prepare('SELECT data FROM undos WHERE id=?').get(text(body.token));if(!row)throw Error('Undo is no longer available.');const undo=JSON.parse(row.data);if(undo.expires<Date.now())throw Error('Undo has expired.');
      db.exec('BEGIN');try{if(undo.recipe){const existing=db.prepare('SELECT data FROM recipes WHERE id=?').get(undo.recipe.id);if(existing&&existing.data!==JSON.stringify(undo.recipe))throw Error('This recipe changed; it cannot be restored over newer edits.');db.prepare('INSERT OR IGNORE INTO recipes VALUES(?,?)').run(undo.recipe.id,JSON.stringify(undo.recipe));}for(const m of undo.meals??[])if((!m.recipe&&m.name)||db.prepare('SELECT id FROM recipes WHERE id=?').get(m.recipe))db.prepare('INSERT OR IGNORE INTO meals(slot,recipe,servings,name) VALUES(?,?,?,?)').run(m.slot,m.recipe,m.servings,m.name??'');db.prepare('DELETE FROM undos WHERE id=?').run(body.token);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return send(res,200,state());
    }
    if(url.pathname==='/api/meal'&&req.method==='POST'){
      const recipe=text(body.recipe,64),name=recipe?'':text(body.name,180);
      if(!validSlot(body.slot)||(recipe?!db.prepare('SELECT id FROM recipes WHERE id=?').get(recipe):!name))throw Error('Choose a recipe or enter a meal name.');const portions=Number(body.servings??2);if(!Number.isFinite(portions)||portions<1||portions>100)throw Error('Choose 1–100 portions.');
      db.prepare('INSERT INTO meals(slot,recipe,servings,name) VALUES(?,?,?,?) ON CONFLICT(slot) DO UPDATE SET recipe=excluded.recipe,servings=excluded.servings,name=excluded.name').run(body.slot,recipe,portions,name);return send(res,200,state());
    }
    if(url.pathname==='/api/home'&&req.method==='POST'){
      const names=list=>[...new Set(list.map(x=>text(x,60)).filter(Boolean).map(homeName))],{home,homeChosen}=homeState();let items,chosen=homeChosen;
      if(Array.isArray(body.items)){items=names(body.items);chosen=true;}
      else if(text(body.add,60))items=names([...home,body.add]);
      else if(text(body.remove,60))items=home.filter(x=>homeKey(x)!==homeKey(body.remove));
      else throw Error('Choose an ingredient.');
      if(items.length>300)throw Error('Choose up to 300 ingredients.');
      db.prepare("INSERT INTO settings VALUES('home',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(chosen?items:{items}));return send(res,200,state());
    }
    if(url.pathname==='/api/meal/remove'&&req.method==='POST'){const meal=db.prepare('SELECT * FROM meals WHERE slot=?').get(text(body.slot));let undoToken;db.exec('BEGIN');try{if(meal)undoToken=recordUndo({meals:[meal]});db.prepare('DELETE FROM meals WHERE slot=?').run(text(body.slot));db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return send(res,200,{...state(),undoToken});}
    if(url.pathname==='/api/recipe/portions'&&req.method==='POST'){const row=db.prepare('SELECT data FROM recipes WHERE id=?').get(text(body.id));if(!row)throw Error('Recipe no longer available.');const portions=Number(body.servings);if(!Number.isFinite(portions)||portions<1||portions>100)throw Error('Choose 1–100 original portions.');const r=JSON.parse(row.data);r.servings=portions;r.yieldUnverified=false;delete r.servingsEstimated;db.prepare('UPDATE recipes SET data=? WHERE id=?').run(JSON.stringify(r),r.id);return send(res,200,r);}
    if(url.pathname==='/api/meal/move'&&req.method==='POST'){
      if(!validSlot(body.from)||!validSlot(body.to))throw Error('Invalid meal slot.');db.exec('BEGIN');try{const a=db.prepare('SELECT * FROM meals WHERE slot=?').get(body.from),b=db.prepare('SELECT * FROM meals WHERE slot=?').get(body.to);if(!a)throw Error('This meal has moved. Refresh and try again.');db.prepare('DELETE FROM meals WHERE slot IN (?,?)').run(body.from,body.to);db.prepare('INSERT INTO meals(slot,recipe,servings,name) VALUES(?,?,?,?)').run(body.to,a.recipe,a.servings,a.name);if(b)db.prepare('INSERT INTO meals(slot,recipe,servings,name) VALUES(?,?,?,?)').run(body.from,b.recipe,b.servings,b.name);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return send(res,200,state());
    }
    if(url.pathname==='/api/import'&&req.method==='POST')return send(res,200,extractRecipe(await fetchRecipePage(body.url),body.url));
    if(url.pathname==='/api/tally/lists'&&req.method==='GET'){const s=await tally('/api/state?since=-1');return send(res,200,s.lists.filter(l=>l.kind==='shopping'&&l.shared));}
    if(url.pathname==='/api/tally/preview'&&req.method==='POST'){const s=await tally('/api/state?since=-1');return send(res,200,{rows:preview(body,s.lists),version:s.version});}
    if(url.pathname==='/api/tally/send'&&req.method==='POST'){
      if(!/^[\w-]{1,64}$/.test(body.requestId??''))throw Error('Missing send identifier.');const previous=db.prepare('SELECT data FROM sends WHERE id=?').get(body.requestId);if(previous){const data=JSON.parse(previous.data);return send(res,200,data.payload?await deliver(body.requestId,data.payload):data);}
      const s=await tally('/api/state?since=-1');if(s.version!==body.version)return send(res,409,{error:'Tally changed. Review the refreshed preview before sending again.'});
      const rows=preview(body,s.lists);if(!rows.length)throw Error('Choose at least one ingredient.');
      const listId=body.listId||randomUUID(),ops=[];if(!body.listId)ops.push({type:'addList',id:listId,name:text(body.name,180)||'Weekly meals',kind:'shopping',shared:true,by:'jason',theme:1});
      for(const i of rows)ops.push(i.existing?{type:'editItem',id:i.existing.id,text:i.existing.text,qty:i.merged}:{type:'addItem',id:randomUUID(),listId,text:i.name,qty:i.qty,by:'jason'});
      const payload={requestId:body.requestId,expectedVersion:s.version,ops,result:{listId,count:rows.length}};
      db.prepare('INSERT INTO sends VALUES(?,?)').run(body.requestId,JSON.stringify({payload}));
      return send(res,200,await deliver(body.requestId,payload));
    }
    return send(res,404,{error:'Not found'});
  }
  if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
  const file=resolve(ROOT,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(ROOT+'/'))return send(res,404,{error:'Not found'});
  try{const type=extname(file),content=file===join(ROOT,'index.html')?await page(req):['.html','.js'].includes(type)?versioned(await readFile(file,'utf8'),type):await readFile(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png'})[extname(file)]||'application/octet-stream','Cache-Control':file===join(ROOT,'sw.js')?'no-store':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(content);}catch{return send(res,404,{error:'Not found'});}
}catch(e){send(res,e.status||400,{error:e.message||'Something went wrong.'});}});
server.listen(PORT,HOST,()=>{console.log(`Simmer on http://${HOST}:${PORT}`);setImmediate(()=>catalogueFilters(catalogue));});
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>{catalogue.close();db.close();process.exit(0);}));
