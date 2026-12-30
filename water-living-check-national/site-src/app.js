import './style.css'
import './data-badges.css'
import {createIcons,Heart,Clock3,MapPin,Map as MapIcon,Search,ArrowRight,RotateCcw,Play,Pause,Maximize,Droplets,Timer,Building2,ChevronLeft,Settings2,Scan,RefreshCw} from 'lucide'
import {display} from './visual.js'
import {duration,fill,median,network} from './math.mjs'
import {store,initData,loadApartment,loadMaintenance,loadApartmentMaintenance,sidoAvg,loadQualityPlants,api} from './data.js'
import {loadState,isSynced,STATE_KEY,mergeFavorites,mergeRecent,measureSamples} from './state.mjs'
import {esc,fmt,link,btn,bdg,kv,MSG} from './ui.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],main=$('main'),dialog=$('dialog')
const ico=n=>'<i data-lucide="'+n+'"></i>',icons=()=>createIcons({icons:{Heart,Clock3,MapPin,Map:MapIcon,Search,ArrowRight,RotateCcw,Play,Pause,Maximize,Droplets,Timer,Building2,ChevronLeft,Settings2,Scan,RefreshCw}})
/* esc·fmt·link·btn·bdg·kv 는 ui.js 공통 헬퍼(공통 기반 A5) */

/* '지도에서 찾기'는 기존 대시보드(dashboard.html)의 단지 탐색 페이지만 따로 열어 준다 (?only=explore) */
const dashLink=(text,cls='blue')=>'<a class="'+cls+'" href="dashboard.html?only=explore#explore">'+text+'</a>'
/* 상태(localStorage['wlc3'])는 state.js 가 스키마 버전(v)·기본값 병합·구버전 마이그레이션을 처리한다 */
const stateStorage=(()=>{try{return localStorage}catch(e){return null}})()
let state=loadState(stateStorage),save=()=>{try{stateStorage.setItem(STATE_KEY,JSON.stringify(state))}catch(e){}}
/* 로컬 전용 기록(서버 미동기화) = id 없는 항목. 서버 동기화본은 id·server:true 가 붙는다(state.js isSynced) */
const isLocalLog=l=>!isSynced(l)
const go=p=>location.hash='/'+p
const names=['현재 집','이사 예정지','후보 단지'],menu={experience:'3D 물줄기 체험',quality:'수질 확인',compare:'우리 집과 비교'}
let route,cleanup=()=>{},q0=''
const title=(name,side='',tag='')=>'<div class="row top"><div class="row"><h1>'+name+'</h1>'+(tag||'')+'</div>'+side+'</div>'
function page(html){main.innerHTML='<section class="page">'+html+'</section>'}

/* ---------- 데이터 헬퍼 (공개데이터 연결) ---------- */
const aptOf=id=>store.idxByCode.get(id)||null
const pName=id=>{const a=aptOf(id);return a?a.name:id}
const pSub=id=>{const a=aptOf(id);return a?[a.sido,a.sigg].filter(Boolean).join(' '):samples.includes(id)?'가상 단지':id?'내가 등록한 단지':''}
const place=()=>esc(pName(state.place)||'단지를 선택해 주세요')
const latest=()=>state.logs.find(l=>l.tap==='욕실 샤워기'&&((state.place&&l.apt===state.place)||(!l.apt&&l.name===state.place)))
/* 공개 실측자료(measurements.json) — 사용자가 직접 측정한 기록(localStorage)과 구분한다. 없으면 빈 배열 */
const aptMeas=id=>store.measurements.filter(m=>m.apartment_id===id&&m.flow_lpm>0)
const searchbar=()=>'<form class="search">'+ico('map-pin')+'<input aria-label="아파트 검색" maxlength="60" placeholder="아파트 이름이나 주소를 입력해 주세요" autocomplete="off"><button aria-label="검색">'+ico('search')+'</button><div class="results"></div></form>'

function home(){main.innerHTML=`<section class="hero"><div class="copy"><h1>이사하기 전,<span class="mascot" aria-hidden="true"><img src="mascot.png" alt=""></span><br>우리 집 <span class="blue">물</span>부터 확인하세요.</h1><p>아파트 수질과 물 사용 환경을 한곳에서 확인하세요.</p>${searchbar()}<div class="row">${dashLink(ico('map')+'지도에서 찾기','primary')}</div></div><a class="tower" href="#/facility" aria-label="아파트 급수시설 3D 보기"></a></section>
<section class="services"><h2>어떤 것이 궁금하세요?</h2><div class="grid"><a class="feature" href="dashboard.html?only=explore#explore"><span class="art"></span><b>물이 잘 나올까요?</b><span class="row">3D 물줄기 체험하기 ${ico('arrow-right')}</span></a><a class="feature" href="dashboard.html?only=explore#explore"><span class="art"></span><b>지금 집보다 좋을까요?</b><span class="row">우리 집과 비교하기 ${ico('arrow-right')}</span></a></div></section>`;wireSearch()}

/* 가상 예시 단지(가상 단지로 표시) — 실제 공개데이터(전국 22,671단지)와 구분한다. */
const samples=['청주 가상단지 · 솔빛마을','청주 가상단지 · 무심천뷰','서울 가상단지 · 한강마을','세종 가상단지 · 나래마을','부산 가상단지 · 바다마을']
const norm=s=>String(s||'').replaceAll(' ','').toLowerCase()
function choose(id){if(!id)return;state.place=id;state.recent=[id,...state.recent.filter(v=>v!==id)].slice(0,15);save();pushRecent(id);if(aptOf(id))location.href='dashboard.html?only=explore&apt='+encodeURIComponent(id)+'#explore';else go('apartment/'+encodeURIComponent(id))}
function list(el,items,add='',onPick){
  el.innerHTML=items.map(id=>'<button type="button" class="item">'+esc(pName(id))+'<small>'+esc(pSub(id))+'</small></button>').join('')+(add?'<button class="item blue" type="button">‘'+esc(add)+'’ 직접 등록</button>':'')
  el.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{const id=items[i]||add;onPick?onPick(id):choose(id)})
}
function searchHits(val,limit=7){
  const nv=norm(val),ids=[],seen=new Set()
  const push=id=>{if(!seen.has(id)){seen.add(id);ids.push(id)}}
  for(const id of [...state.recent,...state.fav,...samples]) if(!nv||norm(pName(id)+' '+pSub(id)).includes(nv)) push(id)
  if(store.idx.length) for(const a of store.idx){
    if(ids.length>=limit) break
    if(!nv||norm(a.name+' '+a.sido+' '+a.sigg+' '+a.road).includes(nv)) push(a.id)
  }
  return ids.slice(0,limit)
}
function wireSearch(onPick){if(!onPick)return wireBuildingSearch();let form=$('.search'),input=form.querySelector('input'),out=$('.results')
 function show(){let val=input.value.trim()
  if(!val){ out.innerHTML=''; return }   /* 검색어가 없으면 목록을 띄우지 않는다 */
  let arr=searchHits(val);list(out,arr,arr.some(id=>pName(id)===val)?'':val,onPick)}
 input.onfocus=input.oninput=show
 /* 검색창(form)의 빈 여백을 클릭해도 입력창에 포커스가 가게 한다. 결과 목록 클릭은 제외 */
 form.onclick=e=>{if(e.target.closest('.results'))return;if(e.target!==input)input.focus()}
 form.onsubmit=e=>{e.preventDefault();if(!input.value.trim()){show();return}show();out.querySelector('button')?.click()}
 form.addEventListener('focusout',()=>setTimeout(()=>{if(!form.contains(document.activeElement))out.innerHTML=''},160))}
function search(){let map=route==='map'
 page(title(map?'지도에서 찾기':menu[route]||(route==='favorites'?'관심 단지':route==='search'?'아파트 찾기':'최근 검색'))+(map?'<form id="map" class="row"><input placeholder="지역명 또는 아파트명" required maxlength="60"><button class="primary">네이버 지도에서 검색</button></form><p class="sub">지도에서 찾은 이름이나 주소를 아래에 입력해 등록하세요.</p>':'')+searchbar()+'<p class="sub">K-apt 공개데이터'+(store.idx.length?' '+store.idx.length.toLocaleString()+'단지':'')+'에서 단지명·지역·도로명주소로 검색합니다. 동·호수는 입력하지 마세요. 가상 예시(가상 단지)와 직접 등록한 이름은 실제 단지와 구분해 표시합니다.</p><div class="grid"><div class="panel"><h2>최근 검색</h2><div id="recent"></div></div><div class="panel"><h2>관심 단지</h2><div id="fav"></div></div></div><div class="panel spaced"><h2>가상 단지 둘러보기</h2><div id="samples"></div></div>')
 wireSearch();for(let [id,items] of [['recent',state.recent],['fav',state.fav],['samples',samples]]){list($('#'+id),items);if(!items.length)$('#'+id).innerHTML='<p>아직 기록이 없어요.</p>'}
 if(map)$('#map').onsubmit=e=>{e.preventDefault();window.open('https://map.naver.com/p/search/'+encodeURIComponent($('#map input').value),'_blank','noopener')}}

const viewport=(i,label='',type='')=>'<div class="scene '+type+'" id="scene'+i+'"><canvas></canvas><span class="load">3D 준비 중</span>'+label+'</div>'
function ageText(d){if(!d)return MSG.unknown;const y=new Date(d);if(isNaN(y))return d;const n=new Date();let a=n.getFullYear()-y.getFullYear();if(n.getMonth()<y.getMonth()||(n.getMonth()===y.getMonth()&&n.getDate()<y.getDate()))a--;return d+' ('+a+'년차)'}
function apartment(){let a=aptOf(state.place),full=store.fullByCode&&store.fullByCode.get(state.place),id=state.place,fav=state.fav.includes(id),l=latest(),pm=aptMeas(id)[0],isSample=samples.includes(id)
 const measQ=l?l.q:pm?pm.flow_lpm:null,measSrc=l?'기록':pm?'실측':''
 let sido=a?a.sido:'',avg=sidoAvg(sido)
 let tag=a?bdg('official','공식 기록 확인'):isSample?bdg('simulation','가상 단지'):bdg('unknown','직접 등록')
 let info=a?`<div class="panel spaced"><h2>단지 공개정보 ${bdg('official','공식 기록 확인')}</h2><div class="scroll"><table>${[['단지명',a.name],['시·도 / 시·군·구',a.sido+' '+a.sigg],full?['읍·면·동',full.emd]:null,full?['도로명주소',full.road]:['도로명주소',a.road],full?['지번주소',full.jibun]:null,full?['사용승인일',ageText(full.approval)]:null,full?['세대수',full.hh!=null?full.hh.toLocaleString()+'세대':null]:null,full?['동 수',full.dong!=null?full.dong+'개동':null]:null,full?['난방방식',full.heat]:null,full?['복도유형',full.corr]:null,full?['관리방식',full.mgmt]:null,full?['분양형태',full.sale]:null,full?['주택유형',full.cat]:null,full?['관리사무소',full.phone]:null,full?['시공사',full.builder]:null,['단지 코드',a.id]].filter(Boolean).map(r=>kv(r[0],r[1])).join('')}</table></div><p class="sub">출처: K-apt 공동주택관리정보시스템 공개데이터(${store.coverage?store.coverage.updated:'2026-12-30'} 기준). 동·호수 등 개인 식별정보는 표시하지 않습니다.${full?'':' · 상세 항목을 불러오는 중이에요.'}</p></div>`:''
 page(title(a?esc(a.name):place(),btn('favorite',ico('heart')+(fav?'관심 해제':'관심 등록')),tag)+`<div class="row">${btn('current','현재 집으로 설정')}${btn('future','이사 예정지로 설정')}${link('compare','두 집 비교','primary')}</div>`+info+`<div class="grid tri">${[['물이 잘 나오나요?',l?'내 샤워기 측정 기록 '+fmt(l.q)+' L/min (내 측정)':pm?('공개 실측 자료 '+fmt(pm.flow_lpm)+' L/min · '+(pm.measurement_date||'')+' · '+esc(pm.measurement_location||'')+' ('+esc(pm.source||'공개자료')+')'):'세대 유량·수압 측정자료가 없어요.',link('measure','직접 측정','primary')+link('experience','3D 체험','soft')],['물이 깨끗한가요?',avg?esc(sido)+' 정수장 평균 탁도 '+fmt(avg.tb)+' NTU · 잔류염소 '+fmt(avg.cl)+' mg/L (세대 수질 아님)':'검사 지점과 검사일을 확인할 자료가 없어요.',link('quality','수질 항목 보기','soft')],['관리가 잘 되고 있나요?',full?(full.rec?'K-apt 공개 기록 '+full.rec+'건이 있어요. 급수시설 관련 기록은 시설 확인에서 보세요.':'공개된 관리 기록이 없어요.'):'급수방식과 배관 교체·저수조 청소 기록 확인이 필요해요.',link('facility','시설 확인','soft')]].map(([h,p,act])=>'<div class="panel"><h2>'+h+'</h2><p>'+p+'</p><div class="row">'+act+'</div></div>').join('')}</div><div class="panel spaced"><h2>계약 전 확인하기</h2><p>냉수와 온수를 번갈아 틀어 보고 주방 수도를 함께 쓸 때도 비교해 보세요.</p>${link('analysis','기록 기반 분석 보기','blue')}</div>`)
 $('#favorite').onclick=()=>{state.fav=fav?state.fav.filter(n=>n!==id):[id,...state.fav];save();pushFavorite(id,!fav);render()}
 ;['current','future'].forEach((id2,i)=>$('#'+id2).onclick=()=>{state.slots[i]={name:pName(id),apt:a?id:'',q:measQ,source:measSrc};save();go('compare')})
 if(a&&!full)loadApartment(id).then(()=>{if(route==='apartment'&&state.place===id)render()}).catch(()=>{})
}
const propertyTypes={apartment:'아파트',villa:'빌라, 투룸+',room:'원룸',officetel:'오피스텔',commercial:'상가, 사무실'};
const propertyCache=new globalThis.Map(),propertyMap=new globalThis.Map();let propertyCatalogPromise;
const propertyNorm=v=>String(v||'').replace(/\s+/g,'').toLowerCase();
const propertyMatch=(r,q)=>{if(!q)return true;const use=r.id.startsWith('REB-')?'빌라 투룸 후보':r.id.startsWith('GY-')?'원룸 투룸 후보':r.id.startsWith('CC-')?'상가 사무실 후보':r.use;const raw=propertyNorm([r.name,r.address,r.road,r.lot,r.use,r.id,use].join(' '));const terms=q.replace(/(?:빌라|원룸|투룸\+?|오피스텔|상가|사무실|아파트)/g,'');return raw.includes(q)||(!terms||raw.includes(terms))&&((q.includes('투룸')&&/^(REB|GY)-/.test(r.id))||(q.includes('원룸')&&r.id.startsWith('GY-'))||(q.includes('빌라')&&r.id.startsWith('REB-'))||(!q.includes('원룸')&&!q.includes('투룸')&&!q.includes('빌라')&&raw.includes(q.match(/오피스텔|상가|사무실|아파트/)?.[0]||q)));};
async function propertyCatalog(){return propertyCatalogPromise||(propertyCatalogPromise=fetch('data/properties/catalog.json').then(r=>{if(!r.ok)throw Error('목록 로딩 실패');return r.json()}).catch(e=>{propertyCatalogPromise=null;throw e}));}
async function propertyRows(kind){
 if(kind==='apartment')return store.idx.map(a=>({id:a.id,name:a.name,address:[a.sido,a.sigg,a.road].filter(Boolean).join(' '),road:a.road,use:'아파트',sido:a.sido}));
 if(!propertyCache.has(kind)){propertyCache.set(kind,(async()=>{const c=(await propertyCatalog())[kind];const arr=(await Promise.all(c.files.map(async f=>{const r=await fetch(f);if(!r.ok)throw Error('건물 자료 로딩 실패');return r.json()}))).flat();for(const r of arr)propertyMap.set(r.id,r);return arr;})().catch(e=>{propertyCache.delete(kind);throw e}));}
 return propertyCache.get(kind);
}
function propertySourceText(kind,c){return kind==='apartment'?'K-apt 공동주택관리정보시스템 공개데이터 전국 22,671단지':c.source.name+' · '+c.source.date+' · '+c.source.scope;}

function wireBuildingSearch(){
 const form=$('.search'),input=form.querySelector('input'),out=form.querySelector('.results');
 input.setAttribute('aria-label','건물 검색');input.placeholder='아파트, 빌라, 원룸·투룸 또는 주소를 입력해 주세요';
 let token=0,timer=0;
 const detect=v=>v.includes('원룸')?'room':/투룸|빌라/.test(v)?'villa':v.includes('오피스텔')?'officetel':/상가|사무실/.test(v)?'commercial':v.includes('아파트')?'apartment':null;
 const button=(name,sub,fn)=>{const b=document.createElement('button');b.type='button';b.className='item';b.textContent=name;const m=document.createElement('small');m.textContent=sub;b.append(m);b.onclick=fn;return b};
 function show(){const q=input.value.trim(),key=++token;clearTimeout(timer);out.replaceChildren();if(!q)return;const kind=detect(q),tabs=document.createElement('div');tabs.className='search-kind-links';for(const [k,label] of Object.entries(propertyTypes)){const a=document.createElement('a');a.href='#/browse/'+k+'/'+encodeURIComponent(q);a.textContent=label;tabs.append(a)}out.append(tabs);
 const list=document.createElement('div');out.append(list);
 const apts=kind&&kind!=='apartment'?[]:searchHits(q,5).filter(id=>aptOf(id));for(const id of apts)list.append(button(pName(id),pSub(id)+' · 아파트',()=>choose(id)));
 const wait=document.createElement('p');wait.className='search-status';wait.textContent='건물 유형별 공개 자료 검색 중…';list.append(wait);
 timer=setTimeout(async()=>{const types=kind?[kind]:['room','officetel','commercial',...(apts.length?[]:['villa'])];let count=0;const tasks=types.filter(k=>k!=='apartment').map(async k=>{try{const rs=await propertyRows(k);if(key!==token||!document.contains(list))return;const matches=rs.filter(r=>propertyMatch(r,propertyNorm(q))).slice(0,5);for(const r of matches){const note=k==='room'?'원룸 후보 · 방 수 미확인':k==='villa'?'빌라·투룸 후보 · 방 수 미확인':r.use;list.insertBefore(button(r.name,[r.address,note].filter(Boolean).join(' · '),()=>go('property/'+k+'/'+encodeURIComponent(r.id))),wait);count++}}catch(e){}});await Promise.all(tasks);if(key!==token||!document.contains(wait))return;wait.textContent=apts.length+count?'유형 메뉴에서 더 많은 검색 결과 보기':'일치하는 등록 자료가 없습니다. 유형별 검색을 확인해 주세요.'},200);
 }
 input.onfocus=input.oninput=show;form.onclick=e=>{if(!e.target.closest('.results')&&e.target!==input)input.focus()};
 form.onsubmit=e=>{e.preventDefault();const q=input.value.trim();if(!q)return;const first=out.querySelector('button.item');if(first)first.click();else go('browse/'+(detect(q)||'apartment')+'/'+encodeURIComponent(q))};
 form.addEventListener('focusout',()=>setTimeout(()=>{if(!form.contains(document.activeElement)){token++;clearTimeout(timer);out.replaceChildren()}},160));
}

async function browseProperties(kind,initialQuery=""){
 if(kind!=='apartment'&&propertyTypes[kind]){location.replace('property-map.html?'+new URLSearchParams({type:kind,...(initialQuery?{q:initialQuery}:{})}));return;}
 if(kind==='apartment'){location.replace('dashboard.html?only=explore'+(initialQuery?'&q='+encodeURIComponent(initialQuery):'')+'#explore');return;}

 if(!propertyTypes[kind])kind='apartment';
 page(title(propertyTypes[kind]+' 찾기',dashLink('지도에서 비교','soft'))+'<div class="panel stack"><label>건물명·주소 검색<input id="propQuery" placeholder="건물명, 시·군·구, 도로명 또는 지번" autocomplete="off"></label><p id="propScope" class="sub">자료를 불러오는 중입니다.</p><div id="propCount" class="sub" aria-live="polite"></div><div id="propRows" class="property-results"></div><button id="propMore" class="soft" hidden>더 보기</button><div id="propSource"></div></div>');
 const input=$('#propQuery'),box=$('#propRows'),count=$('#propCount'),more=$('#propMore'),scope=$('#propScope'),source=$('#propSource');let rows=[],limit=40;input.value=initialQuery;
 function draw(){if(!document.contains(box))return;const q=propertyNorm(input.value);let matches=q?rows.filter(r=>propertyMatch(r,q)):rows;count.textContent=(q?'검색 결과 ':'전체 검색 가능 ') +matches.length.toLocaleString()+'건';box.replaceChildren();for(const r of matches.slice(0,limit)){const b=document.createElement('button');b.type='button';b.className='property-result';const t=document.createElement('b'),d=document.createElement('small');t.textContent=r.name;d.textContent=[r.address,r.road,kind==='room'?'다가구주택 · 원룸 후보 · 방 수 미확인':kind==='villa'?r.use+' · 빌라·투룸 후보 · 방 수 미확인':r.use].filter(Boolean).join(' · ');b.append(t,d);b.onclick=()=>kind==='apartment'?choose(r.id):go('property/'+kind+'/'+encodeURIComponent(r.id));box.append(b);}if(!matches.length){box.textContent='해당 검색어와 일치하는 확보 자료가 없습니다.'}more.hidden=matches.length<=limit;}
 input.oninput=()=>{limit=40;draw()};more.onclick=()=>{limit+=40;draw()};
 try{const c=kind==='apartment'?null:(await propertyCatalog())[kind];rows=await propertyRows(kind);if(!document.contains(box))return;scope.textContent=propertySourceText(kind,c);if(c)source.innerHTML='<a href="'+esc(c.source.url)+'" target="_blank" rel="noopener">공공데이터 원문 보기</a>';draw();}
 catch(e){if(document.contains(box))scope.textContent='데이터를 불러오지 못했습니다. 다시 시도해 주세요.';}
}
async function propertyDetail(kind,id){
 if(propertyTypes[kind]&&kind!=='apartment'){location.replace('property-map.html?'+new URLSearchParams({type:kind,building:id}));return;}

 page(title('건물 정보')+'<div class="panel" id="propDetail">공공데이터 확인 중…</div>');const target=$('#propDetail');
 try{const c=(await propertyCatalog())[kind];await propertyRows(kind);const r=propertyMap.get(id);if(!document.contains(target))return;if(!r){target.textContent='해당 건물을 찾을 수 없습니다.';return;}
 target.innerHTML='<div class="row top"><h1>'+esc(r.name)+'</h1>'+bdg('official','공개 건물 정보')+'</div><p>'+esc(r.address)+'</p><table>'+[['건축물 용도',r.use],['도로명·지번',r.road||r.lot||r.address],['사용승인일',r.approval],['세대·호실 수(자료 기준)',r.households],['연면적(㎡)',r.area],['기타용도',r.detail]].filter(x=>x[1]).map(x=>'<tr><th>'+esc(x[0])+'</th><td>'+esc(x[1])+'</td></tr>').join('')+'</table><p class="sub">'+esc(propertySourceText(kind,c))+'</p><div class="row"><a class="blue" href="'+esc(c.source.url)+'" target="_blank" rel="noopener">자료 원문</a>'+btn('propCurrent','현재 집으로 설정')+btn('propFuture','비교함 담기')+'</div><div class="panel spaced"><h2>물관리 확인</h2><p>건물 기본정보만 확인됩니다. 실측 수압·유량, 급수방식, 배관 및 저수조 상태는 공개자료로 확인되지 않습니다.</p>'+dashLink('지도에서 비교','primary')+'</div>';
 ['propCurrent','propFuture'].forEach((key,i)=>$('#'+key).onclick=()=>{const old=state.slots.find(x=>x.buildingId===r.id);const slot=old||{name:r.name,buildingId:r.id,kind,address:r.address,q:null,source:''};if(i===0){state.slots[0]=slot;save()}else{let items=JSON.parse(localStorage.getItem('wlc3_property_cmp')||'[]'),apts=JSON.parse(localStorage.getItem('wlc3_cmp')||'[]');if(!items.some(x=>x.buildingId===r.id)){if(items.length+apts.length>=3){alert('비교함에는 최대 3개 건물을 담을 수 있습니다.');return}items.push(slot);localStorage.setItem('wlc3_property_cmp',JSON.stringify(items))}}location.href='dashboard.html?only=explore#explore'});
 }catch(e){if(document.contains(target))target.textContent='건물 자료를 불러오지 못했습니다.'}
}

// Both the maps and the comparison use the same public-data model.
const Supply=window.SUZIPSupply;
const regionByCode=new Map([...(window.WLC_MAP?.sido||[]),...(window.WLC_MAP?.sig||[])].map(x=>[x.code,x]));
function propertyRegion(r){const g=regionByCode.get(r.regionCode);return g?[g.sidoName,g.name].filter(Boolean).join(' '):'';}
function autoSlot(s){
 const id=s.apt||s.buildingId;
 return {id,kind:s.kind||'apartment',name:s.name||'',address:s.address||''};
}
/* B9: 단지 관리기록 — API(단지별 요약 /apartments/:code/maintenance) 우선, 없으면 정적 maintenance.json 폴백.
 *  반환 { total, waterRelated, categories:[분류명], counts:[분류별 건수], waterRows, recentRows, approx } */
async function maintenanceFor(code){
 const d=await loadApartmentMaintenance(code).catch(()=>null);
 if(d) return d;
 const m=await loadMaintenance();
 const rec=(m.by||{})[code],list=rec&&rec.r?rec.r:[],cats=m.cats||[];
 return {total:list.length,waterRelated:null,categories:cats,counts:rec&&rec.c?rec.c:cats.map(()=>0),waterRows:null,recentRows:list,approx:false};
}
async function environmentInput(s){
 const id=s.apt||s.buildingId;if(!id)return {kind:s.kind||'',region:''};
 // The map stores the exact data record already used for its detail page.
 if(s.environmentInput?.id===id)return s.environmentInput;
 if(s.apt){
  const a=aptOf(id),[full,mm]=await Promise.all([loadApartment(id).catch(()=>null),maintenanceFor(id).catch(()=>null)]);
  return {id,apartment:true,district:full?.sigg||a?.sigg,region:[full?.sido||a?.sido,full?.sigg||a?.sigg].filter(Boolean).join(' '),approval:full?.approval,households:full?.hh,records:mm?mm.counts:null,categories:mm?mm.categories:[]};
 }
 if(s.buildingId&&propertyTypes[s.kind]&&s.kind!=='apartment'){
  await propertyRows(s.kind);
  const r=propertyMap.get(id);if(r)return Supply.propertyInput(r,s.kind,propertyRegion(r));
 }
 return {id,kind:s.kind,region:s.address||''};
}
function edit(i){
 const s=state.slots[i]||{};
 let kind=s.kind||'apartment',chosen=null,ordered=[],limit=40,token=0,priorityRank=new Map();
 dialog.innerHTML=`<form class="stack"><div class="row top"><h2>${names[i]} 설정</h2><button type="button" id="close">닫기</button></div>
 <label>건물 유형<select id="pKind">${Object.entries(propertyTypes).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}</select></label>
 <label>건물 검색<input id="nm" maxlength="100" value="" placeholder="건물명 또는 지역·도로명주소" autocomplete="off" aria-describedby="aptCount"></label>
 <div id="aptCount" class="apt-picker-count" aria-live="polite"></div><div id="aptChoices" class="apt-picker-list" aria-label="건물 검색 결과"></div><p id="aptPicked" class="apt-picker-picked" aria-live="polite"></p>
 <p class="sub">등급 산정 가능한 건물을 우선 표시하고, 그다음은 공개자료 확인 지표가 많은 순서입니다. 급수환경 등급과 공개자료는 건물을 선택하면 자동으로 연결됩니다. 유량에 필요한 실측 또는 추론 자료가 없는 경우 수치는 만들지 않습니다.</p><button id="applyBuilding" class="primary" disabled>건물 선택 적용</button></form>`;
 const n=$('#nm'),choices=$('#aptChoices'),count=$('#aptCount'),picked=$('#aptPicked'),selector=$('#pKind'),apply=$('#applyBuilding');
 selector.value=kind;
 function showPicked(){picked.textContent=chosen?'선택한 건물: '+chosen.name+' · '+chosen.address:'목록에서 건물을 선택하세요.';apply.disabled=!chosen;}
 function showChoices(){
  if(!document.contains(choices))return;const q=propertyNorm(n.value),rows=q?ordered.filter(r=>propertyMatch(r,q)):ordered;
  count.textContent=(q?'검색 결과 ':'전체 검색 가능 ')+rows.length.toLocaleString()+'건 · 자료 확인 우선'+(kind==='room'?' · 원룸 후보 / 방 수 미확인':'');
  choices.replaceChildren();if(!rows.length){choices.textContent='일치하는 확보 자료가 없습니다.';return;}
  for(const r of rows.slice(0,limit)){const b=document.createElement('button');b.type='button';b.className='apt-picker-option';b.setAttribute('aria-pressed',String(r.id===chosen?.id));const t=document.createElement('b'),d=document.createElement('small');t.textContent=r.name;d.textContent=[r.address,r.use,Supply.priorityLabel(r.id,priorityRank)].filter(Boolean).join(' · ');b.append(t,d);b.onclick=()=>{chosen=r;n.value=r.name;showPicked();showChoices()};choices.append(b);}
  if(rows.length>limit){const more=document.createElement('button');more.type='button';more.className='apt-picker-more';more.textContent='더 보기 ('+limit.toLocaleString()+' / '+rows.length.toLocaleString()+')';more.onclick=()=>{const y=choices.scrollTop;limit+=40;showChoices();choices.scrollTop=y};choices.append(more);}
 }
 async function load(preselect=''){const current=++token;choices.textContent='건물 목록을 불러오는 중…';count.textContent='';try{const [list,ranking]=await Promise.all([propertyRows(kind),Supply.loadPriority(kind)]);if(current!==token||!document.contains(choices))return;priorityRank=ranking;ordered=Supply.prioritize(list,ranking,kind);chosen=ordered.find(r=>r.id===preselect)||null;showPicked();showChoices()}catch(e){if(current===token)choices.textContent='자료를 불러오지 못했습니다.'}}
 selector.onchange=()=>{kind=selector.value;n.value='';chosen=null;limit=40;ordered=[];showPicked();load()};
 n.oninput=()=>{chosen=null;limit=40;showPicked();showChoices();choices.scrollTop=0};
 n.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();choices.querySelector('.apt-picker-option')?.focus()}};
 $('#close').onclick=()=>dialog.close();
 dialog.querySelector('form').onsubmit=e=>{e.preventDefault();if(!chosen)return;const r=chosen;state.slots[i]={name:r.name,kind,apt:kind==='apartment'?r.id:'',buildingId:kind==='apartment'?'':r.id,address:r.address,q:null,source:'',...(kind!=='apartment'?{environmentInput:Supply.propertyInput(r,kind,propertyRegion(r))}:{})};if(kind==='apartment'){state.recent=[r.id,...state.recent.filter(id=>id!==r.id)].slice(0,15);pushRecent(r.id)}save();dialog.close();render()};
 dialog.showModal();load(s.apt||s.buildingId||'');
}
let compareRevision=0;
function compare(){
 const rev=++compareRevision,slots=state.slots;
 page(title('물줄기 비교')+'<div class="panel compare-loading">선택한 건물의 급수환경 근거를 불러오는 중입니다…</div>');
 if(!store.ready)return;
 Promise.all(slots.map(async s=>{
  let input;try{input=await environmentInput(s)}catch(e){input={id:s.apt||s.buildingId,kind:s.kind,region:''}}
  const info=autoSlot(s),assessment=Supply.assess(input),flow=info.id?Supply.automaticFlow(info.id,store.measurements):{q:null,source:'건물 미선택',note:'건물을 선택하면 공개자료를 자동 확인합니다.'};
  return {...info,assessment,flow};
 })).then(data=>{if(route==='compare'&&rev===compareRevision)buildCompare(data)});
}
function buildCompare(data){
 const cap=state.cap,valid=data.length>=2&&data.every(s=>s.flow.q>0),times=data.map(s=>s.flow.q?duration(cap,s.flow.q):null),total=valid?Math.max(...times):0,diff=valid?fmt(total-Math.min(...times)):null,triple=data.length===3;
 const titleTag=bdg(valid?'measured':'unknown',valid?'확인된 유량 자동 비교':'공공자료 자동 연동');
 page(title('물줄기 비교','<div class="row"><b>물통 크기</b><div class="seg">'+[2,5,10].map(n=>btn('cap'+n,n+'L',n===cap?'selected':'')).join('')+'</div></div>',titleTag)+
 `<div class="compare-notice"><div><b>급수환경 평가와 물줄기 비교</b><p>건물을 선택하면 공공자료를 자동으로 불러옵니다. 급수환경 추정 등급은 실제 수압·유량과 다르며, 확인 가능한 실측·추론 자료가 있을 때만 물줄기를 재생합니다.</p></div></div>
 <div class="grid duo auto-comparison ${triple?'tri':''}">${data.map((s,i)=>'<div class="auto-side"><div class="view">'+viewport(i,'<button class="label" id="edit'+i+'">'+names[i]+'<small>'+esc(s.name||'건물 선택')+'</small><b>'+(s.flow.q?fmt(s.flow.q)+' L/min':'유량 미측정')+'</b><small>'+esc(s.flow.source)+' · 건물 변경</small></button><span class="reading"></span>')+'<div class="base">'+cap+'L 충전 시간<b>'+(times[i]!=null?fmt(times[i])+'초':'산출 불가')+'</b></div></div><div class="auto-evidence"><div class="auto-title"><h3>'+esc(s.name||names[i])+'</h3><small>'+esc(s.address)+'</small></div>'+(s.id?Supply.compact(s.assessment):'<div class="panel"><p>지도 또는 검색에서 비교할 건물을 선택해 주세요.</p></div>')+'<div class="auto-flow-note"><b>'+esc(s.flow.source)+'</b><p>'+esc(s.flow.note)+'</p>'+(s.flow.url&&/^https?:\/\//.test(s.flow.url)?'<a href="'+esc(s.flow.url)+'" target="_blank" rel="noopener">측정 원문</a>':'')+'</div></div></div>').join('')}</div>
 <div class="bar">${btn('reset',ico('rotate-ccw'),'')}${btn('play','','primary')}<input aria-label="재생 시간" id="seek" type="range" min="0" max="${total}" step=".01" value="0"><b id="time"></b><select id="speed" aria-label="재생 속도"><option value="1">1×</option><option value="2">2×</option><option value="5">5×</option></select>${btn('full',ico('maximize'),'')}</div>
 <div class="center"><h2>${valid?'같은 물통을 채우는 데 <span class="blue">'+diff+'초</span> 차이가 나요.':'유량 자료가 부족해 실제 물줄기 비교를 보류했어요.'}</h2><p class="sub">${valid?'확인된 자료 조건에서만 재생합니다. 단지 전체 세대의 측정값은 아닙니다.':'위의 급수환경 지표는 확인할 수 있지만 유량이나 수압으로 환산할 수 없습니다. 숫자를 입력할 필요는 없습니다.'}</p><div class="row center">${data.map((s,i)=>btn('set'+i,names[i]+' 설정')).join('')}${btn('swap',ico('refresh-cw')+'좌우 교체')}${btn('third',triple?'세 번째 건물 빼기':'+ 건물 추가')}</div></div>
 <details class="panel flow-evidence"><summary>자료 출처와 자동 산출 기준</summary><p>가정용수 수요(㎥/일) = 공개 세대수 × 2024년 시도 평균 가구원수 × 2024년 지역 1인당 일 가정용수 사용량 ÷ 1,000. 등록 세대 전부 거주 가정이며 상업용수·공용수 미포함입니다.</p><p><a href="https://www.data.go.kr/data/15118034/fileData.do" target="_blank" rel="noopener">K-water 가정용수 사용량</a> · <a href="https://www.kostat.go.kr/boardDownload.es?bid=10820&list_no=443371&seq=9#page=50" target="_blank" rel="noopener">인구총조사</a> · <a href="https://www.k-apt.go.kr/" target="_blank" rel="noopener">K-apt 공개정보 및 공개 관리 기록</a> · <a href="https://www.data.go.kr/data/15118069/fileData.do" target="_blank" rel="noopener">지역 단수·동파 통계</a></p><p>자체 급수환경 등급은 건물별 공급능력, 배관, 펌프·저수조, 급수 연속성의 확인된 판정 결과를 모두 확보한 경우에만 A–E로 표시합니다. 자료 수와 시설 관리 기록 건수는 성능 점수가 아닙니다.</p><p>공개 샤워기 실측값 또는 동일 비압력보상형 기구의 기준 유량·기준 동수압·대상 샤워기 직전 동수압이 모두 확보된 경우만 유량을 표시합니다. 조건부 추론: Q대상 = Q기준 × √(P대상/P기준). 실제 수압이나 유량을 등급에 임의 대응시키지 않습니다.</p></details>`);
 let t=0,playing=false,seek=$('#seek'),play=$('#play'),views=data.map((s,i)=>display($('#scene'+i),'compare')),stamp=performance.now(),frame,readings=all('.reading');
 const clock=x=>String(Math.floor(x/60)).padStart(2,'0')+':'+String(Math.floor(x%60)).padStart(2,'0');
 function toggle(on){playing=on;play.innerHTML=ico(on?'pause':'play')+(on?'일시정지':!valid?'재생 자료 미확보':t>=total&&t?'다시 재생':t?'계속 재생':'동시에 물 틀기');icons()}
 play.disabled=!valid;seek.disabled=!valid;$('#speed').disabled=!valid;toggle(false);$('#speed').value=state.rate;$('#speed').onchange=e=>{state.rate=+e.target.value;save()};
 play.onclick=()=>{if(!valid)return;if(t>=total)t=0;toggle(!playing)};
 $('#reset').title='처음으로';$('#reset').onclick=()=>{t=0;toggle(false);views.forEach(v=>v.reset())};
 $('#full').title='전체화면';$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
 seek.oninput=()=>{t=+seek.value;toggle(false)};
 function loop(now){if(playing){t=Math.min(total,t+(now-stamp)*state.rate/1000);if(t>=total)toggle(false)}stamp=now;seek.value=t;$('#time').textContent=valid?clock(t)+' / '+clock(total):'--:--';views.forEach((v,i)=>{let q=data[i].flow.q,f=valid&&q?fill(t,cap,q):0;v.draw(t,valid&&t>0&&t<times[i]?q:0,f,cap);readings[i].textContent=valid&&q?fmt(cap*f)+' L':'유량 미측정'});frame=requestAnimationFrame(loop)}
 loop(stamp);cleanup=()=>{cancelAnimationFrame(frame);views.forEach(v=>v.stop())};
 data.forEach((s,i)=>$('#edit'+i).onclick=$('#set'+i).onclick=()=>edit(i));
 for(let n of [2,5,10])$('#cap'+n).onclick=()=>{state.cap=n;save();render()};
 $('#swap').onclick=()=>{[state.slots[0],state.slots[1]]=[state.slots[1],state.slots[0]];save();render()};
 $('#third').onclick=()=>{triple?state.slots.pop():state.slots.push({});save();render();if(!triple)edit(2)};
 icons();
}
function animate(mode,get){let v=display($('#scene0'),mode),frame,t=0,last=performance.now()
 function loop(now){let q=get();if(q)t+=(now-last)/1000;last=now;v.draw(t,q,mode==='room'?(t*q/120)%1:0);frame=requestAnimationFrame(loop)}loop(last);cleanup=()=>{cancelAnimationFrame(frame);v.stop()};$('#camera').onclick=v.reset}
function experience(){
 let multi=route.includes('simultaneous'),q=state.flow,on=true
 page(title(multi?'동시 물 사용 체험':'3D 물줄기 체험',link(multi?'experience':'experience/simultaneous',multi?'혼자 샤워하기':'동시 사용 체험','soft'),bdg('simulation','가상 체험'))+`<div class="grid split"><div><div class="view">${viewport(0,'<div class="label">샤워기 유량<b id="flow"></b></div>')}<div class="base">${btn('water','물 끄기','primary')}${btn('camera',ico('scan')+'시점 초기화','')}</div></div><p class="sub">드래그로 회전하고 휠이나 두 손가락으로 확대하세요. 물통은 가득 차면 다시 채워집니다.</p></div>
 <div class="panel stack">${multi?`<h2>함께 쓰는 물 선택</h2>${['주방 수도','변기 급수','두 번째 샤워기','세탁기','아침 집중 사용'].map((n,i)=>'<label class="row"><input type="checkbox" value="'+[6,5,8,7,14][i]+'">'+n+'</label>').join('')}<details><summary>공급 조건 조절</summary>${[['공급수두 (m)',20,1,60],['관경 (mm)',15,8,35],['공통 배관 길이 (m)',25,1,100]].map(([n,v,min,max],i)=>'<label><span>'+n+' <output>'+v+'</output></span><input type="range" id="net'+i+'" min="'+min+'" max="'+max+'" value="'+v+'"></label>').join('')}<p id="mpa"></p><small>공통관 마찰계수 0.025, 국부손실계수 3을 가정합니다. 잔여수두 15m에서 샤워 8, 주방 6, 변기 5, 추가 샤워 8, 세탁기 7, 집중 사용 14 L/min으로 둔 예시입니다.</small></details><b id="alone"></b>`:`<h2>물줄기 조절</h2><div class="row">${[4,8,12].map((x,i)=>btn('preset'+x,['적게','중간','많이'][i])).join('')}</div><input id="slider" aria-label="설정 유량" type="range" min=".1" max="${Math.max(20,q)}" step=".1" value="${q}"><small>동일한 샤워기에서 설정한 유량이며 실제 수압을 의미하지 않습니다.</small>`}
 <div id="info"></div>${link('compare','현재 집과 비교하기','primary')}${link('measure','직접 측정값 입력','blue')}${link('facility','배관 보기','blue')}</div></div>`)
 function update(){
 if(multi){let args=[0,1,2].map(i=>{let r=$('#net'+i);r.parentElement.querySelector('output').value=r.value;return +r.value});q=network(...args,[8,...all('input:checked').map(x=>+x.value)]);$('#alone').textContent='단독 '+fmt(network(...args,[8]))+' → 선택 조건 '+fmt(q)+' L/min';$('#mpa').textContent='공급 압력 약 '+fmt(args[0]*.00981)+' MPa'}
 else{q=+$('#slider').value;state.flow=q;save();for(let x of [4,8,12])$('#preset'+x).className=q===x?'selected':'soft'}
 $('#flow').textContent=fmt(on?q:0)+' L/min';$('#info').innerHTML='<p>2L 물병 충전 시간　<b>'+fmt(120/q)+'초</b></p><p>10분간 사용량　<b>'+fmt(q*10)+' L</b></p>'}
 all('main input').forEach(r=>r.oninput=update);if(!multi)for(let x of [4,8,12])$('#preset'+x).onclick=()=>{$('#slider').value=x;update()}
 
 $('#water').onclick=e=>{on=!on;e.currentTarget.textContent=on?'물 끄기':'물 켜기';update()};update();animate('room',()=>on?q:0)}
/* ---------- 내 측정 기록: 서버(API v1) 저장 + localStorage 폴백 ----------
 * 서버가 /api/v1 을 제공하면(state.logs 의 기록을 서버에 저장·조회·삭제) 실패 시 기존처럼 이 브라우저에만 저장한다. */
/* 측정 표본(B8 화면 연결): 3회 측정값(0.1~100 L/min, 최대 3개)만 서버로 보낸다. 없으면 생략 → 서버가 [] 로 저장 */
const logPayload=l=>{const p={apartmentCode:aptOf(l.apt)?l.apt:null,tap:l.tap,temp:l.temp,openState:l.open,useState:l.use,containerL:+l.lit,seconds:60*(+l.lit)/(+l.q),flowLpm:+l.q};const s=measureSamples(l.samples);if(s.length)p.samples=s;return p};
const fromServer=m=>({id:m.id,server:true,name:m.apartmentCode?pName(m.apartmentCode):'내 측정',apt:m.apartmentCode||'',q:m.flowLpm,time:new Date(m.createdAt).toLocaleString('ko-KR'),lit:m.containerL,tap:m.tap,temp:m.temp,open:m.openState,use:m.useState,samples:Array.isArray(m.samples)?m.samples:[]});
async function syncLogs(){
 if(!api.available) return false;
 let changed=false;
 try{
  await api.ensureDevice();
  for(const l of state.logs){
   if(l.id||!(l.lit>0)||!(l.q>0)||!l.tap||!l.temp||!l.open||!l.use) continue;
   try{Object.assign(l,fromServer(await api.createMeasurement(logPayload(l))));changed=true}catch(e){}
  }
  const rows=await api.listMeasurements(),localOnly=state.logs.filter(isLocalLog);
  if(rows.length||changed){state.logs=[...rows.map(fromServer),...localOnly];save();changed=true}
 }catch(e){}
 return changed;
}
/* ---------- 관심 단지·최근 검색: 서버(API v1) 동기화 + localStorage 폴백 (B7 화면 연결) ----------
 * - 화면은 항상 로컬(state.fav·state.recent)을 먼저 쓰고, API 가 있으면 서버에도 반영한다(best-effort, 실패는 무시).
 * - 서버는 데이터에 있는 아파트 코드만 허용하므로 aptOf() 가 참인 코드만 보낸다(가상·직접 등록 단지는 로컬 전용).
 * - 시작 시 서버 목록과 합집합 병합(로컬 우선, mergeFavorites·mergeRecent). 관심 해제는 서버에서도 지운다. */
const serverSync=fn=>{if(api.available)fn().catch(()=>{})};
const pushRecent=id=>{if(aptOf(id))serverSync(()=>api.addRecentSearch(id))};
const pushFavorite=(id,on)=>{if(aptOf(id))serverSync(()=>on?api.addFavorite(id):api.removeFavorite(id))};
async function syncCollections(){
 if(!api.available) return false;
 try{
  await api.ensureDevice();
  const [favs,recents]=await Promise.all([api.listFavorites(),api.listRecentSearches({limit:30})]);
  const sf=favs.map(x=>x&&x.apartmentCode).filter(Boolean),sr=recents.map(x=>x&&x.apartmentCode).filter(Boolean);
  for(const c of state.fav) if(aptOf(c)&&!sf.includes(c)) serverSync(()=>api.addFavorite(c));
  for(const c of state.recent.slice(0,15)) if(aptOf(c)&&!sr.includes(c)) serverSync(()=>api.addRecentSearch(c));
  const fav=mergeFavorites(state.fav,sf),recent=mergeRecent(state.recent,sr,15);
  if(fav.join('|')!==state.fav.join('|')||recent.join('|')!==state.recent.join('|')){state.fav=fav;state.recent=recent;save();return true}
 }catch(e){}
 return false;
}
function measure(){
 let vals=[],start=0,interval,q,l
 const select=(id,label,opts)=>'<label>'+label+'<select id="'+id+'">'+opts.split('|').map(n=>'<option>'+n+'</option>').join('')+'</select></label>'
 page(title('현장 직접 측정',link('search',place(),'soft'),bdg('measured','실제 측정'))+`<div class="grid"><section class="panel stack"><div class="grid">${select('tap','측정 위치','욕실 샤워기|세면대|주방 수도꼭지')}${select('temp','물 온도','냉수|온수|혼합수')}${select('open','개방 정도','완전 개방|부분 개방')}${select('use','사용 조건','단독 사용|동시 사용')}</div><label>용기 용량 (L)<input type="number" id="lit" min=".01" max="100" step="any" value="2" required></label><div class="row">${[.5,1,2].map((x,i)=>btn('lit'+i,x+' L')).join('')}</div><p>물을 일정하게 틀고 용기를 받치는 순간 시작하세요. 가득 차면 종료하세요. 같은 조건으로 3회 측정하면 중앙값을 사용합니다.</p></section>
 <section class="panel stack"><div class="clock">00.00</div>${btn('timer','측정 시작','primary')}<form id="manual" class="row"><input type="number" min="0.1" max="3600" step="any" placeholder="충전 시간 (초)" required style="width:55%"><button class="soft">시간 입력</button></form><div id="result"></div><div class="row">${btn('clear','초기화')}${btn('store','기록 저장','primary')}</div></section></div><section class="panel spaced"><h2>내 측정 기록</h2><div id="logs"></div></section>`)
 const timer=$('#timer'),clock=$('.clock'),result=$('#result'),lit=$('#lit')
 function reset(){clearInterval(interval);vals=[];start=0;q=0;timer.textContent='측정 시작';clock.textContent='00.00';result.innerHTML='';$('#store').disabled=true}
 function record(t){if(!lit.reportValidity())return;let x=60*lit.value/t;if(x<.1||x>100||!Number.isFinite(x)){result.textContent='용량과 시간을 확인해 주세요. 지원 범위는 0.1~100 L/min입니다.';return}
 vals.push(x);if(vals.length>3)vals.shift();q=median(vals);clock.textContent=t.toFixed(2)
 result.innerHTML='<small>'+vals.length+'/3회 · '+vals.map(fmt).join(' / ')+'</small><b class="big">'+fmt(q)+' L/min</b>2L '+fmt(120/q)+'초 · 10L '+fmt(600/q)+'초 · 10분 '+fmt(q*10)+'L';$('#store').disabled=false}
 reset();$('#clear').onclick=reset;all('main select,#lit').forEach(el=>el.onchange=reset);[.5,1,2].forEach((v,i)=>$('#lit'+i).onclick=()=>{lit.value=v;reset()})
 timer.onclick=()=>{if(!lit.reportValidity())return;if(start){clearInterval(interval);let t=(performance.now()-start)/1000;start=0;timer.textContent='다시 측정';record(t)}else{start=performance.now();timer.textContent='측정 종료';interval=setInterval(()=>clock.textContent=((performance.now()-start)/1000).toFixed(2),32)}}
 $('#manual').onsubmit=e=>{e.preventDefault();if(!start)record(+$('#manual input').value)}
 cleanup=()=>clearInterval(interval)
 $('#store').onclick=async()=>{if(!q||start)return;let l={name:state.place?pName(state.place):'내 측정',apt:state.place||'',q,time:new Date().toLocaleString('ko-KR'),samples:vals,lit:+lit.value}
 for(let k of ['tap','temp','open','use'])l[k]=$('#'+k).value
 if(api.available){try{Object.assign(l,fromServer(await api.createMeasurement(logPayload(l))))}catch(e){}}
 state.logs.unshift(l);save();render();$('#logs').scrollIntoView()}
 $('#logs').innerHTML=state.logs.map((l,i)=>`<div class="spaced"><b>${esc(l.name)} · ${fmt(l.q)} L/min ${bdg('measured','실제 측정')}</b><p>${esc([l.time,l.tap,l.temp,l.open,l.use].join(' · '))}</p>${Array.isArray(l.samples)&&l.samples.length>1?'<p class="sub">측정 표본 '+l.samples.length+'회: '+l.samples.map(fmt).join(' / ')+' L/min · 중앙값 적용</p>':''}<div class="row">${btn('demo'+i,'3D 체험')}${l.tap==='욕실 샤워기'?btn('use'+i,'현재 집 적용')+btn('next'+i,'이사 예정지 적용'):''}${btn('del'+i,'삭제','')}</div></div>`).join('')||'<p>저장한 기록은 이 브라우저에서만 볼 수 있어요.</p>'
 state.logs.forEach((l,i)=>{$('#demo'+i).onclick=()=>{state.flow=l.q;save();go('experience')};['use','next'].forEach((id,j)=>{if($('#'+id+i))$('#'+id+i).onclick=()=>{state.slots[j]={name:l.name,apt:l.apt||'',q:l.q,source:'기록'};save();go('compare')}});$('#del'+i).onclick=async()=>{const l=state.logs[i];if(l&&l.id&&api.available){try{await api.deleteMeasurement(l.id)}catch(e){return}}state.logs.splice(i,1);save();render()}})}
function info(){
 const quality=route==='quality',facility=route==='facility',analysis=route==='analysis'
 const a=aptOf(state.place),avg=a?sidoAvg(a.sido):null
 let water='<a class="soft" target="_blank" rel="noopener" href="https://www.ilovewater.or.kr/">물사랑누리집 · 수질검사 신청 안내</a>',apt='<a class="soft" target="_blank" rel="noopener" href="https://www.k-apt.go.kr/">K-apt 공동주택관리정보</a>'
 const qTag=quality?(avg?bdg('regional','지역 참고자료'):bdg('unknown','추가 확인 필요')):facility?bdg('official','공식 기록 확인'):analysis?bdg('inferred','근거 기반 추론'):bdg('official','공식 기록 확인')
 page(title(quality?'수질과 녹물 확인':facility?'급수시설 관리':analysis?'입주 전 확인할 점':'자료 출처와 계산 기준',link('search',place(),'soft'),qTag)+(quality?`<div class="panel"><h2>우리 집 수도꼭지에서 검사했나요?</h2><p>${a?'선택한 단지: '+esc(a.name)+' ('+esc(a.sido)+' '+esc(a.sigg)+') · ':'단지를 선택하면 해당 시·도의 정수장 평균 자료를 함께 볼 수 있어요. '}세대 수도꼭지에서 검사한 결과(검사 지점·검사일·항목별 결과)는 연결되지 않았어요. 지역 정수장 결과와 세대 수도꼭지 결과는 구분해야 합니다. 맑아 보이는 물도 눈으로 음용 안전성을 판단할 수 없어요.</p>${water}</div>${avg?`<div class="panel spaced"><h2>${esc(a.sido)} 정수장 평균 수질 ${bdg('regional','지역 참고자료')}</h2><div class="scroll"><table><tr><th>항목</th><th>정수장 평균(2025)</th><th>기준</th></tr>${[['탁도 (NTU)',avg.tb,'0.5 NTU 이하'],['철 (mg/L)',avg.fe,'0.3 mg/L 이하'],['잔류염소 (mg/L)',avg.cl,'4.0 mg/L 이하'],['일반세균 (CFU/mL)',avg.gb,'100 CFU/mL 이하'],['pH',avg.ph,'5.8~8.5'],['망간',null,'공개 기준표 없음(미확보)']].map(([n,v,c])=>'<tr><td>'+n+'</td><td>'+(v==null?'미확보':fmt(v))+'</td><td>'+c+'</td></tr>').join('')}</table></div><p class="sub">출처: K-water 정수장 법정수질검사 결과(2025년 1~12월) · ${esc(a.sido)} ${avg.plants}곳 평균. <b>아파트 저수조나 세대 수도꼭지 수질이 아닙니다.</b></p></div>`:`<div class="panel spaced"><h2>지역 정수장 자료</h2><p>${a?'이 시·도('+esc(a.sido)+')의 정수장 평균 자료는 확보되지 않았습니다.':'단지를 선택하면 해당 시·도의 정수장 평균(지역 참고자료)을 확인할 수 있습니다.'} 아파트 저수조·개별 세대 수도꼭지 검사 결과도 확보되지 않았습니다.</p></div>`}<div class="grid spaced">${['탁도|물의 맑은 정도','철|녹물 관련 항목','망간|착색·침전물 관련 항목','잔류염소|소독 상태','일반세균|위생 상태','총대장균군|미생물 오염 관련 항목','pH|산성·알칼리성 정도'].map(t=>'<div class="panel row"><b class="blue">'+t.split('|')[0]+'</b>'+t.split('|')[1]+' · 결과 미확인</div>').join('')}</div>${link('facility','배관과 저수조 확인','primary')}`:facility?`<div class="grid split"><div class="view">${viewport(0,'<span class="reading">설명용 가상 모델</span>','building')}<div class="base">급수 경로${btn('camera','시점 초기화','soft')}</div></div><div class="panel"><h2>관리사무소에 물어보세요</h2><p>${a?'선택한 단지: '+esc(a.name)+' · 공개된 급수방식·건물 연식은 확인되지 않았어요.':'이 단지의 급수방식과 건물 연식은 확인되지 않았어요.'} 아래 항목을 눌러 확인할 내용을 살펴보세요.</p>${['저수조|저수조가 있다면 최근 청소일과 수질검사 기록을 요청하세요.','펌프|어느 층까지 같은 펌프를 쓰나요? 최근 점검일과 고장 이력을 확인하세요.','급수배관|공용관과 세대 내부 배관을 나눠 교체 범위와 공사 날짜를 물어보세요.','최근 공사|최근 단수나 배관 세척 이후 녹물 문의가 있었나요?'].map(t=>'<details><summary>'+t.split('|')[0]+' · 미확인</summary>'+t.split('|')[1]+'</details>').join('')}${apt}</div></div>${a?`<div class="panel spaced" id="maint"><h2>공개된 시설 관리 기록 ${bdg('official','공식 기록 확인')}</h2><p class="sub">K-apt 공개 입찰·계약 자료를 불러오는 중이에요.</p></div>`:''}`:analysis?`<div class="panel stack"><h2>내 기록으로 살펴보기</h2><p>${latest()?'최근 샤워기 유량 '+fmt(latest().q)+' L/min · 2L 충전 '+fmt(120/latest().q)+'초':'선택한 단지의 샤워기 측정 기록이 없어요.'} 공개 기록만으로 이 집의 수압을 판단할 수 없습니다.</p><h2>어떤 조건에서 달라지나요?</h2><p>주방 물을 함께 틀었을 때만 약해진다면 공통 배관의 흐름 저항을, 온수만 약하다면 온수 설비를 확인해 보세요. 원인을 확정하려면 추가 측정이 필요합니다. 연결된 국내 사례 자료는 없습니다.</p>${['냉수와 온수를 같은 용기로 각각 측정','주방을 함께 쓸 때와 혼자 쓸 때 비교','관리사무소에 펌프 점검일과 배관 교체 범위 문의','첫물의 색과 냄새, 세면대 배수 확인'].map((v,i)=>'<label class="row"><input type="checkbox" id="check'+i+'">'+v+'</label>').join('')}<div class="row">${link('facility','3D로 급수 경로 보기','primary')}${link('measure','직접 측정','soft')}</div></div>${store.rules.length?`<section class="panel spaced"><h2>국내 실증사례 기반 추론 규칙 ${bdg('inferred','근거 기반 추론')}</h2><p class="sub">공개된 고충민원 처리사례 등에서 확인된 사실만 정리했습니다. 내 집의 원인을 확정하지 않으며, 근거자료가 확인된 규칙만 표시합니다.</p>${store.rules.map(r=>`<details><summary>${esc(r.rule_id||'')} · ${esc(r.rule_name)}</summary><p><b>확인된 사실(사례)</b></p><ul>${r.confirmed_facts.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><p><b>체감할 수 있는 현상·조건</b> ${r.conditions.map(esc).join(' / ')}</p><p><b>가능한 원인(조사·판단)</b></p><ul>${r.possible_causes.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><p><b>추론의 한계·추가 확인</b></p><ul>${r.limitations.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><p><b>권장 조치</b> ${esc(r.conclusion)}</p>${r.source_url?'<p><a class="blue" target="_blank" rel="noopener" href="'+esc(r.source_url)+'">원문 출처 보기</a></p>':''}</details>`).join('')}</section>`:''}`:`<div class="panel stack"><h2>연결된 데이터 현황</h2><p>${store.idx.length?('K-apt 공개데이터 <b>'+store.idx.length.toLocaleString()+'단지</b>(기본정보·주소·좌표). '):'전국 단지 DB가 아직 연결되지 않았습니다. '}${store.coverage?('공개 관리 기록 <b>'+store.coverage.maintenance.total.toLocaleString()+'건</b>('+store.coverage.maintenance.codes.toLocaleString()+'단지, 입찰·계약 구분), '):''}${store.coverage?('정수장 수질 <b>'+store.coverage.waterQuality.plants+'곳</b>·'+Object.keys(store.coverage.waterQuality.bySido||{}).length+'개 시·도(2025년), '):''}국내 사례 추론 규칙 <b>'+store.rules.length+'개</b>, 실측 유량 <b>'+store.measurements.length+'건</b>이 연결되어 있습니다.</p><p><b>미확보</b> — ${(store.coverage&&store.coverage.missing||['단지별 급수방식','단지·세대별 실측 유량·수압','아파트 저수조·세대 수도꼭지 수질검사','저수조 청소일·펌프 점검일']).map(esc).join(' · ')}</p><p>검색 예시 중 '가상 단지'는 실제 단지가 아닌 예시이며, 직접 등록한 이름과 측정값은 브라우저에만 저장됩니다. 외부 사이트에서 원문을 확인하세요.</p><div class="row">${water}${apt}</div><h2>계산 방식</h2><p>유량(L/min) = 60 × 용량(L) ÷ 측정 시간(초). 충전 시간(초) = 60 × 용량 ÷ 유량. 초기 6·10 L/min은 가상값입니다. 입자 모양은 설명용이며 용량과 시간은 계산값을 사용합니다.</p><p>동시 사용은 Darcy–Weisbach 공통관 손실과 각 기구 유량이 잔여수두의 제곱근에 비례한다는 가정으로 계산합니다. 실제 배관망 해석이나 수압 실측을 대신할 수 없습니다.</p><h2>자료 상태 표시</h2><p>${bdg('measured','실제 측정 · MEASURED')} ${bdg('official','공식 기록 확인 · OFFICIAL')} ${bdg('regional','지역 참고자료 · REGIONAL')} ${bdg('inferred','근거 기반 추론 · INFERRED')} ${bdg('simulation','가상 체험 · SIMULATION')} ${bdg('unknown','추가 확인 필요 · UNKNOWN')}</p></div>`))
 if(facility&&a)maintenanceFor(a.id).then(m=>{const el=$('#maint');if(!el)return;const W=/급수|배관|저수조|펌프|상수|물탱크|수도|계량기|동파/;let total,waterCount,shown;if(m.approx){total=m.total;waterCount=m.waterRelated;shown=(m.waterRelated>0&&m.waterRows.length?m.waterRows:m.recentRows).slice(0,8)}else{const w=m.recentRows.filter(r=>W.test(r[2]||''));total=m.total;waterCount=w.length;shown=(w.length?w:m.recentRows).slice(0,8)}el.innerHTML='<h2>공개된 시설 관리 기록 '+bdg('official','공식 기록 확인')+'</h2>'+ (total?('<p class="sub">공개 기록 '+total+'건 중 급수시설 관련 '+waterCount+'건 · 최근 '+shown.length+'건을 표시합니다. 입찰공고(B)는 교체 완료가 아닙니다.</p><div class="scroll"><table><tr><th>공사일</th><th>구분</th><th>공사명</th><th>금액(원)</th><th>업체</th></tr>'+shown.map(r=>'<tr><td>'+esc(r[1]||'')+'</td><td>'+(r[0]==='B'?'입찰공고':'계약')+'</td><td>'+esc(r[2]||'')+'</td><td>'+(r[3]==null?'미확인':(+r[3]).toLocaleString())+'</td><td>'+esc(r[4]||'')+'</td></tr>').join('')+'</table></div><p class="sub">출처: K-apt 공동주택관리정보시스템 공개 입찰·계약 자료.</p>'):'<p class="sub">이 단지의 급수시설 관련 공개 기록이 없습니다. 저수조 청소일·펌프 점검일은 관리사무소에 확인이 필요합니다.</p>')}).catch(()=>{const el=$('#maint');if(el)el.innerHTML='<h2>공개된 시설 관리 기록</h2><p class="sub">기록을 불러오지 못했어요.</p>'})
 if(facility)animate('building',()=>1)
 if(analysis)all('main input').forEach(el=>{let k=(state.place||'')+el.id;el.checked=!!state[k];el.onchange=()=>{state[k]=el.checked;save()}})}
/* ---------- 수질 확인(#/quality) — 정수장 월별 법정수질검사 실제 데이터 ----------
 * app/data/water_quality_plants.json (scripts/build_water_quality_details.js 생성)
 *  - 값: 원본 CSV 그대로. 없는 값은 null → 화면에 "측정 정보 없음".
 *  - 정수장 수질은 가정 수도꼭지 수질과 다르며, 일부 항목만으로 전체 안전성을 단정하지 않는다. */
const qIsNum=v=>v!==null&&v!==undefined&&v!==''&&isFinite(Number(v))
const qNum=v=>qIsNum(v)?Number(v):null
const qFmt=n=>n===null||n===undefined||!isFinite(n)?'—':String(+Number(n).toFixed(3))
const qAxis=v=>{const a=Math.abs(v);if(a===0)return '0';if(a<.001)return String(+v.toFixed(5));if(a<.01)return String(+v.toFixed(4));if(a<1)return String(+v.toFixed(3));return String(+v.toFixed(2))}
const qYm=ym=>ym?ym.slice(0,4)+'년 '+Number(ym.slice(5))+'월':''
const qName=n=>/정수장$/.test(n)?n:n+' 정수장'
function qEval(ind,v){
 if(v===null||v===undefined||v==='')return {k:'none',t:'측정 정보 없음'}
 if(ind.type==='nd')return v==='불검출'?{k:'ok',t:'기준 충족 · 불검출'}:{k:'bad',t:'기준 초과'}
 if(ind.type==='okstr')return v==='적합'?{k:'ok',t:'기준 충족 · 적합'}:{k:'bad',t:'기준 초과'}
 const n=Number(v);if(!isFinite(n))return {k:'none',t:'측정 정보 없음'}
 if(ind.type==='range')return n>=ind.min&&n<=ind.max?{k:'ok',t:'기준 충족'}:{k:'bad',t:'기준 초과'}
 return n<=ind.max?{k:'ok',t:'기준 충족'}:{k:'bad',t:'기준 초과'}
}
function qAgg(ind,rows){
 const raw=rows.map(r=>r[ind.key]),present=raw.filter(v=>v!==null&&v!==undefined&&v!==''),nums=present.map(qNum).filter(v=>v!==null)
 const lr=[...rows].reverse().find(r=>r.date&&r[ind.key]!==null&&r[ind.key]!==undefined&&r[ind.key]!=='')||null
 if(ind.type==='nd'||ind.type==='okstr'){
  const okStr=ind.type==='nd'?'불검출':'적합',badN=present.filter(v=>v!==okStr).length
  return {latest:lr?lr[ind.key]:null,latestRow:lr,avg:present.length?(badN?badN+'회 기준 초과':okStr):null,count:present.length,total:rows.length,min:null,max:null}
 }
 if(!nums.length)return {latest:null,latestRow:null,avg:null,count:0,total:rows.length,min:null,max:null}
 return {latest:lr?qNum(lr[ind.key]):nums[nums.length-1],latestRow:lr,avg:nums.reduce((a,b)=>a+b,0)/nums.length,count:present.length,total:rows.length,min:Math.min(...nums),max:Math.max(...nums)}
}
/* 연간 평균은 현재 2025년 자료로 산출할 수 없어, 화면 구성용 가상 데이터(결정적 의사난수)로 대체한다. 실제 측정값이 아니다. */
function qSimVal(ind,plant){
 if(ind.type==='nd')return '불검출'
 if(ind.type==='okstr')return '적합'
 let h=2166136261;const s=plant+'|'+ind.key
 for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}
 const r=(h%10000)/10000
 const gen={tb:()=>+(0.02+r*0.05).toFixed(3),ph:()=>+(6.6+r*1.4).toFixed(1),cl:()=>+(0.25+r*0.55).toFixed(2),gb:()=>Math.round(r*3),fe:()=>+(r*0.06).toFixed(3),cu:()=>+(r*0.03).toFixed(3),pb:()=>+(r*0.004).toFixed(3),as:()=>+(r*0.004).toFixed(3),hg:()=>+(r*0.0006).toFixed(4),no3:()=>+(1.2+r*2.2).toFixed(1),hard:()=>Math.round(35+r*60)}
 if(gen[ind.key])return gen[ind.key]()
 if(ind.type==='range')return +(ind.min+(ind.max-ind.min)*(0.25+r*0.5)).toPrecision(3)
 return +(ind.max*(0.05+r*0.45)).toPrecision(3)
}
function qCard(ind,agg,mode,simVal,cls){
 const isAvg=mode==='avg'
 const v=isAvg?simVal:agg.latest,st=qEval(ind,v),n=qNum(v),unit=ind.unit?'<span class="q-unit">'+esc(ind.unit)+'</span>':''
 const val=v===null||v===undefined||v===''?'<span class="q-none">측정 정보 없음</span>':n!==null?'<b>'+qFmt(n)+'</b>'+unit:'<b>'+esc(v)+'</b>'
 let bar=''
 if(n!==null&&(ind.type==='max'||ind.type==='range')){
  const pct=ind.type==='range'?Math.max(0,Math.min(100,(n-ind.min)/(ind.max-ind.min)*100)):Math.max(0,Math.min(100,n/ind.max*100))
  bar='<div class="q-bar" aria-hidden="true"><span class="q-bar__fill'+(st.k==='bad'?' bad':'')+'" style="width:'+pct.toFixed(1)+'%"></span></div>'
 }
 return '<article class="q-card'+(ind.core?' q-card--core':'')+(isAvg?' q-card--sim':'')+(cls?' '+cls:'')+' '+st.k+'">'
  +'<div class="q-card__top"><h3 class="q-card__name">'+esc(ind.short)+'<span class="q-tip" tabindex="0" role="note" aria-label="'+esc(ind.name)+' 설명" data-tip="'+esc(ind.name+' — '+ind.meaning+' (근거: '+ind.legality+')')+'">?</span></h3><span class="q-card__tags">'+(isAvg?'<span class="q-simtag">가상</span>':'')+'<span class="q-state q-'+st.k+'">'+esc(st.t)+'</span></span></div>'
  +'<div class="q-card__value">'+val+'</div>'+bar
  +'<p class="q-card__crit">기준 <b>'+esc(ind.criterion)+'</b></p>'
  +'<p class="q-card__easy">'+esc(ind.meaning)+'</p></article>'
}
function qNice(lo,hi){
 const span=hi-lo||Math.abs(hi)*.1||1,raw=span/4,mag=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/mag,step=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*mag
 const nlo=Math.floor(lo/step+1e-9)*step,nhi=Math.ceil(hi/step-1e-9)*step,ticks=[]
 for(let v=nlo,i=0;v<=nhi+step/2&&i<12;v+=step,i++)ticks.push(+v.toPrecision(12))
 return {lo:nlo,hi:nhi,ticks}
}
function qChart(ind,rows){
 const narrow=window.innerWidth<700,W=narrow?400:680,H=narrow?250:270,L=narrow?44:52,R=narrow?14:24,T=narrow?18:22,B=narrow?32:36
 const vals=rows.map(r=>qNum(r[ind.key])),valid=vals.filter(v=>v!==null)
 if(!valid.length)return {svg:'<div class="q-empty">측정 정보 없음 — 2025년 검사값이 없어 그래프를 그릴 수 없어요.</div>',note:''}
 const minV=Math.min(...valid),maxV=Math.max(...valid),span=maxV-minV
 const lims=ind.type==='range'?[ind.min,ind.max]:ind.type==='max'?[ind.max]:[]
 // 기준선은 측정값 범위와 너무 멀면(값 변화가 눌려 보이면) 생략하고 세로축을 측정값에 맞춘다
 // 기준선은 항상 표시한다: 측정값 범위와 기준선을 함께 세로축 범위에 넣는다
 let lo=lims.length?Math.min(minV,...lims):minV,hi=lims.length?Math.max(maxV,...lims):maxV
 if(hi===lo){const p=ind.type==='max'?Math.max(Math.abs(ind.max)*.05,.001):Math.max(Math.abs(hi)*.05,.01);hi+=p;if(ind.type!=='max')lo-=p}
 const pad=(hi-lo)*.18;lo-=pad;hi+=pad
 if(ind.type==='max'&&lo<0)lo=0
 const sc=qNice(lo,hi),ylo=sc.lo,yhi=sc.hi
 const X=i=>L+(W-L-R)*(rows.length>1?i/(rows.length-1):.5),Y=v=>T+(H-T-B)*(1-(v-ylo)/(yhi-ylo))
 let svg=sc.ticks.map(v=>'<line class="q-grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'"/><text class="q-axis" x="'+(L-8)+'" y="'+(Y(v)+4).toFixed(1)+'" text-anchor="end">'+esc(qAxis(v))+'</text>').join('')
 svg+=rows.map((r,i)=>'<text class="q-axis" x="'+X(i).toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle">'+Number(r.ym.slice(5))+'월</text>').join('')
 if(lims.length&&ind.type==='range'){
  const y1=Y(ind.max),y2=Y(ind.min)
  svg+='<rect class="q-band" x="'+L+'" y="'+y1.toFixed(1)+'" width="'+(W-L-R)+'" height="'+(y2-y1).toFixed(1)+'"/>'
   +'<line class="q-limit" x1="'+L+'" x2="'+(W-R)+'" y1="'+y1.toFixed(1)+'" y2="'+y1.toFixed(1)+'"/><line class="q-limit" x1="'+L+'" x2="'+(W-R)+'" y1="'+y2.toFixed(1)+'" y2="'+y2.toFixed(1)+'"/>'
   +'<text class="q-limlab" x="'+(W-R-6)+'" y="'+(y1-7).toFixed(1)+'" text-anchor="end">기준 '+esc(qFmt(ind.max))+' 이하</text>'
   +'<text class="q-limlab" x="'+(W-R-6)+'" y="'+(y2+16).toFixed(1)+'" text-anchor="end">기준 '+esc(qFmt(ind.min))+' 이상</text>'
 }else if(lims.length&&ind.type==='max'){
  const yl=Y(ind.max)
  svg+='<line class="q-limit" x1="'+L+'" x2="'+(W-R)+'" y1="'+yl.toFixed(1)+'" y2="'+yl.toFixed(1)+'"/><text class="q-limlab" x="'+(W-R-6)+'" y="'+(yl-7).toFixed(1)+'" text-anchor="end">기준 '+esc(qFmt(ind.max)+(ind.unit?' '+ind.unit:'')+' 이하')+'</text>'
 }
 let d='',seg=[]
 vals.forEach((v,i)=>{if(v===null){if(seg.length>1)d+=seg.join(' ')+' ';seg=[];return}seg.push((seg.length?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1))})
 if(seg.length>1)d+=seg.join(' ')
 svg+='<path class="q-line" d="'+d+'"/>'
 let dots='',hits=''
 rows.forEach((r,i)=>{const v=vals[i];if(v===null)return;const st=qEval(ind,v),lbl=qYm(r.ym)+' · '+qFmt(v)+(ind.unit?' '+ind.unit:'')+' · '+st.t+(r.date?' · 채수일 '+r.date:'')
  dots+='<circle class="q-dot '+st.k+'" cx="'+X(i).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="'+(narrow?5.5:4.5)+'" tabindex="0" role="img" aria-label="'+esc(lbl)+'" data-i="'+i+'"><title>'+esc(lbl)+'</title></circle>'
  hits+='<circle class="q-hit" cx="'+X(i).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="'+(narrow?16:13)+'" data-i="'+i+'"></circle>'})
 svg+=dots+hits
 return {svg:'<svg'+(narrow?' class="q-svg--sm"':'')+' viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(ind.short)+' 2025년 월별 추이" preserveAspectRatio="xMidYMid meet">'+svg+'</svg>',note:''}
}
function qualityPage(){
 const qp=new URLSearchParams(location.search),deepApt=qp.get('apt');
 if(qp.get('buildingName')){state.qBuilding={name:qp.get('buildingName'),sido:qp.get('sido')||'행정구역 미확인',sigg:qp.get('sigg')||'',kind:qp.get('fromType'),id:qp.get('fromId')};state.place='';state.qc={...state.qc,plant:''};save();history.replaceState(null,'',location.pathname+location.hash)}

 if(deepApt&&aptOf(deepApt)){state.qBuilding=null;state.place=deepApt;state.recent=[deepApt,...state.recent.filter(v=>v!==deepApt)].slice(0,15);pushRecent(deepApt);state.qc={...state.qc,plant:''};save();history.replaceState(null,'',location.pathname+location.hash)}

 page(title('수질 확인','',bdg('regional','지역 참고자료'))+'<div class="q-topsearch">'+searchbar()+'</div><div class="panel"><p>정수장 수질 자료를 불러오는 중이에요.</p></div>')
 loadQualityPlants().then(d=>{if(route==='quality')qualityView(d)}).catch(e=>{console.error('[quality]',e);if(route==='quality')page(title('수질 확인','',bdg('unknown','추가 확인 필요'))+'<div class="q-topsearch">'+searchbar()+'</div><div class="panel stack"><h2>수질 자료를 불러오지 못했어요</h2><p>정수장 수질 데이터 파일(data/water_quality_plants.json)을 읽지 못했어요. 잠시 후 다시 불러오거나 <a class="blue" href="#/sources">자료 출처</a>를 확인해 주세요.</p></div>')})
}
function qualityView(d){
 const back=state.qBuilding?.kind&&state.qBuilding?.id?'<a class="soft" href="property-map.html?'+new URLSearchParams({type:state.qBuilding.kind,building:state.qBuilding.id})+'">건물 지도 돌아가기</a>':'';

 const inds=d.indicators,plants=d.plants,byName=new globalThis.Map(plants.map(p=>[p.name,p])),a=state.qBuilding||aptOf(state.place)
 const qc=state.qc=Object.assign({plant:'',mode:'latest',metric:'tb',item:''},state.qc||{})
 let plant=byName.get(qc.plant),region=plant?d.regions.find(r=>r.plants.includes(plant.name)):null
 if(!plant&&a&&!d.regions.some(r=>r.name===a.sido)){
  page(title('수질 확인',back,bdg('regional','지역 참고자료'))+'<div class="q-topsearch">'+searchbar()+'</div><section class="panel q-pick"><div class="q-pick__row"><label>지역 (시·도)<select id="qRegion"><option selected value="">'+esc(a.sido)+' (자료 없음)</option>'+d.regions.map(r=>'<option value="'+esc(r.name)+'">'+esc(r.name)+'</option>').join('')+'</select></label><label>정수장<select disabled><option>확인 가능한 정수장 없음</option></select></label></div><p class="q-aptnote">선택한 단지 <b>'+esc(a.name)+'</b> · '+esc(a.sido)+' '+esc(a.sigg)+'</p><p>이 지역은 연결된 정수장 검사 자료가 없습니다. 다른 지역을 선택하면 해당 지역의 참고자료를 볼 수 있습니다.</p></section>');
  icons();wireSearch(id=>{if(!aptOf(id))return;state.qBuilding=null;state.place=id;qc.plant='';save();qualityView(d)});$('.q-topsearch input').value=a.name;$('#qRegion').onchange=e=>{const r=d.regions.find(r=>r.name===e.target.value);if(r){qc.plant=r.plants[0];save();qualityView(d)}};return
 }
 if(!plant){region=(a&&d.regions.find(r=>r.name===a.sido))||d.regions[0];plant=byName.get(region.plants[0])}
 if(!region)region={name:plant.region||'지역 미분류',plants:[plant.name]}
 const mode=qc.mode==='avg'?'avg':'latest';qc.mode=mode
 const rows=plant.rows
 // 이 정수장의 선택 월별 값이 모두 0인 항목(수치형)인지 — 그래프 카테고리·전체 항목 목록에서 제외한다
 const zeroAll=i=>{const ps=rows.map(r=>r[i.key]).filter(v=>v!==null&&v!==undefined&&v!=='');return ps.length>0&&ps.every(v=>qNum(v)===0)}
 const chartable=inds.filter(i=>(i.type==='max'||i.type==='range')&&!zeroAll(i))
 const metric=chartable.find(i=>i.key===qc.metric)||chartable[0];if(metric)qc.metric=metric.key
 const aggs=new globalThis.Map(inds.map(i=>[i.key,qAgg(i,rows)])),core=inds.filter(i=>i.core),rest=inds.filter(i=>!i.core&&!zeroAll(i))
 const sel=rest.find(i=>i.key===qc.item)||rest[0];qc.item=sel?sel.key:''
 const simVal=ind=>qSimVal(ind,plant.name)
 const regOpts=d.regions.map(r=>'<option value="'+esc(r.name)+'"'+(r.name===region.name?' selected':'')+'>'+esc(r.name)+' ('+r.plants.length+'곳)</option>').join('')
 const plantOpts=region.plants.map(n=>'<option value="'+esc(n)+'"'+(n===plant.name?' selected':'')+'>'+esc(qName(n))+'</option>').join('')
 const chips=region.plants.map(n=>'<button type="button" class="q-chip'+(n===plant.name?' selected':'')+'" data-plant="'+esc(n)+'" aria-pressed="'+(n===plant.name)+'">'+esc(n)+'</button>').join('')
 const modeBtn=(m,t)=>'<button type="button" data-mode="'+m+'" class="'+(mode===m?'selected':'')+'" aria-pressed="'+(mode===m)+'">'+t+'</button>'
 const basis=mode==='avg'?'가상 데이터(실제 측정값 아님) · 연간 평균 대체용':(plant.latestDate?'최신 검사값 · 2025년 기준 (최근 채수일 '+plant.latestDate+')':'최신 검사값 · 2025년 기준')
 const table='<details class="q-table"><summary>월별 검사값 표로 보기 ('+inds.length+'개 항목 × '+rows.length+'개월)</summary><div class="scroll"><table><thead><tr><th scope="col">항목</th>'+rows.map(r=>'<th scope="col">'+Number(r.ym.slice(5))+'월</th>').join('')+'</tr></thead><tbody>'+inds.map(i=>'<tr><th scope="row">'+esc(i.short)+(i.unit?' <small>('+esc(i.unit)+')</small>':'')+'</th>'+rows.map(r=>{const v=r[i.key];return '<td>'+(v===null||v===undefined||v===''?'<span class="q-none">측정 정보 없음</span>':esc(v))+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div><p class="sub">각 칸은 해당 월 채수일의 검사값이에요. 빈 칸은 측정 정보 없음으로 표시했어요.</p></details>'
 const ch=metric?qChart(metric,rows):{svg:'<div class="q-empty">그래프로 볼 수 있는 항목이 없어요.</div>',note:''}
 const desc=metric?'<p class="q-chart__desc"><b>'+esc(metric.short)+'</b> — '+esc(metric.meaning)+' <span>기준 '+esc(metric.criterion)+' · 근거 '+esc(metric.legality)+'</span></p>':''
 const chart='<section class="panel q-chart"><div class="q-head"><h2>월별 수질 변화</h2><span class="q-head__sub">'+esc(qName(plant.name))+' · 2025년 1~12월 법정수질검사</span></div><div class="q-metrics" role="group" aria-label="그래프로 볼 지표">'+chartable.map(i=>'<button type="button" data-metric="'+i.key+'" class="'+(metric&&i.key===metric.key?'selected':'')+'" aria-pressed="'+(!!metric&&i.key===metric.key)+'">'+esc(i.short)+'</button>').join('')+'</div>'+desc+'<p class="q-read" id="qRead" aria-live="polite"></p><div class="q-chart__box">'+ch.svg+'</div>'+(ch.note?'<p class="q-chart__note q-chart__note--limit">'+ch.note+'</p>':'')+'<p class="sub q-chart__note">점에 마우스를 올리거나 키보드로 선택하면 그 달의 검사값을 볼 수 있어요. 주황색 점선은 먹는물 수질기준이에요. 이 정수장에서 모든 달 0으로만 기록된 항목은 그래프 목록에서 뺐어요. ‘불검출·적합’으로 기록되는 항목은 아래 표에서 확인할 수 있어요.</p>'+table+'</section>'
 page(title('수질 확인',back,bdg('regional','지역 참고자료'))
 +'<div class="q-topsearch">'+searchbar()+'</div>'
 +'<section class="q-hero"><div class="q-hero__ico">'+ico('droplets')+'</div><div><h2>정수장 수질은 가정의 수도꼭지 수질과 달라요</h2><p>이 화면은 K-water 정수장에서 매월 채수해 검사한 <b>법정수질검사 결과</b>예요. 아파트 저수조와 집 안 배관 상태에 따라 수도꼭지 수질은 달라질 수 있어요.</p></div></section>'
 +'<section class="panel q-pick"><div class="q-pick__row"><label>지역 (시·도)<select id="qRegion">'+regOpts+'</select></label><label>정수장<select id="qPlant">'+plantOpts+'</select></label><div class="q-mode"><span class="q-mode__label">카드 표시 기준</span><div class="seg q-seg" role="group" aria-label="카드 표시 기준">'+modeBtn('latest','최신 검사값 (2025년)')+modeBtn('avg','연간 평균 (가상)')+'</div></div></div>'
 +'<p class="q-mode__note'+(mode==='avg'?' q-mode__note--sim':'')+'">'+(mode==='avg'
  ?'<span class="q-simtag">가상 데이터</span> 지금 카드에는 <b>가상 연간 평균</b>을 표시하고 있어요. 연간 평균은 지금 제공된 2025년 자료로 산출할 수 없어 화면 구성을 위해 만든 값이며, <b>실제 수질 측정값이 아니에요.</b>'
  :'최신 검사값은 <b>2025년</b> 법정수질검사 자료(2025년 1~12월) 중 가장 최근 검사값이에요. 연간 평균은 지금 자료로 산출할 수 없어 <b>가상 데이터</b>로 대체해요.')+'</p>'
 +'<div class="q-plantbar"><b>'+esc(qName(plant.name))+'</b><p class="sub">'+(plant.loc?esc(plant.loc):esc(region.name)+' (소재지 정보 없음)')+' · 수원(원수) '+esc(plant.src||'정보 없음')+' · 시설용량 '+(plant.cap?Number(plant.cap).toLocaleString()+'㎥/일':'정보 없음')+' · 2025년 '+plant.months+'회 검사 (최근 채수 '+esc(plant.latestDate||'정보 없음')+')</p></div>'
 +'<div class="q-chips" aria-label="'+esc(region.name)+' 정수장 목록">'+chips+'</div>'
 +'<p class="q-aptnote">'+(a?'선택한 단지 <b>'+esc(a.name)+'</b>('+esc(a.sido)+' '+esc(a.sigg)+')가 속한 '+esc(a.sido)+'의 정수장을 먼저 보여드려요. 단지에 실제로 공급되는 정수장은 공개 자료로 확인되지 않아 다를 수 있어요.':'단지를 선택하면 그 단지가 속한 시·도의 정수장을 먼저 보여드려요. 지금은 '+esc(region.name)+' 정수장을 보여드려요.')+'</p>'
 +'</section>'
 +'<section class="q-section"><div class="q-head"><h2>주요 수질 지표</h2><span class="q-head__sub">'+esc(basis)+'</span></div><div class="q-cards q-cards--core">'+core.map(i=>qCard(i,aggs.get(i.key),mode,simVal(i))).join('')+'</div></section>'
 +chart
 +(rest.length?'<section class="q-section q-section--all"><div class="q-head"><h2>전체 수질 항목</h2><span class="q-head__sub">공식 기준 충족 여부와 쉬운 설명 · '+esc(basis)+'</span></div><div class="q-allrow"><label class="q-allpick"><span>보고 싶은 항목</span><select id="qItem">'+rest.map(i=>'<option value="'+esc(i.key)+'"'+(i.key===qc.item?' selected':'')+'>'+esc(i.short)+'</option>').join('')+'</select></label>'+qCard(sel,aggs.get(sel.key),mode,simVal(sel),'q-card--pick')+'</div><p class="q-allnote sub">이 정수장에서 모든 달 0으로만 기록된 항목은 목록에서 뺐어요. 드롭다운에서 보고 싶은 항목을 골라 보면 카드가 바뀌어요.</p></section>':'')
 +'<section class="panel q-source"><h2>자료 출처와 측정 기준</h2><ul class="q-srclist"><li><b>검사 자료</b> '+esc(d.meta.source)+' · 수도사업자 한국수자원공사 '+d.meta.plantCount+'개 정수장 '+d.meta.recordCount+'건 · <a class="blue" href="'+esc(d.meta.sourceUrl)+'" target="_blank" rel="noopener">공공데이터포털 원본 보기</a></li><li><b>수질 기준</b> '+esc(d.meta.standardsSource)+' — 항목별 근거는 카드의 ? 설명에 표시했어요.</li><li><b>측정 시점</b> 검사연월 '+esc(d.meta.period)+' (각 검사는 채수일자 기준) · 이 정수장 최근 채수일 '+esc(plant.latestDate||'정보 없음')+(plant.src?' · 수원(원수) '+esc(plant.src):'')+'</li></ul>'
 +'<p class="q-warn">일부 항목의 측정값만으로 전체 수질의 안전성을 단정할 수 없어요. 이 화면은 정수장(지역 참고자료)의 법정검사 결과이며, 가정의 수도꼭지 수질을 보장하지 않아요. 집에서 나오는 물이 궁금하면 수도사업자나 지자체에 수질검사를 신청해 확인해 주세요.</p>'
 +'<div class="row">'+link('facility','배관과 저수조 확인','primary')+'<a class="soft" target="_blank" rel="noopener" href="https://www.ilovewater.or.kr/">물사랑누리집 · 수질검사 신청 안내</a>'+link('sources','자료 출처와 계산 기준','soft')+'</div></section>')
 icons()
 wireSearch(id=>{if(!id)return;const ap=aptOf(id);if(!ap){choose(id);return}state.qBuilding=null;state.place=id;state.recent=[id,...state.recent.filter(v=>v!==id)].slice(0,15);pushRecent(id);qc.plant='';save();qualityView(d)})
 if(a) $('.q-topsearch input').value=a.name;
 all('.q-tip').forEach(el=>{const place=()=>{el.classList.remove('q-tip--left','q-tip--right');const r=el.getBoundingClientRect(),cx=r.left+r.width/2;if(cx<170)el.classList.add('q-tip--left');else if(window.innerWidth-cx<170||window.innerWidth<=800)el.classList.add('q-tip--right')};['mouseenter','focus','click'].forEach(ev=>el.addEventListener(ev,place))})
 const repaint=sel=>{qualityView(d);const el=sel&&$(sel);if(el)el.focus()}
 $('#qRegion').onchange=e=>{const r=d.regions.find(x=>x.name===e.target.value);if(r&&r.plants.length){qc.plant=r.plants[0];save();repaint('#qRegion')}}
 $('#qPlant').onchange=e=>{if(byName.has(e.target.value)){qc.plant=e.target.value;save();repaint('#qPlant')}}
 all('.q-chip').forEach(b=>b.onclick=()=>{qc.plant=b.dataset.plant;save();repaint()})
 all('.q-seg button').forEach(b=>b.onclick=()=>{qc.mode=b.dataset.mode;save();repaint('.q-seg button[data-mode="'+qc.mode+'"]')})
 all('.q-metrics button').forEach(b=>b.onclick=()=>{qc.metric=b.dataset.metric;save();repaint('.q-metrics button[data-metric="'+qc.metric+'"]')})
 const itemSel=$('#qItem')
 if(itemSel)itemSel.onchange=e=>{qc.item=e.target.value;save();repaint('#qItem')}
 const read=$('#qRead')
 if(read&&metric){
  const show=i=>{const r=rows[i],v=r[metric.key],st=qEval(metric,v);read.innerHTML='<b>'+esc(qYm(r.ym))+'</b> · '+(v===null||v===undefined||v===''?'측정 정보 없음':esc(metric.short)+' '+esc(qFmt(qNum(v)))+(metric.unit?' '+esc(metric.unit):''))+' · '+esc(st.t)+' · 기준 '+esc(metric.criterion)+(r.date?' · 채수일 '+esc(r.date):'')}
  let def=-1;rows.forEach((r,i)=>{if(qNum(r[metric.key])!==null)def=i})
  if(def>=0)show(def);else read.textContent='측정 정보 없음 — 2025년 검사값이 없어요.'
  all('.q-hit,.q-dot').forEach(el=>{const i=+el.dataset.i;el.addEventListener('mouseenter',()=>show(i));el.addEventListener('focus',()=>show(i));el.addEventListener('click',()=>show(i))})
 }
}
function priorityPage(){
 const p=window.SUZIP_PRIORITY;
 if(!p){page(title('유형별 우선 확인 후보')+'<p>자료를 불러오지 못했습니다.</p>');return}
 page(title('유형별 우선 확인 후보',link('','홈','soft'))+'<div class="compare-notice"><b>급수환경 확인 자료가 많은 건물 10곳씩</b><p>현재 직접 성능 판정이 가능한 건물은 0곳입니다. 아래 목록은 자료 확인 지표 개수로 정렬한 우선 조사 후보이며, 수압이나 실제 급수 성능 순위가 아닙니다. 자료 충실도 A~E는 5~1개 지표를 뜻합니다. 지표 개수가 같으면 원본 자료 순서입니다.</p></div><div class="priority-grid">'+Object.entries(propertyTypes).map(([kind,label])=>{const c=p.counts[kind],rows=p.top[kind];return '<section class="panel priority-panel"><div class="row top"><h2>'+esc(label)+'</h2><span class="badge">산정 가능 '+c.graded+'곳 / '+c.total.toLocaleString()+'곳</span></div><div class="priority-rows">'+rows.map(r=>{const href=kind==='apartment'?'dashboard.html?only=explore&apt='+encodeURIComponent(r.id)+'&detail=environment#explore':'property-map.html?'+new URLSearchParams({type:kind,building:r.id,detail:'environment'});return '<a class="priority-row" href="'+esc(href)+'"><div><b>'+esc(r.name)+'</b><small>'+esc(r.address)+'</small></div><span>자료 '+(Supply.coverageGrade(r.count)||'미확보')+' · '+r.count+'/5</span></a>'}).join('')+'</div></section>'}).join('')+'</div>');
}
function render(){
 cleanup();cleanup=()=>{};dialog.close();route=location.hash.slice(2);if(route.startsWith('apartment/')){state.place=decodeURIComponent(route.slice(10));route='apartment'}
 $('header').innerHTML=link('','<span class="brand-image"><img src="brand-logo.webp" alt="水ZIP"></span>','logo')+'<nav>'+Object.entries(propertyTypes).map(([k,v])=>'<a href="'+(k==='apartment'?'dashboard.html?only=explore#explore':'property-map.html?type='+k)+'">'+v+'</a>').join('')+'</nav><div class="row"><a href="#/favorites" aria-label="관심 단지">'+ico('heart')+'</a><a href="#/recent" aria-label="최근 검색">'+ico('clock-3')+'</a></div>'
 document.querySelector('.property-feature-nav')?.remove();document.body.classList.toggle('map-comparison-frame',new URLSearchParams(location.search).has('mapCompare'));
 $('footer').innerHTML='Water Living Check · 가상 체험 및 내 측정 기록'+link('sources','자료 출처와 계산 기준')+''
 ;(route.startsWith('browse/')?()=>browseProperties(route.split('/')[1],decodeURIComponent(route.split('/')[2]||'')):route.startsWith('property/')?()=>propertyDetail(route.split('/')[1],decodeURIComponent(route.split('/')[2]||'')):({search,map:search,recent:search,favorites:search,apartment,measure,compare,priority:priorityPage,experience,'experience/simultaneous':experience,analysis:info,quality:qualityPage,facility:info,sources:info}[route]||home))()
 icons();scrollTo(0,0)}
window.onhashchange=render;render()
initData().then(info=>{if(route==='compare'||info.apartments||info.rules||info.wq)render();return syncLogs().then(ch=>{if(ch)render();return syncCollections()})}).then(ch=>{if(ch)render()}).catch(()=>{})
