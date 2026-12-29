const units = {g:['g',1],kg:['g',1000],ml:['ml',1],l:['ml',1000],tsp:['ml',5],tbsp:['ml',15],cup:['ml',240],cups:['ml',240],clove:['cloves',1],cloves:['cloves',1],tin:['tins',1],tins:['tins',1],can:['tins',1],cans:['tins',1],oz:['g',28.349523125],lb:['g',453.59237],'fl oz':['ml',29.5735295625],pinch:['pinches',1],pinches:['pinches',1],pack:['packs',1],packs:['packs',1],bunch:['bunches',1],bunches:['bunches',1],qt:['ml',946.352946],stick:['g',113.4]};
const aliases=new Map([['yogurt','yoghurt'],['yogurts','yoghurts'],['scallions','spring onions'],['zucchini','courgette'],['eggplant','aubergine'],['cilantro','coriander'],['fresh cilantro','coriander'],['fresh coriander','coriander'],['garbanzo beans','chickpeas'],['baking soda','bicarbonate of soda']]);
const unitNames={gram:'g',grams:'g',kilogram:'kg',kilograms:'kg',milliliter:'ml',milliliters:'ml',millilitre:'ml',millilitres:'ml',liter:'l',liters:'l',litre:'l',litres:'l',teaspoon:'tsp',teaspoons:'tsp',tablespoon:'tbsp',tablespoons:'tbsp',ounce:'oz',ounces:'oz',pound:'lb',pounds:'lb',lbs:'lb',c:'cup',tbs:'tbsp',tbsps:'tbsp',tblsp:'tbsp',tsps:'tsp',quart:'qt',quarts:'qt',sticks:'stick','fluid ounce':'fl oz','fluid ounces':'fl oz','fl oz':'fl oz'};
export const key=s=>{const v=String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();return aliases.get(v)??v;};
export const format = n => String(Math.round(n * 100) / 100);
const fractions={'½':.5,'¼':.25,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875,'⅙':1/6,'⅚':5/6,'⅕':.2,'⅖':.4,'⅗':.6,'⅘':.8};
const glyphs='['+Object.keys(fractions).join('')+']',number=String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?\s*${glyphs}|\d+(?:\.\d+)?|${glyphs})`;
const numberValue=text=>(text.match(new RegExp(String.raw`\d+\/\d+|\d+(?:\.\d+)?|${glyphs}`,'g'))??[]).reduce((n,v)=>n+(fractions[v]??(v.includes('/')?Number(v.split('/')[0])/Number(v.split('/')[1]):Number(v))),0);
const unitPattern=String.raw`(fluid ounces?|fl\.?\s*oz\.?|kilograms?|grams?|milliliters?|millilitres?|liters?|litres?|teaspoons?|tablespoons?|tblsp|ounces?|pounds?|lbs|kg|ml|tbsps?|tbs|tsps?|quarts?|qt|cups?|cloves?|tins?|cans?|pinches|pinch|packs?|bunches|bunch|oz|lb|g|l|c)\b\.?`;
const rangeLine=new RegExp(String.raw`^(${number})\s*(?:[-–—]|-?\s*to\b)\s*(${number})(?:[\s-]*${unitPattern})?(?=[\s,(]|$)\s*(.+)$`,'i'),amountLine=new RegExp(String.raw`^(${number})\s*(.*)$`,'s'),unitStart=new RegExp('^'+unitPattern+String.raw`\s*(.*)$`,'is');
const unitOf=raw=>{const u=raw?.toLowerCase().replace(/\./g,'').replace(/\s+/g,' ');return u?(unitNames[u]??u):'';};
export function parse(line) {
  line=String(line).trim().replace(/^(\d+)-(\d+\/\d+|[½¼¾⅓⅔⅛⅜⅝⅞])(?!-)/,'$1 $2');
  const range=line.match(rangeLine);
  // A range keeps both ends so it can scale, but still needs a decision before it is sent to Tally.
  if(range){const low=numberValue(range[1]),high=numberValue(range[2]);if(low>0&&high>low)return {name:range[4].trim(),amount:null,unit:unitOf(range[3]),range:[low,high],quantityText:`${range[1].trim()}–${range[2].trim()}${range[3]?' '+range[3]:''}`,needsReview:true};}
  const m=line.match(amountLine);
  if(!m)return {name:line,amount:null,unit:''};
  const amount=numberValue(m[1]);let rest=m[2];
  if(!Number.isFinite(amount)||amount<=0)return {name:line,amount:null,unit:'',needsReview:true,quantityText:line};
  // "9-inch pie dish" and "4-qt pot" are equipment sizes and never scale; "8-ounce steak" is one item of that size.
  if(/^-\s*(?:or|to|by|hole|cup)\b/i.test(rest))return {name:line,amount:null,unit:''};
  if(/^-\s*(?:inch|in\b|quart|qt|pint|ounce|oz|pound|lb|gram|g\b|kg|ml)/i.test(rest)){
    // "8 1/3-inch-thick slices" is eight slices, but "2 1/2-pound chicken" could be read two ways, so leave it alone.
    const split=line.match(new RegExp(String.raw`^(\d+)\s+((?:\d+\/\d+|${glyphs})-.*)$`));
    if(split)return /^-\s*in/i.test(rest)?{name:split[2],amount:Number(split[1]),unit:''}:{name:line,amount:null,unit:''};
    return {name:line,amount:/\b(?:pan|dish|dishes|skillet|pot|tin|tray|cutter|ramekins?|cooker|mou?ld|sheet|plate|saucepan)\b/i.test(rest)?null:1,unit:''};
  }
  // "1 (14-ounce) can tomatoes": the container is the unit and its size stays with the name.
  const container=rest.match(/^(\([^)]*\))\s*(cans?|tins?|packs?)\b\.?\s+(.+)$/i);
  if(container)return {name:container[3].trim()+' '+container[1],amount,unit:unitOf(container[2])};
  const butter=rest.match(/^(?:\([^)]*\)\s*)?sticks?\s*(?:\([^)]*\)\s*)?(.*\b(?:butter|margarine)\b.*)$/i);
  if(butter)return {name:butter[1].trim(),amount,unit:'stick'};
  const u=rest.match(unitStart);
  if(!u)return {name:rest.trim()||line,amount,unit:''};
  const unit=unitOf(u[1]);rest=u[2].trim().replace(/^,\s*(?!\d)/,'');
  // "8 oz./225 g flour" gives the same amount twice; "1 cup plus 2 Tbsp. sugar" is one total.
  rest=rest.replace(new RegExp(String.raw`^(?:\/\s*${number}\s*${unitPattern}\s*)+`,'i'),'');
  const plus=rest.match(new RegExp(String.raw`^(?:plus\b|\+|and\b|,)?\s*(${number}\s*${unitPattern}\s+.+)$`,'i'));
  if(plus){const extra=parse(plus[1]),a=units[unit],b=units[extra.unit];if(extra.amount!==null&&a&&b&&a[0]===b[0])return {name:extra.name,amount:amount*a[1]+extra.amount*b[1],unit:a[0]};}
  return {name:rest||line,amount,unit};
}
export function toMetric(input){const i={...input},u=units[i.unit];if(u&&(i.amount!==null||i.range)){if(i.amount!==null)i.amount*=u[1];if(i.range)i.range=i.range.map(n=>n*u[1]);i.unit=u[0];}return i;}
export function scaled(lines,base,servings){return lines.map(line=>{const i=toMetric(typeof line==='string'?parse(line):line);return {...i,amount:i.amount===null?null:i.amount*servings/base,...(i.range?{range:i.range.map(n=>n*servings/base)}:{})};});}
const metricFormat=n=>format(n>=100?Math.round(n):n>=10?Math.round(n*10)/10:n);
const countUnits={cloves:'clove',tins:'tin',packs:'pack',pinches:'pinch',bunches:'bunch'};
export function quantity(input){const i=toMetric(input),show=i.unit==='g'||i.unit==='ml'?metricFormat:format,unit=i.unit?' '+(i.amount===1&&countUnits[i.unit]||i.unit):'';if(i.amount!==null)return show(i.amount)+unit;return i.range?i.range.map(show).join('–')+unit:i.quantityText??'';}
export const rowKey=input=>{const i=toMetric(input);return key(i.name)+'|'+i.unit+'|'+(i.amount===null?'unknown:'+quantity(i):'number');};
function group(ingredients,identify){
  const result=new Map();
  for(const input of ingredients){const i=toMetric(input),k=identify(i),row=result.get(k);
    if(!row)result.set(k,i);
    else{if(i.amount!==null)row.amount+=i.amount;if(row.range&&i.range)row.range=row.range.map((n,x)=>n+i.range[x]);const longer=i.name.startsWith(row.name)&&/^e?s$/.test(i.name.slice(row.name.length)),plural=row.name.startsWith(i.name)&&/^e?s$/.test(row.name.slice(i.name.length));if(longer||!plural&&i.name.length<row.name.length)row.name=i.name;}
  }
  return result;
}
export const combine=ingredients=>[...group(ingredients,rowKey).values()];
// Shopping cares about what to buy, not how to cut it: "onion, chopped" and "2 large onions" are both onions.
// Differences that change what goes in the basket (dried, ground, boneless, tin size) are kept.
const preparation=new Set('large medium small big bell chopped minced diced sliced crushed grated peeled halved quartered cubed shredded torn trimmed rinsed drained beaten softened melted roughly coarsely finely thinly freshly lightly about'.split(' '));
const incomplete=new Set('boneless skinless skin on bone in red yellow green orange white black dry dried hot sweet low sodium fat free unsalted salted ripe firm fresh'.split(' '));
export const singular=w=>/(?:ss|us|is)$/.test(w)||w.length<4?w:/(?:tomato|potato|mango)es$/.test(w)?w.slice(0,-2):/(?:ch|sh|x|ss)es$/.test(w)?w.slice(0,-2):/[^aeiou]ies$/.test(w)&&w.length>5?w.slice(0,-3)+'y':/s$/.test(w)?w.slice(0,-1):w;
function shoppingName(name){
  const sizes=String(name).match(/\([^)]*\)/g)??[],segments=String(name).replace(/\([^)]*\)/g,' ').split(','),words=[];
  for(const segment of segments){words.push(...key(segment).split(' ').filter(w=>w&&!preparation.has(w)));if(words.some(w=>!incomplete.has(w)))break;}
  if(!words.length)return {text:key(name),size:''};
  const plain=key(words.join(' ')).split(' ');plain.push(singular(plain.pop()));
  return {text:key(plain.join(' ')),size:key(sizes.join(' '))};
}
function shoppingIdentity(input){
  let i=toMetric(input);const found=shoppingName(i.name);let name=found.text;
  if(/^(?:garlic clove|cloves? (?:of )?garlic)$/.test(name)&&!i.unit){name='garlic';i={...i,unit:'cloves',name:'garlic'};}
  const size=['tins','packs'].includes(i.unit)&&found.size?' '+found.size:'';
  return {row:i,id:name+size+'|'+i.unit+'|'+(i.amount!==null?'number':i.range?'range':'unknown:'+quantity(i))};
}
export const shoppingKey=name=>shoppingName(name).text;
export const combineShopping=ingredients=>[...group(ingredients.map(i=>shoppingIdentity(i).row),i=>shoppingIdentity(i).id).values()];
export function mergeQuantity(existing,incoming){
  let value=existing.trim(),multiplier=1;const packs=value.match(/^(.*?)\s*[×x]\s*(\d+)$/i);
  if(packs&&packs[1].trim()){value=packs[1].trim();multiplier=Number(packs[2]);}
  const old=value.match(/^[×x]\s*(\d+)$/i);
  const a=old?{name:incoming.name,amount:Number(old[1]),unit:''}:parse(value+' '+incoming.name);
  if(!value||a.amount===null||a.needsReview||incoming.amount===null||incoming.needsReview||key(a.name)!==key(incoming.name))return null;
  a.amount*=multiplier;
  const merged=combine([a,incoming]);return merged.length===1?quantity(merged[0]):null;
}
export function rebuildRows(ingredients,overrides=new Map()){
  return combineShopping(ingredients).map(i=>{const identity=shoppingIdentity(i).id,edit=overrides.get(identity)??{};return {...i,identity,selected:edit.selected??true,...edit};});
}
