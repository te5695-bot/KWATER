const valid=k=>typeof k==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(k);
const PRESSURE='https://apis.data.go.kr/B500001/rwis/waterPressure_1';
const SOURCE='https://www.data.go.kr/data/15058037/openapi.do';
const goodCodes=new Set(['00','0','000','0000']);
const clean=v=>String(v??'').trim();
const pick=(row,keys)=>keys.map(k=>row[k]).find(v=>v!==null&&v!==undefined&&clean(v)!=='');
const safeCode=v=>/^\d{1,4}$/.test(clean(v))?clean(v):'unknown';
const asRows=v=>v&&typeof v==='object'?(Array.isArray(v)?v:[v]):[];
const fieldNames=rows=>[...new Set(rows.slice(0,3).flatMap(r=>Object.keys(r)))].filter(k=>/^[a-zA-Z0-9_]{1,40}$/.test(k)).slice(0,40);
function decode(raw){
 try{
  const j=JSON.parse(raw),r=j.response||j.OpenAPI_ServiceResponse||j;
  const header=r.header||r.cmmMsgHeader||j.cmmMsgHeader||{},code=header.resultCode??header.returnReasonCode;
  if(code!=null&&!goodCodes.has(clean(code)))return {ok:false,code:safeCode(code),rows:[]};
  if(!r.body)return {ok:false,code:'missing_body',rows:[]};
  return {ok:true,code:code==null?'ok':safeCode(code),rows:asRows(r.body.items?.item??r.body.item??r.body.items??(r.body.kaptCode?r.body:null)),total:r.body.totalCount==null?null:Number(r.body.totalCount)};
 }catch{
  let code=raw.match(/<(?:resultCode|returnReasonCode)>\s*([0-9]+)\s*<\//)?.[1];
  if(code&&!goodCodes.has(code))return {ok:false,code:safeCode(code),rows:[]};
  // XML-only response: extract simple tags within each item, never return raw XML.
  if(!code||!/<body[ >]/.test(raw))return {ok:false,code:'unrecognized_response',rows:[]};
  const rows=[...raw.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m=>Object.fromEntries([...m[1].matchAll(/<([a-zA-Z0-9_]+)>([^<>]*)<\/\1>/g)].map(x=>[x[1],x[2].trim()])));
  return {ok:true,code:safeCode(code),rows,total:raw.match(/<totalCount>(\d+)<\/totalCount>/)?Number(raw.match(/<totalCount>(\d+)<\/totalCount>/)[1]):null};
 }
}
function publicText(v){return clean(v).slice(0,150)}
function normalize(r,facilityFallback){
 const code=publicText(pick(r,['fcltyMngNo','fcltyCd','fcltyCode','facCode']));
 const facility=publicText(pick(r,['fcltyNm','fcltyName','facilityName','facNm','fcltNm'])||(code&&code===facilityFallback?.code?facilityFallback.name:''));
 const point=publicText(pick(r,['tagDesc','tagNm','tagDc','expln','tagSn','tagSN','tagsn','dataItemDesc','dataItemTagsn']));
 const observed=pick(r,['pressure','pressureValue','prsr','dataVal','data','val','dataValue','value']);
 const unit=publicText(pick(r,['unit','unitNm','dataUnit','dataUnitNm','itemUnit']));
 const time=publicText(pick(r,['occrDt','occrrDt','occrrncDt','occurDt','dataDt','obsrvDt','survDt','obsDt','dateTime','dataDate','date','occrDate']));
 // The API description explicitly reports pressure in kg/㎠. Only use this default for a field explicitly named pressure.
 const officialUnit=unit.replace(/㎏/g,'kg').replace(/㎠/g,'cm²').replace(/cm\^2/gi,'cm²')||((r.pressure!==undefined||r.pressureValue!==undefined||r.prsr!==undefined)?'kg/㎠':'');
 if(!facility||!code||!time||!/^(-?\d+(?:\.\d+)?)$/.test(clean(observed))||!(/^(?:kgf?\s*\/?\s*(?:cm2|cm²|㎠)|kPa|MPa|bar)$/i.test(officialUnit)))return null;
 const value=Number(observed);if(!Number.isFinite(value)||value<0)return null;
 const tag=publicText(pick(r,['dataItemTagsn','tagSN','tagSn','tagsn']));
 const div=publicText(r.dataItemDiv);if(div&&div!=='M')return null;
 return {facility,code,tag,point,time,value,unit:officialUnit,scope:'facility'};
}
// Summaries compare only observations from the same facility AND sensor tag, in the same unit.
function summarizePressure(rows){
 const groups=new Map();
 for(const r of rows){
  if(!r.code||!r.tag)continue;
  const key=JSON.stringify([r.code,r.tag,r.unit]);
  if(!groups.has(key))groups.set(key,{facility:r.facility,point:r.point,unit:r.unit,values:new Map(),conflicts:new Set()});
  const g=groups.get(key);
  if(g.values.has(r.time)&&g.values.get(r.time)!==r.value)g.conflicts.add(r.time);
  g.values.set(r.time,r.value);
 }
 return [...groups.values()].map(g=>{
  const v=[...g.values].filter(([t])=>!g.conflicts.has(t));
  if(v.length<2)return null;
  const nums=v.map(x=>x[1]),min=Math.min(...nums),max=Math.max(...nums);
  return {facility:g.facility,point:g.point,unit:g.unit,samples:v.length,min,max,range:Number((max-min).toPrecision(10))};
 }).filter(Boolean).slice(0,12);
}
let cache=null,pending=null;
async function requestAPI(path,params,key){
 let url=new URL(PRESSURE+path);
 url.searchParams.set('serviceKey',key);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
 try{
  const res=await fetch(url,{signal:AbortSignal.timeout(15000),redirect:'error',headers:{accept:'application/json, application/xml'}});
  if(!res.ok)return {ok:false,code:'http_'+res.status,rows:[]};
  return decode(await res.text());
 }catch{return {ok:false,code:'network_or_timeout',rows:[]}}
}
function dateKorean(){return new Date(Date.now()-86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}).replace(/-/g,'')}
async function collect(key){
 const date=dateKorean(),base={stDt:date,stTm:'10',edDt:date,edTm:'11',numOfRows:100,pageNo:1,_type:'json'};
 const list=await requestAPI('/fcltylist/codelist_1',{fcltyDivCode:3,numOfRows:10,pageNo:1,_type:'json'},key);
 const facility=list.rows.map(r=>({code:publicText(pick(r,['fcltyMngNo','fcltyCd','fcltyCode','facCode','code'])),name:publicText(pick(r,['fcltyNm','fcltyName','facilityName','facNm','fcltNm','fcltyMngNm','name']))})).find(v=>v.code&&v.name&&/^[a-zA-Z0-9_-]{1,30}$/.test(v.code));
 let fallback=facility||null,result=await requestAPI('/list_1',facility?{...base,fcltyMngNo:facility.code}:base,key);
 if(!result.ok&&facility&&result.code==='10'){
  const retry=await requestAPI('/list_1',base,key);
  if(retry.ok){result=retry;fallback=null;}
 }
 const validRows=result.rows.map(r=>normalize(r,fallback)).filter(Boolean),pressure=validRows.slice(0,30);
 return {status:pressure.length?'verified_samples':result.ok?'no_valid_samples':'upstream_error',facilityStatus:list.ok?'verified':list.code,pressureStatus:result.ok?'verified':result.code,facilityCount:list.rows.length,facilityFields:fieldNames(list.rows),sampleQueryScoped:!!fallback,rawCount:result.rows.length,pressure,validCount:validRows.length,summaries:summarizePressure(validRows),fields:fieldNames(result.rows),date,checkedAt:new Date().toISOString(),source:SOURCE,scope:'facility'};
}
async function servePressure(env){
 const key=clean(env.KWATER_API_KEY||env.DATA_GO_KR_API_KEY);
 if(!key)return {status:'not_configured',pressure:[],source:SOURCE};
 if(cache&&Date.now()-cache.at<(cache.value.status==='upstream_error'?30000:600000))return cache.value;
 if(!pending)pending=collect(key).then(value=>{cache={at:Date.now(),value};return value}).finally(()=>pending=null);
 return pending;
}
// Verified per-building public data. Credentials stay in the Worker.
const evidenceSources={apt:'https://www.data.go.kr/data/15058453/openapi.do',building:'https://www.data.go.kr/data/15134735/openapi.do'};
const evEndpoints={apt:'https://apis.data.go.kr/1613000/AptBasisInfoServiceV6/getAphusDtlInfoV6',building:'https://apis.data.go.kr/1613000/BldRgstHubService/getBrTitleInfo'};
function approvalDate(value){
 const m=clean(value).match(/^(\d{4})-?(\d{2})-?(\d{2})$/);if(!m)return null;
 const d=m.slice(1).join('-'),t=new Date(d);return !isNaN(+t)&&t.toISOString().slice(0,10)===d&&t<=new Date()?d:null;
}
function evidenceMatch(kind,rows,params,total,name){
 if(kind==='apt'){
  const hit=rows.filter(r=>clean(r.kaptCode)===params.kaptCode);
  if(hit.length!==1)return null;
  const water=publicText(pick(hit[0],['codeWsupply','codeWsupplyNm','kaptWsupply','wsupply','waterSupplyType']));
  return water&&/[가-힣]/.test(water)?{waterSupply:water}:null;
 }
 if(!Number.isInteger(total)||total>rows.length)return null;
 const same=rows.filter(r=>['sigunguCd','bjdongCd','platGbCd','bun','ji'].every(k=>clean(r[k])&&clean(r[k]).padStart(params[k].length,'0')===params[k]));
 const norm=v=>clean(v).replace(/\s+/g,'');
 const hits=same.length===1?same:same.filter(r=>norm(r.bldNm)&&norm(r.bldNm)===norm(name));
 if(hits.length!==1)return null;
 const r=hits[0],approval=approvalDate(r.useAprDay),f=Number(r.grndFlrCnt);
 const floors=Number.isInteger(f)&&f>0&&f<=300?f:null;
 const use=publicText(r.mainPurpsCdNm),height=Number(r.heit);
 return approval||floors||use?{approval,floors,buildingUse:use,heightM:Number.isFinite(height)&&height>0?height:null}:null;
}
const evCache=new Map(),evPending=new Map();
async function propertyEvidence(env,u){
 const kind=u.searchParams.get('kind')==='apt'?'apt':u.searchParams.get('kind')==='building'?'building':null;
 if(!kind)return {status:'invalid_request'};
 const params={};const name=publicText(u.searchParams.get('name'));
 if(kind==='apt'){
  params.kaptCode=clean(u.searchParams.get('id'));
  if(!/^A\d{8}$/.test(params.kaptCode))return {status:'invalid_request'};
 }else{
  for(const [k,pattern] of Object.entries({sigunguCd:/^\d{5}$/,bjdongCd:/^\d{5}$/,platGbCd:/^[01]$/,bun:/^\d{4}$/,ji:/^\d{4}$/})){
   params[k]=clean(u.searchParams.get(k));if(!pattern.test(params[k]))return {status:'invalid_request'};
  }
 }
 const key=clean((kind==='apt'?env.KAPT_API_KEY:env.BUILDING_API_KEY)||env.DATA_GO_KR_API_KEY);
 if(!key)return {status:'not_configured'};
 const ck=JSON.stringify([kind,params,name]),cached=evCache.get(ck);
 if(cached&&Date.now()-cached.at<(cached.value.status==='verified'?3600000:60000))return cached.value;
 if(evPending.has(ck))return evPending.get(ck);
 if(evPending.size>=4)return {status:'busy'};
 const work=(async()=>{
  let value;
  const url=new URL(evEndpoints[kind]);url.searchParams.set('serviceKey',key);
  for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  if(kind==='building'){url.searchParams.set('_type','json');url.searchParams.set('numOfRows','100');url.searchParams.set('pageNo','1')}
  try{
   const res=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error',headers:{accept:'application/json,application/xml'}});
   if(!res.ok)value={status:'upstream_error',code:'http_'+res.status};
   else{
    const raw=await res.text(),r=decode(raw);
    if(!r.ok)value={status:'upstream_error',code:r.code};
    else{
     const data=evidenceMatch(kind,r.rows,params,r.total,name);
     value=data?{status:'verified',data:{...data,source:evidenceSources[kind],fetchedAt:new Date().toISOString(),match:kind==='apt'?'단지코드 일치':'법정동·지번 및 단일 건물/명칭 일치'}}:{status:'no_exact_match'};
    }
   }
  }catch{value={status:'upstream_error',code:'network_or_timeout'}}
  if(evCache.size>=500)evCache.delete(evCache.keys().next().value);
  evCache.set(ck,{at:Date.now(),value});return value;
 })().finally(()=>evPending.delete(ck));evPending.set(ck,work);return work;
}

const energyCache=new Map(),energyPending=new Map();
async function aptWaterUsage(env,url){
 const id=clean(url.searchParams.get('id')),month=clean(url.searchParams.get('month'));
 if(!/^A\d{8}$/.test(id)||!/^20\d{2}(0[1-9]|1[0-2])$/.test(month))return {status:'invalid_request'};
 const key=clean(env.KAPT_ENERGY_API_KEY);if(!key)return {status:'not_configured'};
 const ck=id+':'+month,old=energyCache.get(ck);if(old&&Date.now()-old.at<(old.value.status==='verified'?3600000:60000))return old.value;
 if(energyPending.has(ck))return energyPending.get(ck);if(energyPending.size>=4)return {status:'busy'};
 const task=(async()=>{let value;try{
 const u=new URL('https://apis.data.go.kr/1613000/ApHusEnergyUseInfoOfferServiceV2/getHsmpApHusUsgQtyInfoSearchV2');u.searchParams.set('serviceKey',key);u.searchParams.set('kaptCode',id);u.searchParams.set('reqDate',month);
 const r=await fetch(u,{signal:AbortSignal.timeout(12000),redirect:'error',headers:{accept:'application/json,application/xml'}});
 if(!r.ok)value={status:'upstream_error',code:'http_'+r.status};else{const d=decode(await r.text());if(!d.ok)value={status:'upstream_error',code:d.code};else{
 const row=d.rows.find(x=>clean(x.kaptCode)===id),qty=clean(row?.hwaterCool),hot=clean(row?.hwaterHot);
 value=row&&/^\d+(?:\.\d+)?$/.test(qty)?{status:'verified',id,month,waterM3:Number(qty),hotWaterTon:/^\d+(?:\.\d+)?$/.test(hot)?Number(hot):null,source:'https://www.data.go.kr/data/15012964/openapi.do'}:{status:'no_data',fields:fieldNames(d.rows)};
 }} }catch{value={status:'upstream_error',code:'network_or_timeout'}}
 if(energyCache.size>=500)energyCache.delete(energyCache.keys().next().value);energyCache.set(ck,{at:Date.now(),value});return value;
 })().finally(()=>energyPending.delete(ck));energyPending.set(ck,task);return task;
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname==='/api/apt-water-usage'&&request.method==='GET')return Response.json(await aptWaterUsage(env,url),{headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 if(url.pathname==='/api/property-evidence'&&request.method==='GET')return Response.json(await propertyEvidence(env,url),{headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 if(url.pathname==='/api/kwater-pressure'&&request.method==='GET'){
  const value=await servePressure(env);
  return Response.json(value,{headers:{'Cache-Control':value.status==='upstream_error'?'private, no-store':'private, max-age=300','X-Content-Type-Options':'nosniff'}});
 }
 if(url.pathname==='/vworld-config.js'){
  const k=valid(env.VWORLD_API_KEY)?env.VWORLD_API_KEY:'';
  return new Response('window.SUZIP_VWORLD_KEY='+JSON.stringify(k)+';', {headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(!env.ASSETS?.fetch)return new Response('Site asset binding unavailable',{status:503});
 const routes={'/':'/index.html','/property-map':'/property-map.html','/dashboard':'/dashboard.html'};
 if(routes[url.pathname]){url.pathname=routes[url.pathname];return env.ASSETS.fetch(new Request(url,request));}
 return env.ASSETS.fetch(request);
}};
