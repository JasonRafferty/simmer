import {parse,toMetric} from './ingredients.js';
// None of the source collections say how many a recipe serves. Some methods do ("divide among 4 plates"). For the rest:
// count the pieces when there is one each (4 chops, 6 buns), then fall back to 4, moved only when there is clearly very
// little or a lot of food. Checked against the 600 or so recipes that do say: more detailed sums did worse than this.
const words={two:2,three:3,four:4,five:5,six:6,eight:8,ten:10,twelve:12},count=String.raw`(\d{1,2}|${Object.keys(words).join('|')})`;
const statements=[
 String.raw`\b(?:serves|makes(?: about)?)\s+(?:about )?${count}\b(?=\s*(?:servings|people|main|[.,;)]|$))`,
 String.raw`\b(?:among|between|onto|on)\s+(?:each of\s+)?(?:the\s+)?${count}\s+(?:[a-z-]+\s+){0,2}plates\b`,
 String.raw`\b(?:among|between)\s+(?:the\s+)?${count}\s+(?!(?:large |medium |small )?mixing|large bowls)(?:[a-z-]+\s+){0,2}bowls\b`,
 String.raw`\b${count}\s+(?:servings|people)\b`,
].map(source=>new RegExp(source,'i'));
const number=s=>words[s.toLowerCase()]??Number(s);
export function statedServings(recipe){for(const pattern of statements){const found=String(recipe.instructions??'').match(pattern),n=found&&number(found[1]);if(n>=2&&n<=16)return n;}return null;}
const piece=/^(\d{1,2}|two|four|six|eight)\s+(?:\([^)]*\)\s*|(?:\d[\d\s\/.-]*(?:to \d+)?[\s-]*(?:ounce|oz\.?|inch|pound|lb|g)[\w-]*)\s*|(?:small|large|medium|thick|thin|bone-in|boneless|skinless|skin-on|center-cut|loin|rib|pork|veal|lamb|beef|chicken|turkey|duck|salmon|halibut|cod|tuna|fish|sea|bass|swordfish|snapper|striped|white|fresh|firm|hamburger|burger|brioche|sandwich|kaiser|cornish|game|new|york|strip|tilapia|red|filet|mignon|center|cut|sirloin|shoulder|soft|crusty|ciabatta|sub|hoagie|hero|pretzel)[,\s]+)*(breasts?|breast halves|fillets?|steaks?|chops?|cutlets?|shanks?|hens?|buns?|rolls?|thighs?|legs?)\b/i;
export function countedServings(recipe){
 for(const line of recipe.ingredients??[]){const found=String(line).trim().match(piece);if(!found)continue;
  const each=/thigh/i.test(found[2])||/chop/i.test(found[2])&&/lamb/i.test(line)?2:1,n=number(found[1])/each;if(n>=2&&n<=12&&Number.isInteger(n))return n;}
 return null;
}
// [what it is, calories per gram, grams of one when it is counted]
const foods=[
 [/\b(?:water|ice cubes?|salt|broth|stock|bouillon|vinegar|cooking spray|vegetable oil for|for frying|for deep)\b/,0,0],
 [/\b(?:chicken|turkey) breasts?\b/,1.5,200],[/\bthighs?\b/,2,130],[/\bdrumsticks?\b/,1.7,100],[/\bwings?\b/,2.1,90],
 [/\bwhole (?:chicken|duck)|\b(?:chicken|duck)\b(?=.*\b(?:whole|cut (?:up|into)|pieces))/,1.3,1600],[/\bturkey\b(?=.*\bwhole)/,1.1,5500],
 [/\b(?:bacon|pancetta|prosciutto|salami|pepperoni|chorizo)\b/,3.6,22],[/\bsausages?|frankfurters?|hot dogs?\b/,2.8,95],
 [/\b(?:ribs|short ribs?)\b/,1.8,120],[/\b(?:chops?|steaks?|cutlets?|shanks?)\b/,2,220],
 [/\b(?:chicken|turkey|duck|beef|pork|lamb|veal|venison|ham|mince|meatballs?|brisket|sirloin|tenderloin|hens?)\b/,2,180],
 [/\b(?:shrimp|prawns?|scallops?)\b/,.9,18],[/\b(?:mussels|clams|oysters)\b/,.25,20],[/\b(?:fillets?|salmon|cod|halibut|tuna|fish|bass|snapper|trout|tilapia|swordfish|lobster|crab|squid|crabmeat)\b/,1.4,170],
 [/\b(?:lasagn[ae]|noodles?|pasta|spaghetti|linguine|fettuccine|penne|rigatoni|macaroni|orzo|ziti|fusilli|farfalle|ramen|soba|udon|vermicelli|couscous|rice|quinoa|farro|barley|polenta|cornmeal|bulgur|oats|lentils)\b/,3.5,25],
 [/\btortillas?|pitas?|naans?|wraps?\b/,3,45],[/\b(?:buns?|rolls?|bagels?|muffins?)\b/,2.7,60],[/\b(?:bread|baguette|ciabatta|brioche|toast)\b/,2.6,35],[/\b(?:dough|puff pastry|phyllo|pie crust|pizza base)\b/,3,400],
 [/\b(?:flour|breadcrumbs?|panko|cornstarch|crackers)\b/,3.6,8],[/\b(?:sugar|honey|syrup|molasses|chocolate|jam)\b/,4,15],
 [/\b(?:nuts?|almonds?|walnuts?|pecans?|cashews?|pistachios?|peanuts?|peanut butter|tahini|seeds)\b/,5.8,2],
 [/\b(?:butter|margarine|ghee|lard|mayonnaise|mayo)\b/,7.2,14],[/\boil\b/,8,10],
 [/\b(?:cream cheese|mascarpone|ricotta|goat cheese|feta|mozzarella|cheddar|parmesan|gruy|cheese|halloumi|paneer|pecorino|fontina)\b/,3.4,110],[/\b(?:cream|creme fraiche|coconut milk)\b/,2.5,60],[/\b(?:milk|yogh?urt|buttermilk)\b/,.7,60],
 [/\beggs?\b/,1.4,50],[/\btofu|tempeh\b/,1.2,350],[/\b(?:beans?|chickpeas?|garbanzo|hummus)\b/,1.1,6],
 [/\b(?:sweet potato(?:es)?|potato(?:es)?|plantains?)\b/,.8,190],[/\bcorn\b/,.9,120],[/\bavocados?\b/,1.6,150],[/\bbananas?\b/,.9,115],
 [/\b(?:squash|pumpkin|cauliflower|cabbage|broccoli|eggplants?|aubergines?)\b/,.3,600],[/\b(?:garlic|ginger|herbs?|parsley|cilantro|basil|thyme|mint|bay|pepper flakes|cumin|paprika|cinnamon|oregano|rosemary|lemon|limes?|black pepper|ground)\b/,.2,5],
 [/\b(?:apples?|pears?|peach(?:es)?|oranges?|mango(?:es)?|onions?|tomato(?:es)?|peppers?|zucchini|courgettes?|carrots?|leeks?|fennel|mushrooms?|spinach|kale|lettuce|cucumbers?|celery|peas|asparagus|berries)\b/,.35,110],
 [/\bwine|beer|stout\b/,.3,0],
];
const dry=/\b(?:rice|flour|breadcrumbs?|panko|oats|couscous|quinoa|pasta|noodles|macaroni|orzo|cheese|parmesan|mozzarella|cheddar|spinach|kale|lettuce|nuts|almonds|walnuts|pecans)\b/;
const sized=/\(?\b(?:about\s+)?(\d+(?:\.\d+)?(?:\s*\d\/\d)?|\d+\/\d+)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?[\s-]*(ounces?|oz|pounds?|lbs?|grams?|g|kg)\b/i;
const gramsIn={o:28.35,p:453.6,l:453.6,g:1,k:1000};
function grams(line,each){
 let i;try{i=toMetric(parse(line));}catch{return 0;}
 const amount=i.amount??(i.range?(i.range[0]+i.range[1])/2:null),size=i.name.match(sized);
 if(i.unit==='g'&&amount)return amount;
 if(i.unit==='ml'&&amount)return amount*(dry.test(line.toLowerCase())?.55:.95);
 if(size&&amount){const [whole,part]=size[1].split(/\s+(?=\d\/)/),value=[whole,part].filter(Boolean).reduce((n,v)=>n+(v.includes('/')?Number(v.split('/')[0])/Number(v.split('/')[1]):Number(v)),0);
  const weight=(size[2]?(value+Number(size[2]))/2:value)*gramsIn[size[3][0].toLowerCase()];return /total/i.test(line)?weight:weight*amount;}
 if(i.unit==='tins')return (amount??1)*260;if(i.unit==='packs')return (amount??1)*300;if(i.unit==='bunches')return (amount??1)*60;if(i.unit==='cloves'||i.unit==='pinches')return 4;
 return amount?amount*each:0;
}
export function recipeCalories(recipe){
 let total=0;for(const raw of recipe.ingredients??[]){const line=String(raw).toLowerCase(),food=foods.find(([what])=>what.test(line));if(!food||!food[1])continue;
  let g=grams(raw,food[2]);if(/\boil\b/.test(line)&&g>90)g=60;total+=Math.min(g,7000)*food[1];}
 return total;
}
export function estimateServings(recipe){
 const counted=countedServings(recipe);if(counted)return counted;
 const total=recipeCalories(recipe);return total>0&&total<600&&!(recipe.styles??[]).some(style=>/Sauces|Drinks|Desserts|Snacks|Side/.test(style))?2:total<4500?4:total<8000?6:total<14000?8:12;
}
export function withServings(recipe){
 if(!recipe.yieldUnverified)return recipe;const stated=statedServings(recipe);
 return {...recipe,servings:stated??estimateServings(recipe),yieldUnverified:false,servingsEstimated:!stated};
}
