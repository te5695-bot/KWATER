const fs=require('fs'),vm=require('vm');
const ctx={window:{},Date,Number,Math};vm.createContext(ctx);
for(const f of ['dist/client/data/map_kr.js','dist/client/data/supply_assessments.js','dist/client/data/api-enrichment.js','dist/client/supply-environment.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const S=ctx.window.SUZIPSupply,mp=ctx.window.WLC_MAP,regions=new Map([...mp.sido,...mp.sig].map(g=>[g.code,g]));
const read=f=>JSON.parse(fs.readFileSync(f));
const cat=read('dist/client/data/properties/catalog.json'),apt=read('dist/client/data/apartments.json'),maint=read('dist/client/data/maintenance.json');
const rankData={},top={},counts={};
function index(kind,rows,input){
 const ranked=[],buckets=Array.from({length:36},()=>[]),byCoverage=[0,0,0,0,0,0],byGrade={A:0,B:0,C:0,D:0,E:0};let graded=0,estimated=0;
 for(const r of rows){const m=S.assess(input(r)),proxy=m.proxy.letter,score=S.proxyRank(proxy)*6+(proxy?(m.proxy.regionOnly?1:2):0);const entry={id:r.id,name:r.name,address:r.road&&kind==='apartment'?r.road:r.address||[r.sido,r.sigg].filter(Boolean).join(' '),count:m.count,grade:m.grade,proxy,score,estimate:m.estimateText,age:m.a};if(m.grade)graded++;if(proxy){estimated++;byGrade[proxy]++;}buckets[score].push(r.id);byCoverage[m.count]++;ranked.push(entry);}
 ranked.sort((a,b)=>Number(!!b.grade)-Number(!!a.grade)||b.score-a.score);
 rankData[kind]=buckets;top[kind]=ranked.slice(0,10);counts[kind]={graded,estimated,byGrade,total:rows.length,byCoverage};
}
index('apartment',apt.items,r=>({id:r.id,apartment:true,district:r.sigg,region:r.sido+' '+r.sigg,approval:r.approval,households:r.hh,recordDetails:maint.by[r.id]?.r||[],records:maint.by[r.id]?.c||maint.cats.map(()=>0),categories:maint.cats}));
for(const [kind,c] of Object.entries(cat)){const rows=c.files.flatMap(f=>read('dist/client/'+f));index(kind,rows,r=>{const g=regions.get(r.regionCode);return S.propertyInput(r,kind,g?[g.sidoName,g.name].filter(Boolean).join(' '):'')});}
for(const [kind,buckets] of Object.entries(rankData))fs.writeFileSync('dist/client/data/properties/priority-'+kind+'.json',JSON.stringify(buckets));
fs.writeFileSync('dist/client/data/supply-priority.js','window.SUZIP_PRIORITY='+JSON.stringify({top,counts})+';\n');
console.log(JSON.stringify({top,counts},null,2));
