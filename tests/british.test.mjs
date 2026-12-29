import test from 'node:test';import assert from 'node:assert/strict';
import {british,britishIngredient,britishRecipe,tidy} from '../lib/british.js';
import {buildIndex,searchIndex,pantryIndex} from '../lib/catalogue-index.js';
import {combineShopping,parse} from '../lib/ingredients.js';
test('names, ingredients and methods use British words',()=>{
 for(const [from,to]of [['Eggplant Parmesan','Aubergine Parmesan'],['Shrimp Tacos with Cilantro','Prawn Tacos with Coriander'],['Garlic Lemon Shrimp','Garlic Lemon Prawns'],['Shrimp and Arugula Pasta','Prawns and Rocket Pasta'],['Grilled Scallion Sauce','Grilled Spring Onion Sauce'],['Ground Beef Chili','Beef Mince Chili']])assert.equal(british(from,{title:true}),to);
 for(const [from,to]of [['2 medium zucchini, sliced','2 medium courgettes, sliced'],['2 cups grated zucchini','2 cups grated courgette'],['1 cup chopped cilantro','1 cup chopped fresh coriander'],['1 tsp ground coriander','1 tsp ground coriander'],['1 lb large shrimp, peeled','1 lb large prawns, peeled'],['1 tbsp shrimp paste','1 tbsp shrimp paste'],['2 tbsp dried shrimp','2 tbsp dried shrimp'],['1 can chickpeas (garbanzo beans)','1 can chickpeas'],['1 pound lean ground beef','1 pound lean beef mince'],['1 tsp ground black pepper','1 tsp ground black pepper'],['1 cup all-purpose flour','1 cup plain flour'],["1 cup confectioners' sugar",'1 cup icing sugar'],['3 beets','3 beetroot']])assert.equal(britishIngredient(from),to);
 assert.equal(british('Cook the shrimp until pink. Add an eggplant.'),'Cook the prawns until pink. Add an aubergine.');
});
test('stray web codes are cleaned up',()=>{
 for(const [from,to]of [['Salted PB&J; Pie','Salted PB&J Pie'],['425&Deg;F','425°F'],['M&M;\'s','M&M\'s'],['12&endash;15 minutes','12–15 minutes'],['(2\ufffd\ufffd3)','(2–3)'],['Serve with: <a></a>potatoes','Serve with: potatoes'],['if < 5 left','if < 5 left']])assert.equal(tidy(from),to);
 assert.equal(britishRecipe({name:'Brochette\n   de Lapin',ingredients:[],instructions:''}).name,'Brochette de Lapin');
});
test('either word finds the same recipes, and shopping still joins them up',()=>{
 const index=buildIndex([['a','Eggplant Curry',['1 eggplant']],['b','Aubergine Bake',['1 aubergine']],['c','Rice',['1 cup rice']]].map(([id,name,ingredients])=>({id,data:JSON.stringify({providerId:id,name,styles:['Stews'],ingredients})})));
 for(const q of ['aubergine','eggplant'])assert.equal(searchIndex(index,q).total,2);
 assert.equal(pantryIndex(index,['eggplant']).total,2);
 assert.equal(combineShopping(['1 bunch cilantro','1 bunch fresh coriander','2 bunches coriander'].map(parse)).length,1);
});
