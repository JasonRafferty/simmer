import test from 'node:test';
import assert from 'node:assert/strict';
import {isMainCourse,buildIndex,searchIndex,indexFacets,surpriseIndex,pantryIndex,estimateMinutes,suggestWord} from '../lib/catalogue-index.js';

const recipe=(id,name,tags={},extra={})=>({id,data:JSON.stringify({providerId:id,name,image:'/x.jpg',categories:['Chicken'],cuisines:['Thai'],styles:['Curries'],ingredients:['500g chicken','1 tbsp oil'],instructions:'',...tags,...extra})});

test('cook time estimates add method durations to a prep allowance',()=>{
 assert.equal(estimateMinutes({prep:10,cook:20}),30);
 assert.equal(estimateMinutes({ingredients:['a','b'],instructions:'Simmer for 20 minutes. Bake 1 hour, then rest 5 to 10 minutes.'}),20+60+10+7);
 assert.ok(estimateMinutes({ingredients:[],instructions:'Marinate overnight.'})>480);
});

test('search matches stems, tags and typos, pages results and keeps a stable shuffle per seed',()=>{
 const rows=[recipe('a','Green Curry'),recipe('b','Chicken Noodles',{styles:['Noodles']}),recipe('c','Spaghetti Carbonara',{cuisines:['Italian'],styles:['Pasta dishes'],categories:['Pork']}),...Array.from({length:30},(_,i)=>recipe('s'+i,'Stew '+i,{styles:['Stews']}))];
 const index=buildIndex(rows,{hidden:new Set(['s29'])});
 assert.equal(index.recipes.length,32);
 assert.deepEqual(searchIndex(index,'curries').recipes.map(r=>r.name),['Green Curry']);
 assert.ok(searchIndex(index,'thai noodles').recipes.some(r=>r.name==='Chicken Noodles'));
 const typo=searchIndex(index,'spagetti');assert.equal(typo.corrected,'spaghetti');assert.equal(typo.recipes[0].name,'Spaghetti Carbonara');
 const relaxed=searchIndex(index,'carbonara zzzz');assert.equal(relaxed.relaxed,true);assert.equal(relaxed.recipes[0].name,'Spaghetti Carbonara');
 const first=searchIndex(index,'',{style:'Stews'},{limit:10,seed:'x'}),second=searchIndex(index,'',{style:'Stews'},{offset:10,limit:10,seed:'x'});
 assert.equal(first.total,29);assert.equal(first.nextOffset,10);assert.equal(new Set([...first.recipes,...second.recipes].map(r=>r.providerId)).size,20);
 assert.deepEqual(searchIndex(index,'',{style:'Stews'},{limit:10,seed:'x'}).recipes,first.recipes);
 assert.equal(searchIndex(index,'',{time:'30'}).total,32);assert.equal(first.recipes[0].ingredientCount,2);
 assert.equal(suggestWord(index,'carbonarra'),'carbonara');
});

test('exact and phrase title matches rank above ingredient matches',()=>{
 const index=buildIndex([
  recipe('a','Rice with chicken',{},{ingredients:['chicken curry spice','rice']}),
  recipe('b','Quick chicken curry'),
  recipe('c','Chicken curry'),
 ]);
 assert.deepEqual(searchIndex(index,'chicken curry').recipes.map(r=>r.providerId),['c','b','a']);
});

test('sauces are absent from plain browse but available by style or text search',()=>{
 const index=buildIndex([recipe('a','Tomato sauce',{styles:['Sauces & dips']}),recipe('b','Chicken stew',{styles:['Stews']})]);
 assert.deepEqual(searchIndex(index,'').recipes.map(r=>r.providerId),['b']);
 assert.deepEqual(searchIndex(index,'',{style:'Sauces & dips'}).recipes.map(r=>r.providerId),['a']);
 assert.deepEqual(searchIndex(index,'tomato sauce').recipes.map(r=>r.providerId),['a']);
});

test('plain browse shows meals, while breads and other non-meals remain searchable',()=>{
 const index=buildIndex([
  recipe('bread','Garlic flatbread',{styles:['Breads & flatbreads']}),
  recipe('side','Roasted potatoes',{styles:['Side dishes']}),
  recipe('snack','Cheese bites',{styles:['Snacks & starters']}),
  recipe('unknown','Mystery recipe',{styles:['Other dishes']}),
  recipe('breakfast','Breakfast omelette',{styles:['Breakfast & brunch']}),
  recipe('dinner','Chicken stew',{styles:['Stews']}),
 ]);
 assert.deepEqual(new Set(searchIndex(index,'').recipes.map(r=>r.providerId)),new Set(['breakfast','dinner']));
 assert.deepEqual(searchIndex(index,'flatbread').recipes.map(r=>r.providerId),['bread']);
 assert.deepEqual(searchIndex(index,'',{style:'Breads & flatbreads'}).recipes.map(r=>r.providerId),['bread']);
 assert.deepEqual(searchIndex(index,'',{style:'Side dishes'}).recipes.map(r=>r.providerId),['side']);
});

test('facets report popular cuisines and time ranges',()=>{
 const index=buildIndex([recipe('a','A'),recipe('b','B'),recipe('c','C',{cuisines:['Everyday / international']}),recipe('d','D',{cuisines:['Italian']})]);
 const facets=indexFacets(index,{cuisine:'Thai'});
 assert.deepEqual(facets.popularCuisines,['Thai','Italian']);assert.equal(facets.counts.cuisines.Italian,1);assert.equal(facets.counts.categories.Chicken,2);assert.equal(facets.times['30'],2);
});

test('surprise prefers well-stocked meal combinations, avoids recent picks and respects filters',()=>{
 const rows=[...Array.from({length:8},(_,i)=>recipe('t'+i,'T'+i)),...Array.from({length:8},(_,i)=>recipe('m'+i,'M'+i,{cuisines:['Mexican'],styles:['Wraps & tacos']})),recipe('x','Rare',{cuisines:['Uzbek'],styles:['Rice dishes']}),...Array.from({length:9},(_,i)=>recipe('p'+i,'Pie'+i,{cuisines:['Italian'],categories:['Chocolate'],styles:['Pies & pastry','Desserts & baking']})),...Array.from({length:8},(_,i)=>recipe('d'+i,'D'+i,{cuisines:['French'],styles:['Drinks']})),...Array.from({length:8},(_,i)=>recipe('e'+i,'E'+i,{cuisines:['Everyday / international'],styles:['Stews']}))];
 const index=buildIndex(rows);
 for(let i=0;i<30;i++){const pick=surpriseIndex(index);assert.ok(['Thai','Mexican'].includes(pick.filters.cuisine));assert.equal(pick.count,8);}
 for(let i=0;i<10;i++)assert.equal(surpriseIndex(index,{},{avoid:['Thai']}).filters.cuisine,'Mexican');
 assert.equal(surpriseIndex(index,{style:'Drinks'}).filters.cuisine,'French');
 assert.equal(surpriseIndex(index,{cuisine:'Uzbek'}).filters.style,'Rice dishes');
});

test('pantry ranking treats staples as available and lists what is missing',()=>{
 const index=buildIndex([recipe('a','Chicken Rice',{},{ingredients:['500g chicken thighs','200g rice','1 tsp kosher salt','Freshly ground black pepper']}),recipe('b','Chicken Peppers',{},{ingredients:['500g chicken','1 red bell pepper, sliced','2 tbsp (30 ml) fish sauce']}),recipe('c','Beef Stew',{},{ingredients:['1kg beef','2 carrots']})]);
 const result=pantryIndex(index,['chicken','rice']);
 assert.deepEqual(result.recipes.map(r=>r.name),['Chicken Rice','Chicken Peppers']);
 assert.equal(result.recipes[0].missingCount,0);assert.deepEqual(result.recipes[1].missing,['red bell pepper','fish sauce']);
 assert.equal(pantryIndex(index,[]).total,0);
});

test('whole words win over words that merely start the same, while part-words still work',()=>{
 const index=buildIndex([...Array.from({length:20},(_,i)=>recipe('p'+i,'Pea soup '+i)),recipe('nut','Peanut stew'),recipe('pear','Pear tart')]);
 assert.equal(searchIndex(index,'peas').total,20);assert.equal(indexFacets(index,{},'peas').counts.cuisines.Thai,20);
 assert.deepEqual(searchIndex(index,'peanu').recipes.map(r=>r.providerId),['nut']);
});

test('ideas shelves show main courses, not soups, salads, breakfasts, sides or sweet things',()=>{
 const is=(name,styles,ingredients=['1 onion','2 tomatoes','1 tbsp oil','salt'])=>isMainCourse({name,styles:[].concat(styles),ingredients});
 for(const [name,style,ingredients]of [['Roast Chicken with Potato Salad','Roasts & baked dishes'],['Pasta alla Norma','Pasta dishes'],['Cauliflower and Chickpea Curry','Curries'],['Crab Cakes','Meat & fish mains'],['Cassoulet','Stews',['500g pork shoulder']],['Vegan Margherita Pizza','Pizza'],['Fish pie','Pies & pastry']])assert.equal(is(name,style,ingredients),true,name);
 for(const [name,style,ingredients]of [['Tomato and Crab Soup','Soups'],['Lobster Salad','Salads'],['Salad Ramen',['Salads','Noodles']],['Ham and Eggs',['Breakfast & brunch','Egg dishes']],['Smashed Roasted Potatoes','Roasts & baked dishes'],['Twice-Baked Sweet Potatoes with Bacon','Roasts & baked dishes',['4 slices ham']],['Grilled Peaches with White Chocolate','Grilled & BBQ'],['Red Curry Peanut Sauce','Curries'],['Potato Gratin','Roasts & baked dishes',['1 cup chicken broth']],['Whole Wheat Sandwich Bread','Sandwiches & burgers'],['Chicken Wings',['Meat & fish mains','Snacks & starters']]])assert.equal(is(name,style,ingredients),false,name);
 const index=buildIndex([['a','Beef Stew','Stews'],['b','Tomato Soup','Soups']].map(([id,name,style])=>({id,data:JSON.stringify({providerId:id,name,styles:[style],ingredients:['1 onion']})})));
 assert.deepEqual(searchIndex(index,'',{},{mains:true}).recipes.map(r=>r.providerId),['a']);assert.equal(searchIndex(index,'').total,2);
});
