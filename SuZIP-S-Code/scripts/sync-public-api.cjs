/* Local-only public API enrichment. No credentials or raw response dumps leave this process. */
const fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),D=path.join(ROOT,'dist/client/data'),OUT=path.join(D,'api-enrichment.js');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function dotenv(){
 const f=path.join(ROOT,'.env');if(!fs.existsSync(f))return;
 for(const line of fs.readFileSync(f,'utf8').split(/\r?\n/)){
  const m=line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);if(m&&process.env[m[1]]===undefined)process.env[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2');
 }
}
function key(name){const k=(process.env[name]||process.env.DATA_GO_KR_API_KEY||'').trim();if(!k)return '';try{return /%[0-9A-Fa-f]{2}/.test(k)?decodeURIComponent(k):k}catch{return k}}
const endpoints={apt:'https://apis.data.go.kr/1613000/AptBasisInfoServiceV6/getAphusDtlInfoV6',building:'https://apis.data.go.kr/1613000/BldRgstHubService/getBrTitleInfo',pressure:'https://apis.data.go.kr/B500001/rwis/waterPressure_1/list_1'};
const source={apt:'https://www.data.go.kr/data/15058453/openapi.do',building:'https://www.data.go.kr/data/15134735/openapi.do',pressure:'https://www.data.go.kr/data/15058037/openapi.do'};
function rows(body){let v=body?.items?.item??body?.item??body?.items??body;if(!v||typeof v!=='object')return [];return Array.isArray(v)?v:[v]}
function decode(raw){
 let j;try{j=JSON.parse(raw)}catch{const m=raw.match(/<returnReasonCode>(\d+)<\/returnReasonCode>/);throw Error('응답 형식 또는 인증 오류'+(m?' (코드 '+m[1]+')':''))}
 const r=j.response||j, h=r.header||r.cmmMsgHeader||j.OpenAPI_ServiceResponse?.cmmMsgHeader;
 const c=h?.resultCode??h?.returnReasonCode;
 if(c!=null&&!['00','0','0000','000'].includes(String(c)))throw Error('기관 응답 코드 '+(/^[0-9]+$/.test(String(c))?c:'오류'));
 if(!r.body)throw Error('기관 응답 body 미확보');
 return {rows:rows(r.body),total:Number(r.body.totalCount)||null};
}
async function api(type,params,secret){
 const u=new URL(endpoints[type]);u.searchParams.set('serviceKey',secret);
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
 let r;try{r=await fetch(u,{signal:AbortSignal.timeout(25000),redirect:'error'})}catch{throw Error('네트워크/시간초과')}
 if(!r.ok)throw Error('HTTP '+r.status);
 return decode(await r.text());
}
const clean=s=>String(s??'').trim(), norm=s=>clean(s).replace(/\s+/g,'');
const date=s=>{const m=clean(s).match(/^(\d{4})[-.]?(\d{2})[-.]?(\d{2})$/);if(!m)return null;const v=m[1]+'-'+m[2]+'-'+m[3];return !isNaN(Date.parse(v))&&v<=new Date().toISOString().slice(0,10)&&new Date(v).toISOString().slice(0,10)===v?v:null};
function detailedApt(row,id){
 if(clean(row.kaptCode)!==id)return null;
 const water=clean(row.codeWsupply??row.codeWsupplyNm??row.kaptWsupply??row.wsupply??row.waterSupplyType);
 if(!water||water.length>100||!/[가-힣]/.test(water))return null;
 return {waterSupply:water,source:source.apt,fetchedAt:new Date().toISOString()};
}
function lotParams(row,tree){
 const sid=clean(row.regionCode),sgg=tree.sido.flatMap(s=>s.sgg).find(s=>String(s.full)===sid);
 if(!sgg)return null;
 const address=clean(row.lot||row.address).replace(/\s*\([^)]*\).*$/,'');
 // Exact legal dong name, exact parcel without ranges/multiple plots.
 if(/외\s*\d|\d\s*~\s*\d|,/.test(address))return null;
 const match=address.match(/(?:^|\s)([가-힣0-9]+(?:동|읍|면|리|가))\s+(산\s*)?(\d{1,4})(?:-(\d{1,4}))?\s*$/);
 if(!match)return null;
 const hits=sgg.emd.filter(x=>x.name===match[1]);if(hits.length!==1)return null;
 const dong=hits[0];if(String(dong.full).length!==8)return null;
 return {sigunguCd:sid,bjdongCd:String(dong.code).padStart(3,'0')+'00',platGbCd:match[2]?'1':'0',bun:match[3].padStart(4,'0'),ji:(match[4]||'0').padStart(4,'0')};
}
function matchBuilding(records,params,row,total){
 if(total!=null&&total>records.length)return null;
 const candidates=records.filter(a=>['sigunguCd','bjdongCd','platGbCd','bun','ji'].every(k=>clean(a[k])&&String(a[k]).padStart(params[k].length,'0')===params[k]));
 // Avoid selecting one of many buildings from a multi-building parcel; exact name only if unique.
 let matched=candidates;
 if(matched.length!==1)matched=matched.filter(a=>norm(a.bldNm)&&norm(a.bldNm)===norm(row.name));
 if(matched.length!==1)return null;
 const r=matched[0],approval=date(r.useAprDay);if(!approval)return null;
 const f=Number(r.grndFlrCnt),floors=Number.isInteger(f)&&f>0?f:null;
 return {approval,floors,source:source.building,match:'법정동·지번 및 단일 건물/명칭 확인',fetchedAt:new Date().toISOString()};
}
function pressureRow(r){
 const facility=clean(r.fcltyNm??r.fcltyName),point=clean(r.tagDesc??r.tagNm??r.tagDc??r.expln),code=clean(r.fcltyMngNo);
 const raw=r.pressure??r.pressureValue??r.prsr??r.dataVal??r.val;
 const unit=clean(r.unit??r.unitNm??r.dataUnit),time=clean(r.occrDt??r.occrrDt??r.occurDt??r.dataDt??r.obsrvDt??r.survDt??r.obsDt);
 // Require explicit unit, timestamp, and facility; no guessed data or pressure field.
 if(!facility||!code||!time||raw==null||raw===''||!/^(-?\d+(?:\.\d+)?)$/.test(clean(raw)))return null;
 const value=Number(raw);if(!Number.isFinite(value)||value<0)return null;
 if(!/^(kg\/?(?:f\/)?(?:cm2|cm²|㎠)|kgf\/?㎠|kPa|MPa|bar)$/i.test(unit))return null;
 return {facility,code,point,time,value,unit,scope:'facility',source:source.pressure};
}
function load(){try{const x=fs.readFileSync(OUT,'utf8').match(/^window\.SUZIP_API_ENRICHMENT=(.*);\s*$/s);return JSON.parse(x[1])}catch{return {byId:{},pressure:[],meta:{}}}}
function save(data){data.meta.updatedAt=new Date().toISOString();fs.writeFileSync(OUT+'.tmp','window.SUZIP_API_ENRICHMENT='+JSON.stringify(data)+';\n');fs.renameSync(OUT+'.tmp',OUT)}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const max=(v,d,c)=>Math.max(0,Math.min(c,Number.isInteger(Number(v))&&v!==undefined&&v!==''?Number(v):d));
async function main(){
 dotenv();const keys={apt:key('KAPT_API_KEY'),building:key('BUILDING_API_KEY'),pressure:key('KWATER_API_KEY')};
 if(!Object.values(keys).some(Boolean)){console.error('.env 파일의 DATA_GO_KR_API_KEY 또는 서비스별 키를 설정하세요.');process.exitCode=1;return}
 const data=load(),apt=read(path.join(D,'apartments.json')).items,cat=read(path.join(D,'properties/catalog.json')),tree=read(path.join(__dirname,'bjd-tree.json'));
 let success=0,fail=0,called=0;const report={apt:0,building:0,pressure:0};
 async function task(type,fn){try{called++;const v=await fn();if(v){success++;report[type]++;}if(called%20===0){save(data);console.log('호출 '+called+' · 확인 '+success+' · 오류 '+fail)}return true}catch(e){fail++;console.error(type+' '+e.message);return !/HTTP (401|403|429)|코드 (20|22|23|30|31)|네트워크/.test(e.message)}finally{await delay(320)}}
 if(keys.apt){
  const pending=apt.filter(a=>!data.byId[a.id]?.waterSupply).slice(0,max(process.env.API_APT_LIMIT,100,4500));
  for(const a of pending){if(!await task('apt',async()=>{const r=await api('apt',{kaptCode:a.id},keys.apt);const v=r.rows.map(x=>detailedApt(x,a.id)).find(Boolean);if(v)data.byId[a.id]={...data.byId[a.id],...v};return v}))break;}
 }
 if(keys.building){
  let remain=max(process.env.API_BUILDING_LIMIT,510,9000);
  outer:for(const kind of ['room','officetel','commercial'])for(const file of cat[kind].files){
   for(const row of read(path.join(ROOT,'dist/client',file))){
    if(remain<=0)break outer;if(data.byId[row.id]?.approval||row.approval)continue;
    const p=lotParams(row,tree);if(!p)continue;remain--;
    if(!await task('building',async()=>{const r=await api('building',{...p,_type:'json',numOfRows:100,pageNo:1},keys.building);const v=matchBuilding(r.rows,p,row,r.total);if(v)data.byId[row.id]={...data.byId[row.id],...v};return v}))break outer;
   }
  }
 }
 if(keys.pressure)await task('pressure',async()=>{
  const today=new Date(Date.now()-86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}).replace(/-/g,'');
  const r=await api('pressure',{stDt:today,stTm:'00',edDt:today,edTm:'24',numOfRows:100,pageNo:1,_type:'json'},keys.pressure);
  const v=r.rows.map(pressureRow).filter(Boolean);if(v.length)data.pressure=v;
  if(!v.length&&r.rows.length)console.log('시설 압력 응답의 필드명이 확인되지 않아 자료를 게시하지 않았습니다. 확인 필드명:',Object.keys(r.rows[0]).join(', '));
  return v.length;
 });
 save(data);console.log('완료: '+JSON.stringify({called,success,fail,report,totalBuildings:Object.keys(data.byId).length,facilitySamples:data.pressure.length}));
 if(!success)process.exitCode=2;
}
if(require.main===module)main().catch(()=>{console.error('수집 중 예외가 발생했습니다. 인증키는 출력하지 않습니다.');process.exitCode=1});
module.exports={decode,rows,lotParams,matchBuilding,detailedApt,pressureRow,date};
