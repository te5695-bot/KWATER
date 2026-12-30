import './style.css'
import {createIcons,Heart,Clock3,MapPin,Map,Search,ArrowRight,RotateCcw,Play,Pause,Maximize,Droplets,Timer,Building2,ChevronLeft,Settings2,Scan,RefreshCw} from 'lucide'
import {display} from './visual.js'
import {duration,fill,median,network} from './math.mjs'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],main=$('main'),dialog=$('dialog')
const ico=n=>'<i data-lucide="'+n+'"></i>',icons=()=>createIcons({icons:{Heart,Clock3,MapPin,Map,Search,ArrowRight,RotateCcw,Play,Pause,Maximize,Droplets,Timer,Building2,ChevronLeft,Settings2,Scan,RefreshCw}})
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const fmt=n=>+n.toFixed(2),link=(path,text,cls='')=>'<a class="'+cls+'" href="#/'+path+'">'+text+'</a>',btn=(id,text,cls='soft')=>'<button id="'+id+'" class="'+cls+'">'+text+'</button>'
let state=JSON.parse(localStorage.getItem('wlc3')||'null')||{cap:2,rate:1,slots:[{q:6},{q:10}],recent:[],fav:[],logs:[],place:'',flow:8}
const save=()=>localStorage.setItem('wlc3',JSON.stringify(state)),go=p=>location.hash='/'+p
const names=['현재 집','이사 예정지','후보 단지'],menu={search:'아파트 찾기',experience:'3D 물줄기 체험',quality:'수질 확인',compare:'우리 집과 비교',measure:'직접 측정'}
let route,cleanup=()=>{},q0=''
const title=(name,side='',tag='')=>'<div class="row top"><div class="row"><h1>'+name+'</h1>'+(tag?'<span class="badge">'+tag+'</span>':'')+'</div>'+side+'</div>'
function page(html){main.innerHTML='<section class="page">'+html+'</section>'}
const place=()=>esc(state.place||'단지를 선택해 주세요')
const searchbar=()=>'<form class="search">'+ico('map-pin')+'<input aria-label="아파트 검색" maxlength="60" placeholder="아파트 이름이나 주소를 입력해 주세요" autocomplete="off"><button aria-label="검색">'+ico('search')+'</button><div class="results"></div></form>'
function home(){main.innerHTML=`<section class="hero"><div class="copy"><h1>이사하기 전,<br>우리 집 <span class="blue">물</span>부터 확인하세요.</h1><p>아파트 수질과 물 사용 환경을 한곳에서 확인하세요.</p>${searchbar()}<div class="row">${link('compare','우리 집과 비교하기 '+ico('arrow-right'),'primary')}${link('map',ico('map')+'지도에서 찾기','blue')}</div></div><a class="tower" href="#/facility" aria-label="아파트 급수시설 3D 보기"></a></section>
<section class="services"><h2>어떤 것이 궁금하세요?</h2><div class="grid">${[['experience','물이 잘 나올까요?','3D 물줄기 체험하기'],['compare','지금 집보다 좋을까요?','우리 집과 비교하기']].map(([p,h,a])=>link(p,'<span class="art"></span><b>'+h+'</b><span class="row">'+a+ico('arrow-right')+'</span>','feature')).join('')}</div><div class="grid tri">${[['quality','droplets','수질과 녹물 확인'],['measure','timer','현장에서 직접 측정'],['facility','building-2','배관과 저수조 관리']].map(([p,i,t])=>link(p,ico(i)+t,'tile')).join('')}</div></section>`;wireSearch()}
const samples=['청주 가상단지 · 솔빛마을','청주 가상단지 · 무심천뷰','서울 가상단지 · 한강마을','세종 가상단지 · 나래마을','부산 가상단지 · 바다마을']
const db=[...samples]
function choose(n){if(!n)return;state.place=n;state.recent=[n,...state.recent.filter(v=>v!==n)].slice(0,15);save();go('apartment/'+encodeURIComponent(n))}
function list(el,items,add=''){el.innerHTML=items.map(n=>'<button type="button" class="item">'+esc(n)+'<small>'+(samples.includes(n)?'가상 단지':'내가 등록한 단지')+'</small></button>').join('')+(add?'<button class="item blue" type="button">‘'+esc(add)+'’ 직접 등록</button>':'');el.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>choose(items[i]||add))}
function wireSearch(){let form=$('.search'),input=form.querySelector('input'),out=$('.results')
 function show(){let val=input.value.trim(),arr=[...new Set([...state.recent,...state.fav,...db])].filter(n=>n.replaceAll(' ','').includes(val.replaceAll(' ',''))).slice(0,7);list(out,arr,arr.includes(val)?'':val)}
 input.onfocus=input.oninput=show;form.onsubmit=e=>{e.preventDefault();show();out.querySelector('button')?.click()};form.onfocusout=()=>setTimeout(()=>{if(!form.contains(document.activeElement))out.innerHTML=''},160)}
function search(){let map=route==='map'
 page(title(map?'지도에서 찾기':menu[route]|| (route==='favorites'?'관심 단지':'최근 검색'))+(map?'<form id="map" class="row"><input placeholder="지역명 또는 아파트명" required maxlength="60"><button class="primary">네이버 지도에서 검색</button></form><p class="sub">지도에서 찾은 이름이나 주소를 아래에 입력해 등록하세요.</p>':'')+searchbar()+'<p class="sub">가상 예시와 직접 등록한 단지에서 검색합니다. 전국 단지 DB는 연결되지 않았어요. 동·호수는 입력하지 마세요.</p><div class="grid"><div class="panel"><h2>최근 검색</h2><div id="recent"></div></div><div class="panel"><h2>관심 단지</h2><div id="fav"></div></div></div><div class="panel spaced"><h2>가상 단지 둘러보기</h2><div id="samples"></div></div>')
 wireSearch();for(let [id,items] of [['recent',state.recent],['fav',state.fav],['samples',samples]]){list($('#'+id),items);if(!items.length)$('#'+id).innerHTML='<p>아직 기록이 없어요.</p>'}
 if(map)$('#map').onsubmit=e=>{e.preventDefault();window.open('https://map.naver.com/p/search/'+encodeURIComponent($('#map input').value),'_blank','noopener')}}
const viewport=(i,label='',type='')=>'<div class="scene '+type+'" id="scene'+i+'"><canvas></canvas><span class="load">3D 준비 중</span>'+label+'</div>'
const latest=()=>state.logs.find(l=>l.name===state.place&&l.tap==='욕실 샤워기')
function apartment(){let fav=state.fav.includes(state.place),l=latest()
 page(title(place(),btn('favorite',ico('heart')+(fav?'관심 해제':'관심 등록')),samples.includes(state.place)?'가상 단지':'직접 등록')+`<div class="row">${btn('current','현재 집으로 설정')}${btn('future','이사 예정지로 설정')}${link('compare','두 집 비교','primary')}</div><div class="grid tri">${[['물이 잘 나오나요?',l?'내 샤워기 측정 기록 '+fmt(l.q)+' L/min':'세대 유량·수압 측정자료가 없어요.',link('measure','직접 측정','primary')+link('experience','3D 체험','soft')],['물이 깨끗한가요?','검사 지점과 검사일을 확인할 자료가 없어요.',link('quality','수질 항목 보기','soft')],['관리가 잘 되고 있나요?','급수방식과 배관 교체·저수조 청소 기록 확인이 필요해요.',link('facility','시설 확인','soft')]].map(([h,p,a])=>'<div class="panel"><h2>'+h+'</h2><p>'+p+'</p><div class="row">'+a+'</div></div>').join('')}</div><div class="panel spaced"><h2>계약 전 확인하기</h2><p>냉수와 온수를 번갈아 틀어 보고 주방 수도를 함께 쓸 때도 비교해 보세요.</p>${link('analysis','기록 기반 분석 보기','blue')}</div>`)
 $('#favorite').onclick=()=>{state.fav=fav?state.fav.filter(n=>n!==state.place):[state.place,...state.fav];save();render()}
 ;['current','future'].forEach((id,i)=>$('#'+id).onclick=()=>{state.slots[i]={name:state.place,q:l?.q,source:l?'기록':''};save();go('compare')})}
function edit(i){
 let s=state.slots[i],logs=state.logs.filter(l=>l.tap==='욕실 샤워기')
 dialog.innerHTML=`<form class="stack"><div class="row top"><h2>${names[i]} 설정</h2><button type="button" id="close">닫기</button></div><label>단지명 또는 별칭<input id="nm" maxlength="60" list="places" value="${esc(s.name)}" placeholder="동·호수 제외"></label><datalist id="places">${[...new Set([...state.recent,...state.fav,...db])].map(n=>'<option value="'+esc(n)+'">').join('')}</datalist>
 <label>자료 구분<select id="src"><option value="">측정자료 없음</option><option value="가상">가상 체험</option><option value="입력">내 측정값 입력</option>${logs.map((l,j)=>'<option value="'+j+'">'+esc(l.name)+' · '+fmt(l.q)+' L/min · '+esc(l.temp+' '+l.open+' '+l.time)+'</option>').join('')}</select></label><label>샤워기 유량 (L/min)<input id="val" type="number" min=".1" max="100" step="any" required></label><small>같은 샤워기, 온도, 개방 조건의 기록을 사용하세요. 입력한 값은 이 기기에만 저장됩니다.</small><button class="primary">비교에 적용</button>${link('measure','직접 측정하기','blue')}</form>`
 let src=$('#src'),v=$('#val'),n=$('#nm');src.value=s.q?(s.source==='기록'?'입력':s.source||'가상'):''
 src.onchange=()=>{v.disabled=!src.value;let l=logs[src.value];v.readOnly=!!l;v.value=l?l.q:src.value==='가상'?[6,10,8][i]:'';if(l)n.value=l.name}
 src.onchange();if(s.q)v.value=s.q;n.oninput=()=>{src.value='';src.onchange()}
 $('#close').onclick=()=>dialog.close();dialog.querySelector('form').onsubmit=e=>{e.preventDefault();state.slots[i]={name:n.value.trim(),q:v.disabled?null:+v.value,source:logs[src.value]?'기록':src.value};save();dialog.close();render()};dialog.showModal()}
function compare(){
 let slots=state.slots,cap=state.cap,valid=slots.every(s=>s.q),sim=slots.some(s=>s.q&&(!s.source||s.source==='가상')),times=slots.map(s=>s.q?duration(cap,s.q):0),total=Math.max(...times),diff=fmt(total-Math.min(...times)),triple=slots.length===3
 page(title('물줄기 비교','<div class="row"><b>물통 크기</b><div class="seg">'+[2,5,10].map(n=>btn('cap'+n,n+'L',n===cap?'selected':'')).join('')+'</div></div>',!valid?'추가 확인 필요':sim?'가상 비교 체험':'사용자 측정값 비교')+`<div class="grid duo ${triple?'tri':''}">${slots.map((s,i)=>'<div class="view">'+viewport(i,'<button class="label" id="edit'+i+'">'+names[i]+(s.name?'<small>'+esc(s.name)+'</small>':'')+'<b>'+(s.q?fmt(s.q)+' L/min':'값 설정')+'</b><small>'+(s.q?(s.source||'가상')+' · 수정':'측정자료 없음')+'</small></button><span class="reading"></span>')+'<div class="base">'+cap+'L 충전 시간<b>'+(s.q?fmt(times[i])+'초':'미확인')+'</b></div></div>').join('')}</div>
 <div class="bar">${btn('reset',ico('rotate-ccw'),'')}${btn('play','','primary')}<input aria-label="재생 시간" id="seek" type="range" min="0" max="${total}" step=".01" value="0"><b id="time"></b><select id="speed" aria-label="재생 속도"><option value="1">1×</option><option value="2">2×</option><option value="5">5×</option></select>${btn('full',ico('maximize'),'')}</div>
 <div class="center"><h2>${!valid?'측정값을 입력하거나 가상 조건을 선택하세요.':(triple?'가장 빠른 집과 느린 집은 ':'같은 물통을 채우는 데 ')+'<span class="blue">'+diff+'초</span> 차이가 나요.'}</h2><div class="row center">${slots.map((s,i)=>btn('set'+i,names[i]+' 설정')).join('')}${btn('swap',ico('refresh-cw')+'좌우 교체')}${btn('third',triple?'세 번째 단지 빼기':'+ 단지 추가')}${link('measure','직접 측정','blue')}</div><p class="sub">같은 샤워기에서 유량만 바꾼 체험입니다. 세대 수압이나 수질을 판정하지 않습니다.</p></div><details class="panel"><summary>시설과 수질 비교</summary><div class="scroll"><table><tr><th>확인 항목</th>${slots.map((s,i)=>'<th>'+esc(s.name||names[i])+'</th>').join('')}</tr>${['급수방식','배관 교체','수질검사 지점·결과','최근 공사'].map(t=>'<tr><td>'+t+'</td>'+slots.map(()=>'<td>공식 자료 미연결</td>').join('')+'</tr>').join('')}</table></div>${link('analysis','확인할 질문 보기','blue')}</details>`)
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
 for(let n of [2,5,10])$('#cap'+n).onclick=()=>{state.cap=n;save();render()}
 $('#swap').onclick=()=>{[slots[0],slots[1]]=[slots[1],slots[0]];save();render()}
 $('#third').onclick=()=>{triple?slots.pop():slots.push({});save();render();if(!triple)edit(2)}
}
function animate(mode,get){let v=display($('#scene0'),mode),frame,t=0,last=performance.now()
 function loop(now){let q=get();if(q)t+=(now-last)/1000;last=now;v.draw(t,q,mode==='room'?(t*q/120)%1:0);frame=requestAnimationFrame(loop)}loop(last);cleanup=()=>{cancelAnimationFrame(frame);v.stop()};$('#camera').onclick=v.reset}
function experience(){
 let multi=route.includes('simultaneous'),q=state.flow,on=true
 page(title(multi?'동시 물 사용 체험':'3D 물줄기 체험',link(multi?'experience':'experience/simultaneous',multi?'혼자 샤워하기':'동시 사용 체험','soft'),'가상 체험')+`<div class="grid split"><div><div class="view">${viewport(0,'<div class="label">샤워기 유량<b id="flow"></b></div>')}<div class="base">${btn('water','물 끄기','primary')}${btn('camera',ico('scan')+'시점 초기화','')}</div></div><p class="sub">드래그로 회전하고 휠이나 두 손가락으로 확대하세요. 물통은 가득 차면 다시 채워집니다.</p></div>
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
 page(title('현장 직접 측정',link('search',place(),'soft'))+`<div class="grid"><section class="panel stack"><div class="grid">${select('tap','측정 위치','욕실 샤워기|세면대|주방 수도꼭지')}${select('temp','물 온도','냉수|온수|혼합수')}${select('open','개방 정도','완전 개방|부분 개방')}${select('use','사용 조건','단독 사용|동시 사용')}</div><label>용기 용량 (L)<input type="number" id="lit" min=".01" max="100" step="any" value="2" required></label><div class="row">${[.5,1,2].map((x,i)=>btn('lit'+i,x+' L')).join('')}</div><p>물을 일정하게 틀고 용기를 받치는 순간 시작하세요. 가득 차면 종료하세요. 같은 조건으로 3회 측정하면 중앙값을 사용합니다.</p></section>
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
 $('#store').onclick=()=>{if(!q||start)return;let l={name:state.place||'내 측정',q,time:new Date().toLocaleString('ko-KR'),samples:vals,lit:+lit.value}
 for(let k of ['tap','temp','open','use'])l[k]=$('#'+k).value
 state.logs.unshift(l);save();render();$('#logs').scrollIntoView()}
 $('#logs').innerHTML=state.logs.map((l,i)=>`<div class="spaced"><b>${esc(l.name)} · ${fmt(l.q)} L/min</b><p>${esc([l.time,l.tap,l.temp,l.open,l.use].join(' · '))}</p><div class="row">${btn('demo'+i,'3D 체험')}${l.tap==='욕실 샤워기'?btn('use'+i,'현재 집 적용')+btn('next'+i,'이사 예정지 적용'):''}${btn('del'+i,'삭제','')}</div></div>`).join('')||'<p>저장한 기록은 이 브라우저에서만 볼 수 있어요.</p>'
 state.logs.forEach((l,i)=>{$('#demo'+i).onclick=()=>{state.flow=l.q;save();go('experience')};['use','next'].forEach((id,j)=>{if($('#'+id+i))$('#'+id+i).onclick=()=>{state.slots[j]={name:l.name,q:l.q,source:'기록'};save();go('compare')}});$('#del'+i).onclick=()=>{state.logs.splice(i,1);save();render()}})}
function info(){
 const quality=route==='quality',facility=route==='facility',analysis=route==='analysis'
 let water='<a class="soft" target="_blank" rel="noopener" href="https://www.ilovewater.or.kr/">물사랑누리집 · 수질검사 신청 안내</a>',apt='<a class="soft" target="_blank" rel="noopener" href="https://www.k-apt.go.kr/">K-apt 공동주택관리정보</a>'
 page(title(quality?'수질과 녹물 확인':facility?'급수시설 관리':analysis?'입주 전 확인할 점':'자료 출처와 계산 기준',link('search',place(),'soft'),'추가 확인 필요')+(quality?`<div class="panel"><h2>우리 집 수도꼭지에서 검사했나요?</h2><p>검사 지점, 검사일, 항목별 결과가 연결되지 않았어요. 지역 정수장 결과와 세대 수도꼭지 결과는 구분해야 합니다. 맑아 보이는 물도 눈으로 음용 안전성을 판단할 수 없어요.</p>${water}</div><div class="grid spaced">${['탁도|물의 맑은 정도','철|녹물 관련 항목','망간|착색·침전물 관련 항목','잔류염소|소독 상태','일반세균|위생 상태','총대장균군|미생물 오염 관련 항목','pH|산성·알칼리성 정도'].map(t=>'<div class="panel row"><b class="blue">'+t.split('|')[0]+'</b>'+t.split('|')[1]+' · 결과 미확인</div>').join('')}</div>${link('facility','배관과 저수조 확인','primary')}`:facility?`<div class="grid split"><div class="view">${viewport(0,'<span class="reading">설명용 가상 모델</span>','building')}<div class="base">급수 경로${btn('camera','시점 초기화','soft')}</div></div><div class="panel"><h2>관리사무소에 물어보세요</h2><p>이 단지의 급수방식과 건물 연식은 확인되지 않았어요. 아래 항목을 눌러 확인할 내용을 살펴보세요.</p>${['저수조|저수조가 있다면 최근 청소일과 수질검사 기록을 요청하세요.','펌프|어느 층까지 같은 펌프를 쓰나요? 최근 점검일과 고장 이력을 확인하세요.','급수배관|공용관과 세대 내부 배관을 나눠 교체 범위와 공사 날짜를 물어보세요.','최근 공사|최근 단수나 배관 세척 이후 녹물 문의가 있었나요?'].map(t=>'<details><summary>'+t.split('|')[0]+' · 미확인</summary>'+t.split('|')[1]+'</details>').join('')}${apt}</div></div>`:analysis?`<div class="panel stack"><h2>내 기록으로 살펴보기</h2><p>${latest()?'최근 샤워기 유량 '+fmt(latest().q)+' L/min · 2L 충전 '+fmt(120/latest().q)+'초':'선택한 단지의 샤워기 측정 기록이 없어요.'} 공개 기록만으로 이 집의 수압을 판단할 수 없습니다.</p><h2>어떤 조건에서 달라지나요?</h2><p>주방 물을 함께 틀었을 때만 약해진다면 공통 배관의 흐름 저항을, 온수만 약하다면 온수 설비를 확인해 보세요. 원인을 확정하려면 추가 측정이 필요합니다. 연결된 국내 사례 자료는 없습니다.</p>${['냉수와 온수를 같은 용기로 각각 측정','주방을 함께 쓸 때와 혼자 쓸 때 비교','관리사무소에 펌프 점검일과 배관 교체 범위 문의','첫물의 색과 냄새, 세면대 배수 확인'].map((v,i)=>'<label class="row"><input type="checkbox" id="check'+i+'">'+v+'</label>').join('')}<div class="row">${link('facility','3D로 급수 경로 보기','primary')}${link('measure','직접 측정','soft')}</div></div>`:`<div class="panel stack"><h2>자료 범위</h2><p>전국 단지 DB, 수질검사, 시설관리 API는 연결되지 않았습니다. 검색 예시는 모두 가상이며 직접 등록한 이름과 측정값은 브라우저에 저장됩니다. 외부 사이트에서 원문을 확인하세요.</p><div class="row">${water}${apt}</div><h2>계산 방식</h2><p>유량(L/min) = 60 × 용량(L) ÷ 측정 시간(초). 충전 시간(초) = 60 × 용량 ÷ 유량. 초기 6·10 L/min은 가상값입니다. 입자 모양은 설명용이며 용량과 시간은 계산값을 사용합니다.</p><p>동시 사용은 Darcy–Weisbach 공통관 손실과 각 기구 유량이 잔여수두의 제곱근에 비례한다는 가정으로 계산합니다. 실제 배관망 해석이나 수압 실측을 대신할 수 없습니다.</p></div>`))
 if(facility)animate('building',()=>1)
 if(analysis)all('main input').forEach(el=>{let k=state.place+el.id;el.checked=!!state[k];el.onchange=()=>{state[k]=el.checked;save()}})}
function render(){
 cleanup();cleanup=()=>{};dialog.close();route=location.hash.slice(2);if(route.startsWith('apartment/')){state.place=decodeURIComponent(route.slice(10));route='apartment'}
 $('header').innerHTML=link('','<svg viewBox="0 0 42 48"><path fill="#076bff" d="M21 0C15 10 2 21 2 30a19 18 0 0038 0C40 21 26 8 21 0Z"/><path fill="white" d="M10 42V28h6V16h11v10h5v16h-9v-8h-4v8Z"/><path stroke="#076bff" stroke-width="3" d="M20 20v4m4-4v4m-4 3v4m4-4v4m-11 0v4m16-4v4"/></svg>Water Living Check','logo')+'<nav>'+Object.entries(menu).map(([k,v])=>link(k,v,route.startsWith(k)?'active':'')).join('')+'</nav><div class="row"><a href="#/favorites" aria-label="관심 단지">'+ico('heart')+'</a><a href="#/recent" aria-label="최근 검색">'+ico('clock-3')+'</a></div>'
 $('footer').innerHTML='Water Living Check · 가상 체험 및 내 측정 기록'+link('sources','자료 출처와 계산 기준')+''
 ;({search,map:search,recent:search,favorites:search,apartment,measure,compare,experience,'experience/simultaneous':experience,analysis:info,quality:info,facility:info,sources:info}[route]||home)()
 icons();scrollTo(0,0)}
window.onhashchange=render;render()
