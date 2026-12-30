process.chdir(require('path').join(__dirname,'..'));
const fs=require('fs'),vm=require('vm');
const ctx={window:{},Date,Number,Math};vm.createContext(ctx);
for(const f of ['app/data/map_kr.js','app/data/supply_assessments.js','app/supply-environment.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const S=ctx.window.SUZIPSupply,mp=ctx.window.WLC_MAP,regions=new Map([...mp.sido,...mp.sig].map(g=>[g.code,g]));
const read=f=>JSON.parse(fs.readFileSync(f));
const cat=read('app/data/properties/catalog.json'),apt=read('app/data/apartments.json'),maint=read('app/data/maintenance.json');
const rankData={},top={},counts={};
function index(kind,rows,input){
 const ranked=[],buckets=[[],[],[],[],[],[]];let graded=0;for(const r of rows){const m=S.assess(input(r));const entry={id:r.id,name:r.name,address:r.road&&kind==='apartment'?r.road:r.address||[r.sido,r.sigg].filter(Boolean).join(' '),count:m.count,grade:m.grade,estimate:m.estimateText,age:m.a};if(m.grade)graded++;buckets[m.count].push(r.id);ranked.push(entry);}
 ranked.sort((a,b)=>Number(!!b.grade)-Number(!!a.grade)||b.count-a.count);
 rankData[kind]=buckets;top[kind]=ranked.slice(0,10);counts[kind]={graded,total:rows.length,byCoverage:buckets.map(a=>a.length)};
}
index('apartment',apt.items,r=>({id:r.id,apartment:true,district:r.sigg,region:r.sido+' '+r.sigg,approval:r.approval,households:r.hh,records:maint.by[r.id]?.c||maint.cats.map(()=>0),categories:maint.cats}));
for(const [kind,c] of Object.entries(cat)){const rows=c.files.flatMap(f=>read('app/'+f));index(kind,rows,r=>{const g=regions.get(r.regionCode);return S.propertyInput(r,kind,g?[g.sidoName,g.name].filter(Boolean).join(' '):'')});}
for(const [kind,buckets] of Object.entries(rankData))fs.writeFileSync('app/data/properties/priority-'+kind+'.json',JSON.stringify(buckets));
fs.writeFileSync('app/data/supply-priority.js','window.SUZIP_PRIORITY='+JSON.stringify({top,counts})+';\n');
console.log(JSON.stringify({top,counts},null,2));
