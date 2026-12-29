import {scaled,combine,quantity,parse,format,rowKey} from '/ingredients.js';
import {shoppingList,showAmount,readAmount,sections,homeChoices,homeKey} from '/shopping.js';
import {instructionSteps} from '/steps.js';
import {setupFilterPickers,selectedFilterValues,setFilterValues} from './filter-picker.js';
import {setupCookMode} from './cook-mode.js';
const FILTERS=['category','cuisine','style','effort','time'];
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={recipes:[],meals:[]},offset=0,pickSlot=null,detailRecipe=null,detailServings=2,moving=null,shoppingMeals=[],shoppingRows=[],preview=null,requestId=null,busy=false;
// What came with the page, so there is something to show before the first request.
let boot={};try{boot=JSON.parse(document.getElementById('boot')?.textContent||'{}');}catch{}
document.cookie='simmer-seen=1;path=/;max-age=31536000;samesite=lax'+(location.protocol==='https:'?';secure':'');
const localDate=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function dates(){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7)+offset*7);return Array.from({length:7},(_,i)=>{const day=new Date(d);day.setDate(d.getDate()+i);return day;});}
// An open pop-up covers the rest of the page and blocks taps on it, so messages are shown inside the top one.
const openDialogs=[];
new MutationObserver(changes=>{for(const {target}of changes){if(target.tagName!=='DIALOG')continue;const at=openDialogs.indexOf(target);if(target.open&&at<0)openDialogs.push(target);else if(!target.open&&at>=0)openDialogs.splice(at,1);}placeToast();setTimeout(syncBack);}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
// The phone's back button closes the top pop-up instead of leaving Simmer: each open pop-up has its own step in the history.
history.scrollRestoration='manual';let backSteps=history.state?.popups??0,steppingBack=false;
function syncBack(){
  if(steppingBack)return;
  while(backSteps<openDialogs.length)history.pushState({popups:++backSteps},'');
  if(backSteps>openDialogs.length){steppingBack=true;history.go(openDialogs.length-backSteps);}
}
addEventListener('popstate',()=>{backSteps=history.state?.popups??0;if(steppingBack){steppingBack=false;return syncBack();}for(const dialog of openDialogs.slice(backSteps).reverse())dialog.close();setTimeout(syncBack);});
setTimeout(syncBack);
function placeToast(){const host=openDialogs.at(-1)??document.body,message=$('#toast');if(message.parentElement!==host)host.append(message);}
function toast(s,undoToken){placeToast();$('#toast').replaceChildren(document.createTextNode(s));if(undoToken){const button=document.createElement('button');button.textContent='Undo';button.onclick=()=>action(async()=>{state=await api('undo',{token:undoToken});render();toast('Restored');});$('#toast').append(button);}$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),undoToken?12000:4500);}
async function api(path,body){let r;try{r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});}catch{throw Error(navigator.onLine===false?'You’re offline. Connect to the internet and try again.':'Can’t reach Simmer. Check your connection and try again.');}
  const data=await r.json().catch(()=>{if(r.ok)throw Error('Something went wrong. Try again in a moment.');return {};});if(!r.ok){const e=Error(data.error||'Something went wrong.');e.status=r.status;throw e;}return data;}
let shownState='';
async function refresh(){try{const next=await api('state'),sum=x=>JSON.stringify([x.recipes,x.meals,x.home,x.homeChosen,localDate(new Date())]),current=sum(next);
  // Nothing new since the last check: leave the page alone. Compare with what is on screen, including our own edits.
  if(current!==shownState||current!==sum(state)){state=next;shownState=current;render();}$('#sync').textContent='Shared with Jason & Wah';}catch{$('#sync').textContent='Can’t connect · try again';}}
async function action(fn){if(busy)return;busy=true;try{await fn();}catch(e){toast(e.message);}finally{busy=false;}}
let usualPortions=2;try{const stored=Number(localStorage.getItem('simmer-usual-portions'));if(Number.isInteger(stored)&&stored>=1&&stored<=20)usualPortions=stored;}catch{}
function show(id){const d=$('#'+id);d.showModal();d.querySelector('h2')?.setAttribute('tabindex','-1');d.querySelector('h2')?.focus({preventScroll:true});}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
document.body.dataset.view='discover';let currentTab='discover',discoverScroll=0,pickerTransfer=false;
function tab(name){if(currentTab==='discover'){discoverScroll=scrollY;persistDiscovery();}currentTab=name;if(name!=='discover')pickSlot=null;for(const id of ['discover','week','recipes'])$('#'+id).hidden=name!==id;document.body.dataset.view=name;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===name));requestAnimationFrame(()=>scrollTo({top:name==='discover'?discoverScroll:0,behavior:'instant'}));}
$('#picker').addEventListener('close',()=>{if(!pickerTransfer)pickSlot=null;pickerTransfer=false;});
$('#editor').addEventListener('close',()=>{pickSlot=null;});
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab(b.dataset.tab);if(b.dataset.tab==='discover'&&!$('#discover-query').value.trim()&&!FILTERS.some(key=>selectedFilterValues($('#discover-'+key)).length)&&!mainsOnly){discoverScroll=0;discoverMode='search';mixCravings();discover('');}});
// Cards use the small copy of a photo; the recipe itself shows the full one.
const thumb=url=>String(url??'').replace(/^\/catalogue-images\//,'/catalogue-thumbs/');
const plus='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const duration=n=>n<60?`${n} min`:`${Math.floor(n/60)} hr${n%60?' '+n%60:''}`,recipeMinutes=r=>(r.prep+r.cook)||r.estimatedMinutes||0;
const slotName=slot=>`${new Date(slot.slice(0,10)+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long'})} ${slot.split(':')[1]}`;
const mealAt=slot=>state.meals.find(m=>m.slot===slot),mealName=meal=>state.recipes.find(r=>r.id===meal?.recipe)?.name||meal?.name||'';
// Leaves the calendar itself in place, so a finger that is already dragging keeps hold of its meal.
// Holding a meal offers Move and Delete first; choosing is true until one is picked.
let choosing=false;
function markMoving(){if(!moving)choosing=false;$('#meal-actions').hidden=!moving;$('#meal-actions').classList.toggle('choosing',choosing);$('#meal-move').hidden=$('#meal-delete').hidden=!choosing;$('#calendar').classList.toggle('moving-active',!!moving);for(const el of document.querySelectorAll('[data-slot]'))el.classList.toggle('moving',el.dataset.slot===moving);if(moving)$('#move-hint').textContent=choosing?mealName(mealAt(moving)):`Tap where ${mealName(mealAt(moving))} should go`;}
function render(){
  const days=dates(),short=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short'});$('#week-title').textContent=`${short(days[0])} to ${short(days[6])}`;$('#today').hidden=!offset;$('#week').classList.toggle('other-week',!!offset);
  $('#calendar').innerHTML=days.map(d=>{const date=localDate(d);return `<div class="day ${date===localDate(new Date())?'today':''}"><div class="date">${d.toLocaleDateString('en-GB',{weekday:'short'})}<b>${d.getDate()}</b></div>${['lunch','dinner'].map(type=>{const slot=date+':'+type,meal=state.meals.find(m=>m.slot===slot),r=state.recipes.find(r=>r.id===meal?.recipe),name=r?.name||meal?.name;return `<button class="slot ${meal?'filled':'empty'} ${r?.image?'photo':''}" data-slot="${slot}" aria-label="${esc(slotName(slot))}: ${meal?esc(name):'add a meal'}">${r?.image?`<img src="${esc(thumb(r.image))}" alt="" draggable="false" referrerpolicy="no-referrer">`:''}${meal?`<span><b>${esc(name)}</b>${r&&recipeMinutes(r)?`<em>${duration(recipeMinutes(r))}</em>`:''}</span>`:plus}</button>`;}).join('')}</div>`;}).join('');
  markMoving();
  const query=$('#search').value.toLowerCase();const recipes=state.recipes.filter(r=>r.name.toLowerCase().includes(query));
  $('#recipe-grid').innerHTML=recipes.length?recipes.map(r=>`<button class="recipe-card" data-recipe="${r.id}"><div class="recipe-cover">${r.image?`<img src="${esc(thumb(r.image))}" alt="" loading="lazy" referrerpolicy="no-referrer">`:'♨'}</div><div class="copy"><b>${esc(r.name)}</b><small>${r.prep+r.cook?r.prep+r.cook+' min · ':''}${r.yieldUnverified?'Original recipe · servings unknown':(r.servingsEstimated?'About ':'')+r.servings+' portions'}</small></div></button>`).join(''):`<div class="empty-state"><b>${query?'Nothing found just yet':'Your favourites live here'}</b>${query?'Try another name.':'Tap the heart on a recipe in Search to keep it here.<br>Saved for both of you.'}</div>`;
  updateSavedBadges();
}
$('#previous').onclick=()=>{offset--;moving=null;render();};$('#next').onclick=()=>{offset++;moving=null;render();};$('#today').onclick=()=>{offset=0;moving=null;render();};$('#search').oninput=render;
function renderPicker(){const query=$('#picker-query').value.trim().toLowerCase(),current=mealAt(pickSlot)?.recipe;const matches=state.recipes.filter(r=>r.id!==current&&r.name.toLowerCase().includes(query)),shown=matches.slice(0,6);$('#picker-query').hidden=!query&&matches.length<=6;$('#picker-count').textContent=matches.length>6?`Showing 6 of ${matches.length} saved recipes`:!matches.length?(query?'No saved recipes match.':'No saved recipes to pick from yet.'):'';$('#picker-list').innerHTML=shown.map(r=>`<button class="plate" data-pick="${r.id}">${r.image?`<img src="${esc(thumb(r.image))}" alt="" referrerpolicy="no-referrer">`:'<i>♨</i>'}<b>${esc(r.name)}</b></button>`).join('');}
function picker(slot){pickSlot=slot;const meal=mealAt(slot),r=state.recipes.find(r=>r.id===meal?.recipe);$('#picker-title').textContent=slotName(slot);$('#planned').hidden=!meal;$('#picker-heading').textContent=meal?'Swap for something else':'Pick from our saved recipes';
  if(meal){$('#planned-name').textContent=[mealName(meal),r&&recipeMinutes(r)?duration(recipeMinutes(r)):'',r?amountLabel(r,meal.servings):''].filter(Boolean).join(', ');$('#planned-recipe').hidden=!r;}
  $('#quick-meal-name').value=meal&&!r?meal.name:'';$('#picker-query').value='';renderPicker();show('picker');}
$('#planned-recipe').onclick=()=>{const meal=mealAt(pickSlot);pickSlot=null;$('#picker').close();if(meal?.recipe)openDetail(meal.recipe,meal.servings,meal.slot);};
$('#planned-move').onclick=()=>{moving=pickSlot;choosing=false;$('#picker').close();markMoving();};
$('#planned-remove').onclick=()=>action(async()=>{state=await api('meal/remove',{slot:pickSlot});$('#picker').close();render();toast('Meal removed',state.undoToken);});
$('#picker-query').oninput=renderPicker;
let hold=null,suppress=false,drag=null;
function dragFeedback(x,y){document.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));const target=document.elementFromPoint(x,y)?.closest('[data-slot]');if(target&&target.dataset.slot!==moving)target.classList.add('drop-target');}
function clearDragFeedback(){document.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));}
document.addEventListener('pointermove',e=>{if(moving&&suppress)dragFeedback(e.clientX,e.clientY);});
document.addEventListener('touchmove',e=>{if(moving&&suppress&&e.touches.length===1)dragFeedback(e.touches[0].clientX,e.touches[0].clientY);},{passive:true});
for(const event of ['pointerup','touchend','pointercancel'])document.addEventListener(event,clearDragFeedback);
$('#calendar').addEventListener('contextmenu',e=>{if(e.target.closest('[data-slot]'))e.preventDefault();});
$('#calendar').addEventListener('pointerdown',e=>{const slot=e.target.closest('[data-slot]');if(!slot)return;suppress=false;const meal=state.meals.find(m=>m.slot===slot.dataset.slot);if(!meal)return;hold={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{moving=slot.dataset.slot;choosing=true;suppress=true;navigator.vibrate?.(15);markMoving();},450)};});
document.addEventListener('pointermove',e=>{if(hold&&(Math.abs(e.clientX-hold.x)>10||Math.abs(e.clientY-hold.y)>10)){clearTimeout(hold.timer);hold=null;}if(moving&&suppress)drag={x:e.clientX,y:e.clientY};});
document.addEventListener('pointerup',()=>{if(hold)clearTimeout(hold.timer);hold=null;if(moving&&drag){const dest=document.elementFromPoint(drag.x,drag.y)?.closest('[data-slot]');if(dest&&dest.dataset.slot!==moving)moveTo(dest.dataset.slot);drag=null;}});
document.addEventListener('pointercancel',()=>{if(hold)clearTimeout(hold.timer);hold=null;drag=null;});
document.addEventListener('touchmove',e=>{if(moving&&suppress&&e.touches.length===1){e.preventDefault();drag={x:e.touches[0].clientX,y:e.touches[0].clientY};}},{passive:false});
document.addEventListener('touchend',()=>{if(moving&&drag){const dest=document.elementFromPoint(drag.x,drag.y)?.closest('[data-slot]');if(dest&&dest.dataset.slot!==moving)moveTo(dest.dataset.slot);drag=null;}},{passive:true});
async function moveTo(to){await action(async()=>{state=await api('meal/move',{from:moving,to});moving=null;render();toast('Meal moved');});}
$('#calendar').onclick=e=>{const slot=e.target.closest('[data-slot]');if(!slot)return;if(suppress){suppress=false;return;}if(moving){if(slot.dataset.slot===moving){moving=null;render();}else moveTo(slot.dataset.slot);return;}picker(slot.dataset.slot);};
$('#picker-list').onclick=e=>{const b=e.target.closest('[data-pick]');if(b)action(async()=>{const r=state.recipes.find(r=>r.id===b.dataset.pick);state=await api('meal',{slot:pickSlot,recipe:b.dataset.pick,servings:r?.yieldUnverified?1:usualPortions});$('#picker').close();render();toast('Meal planned');});};
function editor(recipe={}){const f=$('#recipe-form');f.reset();for(const name of ['id','name','servings','prep','cook','instructions','image','source'])f.elements[name].value=recipe[name]??({servings:2,prep:0,cook:0}[name]??'');f.elements.ingredients.value=(recipe.ingredients??[]).join('\n');$('#editor-title').textContent=recipe.id?'Edit recipe':'New recipe';show('editor');}
$('#quick-meal-form').onsubmit=e=>{e.preventDefault();action(async()=>{state=await api('meal',{slot:pickSlot,name:$('#quick-meal-name').value,servings:2});$('#picker').close();render();toast('Meal planned');});};
$('#meal-cancel').onclick=()=>{moving=null;render();};
$('#meal-move').onclick=()=>{choosing=false;markMoving();};
$('#meal-delete').onclick=()=>action(async()=>{state=await api('meal/remove',{slot:moving});moving=null;render();toast('Meal deleted',state.undoToken);});
$('#picker-search').onclick=()=>{pickerTransfer=true;$('#picker').close();tab('discover');toast(`Choose a recipe, then tap Add to ${slotName(pickSlot)}.`);};
$('#recipe-form').onsubmit=e=>{e.preventDefault();action(async()=>{const body=Object.fromEntries(new FormData(e.target));const prior=state.recipes.find(r=>r.id===body.id);if(prior?.providerId)Object.assign(body,{providerId:prior.providerId,yieldUnverified:prior.yieldUnverified&&Number(body.servings)===prior.servings,servingsEstimated:prior.servingsEstimated&&Number(body.servings)===prior.servings});body.ingredients=body.ingredients.split('\n').filter(s=>s.trim());const recipe=await api('recipe',body);if(pickSlot){await api('meal',{slot:pickSlot,recipe:recipe.id,servings:recipe.yieldUnverified?1:usualPortions});pickSlot=null;}$('#editor').close();await refresh();toast('Recipe saved for both of you');});};
$('#recipe-grid').onclick=e=>{const card=e.target.closest('[data-recipe]');if(card)openDetail(card.dataset.recipe);};
let detailSlot=null;
function openDetail(id,servings=null,slot=null){detailRecipe=state.recipes.find(r=>r.id===id);detailServings=servings??(detailRecipe?.yieldUnverified?1:usualPortions);detailSlot=slot;if(!detailRecipe)return;renderDetail();show('detail');}
const recipeBaseServings=r=>r.yieldUnverified?1:r.servings;
const amountLabel=(r,n)=>r.yieldUnverified?`${n}× original recipe`:`${n} portion${n===1?'':'s'}`;
function renderDetail(){
  const r=detailRecipe;$('#detail-title').textContent=r.name;
  let remove=$('#remove-catalogue-recipe');if(!remove){remove=document.createElement('button');remove.id='remove-catalogue-recipe';remove.className='icon-button';remove.setAttribute('aria-label','Remove recipe from collection');remove.title='Remove recipe';remove.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg>';$('#plan-recipe').after(remove);remove.onclick=()=>{if(!confirm('Remove this recipe from the shared collection for both of you? Saved copies and planned meals will be kept.'))return;action(async()=>{await api('discover/remove',{providerId:detailRecipe.providerId});discovery=discovery.filter(x=>x.providerId!==detailRecipe.providerId);failedPhotos.add(detailRecipe.providerId);for(const card of document.querySelectorAll(`#browse [data-card="${detailRecipe.providerId}"]`))card.remove();$('#detail').close();renderDiscovery();persistDiscovery();await discover($('#discover-query').value);catalogueCount=-1;await refreshCatalogue();toast('Recipe removed from the shared collection');});};}remove.hidden=!r.providerId||currentTab!=='discover';
  $('#plan-recipe').textContent=pickSlot?`Add to ${slotName(pickSlot)}`:'Add to our week';$('#save-discovered').hidden=!!r.id;$('#edit-recipe').hidden=!r.id;$('#delete-recipe').hidden=!r.id;
  const ingredients=scaled(r.ingredients,recipeBaseServings(r),detailServings);
  // Left alone when only the portions change, so the photo doesn't flicker.
  const photo=$('#detail-photo');if(photo.dataset.src!==(r.image||'')){photo.dataset.src=r.image||'';photo.innerHTML=r.image?`<img class="detail-image" src="${esc(r.image)}" alt="" referrerpolicy="no-referrer">`:'';}
  $('#detail-body').innerHTML=`
    ${r.prep||r.cook?`<p class="recipe-meta">${r.prep?'Prep '+r.prep+' min':''}${r.prep&&r.cook?' · ':''}${r.cook?'Cook '+r.cook+' min':''}</p>`:r.estimatedMinutes?`<p class="recipe-meta">About ${r.estimatedMinutes} min · estimated from the method</p>`:''}
    ${instructionSteps(r.instructions).length?'<button class="primary start-cooking" data-cook>Start cooking ▶</button>':''}
    <div class="portions"><button data-portion="-1" aria-label="${r.yieldUnverified?'Less of original recipe':'Fewer portions'}" ${detailServings<=1?'disabled':''}>−</button><b>${amountLabel(r,detailServings)}</b><button data-portion="1" aria-label="${r.yieldUnverified?'More of original recipe':'More portions'}" ${detailServings>=100?'disabled':''}>+</button></div>
    ${r.servingsEstimated?`<p class="hint">The recipe doesn’t say how many it serves. Our guess is ${r.servings} for the full amounts${r.id?', and you can change it in Edit recipe':''}.</p>`:''}${r.yieldUnverified?'<p class="hint">Serving count unknown. 1× uses the source’s original ingredient amounts; larger amounts multiply the whole recipe.</p>':''}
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

const failedPhotos=new Set();let mainsOnly='',home=null,allFilters=null,discovery=[],searchSequence=0,searchWatch,discoverMore=null,discoverSeed='',discoverTotal=0,discoverMode='search',discoverQuery='',pantryItems=[],loadingMore=false,catalogueCount=-1;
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
 filterPickers.sync();showDiscoverView();
}
$('#clear-filters').onclick=()=>{mainsOnly='';for(const key of FILTERS)setFilterValues($('#discover-'+key),[]);filterPickers.sync();discover($('#discover-query').value);};
function persistDiscovery(){try{sessionStorage.setItem('simmer-discovery',JSON.stringify({version:'list-v1',mains:mainsOnly,results:$('#discover').classList.contains('results'),title:$('#discover-title').textContent,query:$('#discover-query').value,more:discoverMore,seed:discoverSeed,total:discoverTotal,mode:discoverMode,searched:discoverQuery,pantry:pantryItems,status:$('#discover-status').textContent,time:selectedFilterValues($('#discover-time')),category:selectedFilterValues($('#discover-category')),cuisine:selectedFilterValues($('#discover-cuisine')),style:selectedFilterValues($('#discover-style')),effort:selectedFilterValues($('#discover-effort')),recipes:discovery,scroll:discoverScroll,catalogue:catalogueCount}));}catch{}}
const heart='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
// Only touches hearts whose saved state changed, so photos and scrolling are undisturbed.
function updateSavedBadges(){const saved=new Set(state.recipes.map(r=>r.providerId).filter(Boolean));for(const button of document.querySelectorAll('#discover [data-save]')){const isSaved=String(saved.has(button.dataset.save));if(button.getAttribute('aria-pressed')!==isSaved)button.setAttribute('aria-pressed',isSaved);}}
const facts=r=>[r.minutes?duration(r.minutes):'',r.ingredientCount?r.ingredientCount+' ingredients':''].filter(Boolean).join(', ');
// Ideas when nothing is searched for; a plain list of matches once there is a search or a filter.
function showDiscoverView(saved){
  const chosen=FILTERS.flatMap(key=>[...$('#discover-'+key).selectedOptions].filter(o=>o.value).map(o=>o.textContent.split(' · ')[0])),results=saved?saved.results:discoverMode==='pantry'||!!discoverQuery||!!chosen.length||mainsOnly==='all';
  $('#discover').classList.toggle('results',results);$('#browse').hidden=results;$('#clear-search').hidden=!results;
  $('#discover-title').textContent=saved?.title??(!results?'What do you fancy?':discoverMode==='pantry'?'What we can make':discoverQuery||chosen.slice(0,3).join(', ')||'New dishes');
}
function renderDiscovery(added=null){
  const saved=new Set(state.recipes.map(r=>r.providerId).filter(Boolean)),cards=(added??discovery).filter(r=>!failedPhotos.has(r.providerId)).map(r=>{const about=discoverMode==='pantry'?(r.missingCount?`Missing ${r.missingCount}: ${r.missing.join(', ')}${r.missingCount>r.missing.length?'…':''}`:'✓ You have everything'):r.cuisine&&!/not specified|international/i.test(r.cuisine)?r.cuisine.split(' · ').join(', '):'';return `<div class="result" data-card="${r.providerId}"><button class="result-open" data-discover="${r.providerId}"><img src="${esc(thumb(r.image))}" alt="" loading="lazy" referrerpolicy="no-referrer"><span><b>${esc(r.name)}</b><small>${esc(facts(r))}</small>${about?`<small>${esc(about)}</small>`:''}</span></button><button class="heart" data-save="${r.providerId}" aria-label="Save ${esc(r.name)}" aria-pressed="${saved.has(r.providerId)}">${heart}</button></div>`;}).join('');
  if(added)$('#discover-results').insertAdjacentHTML('beforeend',cards);else $('#discover-results').innerHTML=cards;
  $('#discover-more').textContent=discoverMore!=null?'Loading more recipes…':discovery.length>12?'That’s everything for this search.':'';
}
let scrollTimer;addEventListener('scroll',()=>{if(currentTab==='discover'){clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{discoverScroll=scrollY;persistDiscovery();},100);}},{passive:true});
$('#detail').addEventListener('close',()=>{if(currentTab==='discover')requestAnimationFrame(()=>scrollTo({top:discoverScroll,behavior:'instant'}));});
let savedDiscovery;try{savedDiscovery=JSON.parse(sessionStorage.getItem('simmer-discovery')||'null');}catch{}
if(savedDiscovery?.version!=='list-v1')savedDiscovery=null;
if(savedDiscovery){discovery=savedDiscovery.recipes??[];({more:discoverMore=null,seed:discoverSeed='',total:discoverTotal=0,mode:discoverMode='search',searched:discoverQuery='',pantry:pantryItems=[]}=savedDiscovery);$('#discover-status').textContent=savedDiscovery.status??'';$('#discover-query').value=savedDiscovery.query??'';discoverScroll=savedDiscovery.scroll??0;showDiscoverView(savedDiscovery);renderDiscovery();requestAnimationFrame(()=>scrollTo({top:discoverScroll,behavior:'instant'}));}
api('discover/filters').then(filters=>{for(const key of FILTERS){const select=$('#discover-'+key);for(const value of [].concat(savedDiscovery?.[key]??[]))if(value)select.add(new Option(value,value,true,true));}allFilters=filters;applyFilters(filters);}).catch(()=>toast('Search filters could not load.'));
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
// "See all" on Ready in 30 minutes keeps to main courses until the search or the filters are cleared.
if(savedDiscovery)mainsOnly=savedDiscovery.mains===true?'filtered':savedDiscovery.mains||'';
async function discover(query,retry=0){
  clearTimeout(searchWatch);
  const sequence=++searchSequence;const q=query.trim();if(q.length===1)return toast('Enter at least two letters or clear the search to browse.');
  if(!retry){discoverSeed=Math.random().toString(36).slice(2,12);$('#surprise-banner').hidden=true;}discoverMode='search';discoverQuery=q;showDiscoverView();if(q||!$('#discover').classList.contains('results'))mainsOnly='';if(!retry&&currentTab==='discover')scrollTo({top:0,behavior:'instant'});
  if(!$('#discover').classList.contains('results'))return showIdeas();
  if(mainsOnly&&!retry&&home)discoverSeed=home.seed;
  $('#discover-query').value=q;$('#discover-status').textContent='Looking for something delicious…';if(!retry)$('#discover-results').innerHTML='';
  try{const result=await api('discover?'+searchParams(q,{seed:discoverSeed,...mainsOnly&&{mains:'1'}}));if(sequence!==searchSequence)return;discovery=result.recipes;discoverMore=result.nextOffset;discoverTotal=result.total;applyFilters(result.filters);
    $('#discover-status').textContent=describeResults(result);
    if(result.checking){$('#discover-status').textContent+=' · checking more source recipes for photos…';if(retry<8)searchWatch=setTimeout(()=>{if(currentTab==='discover')discover(q,retry+1);},8000);}else if(result.warning)$('#discover-status').textContent+=' · online search unavailable; showing your server catalogue.';
    if(!retry)discoverScroll=0;renderDiscovery();persistDiscovery();keepFilling();
  }catch(e){if(sequence===searchSequence)$('#discover-status').textContent=e.message;}
}
async function loadMore(){
  if(loadingMore||discoverMore==null)return;loadingMore=true;const sequence=searchSequence;
  try{const result=await api(discoverMode==='pantry'?'discover/pantry?'+pantryParams(discoverMore):'discover?'+searchParams(discoverQuery,{seed:discoverSeed,offset:discoverMore,...mainsOnly&&{mains:'1'}}));if(sequence!==searchSequence)return;
    const seen=new Set(discovery.map(r=>r.providerId));const added=result.recipes.filter(r=>!seen.has(r.providerId));discovery.push(...added);discoverMore=result.nextOffset;renderDiscovery(added);persistDiscovery();
  }catch(e){toast(e.message);}finally{loadingMore=false;}
  keepFilling();
}
new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&currentTab==='discover')loadMore();},{rootMargin:'800px'}).observe($('#discover-more'));
async function findWithPantry(items){
  const sequence=++searchSequence;pantryItems=items;discoverMode='pantry';discoverQuery='';showDiscoverView();$('#discover-query').value='';$('#surprise-banner').hidden=true;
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
    const params=searchParams('',{},surpriseBase);params.delete('q');const mains=!surpriseBase.style.length;if(mains)params.set('mains','1');for(const value of recent)params.append('avoid',value);
    const pick=await api('discover/surprise?'+params);if(!pick.filters)return toast('No recipe combinations match your filters. Clear some and try again.');
    recent=[pick.filters.cuisine,pick.filters.category,...recent].slice(0,6);try{sessionStorage.setItem('simmer-surprise-recent',JSON.stringify(recent));}catch{}
    for(const key of ['category','cuisine','style']){const select=$('#discover-'+key),value=pick.filters[key];if(![...select.options].some(option=>option.value===value))select.add(new Option(value,value));setFilterValues(select,[value]);}
    mainsOnly=mains?'filtered':'';filterPickers.sync();const base=surpriseBase;await discover('');surpriseBase=base;
    const banner=$('#surprise-banner');banner.innerHTML=`<span>Your surprise for tonight</span><button type="button" data-surprise>Try another</button>`;banner.hidden=false;
  }finally{button.disabled=false;}
}
$('#surprise-banner').onclick=e=>{const b=e.target.closest('[data-surprise]');if(b)action(()=>surpriseMe(b));};
$('#discover-form').onsubmit=e=>{e.preventDefault();$('#discover-query').blur();discover($('#discover-query').value);};
$('#discover-query').addEventListener('input',e=>{if(!e.target.value)discover('');});
$('#open-filters').onclick=()=>show('filter-panel');
$('#clear-search').onclick=()=>{mainsOnly='';for(const key of FILTERS)setFilterValues($('#discover-'+key),[]);filterPickers.sync();discover('');};
// Plates to pick a craving from. The photos are from recipes in our own collection.
const CRAVINGS=[['Curries','Curries','f09ac41a8137f766be494acaf4afb926f771c4ff161f42c72c9aa751affdff65'],['Pasta','Pasta dishes','f3ba3417ebbcf559e803c9759f6edc06f3fbad896262d95124514a7461a9648e'],['Roasts','Roasts & baked dishes','3c3108f173842498bc8cf065d639e63f2d6e7a17baeffaf2da0172f19bdd027d'],['Rice','Rice dishes','23d25506207f13961c7fa8bdca175694bbdb6a9a5e90eb682726638dc05f8fd8'],['Tacos','Wraps & tacos','70d111e0fe0f3a6a62a9e8a80b17829e7fee3b423892529f4c3de222117fd67d'],['Burgers','Sandwiches & burgers','9dc4fc273d6e50eb803fafce7030871c85fc133fcb89fc4c213a387eaa4ccbc6'],['Noodles','Noodles','f27b672d9dde5ebdc5b1f7e2b3ca65043b72adb2951e35efe3eb88dd5abb797e'],['Stir-fries','Stir-fries','c3dbf15d475ef63837dab480c3d75c5a4286bd95740ab28ddad845d2d96290d8'],['Stews','Stews','9e1caf18ecda65c760c235dc5d23b63b746f1d5b1ba6564744f67c32335a2f35'],['Soups','Soups','20c8a3ae156694614975114a65f342f7fb2173938f9ae8681b74cff0d2206e51'],['Salads','Salads','44c5c205fb893261af93ecbab6d7c4f54acbcd1f03aaf58c14c438ca903043ac'],['Pizza','Pizza','92e5aacecbf8d32518e3fb39ff63cb28e2ee0924484f5c5afa665da4e73a98a9']];
let craving=-1,shelfSeed='';
$('#cravings').innerHTML=CRAVINGS.map(([label,,photo],i)=>`<button type="button" class="plate" data-craving="${i}"><img src="/catalogue-thumbs/${photo}.jpg" alt=""><b>${label}</b></button>`).join('');
const shelfCard=r=>`<div class="shelf-card" data-card="${r.providerId}"><button type="button" class="shelf-open" data-discover="${r.providerId}"><img src="${esc(thumb(r.image))}" alt="" loading="lazy" referrerpolicy="no-referrer"><span><b>${esc(r.name)}</b><small>${esc(facts(r))}</small></span></button><button type="button" class="heart" data-save="${r.providerId}" aria-label="Save ${esc(r.name)}" aria-pressed="${state.recipes.some(x=>x.providerId===r.providerId)}">${heart}</button></div>`;
function drawShelf(el,recipes){el.wanted='';el.classList.remove('loading');el.innerHTML=recipes.filter(r=>!failedPhotos.has(r.providerId)).slice(0,10).map(shelfCard).join('')||'<p class="hint">Nothing here yet.</p>';el.scrollLeft=0;}
const shelfFailed='<p class="hint">These couldn’t load. Tap refresh to try again.</p>';
async function fillShelf(el,filters){
  const wanted=JSON.stringify([filters,shelfSeed]);el.wanted=wanted;el.classList.add('loading');
  try{const {recipes}=await api('discover?'+searchParams('',{seed:shelfSeed},filters));if(el.wanted===wanted)drawShelf(el,recipes);}
  catch{if(el.wanted===wanted){el.classList.remove('loading');el.innerHTML=shelfFailed;}}
}
// The next visit's ideas are fetched ahead and kept on the phone, so they are there the moment Simmer opens.
const NEXT='simmer-next-ideas',fetchIdeas=()=>api('discover/home?seed='+Math.random().toString(36).slice(2,12));
function takeIdeas(){try{const kept=JSON.parse(localStorage.getItem(NEXT)||'null');localStorage.removeItem(NEXT);return kept?.version===1&&Date.now()-kept.at<14*864e5?kept.ideas:null;}catch{return null;}}
let preparing;function prepareIdeas(){clearTimeout(preparing);preparing=setTimeout(async()=>{try{const ideas=await fetchIdeas();localStorage.setItem(NEXT,JSON.stringify({version:1,at:Date.now(),ideas}));for(const r of [...ideas.mains.slice(0,3),...ideas.quick.slice(0,3)])new Image().src=thumb(r.image);}catch{}},1500);}
// The long list under the shelves.
function showIdeas(){
  applyFilters(allFilters);$('#discover-query').value='';if(!home){$('#discover-status').textContent=$('#craving-shelf').textContent.includes('couldn’t')?'':'Looking for something delicious…';$('#discover-results').innerHTML='';discovery=[];discoverMore=null;return;}
  discoverSeed=home.seed;discovery=[...home.browse.recipes];discoverMore=home.browse.nextOffset;discoverTotal=home.browse.total;$('#discover-status').textContent=describeResults(home.browse);discoverScroll=0;renderDiscovery();persistDiscovery();keepFilling();
}
// Nothing is picked to begin with: the first shelf is a mix of main courses until a plate is tapped. Tapping it again goes back.
function pickCraving(i){
  craving=i;const [label,style]=CRAVINGS[i]??['New dishes'];for(const b of document.querySelectorAll('[data-craving]'))b.setAttribute('aria-pressed',String(Number(b.dataset.craving)===i));
  $('#craving-title').textContent=label;$('#craving-all').setAttribute('aria-label','See all '+label.toLowerCase());
  if(style)fillShelf($('#craving-shelf'),{style:[style]});else if(home)drawShelf($('#craving-shelf'),home.mains);
}
$('#cravings').onclick=e=>{const b=e.target.closest('[data-craving]');if(b)pickCraving(Number(b.dataset.craving)===craving?-1:Number(b.dataset.craving));};
// A new mix every visit: the three plates that led last time never lead again straight away, and both shelves get new recipes.
let visits=0;
function mixCravings(keepList=false){craving=-1;
  let last=[];try{last=[].concat(JSON.parse(localStorage.getItem('simmer-last-plates')||'[]'));}catch{}
  const order=CRAVINGS.map((_,i)=>i);for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  const fresh=order.filter(i=>!last.includes(CRAVINGS[i][0])),lead=fresh.slice(0,3),mixed=[...lead,...order.filter(i=>!lead.includes(i))];
  try{localStorage.setItem('simmer-last-plates',JSON.stringify(lead.map(i=>CRAVINGS[i][0])));}catch{}
  const row=$('#cravings');row.append(...mixed.map(i=>row.querySelector(`[data-craving="${i}"]`)));row.scrollLeft=0;
  const visit=++visits;home=takeIdeas()??boot.ideas??null;delete boot.ideas;
  if(!home){for(const el of [$('#craving-shelf'),$('#quick-shelf')])el.classList.add('loading');pickCraving(-1);return fetchIdeas().then(ideas=>{if(visit!==visits)return;home=ideas;showVisit(keepList);},()=>{if(visit!==visits)return;for(const el of [$('#craving-shelf'),$('#quick-shelf')]){el.classList.remove('loading');el.innerHTML=shelfFailed;}if(!keepList&&!$('#discover').classList.contains('results'))$('#discover-status').textContent='';});}
  showVisit(keepList);
}
function showVisit(keepList){shelfSeed=home.seed;if(craving<0||!keepList)pickCraving(craving<0?-1:craving);drawShelf($('#quick-shelf'),home.quick);if(!keepList&&!$('#discover').classList.contains('results'))discover('');prepareIdeas();}
mixCravings(!!savedDiscovery?.recipes?.length);
// Phones often reopen the app without reloading it, so coming back after a while counts as a new visit.
let leftAt=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)leftAt=Date.now();else if(leftAt&&Date.now()-leftAt>18e5&&!document.querySelector('dialog[open]')&&currentTab==='discover'&&!$('#discover').classList.contains('results'))mixCravings();});
function browseOnly(key,value,mains=''){mainsOnly=mains;const select=$('#discover-'+key);if(![...select.options].some(o=>o.value===value))select.add(new Option(value,value));for(const other of FILTERS)setFilterValues($('#discover-'+other),other===key?[value]:[]);filterPickers.sync();discover('');}
$('#craving-all').onclick=()=>{if(craving>=0)return browseOnly('style',CRAVINGS[craving][1]);for(const key of FILTERS)setFilterValues($('#discover-'+key),[]);filterPickers.sync();mainsOnly='all';discover('');};$('#quick-all').onclick=()=>browseOnly('time','30','filtered');
$('#browse').addEventListener('click',e=>{const b=e.target.closest('[data-surprise]');if(b)action(()=>surpriseMe(b));});
const toggleSaved=id=>action(async()=>{
  const saved=state.recipes.find(r=>r.providerId===id);
  if(!saved){await api('recipe',await api('discover/recipe?id='+encodeURIComponent(id)));await refresh();return toast('Saved for both of you');}
  if(state.meals.some(m=>m.recipe===saved.id)&&!confirm('This recipe is in your meal plan. Remove it from saved and from the plan?'))return;
  state=await api('recipe/delete',{id:saved.id});render();toast('Removed from saved',state.undoToken);
});
// Keep the search box just above the on-screen keyboard.
if(window.visualViewport){const place=()=>{const v=visualViewport,gap=Math.max(0,innerHeight-v.height-v.offsetTop),typing=document.activeElement===$('#discover-query')&&gap>120&&v.scale===1;document.body.classList.toggle('typing',typing);document.body.style.setProperty('--keyboard',gap+'px');};for(const event of ['resize','scroll'])visualViewport.addEventListener(event,place);for(const event of ['focus','blur'])$('#discover-query').addEventListener(event,place);}
$('#discover').addEventListener('click',e=>{const save=e.target.closest('[data-save]');if(save)return toggleSaved(save.dataset.save);const card=e.target.closest('[data-discover]');if(card)action(async()=>{discoverScroll=scrollY;persistDiscovery();const saved=state.recipes.find(r=>r.providerId===card.dataset.discover);detailRecipe=saved??await api('discover/recipe?id='+encodeURIComponent(card.dataset.discover));detailServings=detailRecipe.yieldUnverified?1:usualPortions;detailSlot=null;renderDetail();show('detail');});});
$('#shop-week').onclick=()=>action(async()=>{const week=new Set(dates().map(localDate));const meals=state.meals.filter(m=>m.recipe&&week.has(m.slot.slice(0,10))).sort((a,b)=>a.slot.localeCompare(b.slot));if(!meals.length)return toast('Choose a saved recipe to shop its ingredients. Name-only meals have no ingredients.');await openShopping(meals.map(m=>({...m,label:`${new Date(m.slot.slice(0,10)+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short'})} ${m.slot.split(':')[1]} · ${state.recipes.find(r=>r.id===m.recipe)?.name}`,selected:true})),'Weekly meals');});
let shoppingOverrides=new Map();
async function openShopping(meals,name){shoppingMeals=meals;shoppingOverrides=new Map();requestId=crypto.randomUUID();$('#new-list-name').value=name;$('#send-preview').hidden=true;$('#confirm-send').hidden=true;$('#tally-list').innerHTML='<option value="">Create a new shared list</option>';$('#new-list-label').hidden=false;renderMealSelection();buildShopping();show('shopping');try{const lists=await api('tally/lists');$('#tally-list').innerHTML+='<optgroup label="Existing shared shopping lists">'+lists.map(l=>`<option value="${l.id}">${esc(l.name)}</option>`).join('')+'</optgroup>';}catch(e){toast(e.message);}}
function renderMealSelection(){$('#meal-selection').innerHTML=shoppingMeals.map((m,i)=>`<label class="meal-check"><input type="checkbox" data-meal="${i}" ${m.selected?'checked':''}><span>${esc(m.label)}</span><input class="shopping-portions" type="number" min="1" max="100" value="${m.servings}" data-meal-portions="${i}" aria-label="${state.recipes.find(r=>r.id===m.recipe)?.yieldUnverified?'Original recipe multiplier':'Portions'} for ${esc(m.label)}"></label>`).join('');}
function buildShopping(){shoppingRows=shoppingList(shoppingMeals.filter(m=>m.selected).flatMap(m=>{const r=state.recipes.find(r=>r.id===m.recipe);return r?scaled(r.ingredients,recipeBaseServings(r),m.servings):[];}),{home:state.home,assume:!state.homeChosen,overrides:shoppingOverrides});renderShopping();invalidate();}
function renderShopping(){let last;$('#shopping-ingredients').innerHTML=shoppingRows.map((i,n)=>{const amount=showAmount(i),head=i.aisle===last?'':`<h3>${i.aisle==='home'&&state.homeChosen?'Already at home':sections.find(s=>s[0]===i.aisle)[1]}</h3>`;last=i.aisle;
  return `${head}<div class="shop-row ${i.selected?'':'unchecked'}"><input type="checkbox" data-include="${n}" ${i.selected?'checked':''} aria-label="Include ${esc(i.name)}"><input class="ingredient-name" data-name="${n}" value="${esc(i.name)}" maxlength="180" aria-label="Ingredient name"><input class="amount" data-amount="${n}" value="${esc(amount)}" maxlength="40" aria-label="Amount of ${esc(i.name)}" placeholder="Any"><details class="shop-lines"><summary aria-label="What the recipes ask for: ${esc(i.name)}"></summary><ul>${i.from.map(line=>`<li>${esc(line)}</li>`).join('')}</ul><button type="button" class="have" data-have="${n}">${i.kept?'Take off our home list':'We always have this'}</button></details><button type="button" class="have offer" data-have="${n}">We always have this</button></div>`;}).join('')||'<p class="hint">Tick a meal above to see what you need.</p>';
  $('#shop-count').textContent=`${shoppingRows.filter(i=>i.selected).length} to buy`;}
// One tap moves something to the list of what is always at home, for both phones.
$('#shopping-ingredients').addEventListener('click',e=>{const row=shoppingRows[e.target.closest('[data-have]')?.dataset.have];if(!row)return;action(async()=>{const name=row.name;state=await api('home',{[row.kept?'remove':'add']:name});delete shoppingOverrides.get(row.identity)?.selected;render();buildShopping();toast(row.kept?`${name} is off your home list`:`${name} added to what we have at home`);});});
function invalidate(){preview=null;$('#send-preview').hidden=true;$('#confirm-send').hidden=true;}
$('#meal-selection').onchange=e=>{if(e.target.dataset.meal!==undefined)shoppingMeals[Number(e.target.dataset.meal)].selected=e.target.checked;if(e.target.dataset.mealPortions!==undefined){const m=shoppingMeals[Number(e.target.dataset.mealPortions)],n=Number(e.target.value);if(n<1||n>100||!Number.isFinite(n)){e.target.value=m.servings;return toast('Choose a value from 1–100.');}m.servings=n;}buildShopping();};
$('#shopping-ingredients').oninput=e=>{const d=e.target.dataset;const index=Number(d.include??d.name??d.amount);const row=shoppingRows[index];if(!row)return;const edit=shoppingOverrides.get(row.identity)??{};
  if(d.include!==undefined){row.selected=edit.selected=e.target.checked;e.target.closest('.shop-row').classList.toggle('unchecked',!e.target.checked);e.target.closest('.shop-row').classList.toggle('offering',!e.target.checked&&row.aisle!=='home'&&!row.kept);$('#shop-count').textContent=`${shoppingRows.filter(i=>i.selected).length} to buy`;}
  if(d.name!==undefined)row.name=edit.name=e.target.value;
  if(d.amount!==undefined){const read=readAmount(e.target.value);e.target.setCustomValidity(/^(?:-|0+(?:\.0+)?(?:\s|$))/.test(e.target.value.trim())?'Use an amount above zero, or leave it empty.':'');Object.assign(row,read);Object.assign(edit,read);}
  shoppingOverrides.set(row.identity,edit);invalidate();};
$('#tally-list').onchange=()=>{$('#new-list-label').hidden=!!$('#tally-list').value;invalidate();};$('#new-list-name').oninput=invalidate;
function shoppingBody(){const selected=shoppingRows.filter(i=>i.selected);if(![...$('#shopping-ingredients').querySelectorAll('.shop-row:not(.unchecked) input')].every(i=>i.reportValidity()))throw Error('Check the ingredient amounts.');return {ingredients:selected.map(({name,amount,unit,quantityText})=>({name,amount,unit,quantityText})),listId:$('#tally-list').value,name:$('#new-list-name').value};}
async function getPreview(){const body=shoppingBody();if(!body.ingredients.length)throw Error('Select at least one ingredient.');preview={...await api('tally/preview',body),body};$('#send-preview').hidden=false;$('#send-preview').innerHTML='<b>Review before sending</b>'+preview.rows.map(i=>`<div>${esc(i.name)}: ${i.action==='merge'?`${i.existing.qty?esc(i.existing.qty)+' becomes ':''}${esc(i.merged)||'already on the list'} (already in Tally)`:`${esc(i.qty)||'any amount'}, new item`}</div>`).join('');$('#confirm-send').hidden=false;}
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
$('#discover').addEventListener('error',e=>{const card=e.target.closest('[data-card]');if(card){failedPhotos.add(card.dataset.card);card.hidden=true;}},true);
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
function renderSettings(){$('#home-status').textContent=state.home?.length?`${state.home.length} chosen. These start unticked in your shopping list`:'Choose the seasonings and basics you always have';$('#usual-portions').textContent=usualPortions;$('#usual-less').disabled=usualPortions<=1;$('#usual-more').disabled=usualPortions>=20;$('#settings-install').hidden=isInstalledApp()||!(installEvent||IS_IOS);$('#settings-status').textContent=$('#sync').textContent+(catalogueCount>0?` · ${catalogueCount.toLocaleString()} recipes to search`:'');}
function setUsualPortions(n){usualPortions=Math.max(1,Math.min(20,n));try{localStorage.setItem('simmer-usual-portions',String(usualPortions));}catch{}renderSettings();}
$('#open-settings').onclick=()=>{renderSettings();show('settings');};
function drawHome(chosen){const groups=homeChoices.map(([title,items])=>[title,items]),listed=new Set(homeChoices.flatMap(g=>g[1]).map(homeKey)),own=chosen.filter(n=>!listed.has(homeKey(n)));if(own.length)groups.push(['Added by you',own]);const have=new Set(chosen.map(homeKey));
  $('#home-groups').innerHTML=groups.map(([title,items])=>`<fieldset><legend>${esc(title)}</legend>${items.map(n=>`<label class="home-chip"><input type="checkbox" value="${esc(n)}" ${have.has(homeKey(n))?'checked':''}><span>${esc(n)}</span></label>`).join('')}</fieldset>`).join('');countHome();}
const chosenHome=()=>[...document.querySelectorAll('#home-groups input:checked')].map(i=>i.value);
function countHome(){$('#home-count').textContent=`${chosenHome().length} chosen`;}
$('#home-groups').onchange=countHome;
$('#open-home').onclick=()=>{$('#settings').close();$('#home-extra').value='';drawHome(state.home??[]);show('home');};
$('#home-form').onsubmit=e=>{e.preventDefault();const extra=$('#home-extra').value.split(',').map(x=>x.trim()).filter(Boolean),adding=e.submitter?.id==='home-add';if(adding){drawHome([...chosenHome(),...extra]);$('#home-extra').value='';return;}action(async()=>{state=await api('home',{items:[...chosenHome(),...extra]});render();$('#home').close();toast('Saved for both of you');});};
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
if(boot.state){state=boot.state;render();}
await refresh();if(refreshed&&currentTab!=='discover')requestAnimationFrame(()=>scrollTo({top:refreshed.scroll??0,behavior:'instant'}));setInterval(()=>{if(!document.hidden&&!document.querySelector('dialog[open]')&&!moving&&!hold)refresh();},7000);
