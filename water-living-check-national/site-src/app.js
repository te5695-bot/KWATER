import './style.css'
import './data-badges.css'
import {createIcons,Heart,Clock3,MapPin,Map,Search,ArrowRight,RotateCcw,Play,Pause,Maximize,Droplets,Timer,Building2,ChevronLeft,Settings2,Scan,RefreshCw} from 'lucide'
import {display} from './visual.js'
import {duration,fill,median,network} from './math.mjs'
import {store,initData,loadApartment,loadMaintenance,sidoAvg} from './data.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],main=$('main'),dialog=$('dialog')
const ico=n=>'<i data-lucide="'+n+'"></i>',icons=()=>createIcons({icons:{Heart,Clock3,MapPin,Map,Search,ArrowRight,RotateCcw,Play,Pause,Maximize,Droplets,Timer,Building2,ChevronLeft,Settings2,Scan,RefreshCw}})
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const fmt=n=>+n.toFixed(2),link=(path,text,cls='')=>'<a class="'+cls+'" href="#/'+path+'">'+text+'</a>',btn=(id,text,cls='soft')=>'<button id="'+id+'" class="'+cls+'">'+text+'</button>'
/* '지도에서 찾기'는 기존 대시보드(dashboard.html)의 단지 탐색 페이지만 따로 열어 준다 (?only=explore) */
const dashLink=(text,cls='blue')=>'<a class="'+cls+'" href="dashboard.html?only=explore#explore">'+text+'</a>'
const bdg=(type,text)=>'<span class="badge b-'+type+'">'+text+'</span>'
let state=JSON.parse(localStorage.getItem('wlc3')||'null')||{cap:2,rate:1,slots:[{q:6},{q:10}],recent:[],fav:[],logs:[],place:'',flow:8}
const save=()=>localStorage.setItem('wlc3',JSON.stringify(state)),go=p=>location.hash='/'+p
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

function home(){main.innerHTML=`<section class="hero"><div class="copy"><h1>이사하기 전,<span class="mascot" aria-hidden="true"><img src="mascot.png" alt=""></span><br>우리 집 <span class="blue">물</span>부터 확인하세요.</h1><p>아파트 수질과 물 사용 환경을 한곳에서 확인하세요.</p>${searchbar()}<div class="row">${link('compare','우리 집과 비교하기 '+ico('arrow-right'),'primary')}${dashLink(ico('map')+'지도에서 찾기')}</div></div><a class="tower" href="#/facility" aria-label="아파트 급수시설 3D 보기"></a></section>
<section class="services"><h2>어떤 것이 궁금하세요?</h2><div class="grid">${[['experience','물이 잘 나올까요?','3D 물줄기 체험하기'],['compare','지금 집보다 좋을까요?','우리 집과 비교하기']].map(([p,h,a])=>link(p,'<span class="art"></span><b>'+h+'</b><span class="row">'+a+ico('arrow-right')+'</span>','feature')).join('')}</div><div class="grid tri">${[['quality','droplets','수질과 녹물 확인'],['measure','timer','현장에서 직접 측정'],['facility','building-2','배관과 저수조 관리']].map(([p,i,t])=>link(p,ico(i)+t,'tile')).join('')}</div></section>`;wireSearch()}

/* 가상 예시 단지(가상 단지로 표시) — 실제 공개데이터(전국 22,671단지)와 구분한다. */
const samples=['청주 가상단지 · 솔빛마을','청주 가상단지 · 무심천뷰','서울 가상단지 · 한강마을','세종 가상단지 · 나래마을','부산 가상단지 · 바다마을']
const norm=s=>String(s||'').replaceAll(' ','').toLowerCase()
function choose(id){if(!id)return;state.place=id;state.recent=[id,...state.recent.filter(v=>v!==id)].slice(0,15);save();go('apartment/'+encodeURIComponent(id))}
function list(el,items,add=''){
  el.classList.remove('all')
  el.innerHTML=items.map(id=>'<button type="button" class="item">'+esc(pName(id))+'<small>'+esc(pSub(id))+'</small></button>').join('')+(add?'<button class="item blue" type="button">‘'+esc(add)+'’ 직접 등록</button>':'')
  el.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>choose(items[i]||add))
}
/* 전체 단지 목록(가나다 오름차순) — 검색창을 클릭하면 '지도에서 찾기'에 등록된 모든 단지를 보여 준다 */
let allSortedIds=null,allSortedLen=0
function sortedIds(){
  if(!store.idx.length) return []   /* 단지 목록을 아직 못 불러왔으면 빈 목록(캐시하지 않음) */
  if(!allSortedIds||allSortedLen!==store.idx.length){
    allSortedIds=[...store.idx].sort((a,b)=>a.name.localeCompare(b.name,'ko')||a.id.localeCompare(b.id)).map(a=>a.id)
    allSortedLen=store.idx.length
  }
  return allSortedIds
}
const ALL_BATCH=150
function renderAll(el,ids){
  el.innerHTML=''; el.scrollTop=0; el.classList.add('all'); el.onclick=null; el.onscroll=null
  let n=0
  const more=()=>{ if(n>=ids.length) return; const end=Math.min(ids.length,n+ALL_BATCH); let h=''
    for(let i=n;i<end;i++){ const id=ids[i], a=store.idxByCode.get(id); h+='<button type="button" class="item" data-id="'+esc(id)+'">'+esc(pName(id))+'<small>'+esc(a?[a.sido,a.sigg].filter(Boolean).join(' '):pSub(id))+'</small></button>' }
    el.insertAdjacentHTML('beforeend',h); n=end }
  el.onscroll=()=>{ if(el.scrollTop+el.clientHeight>=el.scrollHeight-400) more() }
  el.onclick=e=>{ const b=e.target.closest('button.item'); if(b&&b.dataset.id) choose(b.dataset.id) }
  more()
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
function wireSearch(){let form=$('.search'),input=form.querySelector('input'),out=$('.results')
 function show(){let val=input.value.trim()
  if(!val){ const ids=sortedIds(); if(ids.length){ renderAll(out,ids); return } }   /* 빈 검색창: 전체 단지(가나다순) */
  out.onclick=null; out.onscroll=null
  let arr=searchHits(val);list(out,arr,arr.some(id=>pName(id)===val)?'':val)}
 input.onfocus=input.oninput=show
 /* 검색창(form)의 빈 여백을 클릭해도 입력창에 포커스가 가서 전체 단지 목록이 뜨게 한다. 결과 목록 클릭은 제외 */
 form.onclick=e=>{if(e.target.closest('.results'))return;if(e.target!==input)input.focus()}
 form.onsubmit=e=>{e.preventDefault();if(!input.value.trim()){show();return}show();out.querySelector('button')?.click()}
 form.addEventListener('focusout',()=>setTimeout(()=>{if(!form.contains(document.activeElement)){out.innerHTML='';out.classList.remove('all')}},160))}
function search(){let map=route==='map'
 page(title(map?'지도에서 찾기':menu[route]||(route==='favorites'?'관심 단지':route==='search'?'아파트 찾기':'최근 검색'))+(map?'<form id="map" class="row"><input placeholder="지역명 또는 아파트명" required maxlength="60"><button class="primary">네이버 지도에서 검색</button></form><p class="sub">지도에서 찾은 이름이나 주소를 아래에 입력해 등록하세요.</p>':'')+searchbar()+'<p class="sub">K-apt 공개데이터'+(store.idx.length?' '+store.idx.length.toLocaleString()+'단지':'')+'에서 단지명·지역·도로명주소로 검색합니다. 동·호수는 입력하지 마세요. 가상 예시(가상 단지)와 직접 등록한 이름은 실제 단지와 구분해 표시합니다.</p><div class="grid"><div class="panel"><h2>최근 검색</h2><div id="recent"></div></div><div class="panel"><h2>관심 단지</h2><div id="fav"></div></div></div><div class="panel spaced"><h2>가상 단지 둘러보기</h2><div id="samples"></div></div>')
 wireSearch();for(let [id,items] of [['recent',state.recent],['fav',state.fav],['samples',samples]]){list($('#'+id),items);if(!items.length)$('#'+id).innerHTML='<p>아직 기록이 없어요.</p>'}
 if(map)$('#map').onsubmit=e=>{e.preventDefault();window.open('https://map.naver.com/p/search/'+encodeURIComponent($('#map input').value),'_blank','noopener')}}

const viewport=(i,label='',type='')=>'<div class="scene '+type+'" id="scene'+i+'"><canvas></canvas><span class="load">3D 준비 중</span>'+label+'</div>'
const kv=(k,v)=>'<tr><th>'+k+'</th><td>'+esc(v==null||v===''?'미확인':v)+'</td></tr>'
function ageText(d){if(!d)return '미확인';const y=new Date(d);if(isNaN(y))return d;const n=new Date();let a=n.getFullYear()-y.getFullYear();if(n.getMonth()<y.getMonth()||(n.getMonth()===y.getMonth()&&n.getDate()<y.getDate()))a--;return d+' ('+a+'년차)'}
function apartment(){let a=aptOf(state.place),full=store.fullByCode&&store.fullByCode.get(state.place),id=state.place,fav=state.fav.includes(id),l=latest(),pm=aptMeas(id)[0],isSample=samples.includes(id)
 const measQ=l?l.q:pm?pm.flow_lpm:null,measSrc=l?'기록':pm?'실측':''
 let sido=a?a.sido:'',avg=sidoAvg(sido)
 let tag=a?bdg('official','공식 기록 확인'):isSample?bdg('simulation','가상 단지'):bdg('unknown','직접 등록')
 let info=a?`<div class="panel spaced"><h2>단지 공개정보 ${bdg('official','공식 기록 확인')}</h2><div class="scroll"><table>${[['단지명',a.name],['시·도 / 시·군·구',a.sido+' '+a.sigg],full?['읍·면·동',full.emd]:null,full?['도로명주소',full.road]:['도로명주소',a.road],full?['지번주소',full.jibun]:null,full?['사용승인일',ageText(full.approval)]:null,full?['세대수',full.hh!=null?full.hh.toLocaleString()+'세대':null]:null,full?['동 수',full.dong!=null?full.dong+'개동':null]:null,full?['난방방식',full.heat]:null,full?['복도유형',full.corr]:null,full?['관리방식',full.mgmt]:null,full?['분양형태',full.sale]:null,full?['주택유형',full.cat]:null,full?['관리사무소',full.phone]:null,full?['시공사',full.builder]:null,['단지 코드',a.id]].filter(Boolean).map(r=>kv(r[0],r[1])).join('')}</table></div><p class="sub">출처: K-apt 공동주택관리정보시스템 공개데이터(${store.coverage?store.coverage.updated:'2026-12-30'} 기준). 동·호수 등 개인 식별정보는 표시하지 않습니다.${full?'':' · 상세 항목을 불러오는 중이에요.'}</p></div>`:''
 page(title(a?esc(a.name):place(),btn('favorite',ico('heart')+(fav?'관심 해제':'관심 등록')),tag)+`<div class="row">${btn('current','현재 집으로 설정')}${btn('future','이사 예정지로 설정')}${link('compare','두 집 비교','primary')}</div>`+info+`<div class="grid tri">${[['물이 잘 나오나요?',l?'내 샤워기 측정 기록 '+fmt(l.q)+' L/min (내 측정)':pm?('공개 실측 자료 '+fmt(pm.flow_lpm)+' L/min · '+(pm.measurement_date||'')+' · '+esc(pm.measurement_location||'')+' ('+esc(pm.source||'공개자료')+')'):'세대 유량·수압 측정자료가 없어요.',link('measure','직접 측정','primary')+link('experience','3D 체험','soft')],['물이 깨끗한가요?',avg?esc(sido)+' 정수장 평균 탁도 '+fmt(avg.tb)+' NTU · 잔류염소 '+fmt(avg.cl)+' mg/L (세대 수질 아님)':'검사 지점과 검사일을 확인할 자료가 없어요.',link('quality','수질 항목 보기','soft')],['관리가 잘 되고 있나요?',full?(full.rec?'K-apt 공개 기록 '+full.rec+'건이 있어요. 급수시설 관련 기록은 시설 확인에서 보세요.':'공개된 관리 기록이 없어요.'):'급수방식과 배관 교체·저수조 청소 기록 확인이 필요해요.',link('facility','시설 확인','soft')]].map(([h,p,act])=>'<div class="panel"><h2>'+h+'</h2><p>'+p+'</p><div class="row">'+act+'</div></div>').join('')}</div><div class="panel spaced"><h2>계약 전 확인하기</h2><p>냉수와 온수를 번갈아 틀어 보고 주방 수도를 함께 쓸 때도 비교해 보세요.</p>${link('analysis','기록 기반 분석 보기','blue')}</div>`)
 $('#favorite').onclick=()=>{state.fav=fav?state.fav.filter(n=>n!==id):[id,...state.fav];save();render()}
 ;['current','future'].forEach((id2,i)=>$('#'+id2).onclick=()=>{state.slots[i]={name:pName(id),apt:a?id:'',q:measQ,source:measSrc};save();go('compare')})
 if(a&&!full)loadApartment(id).then(()=>{if(route==='apartment'&&state.place===id)render()}).catch(()=>{})
}
function edit(i){
 let s=state.slots[i],logs=state.logs.filter(l=>l.tap==='욕실 샤워기')
 dialog.innerHTML=`<form class="stack"><div class="row top"><h2>${names[i]} 설정</h2><button type="button" id="close">닫기</button></div>${s.apt&&!s.q?'<p class="sub">해당 단지의 실제 세대 유량 측정자료가 확보되지 않았습니다. 직접 측정하기, 측정값 입력하기, 가상 조건으로 체험하기 중에서 선택하세요.</p>':''}<label>단지명 또는 별칭<input id="nm" maxlength="60" list="places" value="${esc(s.name)}" placeholder="동·호수 제외"></label><datalist id="places">${[...new Set([...state.recent,...state.fav,...samples])].map(n=>'<option value="'+esc(pName(n))+'">').join('')}</datalist>
 <label>자료 구분<select id="src"><option value="">측정자료 없음</option><option value="가상">가상 체험</option><option value="입력">내 측정값 입력</option>${logs.map((l,j)=>'<option value="'+j+'">'+esc(l.name)+' · '+fmt(l.q)+' L/min · '+esc(l.temp+' '+l.open+' '+l.time)+'</option>').join('')}</select></label><label>샤워기 유량 (L/min)<input id="val" type="number" min=".1" max="100" step="any" required></label><small>같은 샤워기, 온도, 개방 조건의 기록을 사용하세요. 입력한 값은 이 기기에만 저장됩니다. 실제 단지에는 가상값을 자동으로 넣지 않습니다.</small><button class="primary">비교에 적용</button>${link('measure','직접 측정하기','blue')}</form>`
 let src=$('#src'),v=$('#val'),n=$('#nm');src.value=s.q?(s.source==='기록'?'입력':s.source||'가상'):''
 src.onchange=()=>{v.disabled=!src.value;let l=logs[src.value];v.readOnly=!!l;v.value=l?l.q:src.value==='가상'?[6,10,8][i]:'';if(l)n.value=l.name}
 src.onchange();if(s.q)v.value=s.q;n.oninput=()=>{src.value='';src.onchange()}
 $('#close').onclick=()=>dialog.close();dialog.querySelector('form').onsubmit=e=>{e.preventDefault();state.slots[i]={name:n.value.trim(),q:v.disabled?null:+v.value,source:logs[src.value]?'기록':src.value};save();dialog.close();render()};dialog.showModal()}
function compare(){
 let slots=state.slots,cap=state.cap,valid=slots.every(s=>s.q),sim=slots.some(s=>s.q&&(!s.source||s.source==='가상')),times=slots.map(s=>s.q?duration(cap,s.q):0),total=Math.max(...times),diff=fmt(total-Math.min(...times)),triple=slots.length===3
 let miss=slots.findIndex(s=>!s.q),missApt=miss>=0&&slots[miss].apt
 page(title('물줄기 비교','<div class="row"><b>물통 크기</b><div class="seg">'+[2,5,10].map(n=>btn('cap'+n,n+'L',n===cap?'selected':'')).join('')+'</div></div>',!valid?bdg('unknown','추가 확인 필요'):sim?bdg('simulation','가상 비교 체험'):slots.some(s=>s.source==='실측')?bdg('measured','실측 자료 비교'):bdg('measured','사용자 측정값 비교'))+`<div class="grid duo ${triple?'tri':''}">${slots.map((s,i)=>'<div class="view">'+viewport(i,'<button class="label" id="edit'+i+'">'+names[i]+(s.name?'<small>'+esc(s.name)+'</small>':'')+'<b>'+(s.q?fmt(s.q)+' L/min':'값 설정')+'</b><small>'+(s.q?(s.source||'가상')+' · 수정':'측정자료 없음')+'</small></button><span class="reading"></span>')+'<div class="base">'+cap+'L 충전 시간<b>'+(s.q?fmt(times[i])+'초':'미확인')+'</b></div></div>').join('')}</div>
 <div class="bar">${btn('reset',ico('rotate-ccw'),'')}${btn('play','','primary')}<input aria-label="재생 시간" id="seek" type="range" min="0" max="${total}" step=".01" value="0"><b id="time"></b><select id="speed" aria-label="재생 속도"><option value="1">1×</option><option value="2">2×</option><option value="5">5×</option></select>${btn('full',ico('maximize'),'')}</div>
 <div class="center"><h2>${!valid?(missApt?'해당 단지의 실제 세대 유량 측정자료가 확보되지 않았습니다.':'측정값을 입력하거나 가상 조건을 선택하세요.'):(triple?'가장 빠른 집과 느린 집은 ':'같은 물통을 채우는 데 ')+'<span class="blue">'+diff+'초</span> 차이가 나요.'}</h2>${!valid&&missApt?'<p class="sub">직접 측정하기 · 측정값 입력하기 · 가상 조건으로 체험하기 중에서 선택하세요. 실제 단지에 가상값을 자동으로 넣지 않습니다.</p><div class="row center">'+btn('missEdit','측정값 입력하기')+link('measure','직접 측정하기','blue')+btn('missSim','가상 조건으로 체험하기')+'</div>':''}<div class="row center">${slots.map((s,i)=>btn('set'+i,names[i]+' 설정')).join('')}${btn('swap',ico('refresh-cw')+'좌우 교체')}${btn('third',triple?'세 번째 단지 빼기':'+ 단지 추가')}${link('measure','직접 측정','blue')}</div><p class="sub">같은 샤워기에서 유량만 바꾼 체험입니다. 세대 수압이나 수질을 판정하지 않습니다.</p></div><details class="panel"><summary>시설과 수질 비교</summary><div class="scroll"><table><tr><th>확인 항목</th>${slots.map((s,i)=>'<th>'+esc(s.name||names[i])+'</th>').join('')}</tr>${['급수방식','배관 교체','수질검사 지점·결과','최근 공사'].map(t=>'<tr><td>'+t+'</td>'+slots.map(s=>{const a=s.apt?aptOf(s.apt):null;return '<td>'+(a?(t==='수질검사 지점·결과'&&sidoAvg(a.sido)?esc(a.sido)+' 정수장 평균(지역 참고)':'공식 자료 미확인'):'공식 자료 미연결')+'</td>'}).join('')+'</tr>').join('')}</table></div>${link('analysis','확인할 질문 보기','blue')}</details>`)
 let t=0,playing=false,seek=$('#seek'),play=$('#play'),views=slots.map((s,i)=>display($('#scene'+i),'compare')),stamp=performance.now(),frame,readings=all('.reading')
 const clock=x=>String(Math.floor(x/60)).padStart(2,'0')+':'+String(Math.floor(x%60)).padStart(2,'0')
 function toggle(on){playing=on;play.innerHTML=ico(on?'pause':'play')+(on?'일시정지':t>=total?'다시 재생':t?'계속 재생':'동시에 물 틀기');icons()}
 toggle(false);$('#speed').value=state.rate;$('#speed').onchange=e=>{state.rate=+e.target.value;save()}
 play.onclick=()=>{if(!valid)return edit(slots.findIndex(s=>!s.q));if(t>=total)t=0;toggle(!playing)}
 $('#reset').title='처음으로';$('#reset').onclick=()=>{t=0;toggle(false);views.forEach(v=>v.reset())}
 $('#full').title='전체화면';$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
 seek.disabled=!valid;seek.oninput=()=>{t=+seek.value;toggle(false)}
 function loop(now){if(playing){t=Math.min(total,t+(now-stamp)*state.rate/1000);if(t>=total)toggle(false)}
 stamp=now;seek.value=t;$('#time').textContent=clock(t)+' / '+clock(total)
 views.forEach((v,i)=>{let q=slots[i].q,f=q?fill(t,cap,q):0;v.draw(t,t>0&&t<times[i]?q:0,f,cap);readings[i].textContent=q?fmt(cap*f)+' L':'미측정'});frame=requestAnimationFrame(loop)}
 loop(stamp);cleanup=()=>{cancelAnimationFrame(frame);views.forEach(v=>v.stop())}
 slots.forEach((s,i)=>$('#edit'+i).onclick=$('#set'+i).onclick=()=>edit(i))
 if(missApt&&$('#missEdit')){$('#missEdit').onclick=()=>edit(miss);$('#missSim').onclick=()=>{state.slots[miss]={name:slots[miss].name,apt:slots[miss].apt,q:[6,10,8][miss],source:'가상'};save();render()}}
 for(let n of [2,5,10])$('#cap'+n).onclick=()=>{state.cap=n;save();render()}
 $('#swap').onclick=()=>{[slots[0],slots[1]]=[slots[1],slots[0]];save();render()}
 $('#third').onclick=()=>{triple?slots.pop():slots.push({});save();render();if(!triple)edit(2)}
}
function animate(mode,get){let v=display($('#scene0'),mode),frame,t=0,last=performance.now()
 function loop(now){let q=get();if(q)t+=(now-last)/1000;last=now;v.draw(t,q,mode==='room'?(t*q/120)%1:0);frame=requestAnimationFrame(loop)}loop(last);cleanup=()=>{cancelAnimationFrame(frame);v.stop()};$('#camera').onclick=v.reset}
function experience(){
 let multi=route.includes('simultaneous'),q=state.flow,on=true
 page(title(multi?'동시 물 사용 체험':'3D 물줄기 체험',link(multi?'experience':'experience/simultaneous',multi?'혼자 샤워하기':'동시 사용 체험','soft'),bdg('simulation','가상 체험'))+`<div class="grid split"><div><div class="view">${viewport(0,'<div class="label">샤워기 유량<b id="flow"></b></div>')}<div class="base">${btn('water','물 끄기','primary')}${btn('camera',ico('scan')+'시점 초기화','')}</div></div><p class="sub">드래그로 회전하고 휠이나 두 손가락으로 확대하세요. 물통은 가득 차면 다시 채워집니다.</p></div>
 <div class="panel stack">${multi?`<h2>함께 쓰는 물 선택</h2>${['주방 수도','변기 급수','두 번째 샤워기','세탁기','아침 집중 사용'].map((n,i)=>'<label class="row"><input type="checkbox" value="'+[6,5,8,7,14][i]+'">'+n+'</label>').join('')}<details><summary>공급 조건 조절</summary>${[['공급수두 (m)',20,1,60],['관경 (mm)',15,8,35],['공통 배관 길이 (m)',25,1,100]].map(([n,v,min,max],i)=>'<label><span>'+n+' <output>'+v+'</output></span><input type="range" id="net'+i+'" min="'+min+'" max="'+max+'" value="'+v+'"></label>').join('')}<p id="mpa"></p><small>공통관 마찰계수 0.025, 국부손실계수 3을 가정합니다. 잔여수두 15m에서 샤워 8, 주방 6, 변기 5, 추가 샤워 8, 세탁기 7, 집중 사용 14 L/min으로 둔 예시입니다.</small></details><b id="alone"></b>`:`<h2>물줄기 조절</h2><div class="row">${[4,8,12].map((x,i)=>btn('preset'+x,['적게','중간','많이'][i])).join('')}</div><input id="slider" aria-label="설정 유량" type="range" min=".1" max="${Math.max(20,q)}" step=".1" value="${q}"><small>동일한 샤워기에서 설정한 유량이며 실제 수압을 의미하지 않습니다.</small>`}
 <div id="info"></div>${link('compare','현재 집과 비교하기','primary')}${btn('apply','이 유량을 가상 비교에 적용')}${link('measure','직접 측정값 입력','blue')}${link('facility','배관 보기','blue')}</div></div>`)
 function update(){
 if(multi){let args=[0,1,2].map(i=>{let r=$('#net'+i);r.parentElement.querySelector('output').value=r.value;return +r.value});q=network(...args,[8,...all('input:checked').map(x=>+x.value)]);$('#alone').textContent='단독 '+fmt(network(...args,[8]))+' → 선택 조건 '+fmt(q)+' L/min';$('#mpa').textContent='공급 압력 약 '+fmt(args[0]*.00981)+' MPa'}
 else{q=+$('#slider').value;state.flow=q;save();for(let x of [4,8,12])$('#preset'+x).className=q===x?'selected':'soft'}
 $('#flow').textContent=fmt(on?q:0)+' L/min';$('#info').innerHTML='<p>2L 물병 충전 시간　<b>'+fmt(120/q)+'초</b></p><p>10분간 사용량　<b>'+fmt(q*10)+' L</b></p>'}
 all('main input').forEach(r=>r.oninput=update);if(!multi)for(let x of [4,8,12])$('#preset'+x).onclick=()=>{$('#slider').value=x;update()}
 $('#apply').onclick=()=>{state.slots[1]={q,source:'가상'};save();go('compare')}
 $('#water').onclick=e=>{on=!on;e.currentTarget.textContent=on?'물 끄기':'물 켜기';update()};update();animate('room',()=>on?q:0)}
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
 $('#store').onclick=()=>{if(!q||start)return;let l={name:state.place?pName(state.place):'내 측정',apt:state.place||'',q,time:new Date().toLocaleString('ko-KR'),samples:vals,lit:+lit.value}
 for(let k of ['tap','temp','open','use'])l[k]=$('#'+k).value
 state.logs.unshift(l);save();render();$('#logs').scrollIntoView()}
 $('#logs').innerHTML=state.logs.map((l,i)=>`<div class="spaced"><b>${esc(l.name)} · ${fmt(l.q)} L/min ${bdg('measured','실제 측정')}</b><p>${esc([l.time,l.tap,l.temp,l.open,l.use].join(' · '))}</p><div class="row">${btn('demo'+i,'3D 체험')}${l.tap==='욕실 샤워기'?btn('use'+i,'현재 집 적용')+btn('next'+i,'이사 예정지 적용'):''}${btn('del'+i,'삭제','')}</div></div>`).join('')||'<p>저장한 기록은 이 브라우저에서만 볼 수 있어요.</p>'
 state.logs.forEach((l,i)=>{$('#demo'+i).onclick=()=>{state.flow=l.q;save();go('experience')};['use','next'].forEach((id,j)=>{if($('#'+id+i))$('#'+id+i).onclick=()=>{state.slots[j]={name:l.name,apt:l.apt||'',q:l.q,source:'기록'};save();go('compare')}});$('#del'+i).onclick=()=>{state.logs.splice(i,1);save();render()}})}
function info(){
 const quality=route==='quality',facility=route==='facility',analysis=route==='analysis'
 const a=aptOf(state.place),avg=a?sidoAvg(a.sido):null
 let water='<a class="soft" target="_blank" rel="noopener" href="https://www.ilovewater.or.kr/">물사랑누리집 · 수질검사 신청 안내</a>',apt='<a class="soft" target="_blank" rel="noopener" href="https://www.k-apt.go.kr/">K-apt 공동주택관리정보</a>'
 const qTag=quality?(avg?bdg('regional','지역 참고자료'):bdg('unknown','추가 확인 필요')):facility?bdg('official','공식 기록 확인'):analysis?bdg('inferred','근거 기반 추론'):bdg('official','공식 기록 확인')
 page(title(quality?'수질과 녹물 확인':facility?'급수시설 관리':analysis?'입주 전 확인할 점':'자료 출처와 계산 기준',link('search',place(),'soft'),qTag)+(quality?`<div class="panel"><h2>우리 집 수도꼭지에서 검사했나요?</h2><p>${a?'선택한 단지: '+esc(a.name)+' ('+esc(a.sido)+' '+esc(a.sigg)+') · ':'단지를 선택하면 해당 시·도의 정수장 평균 자료를 함께 볼 수 있어요. '}세대 수도꼭지에서 검사한 결과(검사 지점·검사일·항목별 결과)는 연결되지 않았어요. 지역 정수장 결과와 세대 수도꼭지 결과는 구분해야 합니다. 맑아 보이는 물도 눈으로 음용 안전성을 판단할 수 없어요.</p>${water}</div>${avg?`<div class="panel spaced"><h2>${esc(a.sido)} 정수장 평균 수질 ${bdg('regional','지역 참고자료')}</h2><div class="scroll"><table><tr><th>항목</th><th>정수장 평균(2025)</th><th>기준</th></tr>${[['탁도 (NTU)',avg.tb,'0.5 NTU 이하'],['철 (mg/L)',avg.fe,'0.3 mg/L 이하'],['잔류염소 (mg/L)',avg.cl,'4.0 mg/L 이하'],['일반세균 (CFU/mL)',avg.gb,'100 CFU/mL 이하'],['pH',avg.ph,'5.8~8.5'],['망간',null,'공개 기준표 없음(미확보)']].map(([n,v,c])=>'<tr><td>'+n+'</td><td>'+(v==null?'미확보':fmt(v))+'</td><td>'+c+'</td></tr>').join('')}</table></div><p class="sub">출처: K-water 정수장 법정수질검사 결과(2025년 1~12월) · ${esc(a.sido)} ${avg.plants}곳 평균. <b>아파트 저수조나 세대 수도꼭지 수질이 아닙니다.</b></p></div>`:`<div class="panel spaced"><h2>지역 정수장 자료</h2><p>${a?'이 시·도('+esc(a.sido)+')의 정수장 평균 자료는 확보되지 않았습니다.':'단지를 선택하면 해당 시·도의 정수장 평균(지역 참고자료)을 확인할 수 있습니다.'} 아파트 저수조·개별 세대 수도꼭지 검사 결과도 확보되지 않았습니다.</p></div>`}<div class="grid spaced">${['탁도|물의 맑은 정도','철|녹물 관련 항목','망간|착색·침전물 관련 항목','잔류염소|소독 상태','일반세균|위생 상태','총대장균군|미생물 오염 관련 항목','pH|산성·알칼리성 정도'].map(t=>'<div class="panel row"><b class="blue">'+t.split('|')[0]+'</b>'+t.split('|')[1]+' · 결과 미확인</div>').join('')}</div>${link('facility','배관과 저수조 확인','primary')}`:facility?`<div class="grid split"><div class="view">${viewport(0,'<span class="reading">설명용 가상 모델</span>','building')}<div class="base">급수 경로${btn('camera','시점 초기화','soft')}</div></div><div class="panel"><h2>관리사무소에 물어보세요</h2><p>${a?'선택한 단지: '+esc(a.name)+' · 공개된 급수방식·건물 연식은 확인되지 않았어요.':'이 단지의 급수방식과 건물 연식은 확인되지 않았어요.'} 아래 항목을 눌러 확인할 내용을 살펴보세요.</p>${['저수조|저수조가 있다면 최근 청소일과 수질검사 기록을 요청하세요.','펌프|어느 층까지 같은 펌프를 쓰나요? 최근 점검일과 고장 이력을 확인하세요.','급수배관|공용관과 세대 내부 배관을 나눠 교체 범위와 공사 날짜를 물어보세요.','최근 공사|최근 단수나 배관 세척 이후 녹물 문의가 있었나요?'].map(t=>'<details><summary>'+t.split('|')[0]+' · 미확인</summary>'+t.split('|')[1]+'</details>').join('')}${apt}</div></div>${a?`<div class="panel spaced" id="maint"><h2>공개된 시설 관리 기록 ${bdg('official','공식 기록 확인')}</h2><p class="sub">K-apt 공개 입찰·계약 자료를 불러오는 중이에요.</p></div>`:''}`:analysis?`<div class="panel stack"><h2>내 기록으로 살펴보기</h2><p>${latest()?'최근 샤워기 유량 '+fmt(latest().q)+' L/min · 2L 충전 '+fmt(120/latest().q)+'초':'선택한 단지의 샤워기 측정 기록이 없어요.'} 공개 기록만으로 이 집의 수압을 판단할 수 없습니다.</p><h2>어떤 조건에서 달라지나요?</h2><p>주방 물을 함께 틀었을 때만 약해진다면 공통 배관의 흐름 저항을, 온수만 약하다면 온수 설비를 확인해 보세요. 원인을 확정하려면 추가 측정이 필요합니다. 연결된 국내 사례 자료는 없습니다.</p>${['냉수와 온수를 같은 용기로 각각 측정','주방을 함께 쓸 때와 혼자 쓸 때 비교','관리사무소에 펌프 점검일과 배관 교체 범위 문의','첫물의 색과 냄새, 세면대 배수 확인'].map((v,i)=>'<label class="row"><input type="checkbox" id="check'+i+'">'+v+'</label>').join('')}<div class="row">${link('facility','3D로 급수 경로 보기','primary')}${link('measure','직접 측정','soft')}</div></div>${store.rules.length?`<section class="panel spaced"><h2>국내 실증사례 기반 추론 규칙 ${bdg('inferred','근거 기반 추론')}</h2><p class="sub">공개된 고충민원 처리사례 등에서 확인된 사실만 정리했습니다. 내 집의 원인을 확정하지 않으며, 근거자료가 확인된 규칙만 표시합니다.</p>${store.rules.map(r=>`<details><summary>${esc(r.rule_id||'')} · ${esc(r.rule_name)}</summary><p><b>확인된 사실(사례)</b></p><ul>${r.confirmed_facts.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><p><b>체감할 수 있는 현상·조건</b> ${r.conditions.map(esc).join(' / ')}</p><p><b>가능한 원인(조사·판단)</b></p><ul>${r.possible_causes.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><p><b>추론의 한계·추가 확인</b></p><ul>${r.limitations.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><p><b>권장 조치</b> ${esc(r.conclusion)}</p>${r.source_url?'<p><a class="blue" target="_blank" rel="noopener" href="'+esc(r.source_url)+'">원문 출처 보기</a></p>':''}</details>`).join('')}</section>`:''}`:`<div class="panel stack"><h2>연결된 데이터 현황</h2><p>${store.idx.length?('K-apt 공개데이터 <b>'+store.idx.length.toLocaleString()+'단지</b>(기본정보·주소·좌표). '):'전국 단지 DB가 아직 연결되지 않았습니다. '}${store.coverage?('공개 관리 기록 <b>'+store.coverage.maintenance.total.toLocaleString()+'건</b>('+store.coverage.maintenance.codes.toLocaleString()+'단지, 입찰·계약 구분), '):''}${store.coverage?('정수장 수질 <b>'+store.coverage.waterQuality.plants+'곳</b>·'+Object.keys(store.coverage.waterQuality.bySido||{}).length+'개 시·도(2025년), '):''}국내 사례 추론 규칙 <b>'+store.rules.length+'개</b>, 실측 유량 <b>'+store.measurements.length+'건</b>이 연결되어 있습니다.</p><p><b>미확보</b> — ${(store.coverage&&store.coverage.missing||['단지별 급수방식','단지·세대별 실측 유량·수압','아파트 저수조·세대 수도꼭지 수질검사','저수조 청소일·펌프 점검일']).map(esc).join(' · ')}</p><p>검색 예시 중 '가상 단지'는 실제 단지가 아닌 예시이며, 직접 등록한 이름과 측정값은 브라우저에만 저장됩니다. 외부 사이트에서 원문을 확인하세요.</p><div class="row">${water}${apt}</div><h2>계산 방식</h2><p>유량(L/min) = 60 × 용량(L) ÷ 측정 시간(초). 충전 시간(초) = 60 × 용량 ÷ 유량. 초기 6·10 L/min은 가상값입니다. 입자 모양은 설명용이며 용량과 시간은 계산값을 사용합니다.</p><p>동시 사용은 Darcy–Weisbach 공통관 손실과 각 기구 유량이 잔여수두의 제곱근에 비례한다는 가정으로 계산합니다. 실제 배관망 해석이나 수압 실측을 대신할 수 없습니다.</p><h2>자료 상태 표시</h2><p>${bdg('measured','실제 측정 · MEASURED')} ${bdg('official','공식 기록 확인 · OFFICIAL')} ${bdg('regional','지역 참고자료 · REGIONAL')} ${bdg('inferred','근거 기반 추론 · INFERRED')} ${bdg('simulation','가상 체험 · SIMULATION')} ${bdg('unknown','추가 확인 필요 · UNKNOWN')}</p></div>`))
 if(facility&&a)loadMaintenance().then(m=>{const el=$('#maint');if(!el)return;const rec=(m.by||{})[a.id];const list=rec&&rec.r?rec.r:[];const W=/급수|배관|저수조|펌프|상수|물탱크|수도|계량기|동파/;const w=list.filter(r=>W.test(r[2]||''));el.innerHTML='<h2>공개된 시설 관리 기록 '+bdg('official','공식 기록 확인')+'</h2>'+ (list.length?('<p class="sub">공개 기록 '+list.length+'건 중 급수시설 관련 '+w.length+'건 · 최근 '+Math.min(w.length||list.length,8)+'건을 표시합니다. 입찰공고(B)는 교체 완료가 아닙니다.</p><div class="scroll"><table><tr><th>공사일</th><th>구분</th><th>공사명</th><th>금액(원)</th><th>업체</th></tr>'+(w.length?w:list).slice(0,8).map(r=>'<tr><td>'+esc(r[1]||'')+'</td><td>'+(r[0]==='B'?'입찰공고':'계약')+'</td><td>'+esc(r[2]||'')+'</td><td>'+(r[3]==null?'미확인':(+r[3]).toLocaleString())+'</td><td>'+esc(r[4]||'')+'</td></tr>').join('')+'</table></div><p class="sub">출처: K-apt 공동주택관리정보시스템 공개 입찰·계약 자료.</p>'):'<p class="sub">이 단지의 급수시설 관련 공개 기록이 없습니다. 저수조 청소일·펌프 점검일은 관리사무소에 확인이 필요합니다.</p>')}).catch(()=>{const el=$('#maint');if(el)el.innerHTML='<h2>공개된 시설 관리 기록</h2><p class="sub">기록을 불러오지 못했어요.</p>'})
 if(facility)animate('building',()=>1)
 if(analysis)all('main input').forEach(el=>{let k=(state.place||'')+el.id;el.checked=!!state[k];el.onchange=()=>{state[k]=el.checked;save()}})}
function render(){
 cleanup();cleanup=()=>{};dialog.close();route=location.hash.slice(2);if(route.startsWith('apartment/')){state.place=decodeURIComponent(route.slice(10));route='apartment'}
 $('header').innerHTML=link('','<svg viewBox="0 0 42 48" aria-hidden="true"><path fill="#076bff" d="M21 1 0 20h6.5v26.5h29V20H42Z"/><path fill="#fff" d="M21 21c-3.6 5.4-7.6 9.2-7.6 12.9a7.6 7.6 0 0015.2 0c0-3.7-4-7.5-7.6-12.9Z"/></svg>水ZIP','logo')+'<nav>'+Object.entries(menu).map(([k,v])=>link(k,v,route.startsWith(k)?'active':'')).join('')+'</nav><div class="row"><a href="#/favorites" aria-label="관심 단지">'+ico('heart')+'</a><a href="#/recent" aria-label="최근 검색">'+ico('clock-3')+'</a></div>'
 $('footer').innerHTML='Water Living Check · 가상 체험 및 내 측정 기록'+link('sources','자료 출처와 계산 기준')+''
 ;({search,map:search,recent:search,favorites:search,apartment,measure,compare,experience,'experience/simultaneous':experience,analysis:info,quality:info,facility:info,sources:info}[route]||home)()
 icons();scrollTo(0,0)}
window.onhashchange=render;render()
initData().then(info=>{if(info.apartments||info.rules||info.wq)render()}).catch(()=>{})
