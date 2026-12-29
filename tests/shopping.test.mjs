import test from 'node:test';
import assert from 'node:assert/strict';
import {shoppingList,showAmount,addAmounts,readAmount,homeChoices,homeName,toBuy} from '../lib/shopping.js';
const list=(lines,options)=>shoppingList(lines,options).map(r=>(r.name+' '+showAmount(r)).trim());
const only=(line)=>list([line]).join(', ');
test('the list says what to buy, not how to cut it',()=>{
 assert.equal(only('1 tbsp grated ginger'),'Ginger 1 piece');
 assert.deepEqual(list(['2 garlic cloves, crushed','1 tsp minced garlic','1 large clove garlic, smashed']),['Garlic 1 bulb']);
 assert.equal(only('3 sprigs fresh thyme'),'Thyme 1 pack');assert.equal(only('1/2 cup freshly grated Parmigiano-Reggiano, plus more for serving'),'Parmesan 50 g');
 assert.equal(only('1 pound ground beef'.replace('ground beef','beef mince')),'Beef mince 460 g');
});
test('a named type wins over a plain one',()=>{
 assert.deepEqual(list(['1 onion, sliced','1 white onion']),['White onions 2']);
 assert.deepEqual(list(['1 red onion','1 white onion','1 small onion, chopped']),['Red onion 1','White onions 2']);
 assert.deepEqual(list(['2 tbsp butter, melted','1 tbsp unsalted butter']),['Unsalted butter 1 pack']);
 assert.deepEqual(list(['1 lb boneless, skinless chicken breasts or thighs','250 g chicken thigh fillets']),['Chicken thigh fillets 710 g']);
});
test('things you buy separately stay separate',()=>{
 for(const [a,b]of [['1 tsp garlic powder','2 garlic cloves'],['1 tsp ground ginger','1 inch piece ginger'],['1 tsp dried oregano','1 tbsp chopped fresh oregano'],['200 g egg noodles','2 eggs'],['1 cup brown sugar','1 cup sugar'],['4 spring onions','1 onion'],['1 (14-ounce) can diced tomatoes','2 tomatoes'],['100 g smoked salmon','2 salmon fillets'],['1 sweet potato','1 potato'],['4 skin-on, bone-in chicken thighs','400 g boneless chicken thighs'],['2 tbsp peanut butter','2 tbsp butter'],['1 jar roasted red peppers','1 red pepper']])assert.equal(shoppingList([a,b]).length,2,a+' / '+b);
});
test('fruit, eggs, split lines and things that are not shopping',()=>{
 assert.deepEqual(list(['3 tbsp lemon juice','1 tsp lemon zest','Lemon wedges, for serving']),['Lemons 2']);
 assert.equal(only('Juice of 3 limes'),'Limes 3');assert.equal(only('3 egg yolks'),'Eggs 3');
 assert.deepEqual(list(['Kosher salt and freshly ground black pepper']),['Salt','Black pepper']);
 assert.deepEqual(list(['2 cups water','Ice cubes','Special equipment: a spice mill']),[]);
 assert.deepEqual(list(['Pickled ginger, sliced avocado, and lime wedges (for serving)']).sort(),['Avocado 1','Lime 1','Pickled ginger 1 jar'].sort());
 assert.equal(only('1 cup cherry or diced tomatoes').includes('Cherries'),false);
});
test('more things are recognised',()=>{
 for(const [line,want]of [['1 lb beef brisket, trimmed','Beef brisket 460 g'],['1/2 cup guacamole, for the top','Guacamole 1 pot'],['2 tbsp gochujang','Gochujang 1 jar'],['3 dried ancho chiles, stemmed','Dried chillies 1 pack'],['1 sheet frozen puff pastry, thawed','Puff pastry 1 pack'],['1 head of radicchio','Radicchio 1']])assert.equal(only(line),want);
});
test('names that are not clear keep their own wording',()=>{
 assert.equal(only('200 g vegan custard'),'Vegan custard 200 g');assert.match(only('1 cup butter cookies, crushed'),/^Butter cookies/);
 assert.match(only('2 lemongrass-scented candles'),/candles/);
});
test('the cupboard is unticked until somebody says what is at home',()=>{
 const lines=['1 tsp cumin','2 onions','1 tsp mirin','2 tbsp parsley, for garnish'],ticked=o=>shoppingList(lines,o).filter(r=>r.selected).map(r=>r.name);
 assert.deepEqual(ticked({home:null}),['Onions']);assert.deepEqual(ticked({home:['Ground cumin']}),['Onions','Mirin']);
 assert.deepEqual(ticked({home:['onion']}),['Ground cumin','Mirin']);
 const row=shoppingList(['2 onions'])[0];assert.equal(shoppingList(['5 onions'],{overrides:new Map([[row.identity,{selected:false,name:'Big onions'}]])})[0].name,'Big onions');
 for(const n of homeChoices.flatMap(g=>g[1]))assert.equal(toBuy('1 '+n).length>0,true,n);
 assert.equal(homeName('minced garlic'),'Garlic');
 // Built up from the shopping list: the rest of the cupboard still starts unticked.
 assert.deepEqual(ticked({home:['Onion'],assume:true}),[]);
 assert.deepEqual(shoppingList(['1 onion','1 tsp cumin'],{home:['Onion'],assume:true}).map(r=>r.kept),[true,false]);
});
test('amounts read, show and add up in Tally',()=>{
 assert.equal(showAmount(readAmount('2 bulbs')),'2 bulbs');assert.equal(showAmount(readAmount('a handful')),'a handful');
 assert.equal(addAmounts('1 bulb',readAmount('1 bulb')),'2 bulbs');assert.equal(addAmounts('250 g',readAmount('1 pack')),'250 g + 1 pack');
 assert.equal(addAmounts('',readAmount('2')),'2');assert.equal(addAmounts('500g ×2',readAmount('100 g')),'1100 g');assert.equal(addAmounts('2 packs',readAmount('1 pack')),'3 packs');
});
