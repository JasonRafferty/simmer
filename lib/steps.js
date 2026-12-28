// Presentation only: keep every instruction, including temperatures and timings.
export function instructionSteps(text){
  return String(text??'').replace(/\r\n/g,'\n').split(/\n+/)
    .map(s=>s.replace(/^(?:step\s*\d+\s*[:.)]?\s*|\d+[.) :]\s*)/i,'').trim()).filter(Boolean)
    .flatMap(s=>s.length>260?s.split(/(?<=[.!?])\s+(?=[A-Z])/).map(t=>t.trim()).filter(Boolean):[s])
    .map(addTemperatures);
}

// Adds °C to Fahrenheit temperatures, and a gas mark to oven temperatures, beside the recipe's own wording.
const degree=String.raw`(?:\s*(?:[°º˚]|[Dd]egrees?\b|deg\b\.?))+`,unit=String.raw`\s*(?:[Ff]ahrenheit|[Cc]elsius|[Cc]entigrade|[FCfc](?![A-Za-z]))`;
const temperature=new RegExp(String.raw`(?<!\d[.,\/]?)(\d{2,3})(?:(?:${degree})?(?:${unit})?\s*(?:[-–—]|to\b)\s*(\d{2,3}))?(?:${degree}(${unit})?|\s?([FC])(?![A-Za-z]))(\s*fan\b)?`,'g');
const joined=/^[\s(\/,;|]*(?:(?:or|about|approx\.?|approximately)\b)?[\s(\/,]*$/;
const ovenWords=/\b(?:oven|bak(?:e|es|ed|ing)|roast(?:s|ing)?|pre-?heat(?:ed)?|broil(?:er)?)\b/gi,otherWords=/\b(?:oil|fry|fryer|frying|deep-fry|thermometer|registers?|internal|candy|syrup|caramel|sugar|grill|barbecue|smoker|smoke|water|milk|poach|sous|reach(?:es|ed)?|temperature of|cent(?:er|re))\b/gi;
const lastIndex=(text,pattern)=>{let at=-1;for(const m of text.matchAll(pattern))at=m.index;return at;};
const toC=f=>(f-32)*5/9;
const gasMarks=[[110,'¼'],[130,'½'],[140,'1'],[150,'2'],[165,'3'],[180,'4'],[190,'5'],[200,'6'],[220,'7'],[230,'8'],[240,'9']];
const gasMark=c=>gasMarks.reduce((best,mark)=>Math.abs(mark[0]-c)<Math.abs(best[0]-c)?mark:best)[1];
const span=(values,format)=>[...new Set(values.map(format))].join('–');
export function addTemperatures(step){
  const text=String(step),found=[];
  for(const m of text.matchAll(temperature)){
    const values=[Number(m[1]),...(m[2]?[Number(m[2])]:[])],before=text.slice(0,m.index),named=(m[3]??m[4]??'').trim()[0]?.toUpperCase();
    // Without a letter, only plain oven or cooking heats count: "rotate the pan 180 degrees" is not a temperature,
    // and a bare 200–250° could be either scale, so it is left alone.
    const scale=named??(values[0]>=260&&values[0]<=550&&!/\b(?:rotat\w*|turn\w*|spin\w*|swivel\w*)\b[^.]*$/i.test(before)?'F':null);
    if(scale)found.push({values,scale,start:m.index,end:m.index+m[0].length,fan:!!m[5]});
  }
  const clusters=[];
  for(const t of found){const last=clusters.at(-1);if(last&&joined.test(text.slice(last.at(-1).end,t.start)))last.push(t);else clusters.push([t]);}
  let result='',from=0;
  for(const cluster of clusters){
    const start=cluster[0].start,end=cluster.at(-1).end,before=text.slice(0,start),after=text.slice(end);
    const main=cluster.find(t=>t.scale==='C'&&!t.fan)??cluster.find(t=>!t.fan)??cluster[0],celsius=main.values.map(v=>(main.scale==='F'?toC(v):v)+(main.fan?20:0));
    const isOven=/^[^.;]{0,12}\boven\b/i.test(after)||(()=>{const oven=lastIndex(before,ovenWords),other=lastIndex(before,otherWords);return oven>other||oven===-1&&other===-1&&(/^[^.;]*\b(?:oven|bak(?:e|ing)|roast)/i.test(after)||/\b(?:cook|heat|reduce|increase|raise|lower|return)\b[^.;]{0,30}$/i.test(before)&&!/\bheat (?:it )?to\s*$/i.test(before));})();
    const oven=isOven&&celsius[0]>=107&&celsius.at(-1)<=290,extra=[];
    if(!cluster.some(t=>t.scale==='C'))extra.push(span(main.values.map(toC),c=>oven?Math.round(c/10)*10:Math.round(c))+'°C');
    if(oven&&!/gas\s*(?:mark)?\s*[\d½¼]/i.test(before.slice(-25)+'|'+after.slice(0,25)))extra.push('gas mark '+span(celsius,gasMark));
    if(!extra.length)continue;
    const nested=(text.slice(0,end).match(/\(/g)??[]).length>(text.slice(0,end).match(/\)/g)??[]).length;
    result+=text.slice(from,end)+(nested?', '+extra.join(', '):' ('+extra.join(', ')+')');from=end;
  }
  return result+text.slice(from);
}
