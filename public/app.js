import {scaled,combine,quantity,parse,format,rebuildRows,rowKey} from '/ingredients.js';
import {instructionSteps} from '/steps.js';
import {setupFilterPickers,selectedFilterValues,setFilterValues} from './filter-picker.js';
import {setupCookMode} from './cook-mode.js';
const FILTERS=['category','cuisine','style','effort','time'];
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={recipes:[],meals:[]},offset=0,pickSlot=null,detailRecipe=null,detailServings=2,moving=null,shoppingMeals=[],shoppingRows=[],preview=null,requestId=null,busy=false;
const localDate=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function dates(){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7)+offset*7);return Array.from({length:7},(_,i)=>{const day=new Date(d);day.setDate(d.getDate()+i);return day;});}
// An open pop-up covers the rest of the page and blocks taps on it, so messages are shown inside the top one.
const openDialogs=[];
new MutationObserver(changes=>{for(const {target}of changes){if(target.tagName!=='DIALOG')continue;const at=openDialogs.indexOf(target);if(target.open&&at<0)openDialogs.push(target);else if(!target.open&&at>=0)openDialogs.splice(at,1);}placeToast();}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
function placeToast(){const host=openDialogs.at(-1)??document.body,message=$('#toast');if(message.parentElement!==host)host.append(message);}
function toast(s,undoToken){placeToast();$('#toast').replaceChildren(document.createTextNode(s));if(undoToken){const button=document.createElement('button');button.textContent='Undo';button.onclick=()=>action(async()=>{state=await api('undo',{token:undoToken});render();toast('Restored');});$('#toast').append(button);}$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),undoToken?12000:4500);}
async function api(path,body){const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const data=await r.json();if(!r.ok){const e=Error(data.error||'Something went wrong.');e.status=r.status;throw e;}return data;}
let shownState='';
async function refresh(){try{const next=await api('state'),current=JSON.stringify([next.recipes,next.meals,localDate(new Date())]);
  // Nothing new since the last check: leave the page alone. Compare with what is on screen, including our own edits.
  if(current!==shownState||current!==JSON.stringify([state.recipes,state.meals,localDate(new Date())])){state=next;shownState=current;render();}$('#sync').textContent='Shared with Jason & Wah';}catch{$('#sync').textContent='Can’t connect · try again';}}
async function action(fn){if(busy)return;busy=true;try{await fn();}catch(e){toast(e.message);}finally{busy=false;}}
let usualPortions=2;try{const stored=Number(localStorage.getItem('simmer-usual-portions'));if(Number.isInteger(stored)&&stored>=1&&stored<=20)usualPortions=stored;}catch{}
function show(id){const d=$('#'+id);d.showModal();d.querySelector('h2')?.setAttribute('tabindex','-1');d.querySelector('h2')?.focus({preventScroll:true});}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
let currentTab='discover',discoverScroll=0,pickerTransfer=false;
function tab(name){if(currentTab==='discover'){discoverScroll=scrollY;persistDiscovery();}currentTab=name;if(name!=='discover')pickSlot=null;for(const id of ['discover','week','recipes'])$('#'+id).hidden=name!==id;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===name));requestAnimationFrame(()=>scrollTo({top:name==='discover'?discoverScroll:0,behavior:'instant'}));}
$('#picker').addEventListener('close',()=>{if(!pickerTransfer)pickSlot=null;pickerTransfer=false;});
$('#editor').addEventListener('close',()=>{pickSlot=null;});
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab(b.dataset.tab);if(b.dataset.tab==='discover'&&!$('#discover-query').value.trim()&&!FILTERS.some(key=>selectedFilterValues($('#discover-'+key)).length)){discoverScroll=0;discover('');}});
function render(){
  const days=dates();$('#week-title').textContent=`${days[0].toLocaleDateString('en-GB',{day:'numeric',month:'short'})} – ${days[6].toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}`;
  $('#calendar').innerHTML=days.map(d=>{const date=localDate(d);return `<div class="day ${date===localDate(new Date())?'today':''}"><div class="date">${d.toLocaleDateString('en-GB',{weekday:'short'})}<b>${d.getDate()}</b></div><div class="slots">${['lunch','dinner'].map(type=>{const slot=date+':'+type,meal=state.meals.find(m=>m.slot===slot),r=state.recipes.find(r=>r.id===meal?.recipe);return `<button class="slot ${type} ${meal?'filled':'empty'} ${moving===slot?'moving':''}" data-slot="${slot}" aria-label="${esc(d.toLocaleDateString('en-GB',{weekday:'long'}))} ${type}${meal?': '+esc(r?.name||meal.name):': add meal'}"><small>${type}</small><b>${meal?esc(r?.name||meal.name):'+ Plan something'}</b>${r?`<em>${r.yieldUnverified?meal.servings+'× original recipe':meal.servings+' portions'} · ${(r.prep+r.cook)||(r.estimatedMinutes?'~'+r.estimatedMinutes:'—')} min</em>`:''}</button>`;}).join('')}</div></div>`;}).join('');
  $('#meal-actions').hidden=!moving;$('#calendar').classList.toggle('moving-active',!!moving);$('#move-hint').textContent=moving?'Tap a destination to move this meal (occupied meals swap). Tap the same meal to cancel.':'Hold a meal to move it. Tap to see the recipe.';
  const query=$('#search').value.toLowerCase();const recipes=state.recipes.filter(r=>r.name.toLowerCase().includes(query));
  $('#recipe-grid').innerHTML=recipes.length?recipes.map(r=>`<button class="recipe-card" data-recipe="${r.id}"><div class="recipe-cover">${r.image?`<img src="${esc(r.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:'♨'}</div><div class="copy"><b>${esc(r.name)}</b><small>${r.prep+r.cook?r.prep+r.cook+' min · ':''}${r.yieldUnverified?'Original recipe · servings unknown':r.servings+' portions'}</small></div></button>`).join(''):`<div class="empty-state"><b>${query?'Nothing found just yet':'Your favourites live here'}</b>${query?'Try another name.':'Add a recipe you love, or import one from a link.<br>Saved for both of you.'}</div>`;
  document.querySelectorAll('.slot.filled').forEach(slot=>{const meal=state.meals.find(m=>m.slot===slot.dataset.slot),r=state.recipes.find(r=>r.id===meal?.recipe);if(r?.image){const img=document.createElement('img');img.src=r.image;img.alt='';img.className='meal-photo';img.referrerPolicy='no-referrer';slot.prepend(img);}});
  updateSavedBadges();
}
$('#previous').onclick=()=>{offset--;moving=null;render();};$('#next').onclick=()=>{offset++;moving=null;render();};$('#today').onclick=()=>{offset=0;moving=null;render();};$('#search').oninput=render;
function renderPicker(){const query=$('#picker-query').value.trim().toLowerCase();const matches=state.recipes.filter(r=>r.name.toLowerCase().includes(query));const shown=matches.slice(0,8);$('#picker-count').textContent=matches.length>8?`Showing 8 of ${matches.length} · type to narrow it down`:`${matches.length} saved recipe${matches.length===1?'':'s'}`;$('#picker-list').innerHTML=shown.length?shown.map(r=>`<button class="picker-recipe" data-pick="${r.id}">${r.image?`<img src="${esc(r.image)}" alt="" referrerpolicy="no-referrer">`:''}<span>${esc(r.name)}</span></button>`).join(''):'<p class="hint">No saved recipes match. Search for a new recipe below.</p>';}
function picker(slot){pickSlot=slot;$('#quick-meal-name').value='';$('#picker-query').value='';renderPicker();show('picker');}
$('#picker-query').oninput=renderPicker;
let hold=null,suppress=false,drag=null;
function dragFeedback(x,y){document.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));const target=document.elementFromPoint(x,y)?.closest('[data-slot]');if(target&&target.dataset.slot!==moving)target.classList.add('drop-target');}
function clearDragFeedback(){document.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));}
document.addEventListener('pointermove',e=>{if(moving&&suppress)dragFeedback(e.clientX,e.clientY);});
document.addEventListener('touchmove',e=>{if(moving&&suppress&&e.touches.length===1)dragFeedback(e.touches[0].clientX,e.touches[0].clientY);},{passive:true});
for(const event of ['pointerup','touchend','pointercancel'])document.addEventListener(event,clearDragFeedback);
$('#calendar').addEventListener('contextmenu',e=>{if(e.target.closest('[data-slot]'))e.preventDefault();});
$('#calendar').addEventListener('pointerdown',e=>{const slot=e.target.closest('[data-slot]');if(!slot)return;suppress=false;const meal=state.meals.find(m=>m.slot===slot.dataset.slot);if(!meal)return;hold={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{moving=slot.dataset.slot;suppress=true;navigator.vibrate?.(15);render();},450)};});
document.addEventListener('pointermove',e=>{if(hold&&(Math.abs(e.clientX-hold.x)>10||Math.abs(e.clientY-hold.y)>10)){clearTimeout(hold.timer);hold=null;}if(moving&&suppress)drag={x:e.clientX,y:e.clientY};});
document.addEventListener('pointerup',()=>{if(hold)clearTimeout(hold.timer);hold=null;if(moving&&drag){const dest=document.elementFromPoint(drag.x,drag.y)?.closest('[data-slot]');if(dest&&dest.dataset.slot!==moving)moveTo(dest.dataset.slot);drag=null;}});
document.addEventListener('pointercancel',()=>{if(hold)clearTimeout(hold.timer);hold=null;drag=null;});
document.addEventListener('touchmove',e=>{if(moving&&suppress&&e.touches.length===1){e.preventDefault();drag={x:e.touches[0].clientX,y:e.touches[0].clientY};}},{passive:false});
document.addEventListener('touchend',()=>{if(moving&&drag){const dest=document.elementFromPoint(drag.x,drag.y)?.closest('[data-slot]');if(dest&&dest.dataset.slot!==moving)moveTo(dest.dataset.slot);drag=null;}},{passive:true});
async function moveTo(to){await action(async()=>{state=await api('meal/move',{from:moving,to});moving=null;render();toast('Meal moved');});}
$('#calendar').onclick=e=>{const slot=e.target.closest('[data-slot]');if(!slot)return;if(suppress){suppress=false;return;}if(moving){if(slot.dataset.slot===moving){moving=null;render();}else moveTo(slot.dataset.slot);return;}const meal=state.meals.find(m=>m.slot===slot.dataset.slot);if(meal?.recipe)openDetail(meal.recipe,meal.servings,meal.slot);else{picker(slot.dataset.slot);if(meal)$('#quick-meal-name').value=meal.name;}};
$('#picker-list').onclick=e=>{const b=e.target.closest('[data-pick]');if(b)action(async()=>{const r=state.recipes.find(r=>r.id===b.dataset.pick);state=await api('meal',{slot:pickSlot,recipe:b.dataset.pick,servings:r?.yieldUnverified?1:usualPortions});$('#picker').close();render();});};
function editor(recipe={}){const f=$('#recipe-form');f.reset();for(const name of ['id','name','servings','prep','cook','instructions','image','source'])f.elements[name].value=recipe[name]??({servings:2,prep:0,cook:0}[name]??'');f.elements.ingredients.value=(recipe.ingredients??[]).join('\n');$('#editor-title').textContent=recipe.id?'Edit recipe':'New recipe';show('editor');}
$('#new-recipe').onclick=()=>{pickSlot=null;editor();};
$('#quick-meal-form').onsubmit=e=>{e.preventDefault();action(async()=>{state=await api('meal',{slot:pickSlot,name:$('#quick-meal-name').value,servings:2});$('#picker').close();render();toast('Meal planned');});};
$('#meal-cancel').onclick=()=>{moving=null;render();};
$('#meal-delete').onclick=()=>action(async()=>{state=await api('meal/remove',{slot:moving});moving=null;render();toast('Meal removed',state.undoToken);});
$('#meal-edit').onclick=()=>{const meal=state.meals.find(m=>m.slot===moving);moving=null;render();if(meal?.recipe)openDetail(meal.recipe,meal.servings,meal.slot);else if(meal){picker(meal.slot);$('#quick-meal-name').value=meal.name;}};
$('#picker-search').onclick=()=>{pickerTransfer=true;$('#picker').close();tab('discover');toast('Choose a recipe, then tap Add to our week.');};
$('#recipe-form').onsubmit=e=>{e.preventDefault();action(async()=>{const body=Object.fromEntries(new FormData(e.target));const prior=state.recipes.find(r=>r.id===body.id);if(prior?.providerId)Object.assign(body,{providerId:prior.providerId,yieldUnverified:prior.yieldUnverified&&Number(body.servings)===prior.servings});body.ingredients=body.ingredients.split('\n').filter(s=>s.trim());const recipe=await api('recipe',body);if(pickSlot){await api('meal',{slot:pickSlot,recipe:recipe.id,servings:recipe.yieldUnverified?1:usualPortions});pickSlot=null;}$('#editor').close();await refresh();toast('Recipe saved for both of you');});};
$('#import-form').onsubmit=e=>{e.preventDefault();action(async()=>{const button=e.target.querySelector('button');button.disabled=true;button.textContent='Importing…';try{const recipe=await api('import',{url:$('#import-url').value});pickSlot=null;editor(recipe);toast('Imported · check the recipe before saving');}finally{button.disabled=false;button.textContent='Import ↗';}});};
$('#recipe-grid').onclick=e=>{const card=e.target.closest('[data-recipe]');if(card)openDetail(card.dataset.recipe);};
let detailSlot=null;
function openDetail(id,servings=null,slot=null){detailRecipe=state.recipes.find(r=>r.id===id);detailServings=servings??(detailRecipe?.yieldUnverified?1:usualPortions);detailSlot=slot;if(!detailRecipe)return;renderDetail();show('detail');}
const recipeBaseServings=r=>r.yieldUnverified?1:r.servings;
const amountLabel=(r,n)=>r.yieldUnverified?`${n}× original recipe`:`${n} portion${n===1?'':'s'}`;
function renderDetail(){
  const r=detailRecipe;$('#detail-title').textContent=r.name;
  let remove=$('#remove-catalogue-recipe');if(!remove){remove=document.createElement('button');remove.id='remove-catalogue-recipe';remove.className='icon-button';remove.setAttribute('aria-label','Remove recipe from collection');remove.title='Remove recipe';remove.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg>';$('#plan-recipe').after(remove);remove.onclick=()=>{if(!confirm('Remove this recipe from the shared collection for both of you? Saved copies and planned meals will be kept.'))return;action(async()=>{await api('discover/remove',{providerId:detailRecipe.providerId});discovery=discovery.filter(x=>x.providerId!==detailRecipe.providerId);$('#detail').close();renderDiscovery();persistDiscovery();await discover($('#discover-query').value);catalogueCount=-1;await refreshCatalogue();toast('Recipe removed from the shared collection');});};}remove.hidden=!r.providerId||currentTab!=='discover';
  $('#save-discovered').hidden=!!r.id;$('#edit-recipe').hidden=!r.id;$('#delete-recipe').hidden=!r.id;
  const ingredients=scaled(r.ingredients,recipeBaseServings(r),detailServings);
  $('#detail-body').innerHTML=`${r.image?`<img class="detail-image" src="${esc(r.image)}" alt="${esc(r.name)}" referrerpolicy="no-referrer">`:''}
    ${r.prep||r.cook?`<p class="recipe-meta">${r.prep?'Prep '+r.prep+' min':''}${r.prep&&r.cook?' · ':''}${r.cook?'Cook '+r.cook+' min':''}</p>`:r.estimatedMinutes?`<p class="recipe-meta">About ${r.estimatedMinutes} min · estimated from the method</p>`:''}
    ${instructionSteps(r.instructions).length?'<button class="primary start-cooking" data-cook>Start cooking ▶</button>':''}
    <div class="portions"><button data-portion="-1" aria-label="${r.yieldUnverified?'Less of original recipe':'Fewer portions'}" ${detailServings<=1?'disabled':''}>−</button><b>${amountLabel(r,detailServings)}</b><button data-portion="1" aria-label="${r.yieldUnverified?'More of original recipe':'More portions'}" ${detailServings>=100?'disabled':''}>+</button></div>
    ${r.yieldUnverified?'<p class="hint">Serving count unknown. 1× uses the source’s original ingredient amounts; larger amounts multiply the whole recipe.</p>':''}
    <h3>Ingredients</h3><p class="hint">Choose what you need when adding to your shopping list.</p>
    <ul class="ingredient-list">${ingredients.map(i=>`<li><span><b>${esc(quantity(i))}</b> ${esc(i.name)}</span></li>`).join('')}</ul>
    <details class="instructions-section"><summary>Let’s make it <span>${instructionSteps(r.instructions).length} steps</span></summary>${r.instructions?`<ol class="instructions">${instructionSteps(r.instructions).map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`:'<p class="hint">No instructions added yet.</p>'}</details>
    ${r.source?`<a class="source" href="${esc(r.source)}" target="_blank" rel="noopener noreferrer">${r.provider==='Epicurious'?'Visit Epicurious ↗':'Original recipe ↗'}</a>`:''}${r.provider?`<p class="provider-credit">${r.provider==='Epicurious'?'Recipe and photo: Epicurious · imported from your image dataset':r.provider==='RecipeNLG'?'RecipeNLG':'Recipe and photo: '+esc(r.provider)}</p>`:''}${detailSlot?'<button class="secondary wide" id="remove-meal">Remove from this meal</button>':''}`;
}
$('#detail-body').onclick=e=>{const button=e.target.closest('[data-portion]');if(button){detailServings=Math.max(1,Math.min(100,detailServings+Number(button.dataset.portion)));renderDetail();if(detailSlot)action(async()=>{state=await api('meal',{slot:detailSlot,recipe:detailRecipe.id,servings:detailServings});render();});}if(e.target.closest('#remove-meal'))action(async()=>{state=await api('meal/remove',{slot:detailSlot});$('#detail').close();render();toast('Meal removed',state.undoToken);});};
$('#detail-body').addEventListener('click',e=>{if(e.target.closest('[data-cook]'))cook.open(detailRecipe,portions=>scaled(detailRecipe.ingredients,recipeBaseServings(detailRecipe),portions).map(i=>[quantity(i),i.name].filter(Boolean).join(' ')),recipeBaseServings(detailRecipe),detailServings);});
$('#edit-recipe').onclick=()=>{$('#detail').close();pickSlot=null;editor(detailRecipe);};$('#delete-recipe').onclick=()=>{if(confirm('Delete this saved recipe and remove it from planned meals?'))action(async()=>{state=await api('recipe/delete',{id:detailRecipe.id});$('#detail').close();render();toast('Recipe deleted',state.undoToken);});};
async function saveSelected(){if(!detailRecipe.id){detailRecipe=await api('recipe',detailRecipe);await refresh();renderDetail();}return detailRecipe;}
$('#save-discovered').onclick=()=>action(async()=>{await saveSelected();toast('Saved for both of you');});
$('#plan-recipe').onclick=()=>action(async()=>{await saveSelected();$('#detail').close();if(pickSlot){const slot=pickSlot;pickSlot=null;state=await api('meal',{slot,recipe:detailRecipe.id,servings:detailServings});tab('week');render();toast('Meal added to our week');return;}$('#plan-slots').innerHTML=dates().map(d=>{const date=localDate(d);return `<div class="plan-day"><b>${esc(d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}))}</b>${['lunch','dinner'].map(type=>{const slot=date+':'+type,meal=state.meals.find(m=>m.slot===slot);return `<button class="secondary" data-plan-slot="${slot}">${type}${meal?' · replace':''}</button>`;}).join('')}</div>`;}).join('');show('plan-picker');});
$('#plan-slots').onclick=e=>{const b=e.target.closest('[data-plan-slot]');if(b)action(async()=>{const existing=state.meals.find(m=>m.slot===b.dataset.planSlot);if(existing&&!confirm('Replace the meal already planned here?'))return;state=await api('meal',{slot:b.dataset.planSlot,recipe:detailRecipe.id,servings:detailServings});$('#plan-picker').close();tab('week');render();toast('Meal added to our week');});};
$('#shop-recipe').onclick=()=>action(async()=>{await saveSelected();$('#detail').close();await openShopping([{recipe:detailRecipe.id,servings:detailServings,label:detailRecipe.name,selected:true}],detailRecipe.name);});

const failedPhotos=new Set();let discovery=[],searchSequence=0,searchWatch,discoverMore=null,discoverSeed='',discoverTotal=0,discoverMode='search',discoverQuery='',pantryItems=[],loadingMore=false,catalogueCount=-1;
$('#discover-form').insertAdjacentHTML('afterend','<details class="filter-panel" id="filter-panel"><summary>Filters <span id="filter-count" hidden></span></summary><div class="search-filters"><label>Main ingredient<select id="discover-category"><option value="">Any ingredient</option></select></label><label>Cuisine<select id="discover-cuisine"><option value="">Any cuisine</option></select></label><label>Dish type<select id="discover-style"><option value="">Any dish type</option></select></label><label>Effort<select id="discover-effort"><option value="">Any effort</option><option value="5">≤ 5 ingredients</option></select></label><label>Time<select id="discover-time"><option value="">Any time</option></select></label></div><button type="button" class="text-button" id="clear-filters">Clear filters</button></details>');
$('#discover-query').required=false;
const filterPickers=setupFilterPickers(),cook=setupCookMode({esc,toast});
let popularCuisines=new Set(['American','Italian','French','Mexican','British','Chinese','Indian','Japanese','Spanish','Thai']);
function applyFilters(filters){
 if(!filters)return;
 if(filters.popularCuisines?.length)popularCuisines=new Set(filters.popularCuisines);const common=popularCuisines;
 for(const [field,id,label]of [['categories','category','Any ingredient'],['cuisines','cuisine','Any cuisine'],['styles','style','Any dish type']]){
  const select=$('#discover-'+id),selected=selectedFilterValues(select);select.replaceChildren(new Option(label,''));
  const popularIngredients=['Chicken','Pork','Beef','Fish','Lamb','Seafood','Turkey'];
  const values=[...(filters[field]??[])];
  if(field==='categories')values.sort((a,b)=>{const rank=value=>{const index=popularIngredients.indexOf(value);return index<0?popularIngredients.length:index;};return rank(a)-rank(b)||a.localeCompare(b);});
  const groups=field==='cuisines'?[['Popular cuisines',values.filter(x=>common.has(x))],['More to explore',values.filter(x=>!common.has(x))]]:[[null,values]];
  for(const [name,items]of groups){if(!items.length)continue;const group=name?document.createElement('optgroup'):select;if(name)group.label=name;for(const value of items)group.append(new Option(value+' · '+(filters.counts?.[field]?.[value]??0).toLocaleString(),value));if(name)select.append(group);}
  for(const value of selected)if(!values.includes(value))select.add(new Option(value+' · 0 matches',value));setFilterValues(select,selected);
 }
 const effort=$('#discover-effort'),selected=selectedFilterValues(effort);effort.replaceChildren(new Option('Any ingredient count',''),...Object.entries({'5':'≤ 5 ingredients','6-10':'6–10 ingredients','11+':'11+ ingredients'}).map(([value,label])=>new Option(label+' · '+(filters.efforts?.[value]??0).toLocaleString(),value)));setFilterValues(effort,selected);
 const time=$('#discover-time'),times=selectedFilterValues(time);time.replaceChildren(new Option('Any time',''),...Object.entries({'30':'Under 30 min','30-60':'30–60 min','60+':'Over 1 hour'}).map(([value,label])=>new Option(label+' · '+(filters.times?.[value]??0).toLocaleString(),value)));setFilterValues(time,times);
 filterPickers.sync();
}
$('#clear-filters').onclick=()=>{for(const key of FILTERS)$('#discover-'+key).value='';filterPickers.sync();discover($('#discover-query').value);};
function persistDiscovery(){try{sessionStorage.setItem('simmer-discovery',JSON.stringify({version:'filters-v4',query:$('#discover-query').value,more:discoverMore,seed:discoverSeed,total:discoverTotal,mode:discoverMode,searched:discoverQuery,pantry:pantryItems,status:$('#discover-status').textContent,time:selectedFilterValues($('#discover-time')),category:selectedFilterValues($('#discover-category')),cuisine:selectedFilterValues($('#discover-cuisine')),style:selectedFilterValues($('#discover-style')),effort:selectedFilterValues($('#discover-effort')),recipes:discovery,scroll:discoverScroll,catalogue:catalogueCount}));}catch{}}
const savedBadge='<span class="saved-badge">✓ Already saved</span>';
// Only touches cards whose saved state changed, so photos and scrolling are undisturbed.
function updateSavedBadges(){const saved=new Set(state.recipes.map(r=>r.providerId).filter(Boolean));for(const card of document.querySelectorAll('#discover-results [data-discover]')){const badge=card.querySelector('.saved-badge'),isSaved=saved.has(card.dataset.discover);if(isSaved&&!badge)card.querySelector('.recipe-cover').insertAdjacentHTML('beforeend',savedBadge);else if(!isSaved&&badge)badge.remove();}}
function renderDiscovery(added=null){
  const saved=new Set(state.recipes.map(r=>r.providerId).filter(Boolean)),cards=(added??discovery).filter(r=>!failedPhotos.has(r.providerId)).map(r=>{const about=discoverMode==='pantry'?(r.missingCount?`Missing ${r.missingCount}: ${r.missing.join(', ')}${r.missingCount>r.missing.length?'…':''}`:'✓ You have everything'):[r.cuisine,r.style||r.category].filter(Boolean).join(' · ');const meta=[about,r.ingredientCount?r.ingredientCount+' ingredients':''].filter(Boolean).join(' · ');return `<button class="recipe-card" data-discover="${r.providerId}"><div class="recipe-cover">${r.image?`<img src="${esc(r.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:'♨'}${saved.has(r.providerId)?savedBadge:''}</div><div class="copy"><b>${esc(r.name)}</b><small>${esc(meta||'See recipe →')}</small></div></button>`;}).join('');
  if(added)$('#discover-results').insertAdjacentHTML('beforeend',cards);else $('#discover-results').innerHTML=cards;
  $('#discover-more').textContent=discoverMore!=null?'Loading more recipes…':discovery.length>12?'That’s everything for this search.':'';
}
let scrollTimer;addEventListener('scroll',()=>{if(currentTab==='discover'){clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{discoverScroll=scrollY;persistDiscovery();},100);}},{passive:true});
$('#detail').addEventListener('close',()=>{if(currentTab==='discover')requestAnimationFrame(()=>scrollTo({top:discoverScroll,behavior:'instant'}));});
let savedDiscovery;try{savedDiscovery=JSON.parse(sessionStorage.getItem('simmer-discovery')||'null');}catch{}
if(savedDiscovery?.version!=='filters-v4')savedDiscovery=null;
if(savedDiscovery){discovery=savedDiscovery.recipes??[];({more:discoverMore=null,seed:discoverSeed='',total:discoverTotal=0,mode:discoverMode='search',searched:discoverQuery='',pantry:pantryItems=[]}=savedDiscovery);$('#discover-status').textContent=savedDiscovery.status??'';$('#discover-query').value=savedDiscovery.query??'';discoverScroll=savedDiscovery.scroll??0;renderDiscovery();requestAnimationFrame(()=>scrollTo({top:discoverScroll,behavior:'instant'}));}
api('discover/filters').then(filters=>{for(const key of FILTERS){const select=$('#discover-'+key);for(const value of [].concat(savedDiscovery?.[key]??[]))if(value)select.add(new Option(value,value,true,true));}applyFilters(filters);}).catch(()=>toast('Search filters could not load.'));
for(const id of FILTERS.map(key=>'discover-'+key))$('#'+id).onchange=()=>{filterPickers.sync();discover($('#discover-query').value);};
const currentFilters=()=>Object.fromEntries(FILTERS.map(key=>[key,selectedFilterValues($('#discover-'+key))]));
function searchParams(q,extra={},filters=currentFilters()){const params=new URLSearchParams({q,...extra});for(const [key,values]of Object.entries(filters))for(const value of values)params.append(key,value);return params;}
const pantryParams=offset=>{const params=new URLSearchParams({offset,staples:$('#pantry-staples').checked?'1':'0'});for(const item of pantryItems)params.append('have',item);return params;};
function describeResults(result){
  if(!discovery.length)return discoverMode==='pantry'?'No recipes use those ingredients. Try fewer or more common ones.':'No recipes match. Try another search or clear the filters.';
  const count=`${result.total.toLocaleString()} recipe${result.total===1?'':'s'}`;
  if(discoverMode==='pantry')return `${count} use what you have · fewest extra ingredients first`;
  return count+(result.corrected?` · showing results for “${result.corrected}”`:'')+(result.relaxed?' · no exact match, showing recipes that match some of your words':'');
}
function keepFilling(){requestAnimationFrame(()=>{if(discoverMore!=null&&currentTab==='discover'&&$('#discover-more').getBoundingClientRect().top<innerHeight+800)loadMore();});}
async function discover(query,retry=0){
  clearTimeout(searchWatch);
  const sequence=++searchSequence;const q=query.trim();if(q.length===1)return toast('Enter at least two letters or clear the search to browse.');
  if(!retry){discoverSeed=Math.random().toString(36).slice(2,12);$('#surprise-banner').hidden=true;}discoverMode='search';discoverQuery=q;
  $('#discover-query').value=q;$('#discover-status').textContent='Looking for something delicious…';if(!retry)$('#discover-results').innerHTML='';$('#discover-form button').disabled=true;
  try{const result=await api('discover?'+searchParams(q,{seed:discoverSeed}));if(sequence!==searchSequence)return;discovery=result.recipes;discoverMore=result.nextOffset;discoverTotal=result.total;applyFilters(result.filters);
    $('#discover-status').textContent=describeResults(result);
    if(result.checking){$('#discover-status').textContent+=' · checking more source recipes for photos…';if(retry<8)searchWatch=setTimeout(()=>{if(currentTab==='discover')discover(q,retry+1);},8000);}else if(result.warning)$('#discover-status').textContent+=' · online search unavailable; showing your server catalogue.';
    if(!retry)discoverScroll=0;renderDiscovery();persistDiscovery();keepFilling();
  }catch(e){if(sequence===searchSequence)$('#discover-status').textContent=e.message;}finally{if(sequence===searchSequence)$('#discover-form button').disabled=false;}
}
async function loadMore(){
  if(loadingMore||discoverMore==null)return;loadingMore=true;const sequence=searchSequence;
  try{const result=await api(discoverMode==='pantry'?'discover/pantry?'+pantryParams(discoverMore):'discover?'+searchParams(discoverQuery,{seed:discoverSeed,offset:discoverMore}));if(sequence!==searchSequence)return;
    const seen=new Set(discovery.map(r=>r.providerId));const added=result.recipes.filter(r=>!seen.has(r.providerId));discovery.push(...added);discoverMore=result.nextOffset;renderDiscovery(added);persistDiscovery();
  }catch(e){toast(e.message);}finally{loadingMore=false;}
  keepFilling();
}
new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&currentTab==='discover')loadMore();},{rootMargin:'800px'}).observe($('#discover-more'));
async function findWithPantry(items){
  const sequence=++searchSequence;pantryItems=items;discoverMode='pantry';discoverQuery='';$('#discover-query').value='';$('#surprise-banner').hidden=true;
  try{localStorage.setItem('simmer-pantry',JSON.stringify({items,staples:$('#pantry-staples').checked}));}catch{}
  $('#discover-status').textContent='Checking what you can make…';$('#discover-results').innerHTML='';
  try{const result=await api('discover/pantry?'+pantryParams(0));if(sequence!==searchSequence)return;discovery=result.recipes;discoverMore=result.nextOffset;discoverTotal=result.total;$('#discover-status').textContent=describeResults(result);discoverScroll=0;scrollTo({top:0});renderDiscovery();persistDiscovery();keepFilling();}
  catch(e){if(sequence===searchSequence)$('#discover-status').textContent=e.message;}
}
$('#pantry-form').onsubmit=e=>{e.preventDefault();const items=$('#pantry-items').value.split(/[,\n]+/).map(s=>s.trim()).filter(Boolean).slice(0,30);if(!items.length)return;$('#pantry').close();findWithPantry(items);};
function openPantry(){try{const saved=JSON.parse(localStorage.getItem('simmer-pantry')||'null');if(saved&&!$('#pantry-items').value){$('#pantry-items').value=saved.items.join(', ');$('#pantry-staples').checked=saved.staples!==false;}}catch{}show('pantry');}
// Surprise picks among the filters the person chose; "Try another" ignores the previous surprise's own picks.
let surpriseBase=null;
async function surpriseMe(button){
  button.disabled=true;
  try{
    let recent=[];try{recent=JSON.parse(sessionStorage.getItem('simmer-surprise-recent')||'[]');}catch{}
    if($('#surprise-banner').hidden||!surpriseBase)surpriseBase=currentFilters();
    const params=searchParams('',{},surpriseBase);params.delete('q');for(const value of recent)params.append('avoid',value);
    const pick=await api('discover/surprise?'+params);if(!pick.filters)return toast('No recipe combinations match your filters. Clear some and try again.');
    recent=[pick.filters.cuisine,pick.filters.category,...recent].slice(0,6);try{sessionStorage.setItem('simmer-surprise-recent',JSON.stringify(recent));}catch{}
    for(const key of ['category','cuisine','style']){const select=$('#discover-'+key),value=pick.filters[key];if(![...select.options].some(option=>option.value===value))select.add(new Option(value,value));setFilterValues(select,[value]);}
    filterPickers.sync();const base=surpriseBase;await discover('');surpriseBase=base;
    const banner=$('#surprise-banner');banner.innerHTML=`<span>🎲 Surprise: <b>${esc(pick.filters.cuisine)} · ${esc(pick.filters.category)} · ${esc(pick.filters.style)}</b> · ${pick.count} recipe${pick.count===1?'':'s'}</span><button type="button" data-surprise>Try another</button>`;banner.hidden=false;banner.scrollIntoView({behavior:'smooth',block:'center'});
  }finally{button.disabled=false;}
}
$('#surprise-banner').onclick=e=>{const b=e.target.closest('[data-surprise]');if(b)action(()=>surpriseMe(b));};
$('#discover-form').onsubmit=e=>{e.preventDefault();discover($('#discover-query').value);};
$('#discover-query').addEventListener('input',e=>{if(!e.target.value)discover('');});
let ideaPool=[];
function rotateIdeas(){const previous=new Set([...document.querySelectorAll('.search-chips [data-query]')].map(b=>b.dataset.query));const choices=ideaPool.filter(x=>!previous.has(x));for(let i=choices.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[choices[i],choices[j]]=[choices[j],choices[i]];}$('.search-chips').innerHTML=choices.slice(0,4).map(x=>`<button data-query="${esc(x)}">${esc(x)}</button>`).join('')+'<button data-more-ideas aria-label="Show more adventurous recipe ideas">↻ More ideas</button><button data-surprise>Surprise us</button>';}
api('discover/ideas').then(({ideas})=>{ideaPool=ideas;rotateIdeas();}).catch(()=>{$('.search-chips').innerHTML='';});
$('.search-chips').onclick=e=>{const b=e.target.closest('[data-query]');if(b){for(const key of FILTERS)setFilterValues($('#discover-'+key),[]);filterPickers.sync();discover(b.dataset.query);}if(e.target.closest('[data-more-ideas]'))rotateIdeas();const surprise=e.target.closest('[data-surprise]');if(surprise)action(()=>surpriseMe(surprise));};
$('#discover-results').onclick=e=>{const card=e.target.closest('[data-discover]');if(card)action(async()=>{discoverScroll=scrollY;persistDiscovery();const saved=state.recipes.find(r=>r.providerId===card.dataset.discover);detailRecipe=saved??await api('discover/recipe?id='+encodeURIComponent(card.dataset.discover));detailServings=detailRecipe.yieldUnverified?1:usualPortions;detailSlot=null;renderDetail();show('detail');});};
$('#shop-week').onclick=()=>action(async()=>{const week=new Set(dates().map(localDate));const meals=state.meals.filter(m=>m.recipe&&week.has(m.slot.slice(0,10))).sort((a,b)=>a.slot.localeCompare(b.slot));if(!meals.length)return toast('Choose a saved recipe to shop its ingredients. Name-only meals have no ingredients.');await openShopping(meals.map(m=>({...m,label:`${new Date(m.slot.slice(0,10)+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short'})} ${m.slot.split(':')[1]} · ${state.recipes.find(r=>r.id===m.recipe)?.name}`,selected:true})),'Weekly meals');});
let shoppingOverrides=new Map();
async function openShopping(meals,name){shoppingMeals=meals;shoppingOverrides=new Map();requestId=crypto.randomUUID();$('#new-list-name').value=name;$('#send-preview').hidden=true;$('#confirm-send').hidden=true;$('#tally-list').innerHTML='<option value="">Create a new shared list</option>';$('#new-list-label').hidden=false;renderMealSelection();buildShopping();show('shopping');try{const lists=await api('tally/lists');$('#tally-list').innerHTML+='<optgroup label="Existing shared shopping lists">'+lists.map(l=>`<option value="${l.id}">${esc(l.name)}</option>`).join('')+'</optgroup>';}catch(e){toast(e.message);}}
function renderMealSelection(){$('#meal-selection').innerHTML=shoppingMeals.map((m,i)=>`<label class="meal-check"><input type="checkbox" data-meal="${i}" ${m.selected?'checked':''}><span>${esc(m.label)}</span><input class="shopping-portions" type="number" min="1" max="100" value="${m.servings}" data-meal-portions="${i}" aria-label="${state.recipes.find(r=>r.id===m.recipe)?.yieldUnverified?'Original recipe multiplier':'Portions'} for ${esc(m.label)}"></label>`).join('');}
function buildShopping(){shoppingRows=rebuildRows(shoppingMeals.filter(m=>m.selected).flatMap(m=>{const r=state.recipes.find(r=>r.id===m.recipe);return r?scaled(r.ingredients,recipeBaseServings(r),m.servings):[];}),shoppingOverrides);renderShopping();invalidate();}
function renderShopping(){$('#shopping-ingredients').innerHTML=shoppingRows.map((i,n)=>`<div class="shop-row ${i.selected?'':'unchecked'}"><input type="checkbox" data-include="${n}" ${i.selected?'checked':''} aria-label="Include ${esc(i.name)}"><input class="ingredient-name" data-name="${n}" value="${esc(i.name)}" aria-label="Ingredient name"><input class="amount" data-amount="${n}" value="${esc(quantity(i))}" aria-label="Quantity for ${esc(i.name)}" placeholder="As needed"></div>`).join('');}
function invalidate(){preview=null;$('#send-preview').hidden=true;$('#confirm-send').hidden=true;}
$('#meal-selection').onchange=e=>{if(e.target.dataset.meal!==undefined)shoppingMeals[Number(e.target.dataset.meal)].selected=e.target.checked;if(e.target.dataset.mealPortions!==undefined){const m=shoppingMeals[Number(e.target.dataset.mealPortions)],n=Number(e.target.value);if(n<1||n>100||!Number.isFinite(n)){e.target.value=m.servings;return toast('Choose a value from 1–100.');}m.servings=n;}buildShopping();};
$('#shopping-ingredients').oninput=e=>{const d=e.target.dataset;const index=Number(d.include??d.name??d.amount);const row=shoppingRows[index];if(!row)return;const edit=shoppingOverrides.get(row.identity)??{};
  if(d.include!==undefined){row.selected=edit.selected=e.target.checked;e.target.closest('.shop-row').classList.toggle('unchecked',!e.target.checked);}
  if(d.name!==undefined)row.name=edit.name=e.target.value;
  if(d.amount!==undefined){const value=e.target.value.trim();const parsed=value?parse(value+' ingredient'):{amount:null,unit:'',needsReview:false,quantityText:''};const valid=!value||(!parsed.needsReview&&Number.isFinite(parsed.amount)&&parsed.amount>0&&parsed.name==='ingredient');e.target.setCustomValidity(valid?'':'Use one positive amount and recognised unit, e.g. 200 g. Resolve ranges first.');Object.assign(row,{range:undefined,amount:parsed.amount,unit:parsed.unit,needsReview:!valid,quantityText:parsed.quantityText??''});Object.assign(edit,{range:undefined,amount:row.amount,unit:row.unit,needsReview:row.needsReview,quantityText:row.quantityText});}
  shoppingOverrides.set(row.identity,edit);invalidate();};
$('#tally-list').onchange=()=>{$('#new-list-label').hidden=!!$('#tally-list').value;invalidate();};$('#new-list-name').oninput=invalidate;
function shoppingBody(){const selected=shoppingRows.filter(i=>i.selected);if(selected.some(i=>i.needsReview))throw Error('Resolve selected ingredient ranges before sending, or untick them.');if(![...$('#shopping-ingredients').querySelectorAll('.shop-row:not(.unchecked) input')].every(i=>i.reportValidity()))throw Error('Check the ingredient quantities.');return {ingredients:selected.map(({name,amount,unit,quantityText,needsReview})=>({name,amount,unit,quantityText,needsReview})),listId:$('#tally-list').value,name:$('#new-list-name').value};}
async function getPreview(){const body=shoppingBody();if(!body.ingredients.length)throw Error('Select at least one ingredient.');preview={...await api('tally/preview',body),body};$('#send-preview').hidden=false;$('#send-preview').innerHTML='<b>Review before sending</b>'+preview.rows.map(i=>`<div class="${i.action==='review'?'review-warning':''}">${esc(i.name)} · ${i.action==='merge'?`${esc(i.existing.qty)} → ${esc(i.merged)} (combined)`:i.action==='review'?'Matching ingredient · quantities need review':`${esc(i.qty)} · new item`}</div>`).join('');$('#confirm-send').hidden=preview.rows.some(i=>i.action==='review');if($('#confirm-send').hidden)$('#send-preview').innerHTML+='<p>Untick incompatible items above, or change their quantities in Tally, then review again. Nothing has been sent.</p>';}
$('#preview-send').onclick=()=>action(getPreview);
let pendingSend;try{pendingSend=JSON.parse(localStorage.getItem('simmer-pending-send')||'null');}catch{}
$('#retry-send').hidden=!pendingSend;
async function sendPending(){try{await api('tally/send',pendingSend);pendingSend=null;localStorage.removeItem('simmer-pending-send');$('#retry-send').hidden=true;$('#shopping').close();toast('Shopping sent to Tally ✓');}catch(e){if(e.status===409){pendingSend=null;localStorage.removeItem('simmer-pending-send');$('#retry-send').hidden=true;requestId=crypto.randomUUID();if($('#shopping').open)await getPreview();toast('Tally changed. Review again before sending.');}else{toast('Send not confirmed. Use Retry last Tally send; it won’t apply twice.');throw e;}}}
$('#retry-send').onclick=()=>action(sendPending);
$('#confirm-send').onclick=()=>action(async()=>{if(!preview)return;if(pendingSend)throw Error('Retry the previous Tally send before starting another.');const button=$('#confirm-send');button.disabled=true;try{pendingSend={...preview.body,version:preview.version,requestId};localStorage.setItem('simmer-pending-send',JSON.stringify(pendingSend));$('#retry-send').hidden=false;await sendPending();}finally{button.disabled=false;}});
// After a reload the restored results stay put unless the collection itself has changed.
if(discovery.length)catalogueCount=savedDiscovery?.catalogue??-1;
async function refreshCatalogue(){try{const s=await api('catalogue/status');if(s.ready!==catalogueCount){catalogueCount=s.ready;if(!$('#discover-query').value&&!FILTERS.some(x=>$('#discover-'+x).value))await discover('');}}catch{}}
refreshCatalogue();setInterval(()=>{if(!document.hidden)refreshCatalogue();},15000);
$('#discover-results').addEventListener('error',e=>{const card=e.target.closest('[data-discover]');if(card){failedPhotos.add(card.dataset.discover);card.hidden=true;}},true);
// Install as an app, like Tally: Chrome/Android get a one-tap install, iPhone gets Share → Add to Home Screen.
const IS_IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),INSTALL_SNOOZE_DAYS=14;
const isInstalledApp=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let installEvent=null;
const snoozed=()=>{try{return Date.now()<Number(localStorage.getItem('simmer-install-snooze')||0);}catch{return false;}};
function showInstall(){
  if(isInstalledApp()||snoozed())return;
  if(installEvent)$('#install-go').hidden=false;
  else if(IS_IOS){$('#install-go').hidden=true;$('#install-note').innerHTML='Tap <svg class="ios-share" viewBox="0 0 24 24" aria-label="Share"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"/></svg> then “Add to Home Screen”';}
  else return;
  $('#install').hidden=false;
}
function hideInstall(snoozeDays){$('#install').hidden=true;if(snoozeDays)try{localStorage.setItem('simmer-install-snooze',String(Date.now()+snoozeDays*86400000));}catch{}}
addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event;setTimeout(showInstall,1200);});
$('#install-go').onclick=async()=>{if(!installEvent)return;installEvent.prompt();const {outcome}=await installEvent.userChoice;installEvent=null;hideInstall(outcome==='accepted'?0:INSTALL_SNOOZE_DAYS);};
$('#install-close').onclick=()=>hideInstall(INSTALL_SNOOZE_DAYS);
addEventListener('appinstalled',()=>{hideInstall(0);toast('Installed · open Simmer from your home screen');});
if(IS_IOS)setTimeout(showInstall,1500);
// Settings, and a refresh that works like our other apps: check the connection, pick up a new version, then reload in place.
function renderSettings(){$('#usual-portions').textContent=usualPortions;$('#usual-less').disabled=usualPortions<=1;$('#usual-more').disabled=usualPortions>=20;$('#settings-install').hidden=isInstalledApp()||!(installEvent||IS_IOS);$('#settings-status').textContent=$('#sync').textContent+(catalogueCount>0?` · ${catalogueCount.toLocaleString()} recipes to search`:'');}
function setUsualPortions(n){usualPortions=Math.max(1,Math.min(20,n));try{localStorage.setItem('simmer-usual-portions',String(usualPortions));}catch{}renderSettings();}
$('#open-settings').onclick=()=>{renderSettings();show('settings');};
$('#usual-less').onclick=()=>setUsualPortions(usualPortions-1);$('#usual-more').onclick=()=>setUsualPortions(usualPortions+1);
$('#settings-install-go').onclick=()=>{try{localStorage.removeItem('simmer-install-snooze');}catch{}$('#settings').close();showInstall();};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function updateApp(){const registration=await navigator.serviceWorker?.getRegistration();await registration?.update();const worker=registration?.installing??registration?.waiting;if(worker&&worker.state!=='activated')await new Promise(resolve=>worker.addEventListener('statechange',()=>{if(['activated','redundant'].includes(worker.state))resolve();}));}
$('#refresh').onclick=async()=>{
  const button=$('#refresh');button.disabled=true;button.classList.add('busy');
  try{await Promise.all([api('catalogue/status'),pause(800)]);}catch{button.disabled=false;button.classList.remove('busy');return toast('Couldn’t refresh. Check your connection.');}
  await Promise.race([updateApp().catch(()=>{}),pause(8000)]);
  if(currentTab==='discover')discoverScroll=scrollY;persistDiscovery();
  try{sessionStorage.setItem('simmer-refreshed',JSON.stringify({tab:currentTab,week:offset,scroll:scrollY}));}catch{}
  location.reload();
};
let refreshed=null;try{refreshed=JSON.parse(sessionStorage.getItem('simmer-refreshed')||'null');sessionStorage.removeItem('simmer-refreshed');}catch{}
if(refreshed){offset=refreshed.week??0;if(refreshed.tab&&refreshed.tab!=='discover'){tab(refreshed.tab);discoverScroll=savedDiscovery?.scroll??0;}$('#refresh').classList.add('done');setTimeout(()=>$('#refresh').classList.remove('done'),1600);}
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
await refresh();if(refreshed&&currentTab!=='discover')requestAnimationFrame(()=>scrollTo({top:refreshed.scroll??0,behavior:'instant'}));setInterval(()=>{if(!document.hidden&&!document.querySelector('dialog[open]')&&!moving&&!hold)refresh();},7000);
