// The collection comes mostly from American sites. The stored recipes stay as they were; everything shown or searched
// goes through here, so ingredients carry their British names and stray web codes never reach the page.
const entities={Deg:'°',def:'°',endash:'–',ocute:'ó',nitilde:'ñ',nitlde:'ñ',ntlde:'ñ',eactue:'é',eaacute:'é',eucate:'ú',eouml:'ö',euuml:'ü',amp:'&',nbsp:' ',quot:'"'};
export function tidy(value){
 let s=String(value??'');
 if(s.includes('&'))s=s.replace(/&([A-Za-z]+);/g,(all,name)=>entities[name]??(name.length<=2?'&'+name:all));
 if(s.includes('<'))s=s.replace(/<\/?(?:a|b|i|em|strong|p|br|span|div|me|epi|special)\b[^<>]*>/gi,'');
 if(s.includes('\ufffd'))s=s.replace(/(\d)\ufffd+(?=\d)/g,'$1–').replace(/\ufffd+/g,' – ');
 return s.replace('Thá»t NÆ°á»ng','Thịt Nướng');
}
const mince=String.raw`ground (beef|pork|lamb|turkey|chicken|veal|bison)(?: (?:chuck|round|sirloin|breast))?(?! (?:stock|broth|bouillon))`;
// Words that follow "shrimp" when it is the whole ingredient rather than describing something ("shrimp tacos").
const after='and|or|with|in|on|to|is|are|from|until|for|over|by|into|at|as|if|the|then|turn|turns|have|has|a|an|about|of|under|through|will|should|but|when|just|plus|per|evenly|peeled|deveined|shelled|cooked|tails|out|aside|back|again|only|well|once|while|al|alla|fra|de';
const swaps=[
 [/\bgarbanzo beans?\b/gi,m=>/s$/i.test(m)?'chickpeas':'chickpea'],[/\bgarbanzos\b/gi,'chickpeas'],
 [/\ban (?=eggplant)/gi,'an '],[/\beggplants\b/gi,'aubergines'],[/\beggplant\b/gi,'aubergine'],
 [/\ban arugula\b/gi,'a rocket'],[/\b(?:baby )?arugula\b/gi,m=>/^baby/i.test(m)?'baby rocket':'rocket'],
 [/\b(?:scallions|green onions)\b/gi,'spring onions'],[/\b(?:scallion|green onion)\b/gi,'spring onion'],
 [/\bzucchini squash(?:es)?\b/gi,m=>/es$/i.test(m)?'courgettes':'courgette'],[/\bzucchinis\b/gi,'courgettes'],[/\bzucchini\b/gi,'courgette'],
 [/\bcilantro\b/gi,'coriander'],
 [new RegExp(String.raw`\b${mince}\b`,'gi'),(m,meat)=>meat.toLowerCase()+' mince'],[/\bground chuck\b/gi,'beef mince'],
 [/\bheavy (?:whipping )?cream\b/gi,'double cream'],[/\ball[- ]purpose flour\b/gi,'plain flour'],[/\bself[- ]rising flour\b/gi,'self-raising flour'],[/\bwhole[- ]wheat flour\b/gi,'wholemeal flour'],
 [/\b(?:powdered|confectioners?['’]?s?['’]?) sugar\b/gi,'icing sugar'],[/\bsuperfine sugar\b/gi,'caster sugar'],
 [/\bcorn ?starch\b/gi,'cornflour'],[/\bbaking soda\b/gi,'bicarbonate of soda'],
 [/\bfava beans\b/gi,'broad beans'],[/\blima beans\b/gi,'butter beans'],[/\bnavy beans\b/gi,'haricot beans'],[/\bsnow peas\b/gi,'mangetout'],
 [/\bbeets?\b/gi,'beetroot'],[/\brutabagas\b/gi,'swedes'],[/\brutabaga\b/gi,'swede'],[/\bskim milk\b/gi,'skimmed milk'],
];
const american=/garbanzo|eggplant|arugula|scallion|green onion|zucchini|cilantro|ground |heavy (?:whipping )?cream|all[- ]purpose|self[- ]rising|whole[- ]wheat flour|powdered sugar|confectioner|superfine|corn ?starch|baking soda|fava|lima bean|navy bean|snow pea|beet|rutabaga|skim milk|shrimp/i;
function matchCase(from,to,title){
 if(from===from.toUpperCase()&&/[A-Z]{2}/.test(from))return to.toUpperCase();
 if(!/^[A-Z]/.test(from))return to;
 return title?to.replace(/(^|[\s-])(?!of\b)([a-z])/g,(all,gap,letter)=>gap+letter.toUpperCase()):to[0].toUpperCase()+to.slice(1);
}
export function british(value,{title=false}={}){
 let s=tidy(value);if(!american.test(s))return s;
 // "chickpeas (garbanzo beans)" already says it both ways.
 s=s.replace(/\b(chickpeas|spring onions|aubergines?|courgettes?|rocket|coriander|prawns|cornflour|icing sugar|caster sugar|beetroot|swede)\s*(?:\((?:also (?:called|known as) |or )?(?:garbanzo beans|garbanzos|scallions|green onions|eggplants?|zucchini|arugula|cilantro|shrimp|corn ?starch|powdered sugar|superfine sugar|beets?|rutabaga)\))/gi,'$1');
 for(const [pattern,to]of swaps)s=s.replace(pattern,(match,...rest)=>matchCase(match,typeof to==='function'?to(match,...rest):to,title));
 s=s.replace(/\b(spring onions?)\s*\(\1\)/gi,'$1');
 // Dried shrimp and shrimp paste are sold under those names here too.
 return s.replace(/\b(dried |an? |one |each |per |1 )?(shrimps?)\b(?!\s+(?:paste|powder)\b)/gi,(all,before,word,at)=>{
  if(/^dried/i.test(before??''))return all;
  const next=s.slice(at+all.length),describes=/^\s+[\p{L}]/u.test(next)&&!new RegExp('^\\s+(?:'+after+')\\b','i').test(next)||/^-\S/.test(next);
  const one=before&&!/^(?:1)/.test(before)||/^1/.test(before??'')&&/^\s*(?:$|,)/.test(next);
  return (before??'')+matchCase(word,/s$/i.test(word)||!describes&&!one?'prawns':'prawn',title);
 });
}
export function britishIngredient(line){
 let s=british(line);
 if(/cilantro/i.test(line))s=s.replace(/\b(fresh )?coriander\b(?! seeds?)/gi,(all,fresh)=>fresh||/\bground coriander\b/i.test(s)?all:'fresh '+all.toLowerCase());
 // "2 medium zucchini" is more than one, but "2 cups grated zucchini" is an amount of it.
 if(/^(?:[2-9]|\d{2,}|1 ?[½¼¾]|1 1\/)/.test(s)&&/zucchini/i.test(line)&&/^[\d\s\/½¼¾.–-]+(?:(?:small|medium|large|medium-size|baby)\s+|\([^)]*\)\s*)*courgette\b/i.test(s))s=s.replace(/courgette\b/i,'courgettes');
 return s;
}
export const britishRecipe=recipe=>({...recipe,name:british(recipe.name,{title:true}).replace(/\s+/g,' ').trim(),ingredients:(recipe.ingredients??[]).map(britishIngredient),instructions:british(recipe.instructions)});
