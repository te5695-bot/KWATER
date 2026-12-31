/* SuZIP: VWorld browser key is entered at runtime, never checked into the repo. */
(function(){
 'use strict';
 const storageKey='suzip.vworld.key.v1';
 const read=()=>{if(window.SUZIP_VWORLD_KEY)return window.SUZIP_VWORLD_KEY;try{return localStorage.getItem(storageKey)||''}catch{return ''}};
 const save=k=>{try{k?localStorage.setItem(storageKey,k):localStorage.removeItem(storageKey)}catch{}};
 const valid=k=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(k);
 const mk=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt)el.textContent=txt;return el};
 function attach(options){
  const wrap=document.querySelector('.mapwrap'),tools=document.querySelector('.maptop');if(!wrap||!tools)return null;
  const toolbar=mk('div','vw-toolbar'),actual=mk('button','','실제 지도'),summary=mk('button','','급수환경 지도'),settings=mk('button','vw-settings','API 설정'),status=mk('span','vw-status','브이월드 · 인증키 설정 필요');
  status.setAttribute('role','status');actual.type=summary.type=settings.type='button';actual.setAttribute('aria-pressed','false');summary.setAttribute('aria-pressed','true');toolbar.append(actual,summary,status,settings);if(options.geocodeResults){const locate=mk('button','','검색 결과 위치 찾기 (최대 10곳)');locate.type='button';locate.onclick=()=>{if(!mode){switchActual();return}send('locateRows',rows.slice(0,10));};toolbar.insertBefore(locate,settings)}tools.after(toolbar);
  const iframe=mk('iframe','vw-live');iframe.hidden=true;iframe.title='브이월드 실제 지도';wrap.append(iframe);
  let mode=false,ready=false,started=false,selection=null,rows=[],timer=null;
  const send=(type,data)=>{if(ready&&iframe.contentWindow)iframe.contentWindow.postMessage({suzipVworld:true,type,data},location.origin)};
  function switchSummary(msg){mode=false;iframe.hidden=true;actual.setAttribute('aria-pressed','false');summary.setAttribute('aria-pressed','true');status.textContent=msg||'공개 자료 기반 · 급수환경 지도';}
  function switchActual(){
   if(!valid(read())){openSettings(true);return}
   mode=true;iframe.hidden=false;actual.setAttribute('aria-pressed','true');summary.setAttribute('aria-pressed','false');
   status.textContent=ready?'브이월드 · 실제 지도':'브이월드 지도 연결 중…';
   if(!started){started=true;iframe.src='vworld-view.html';clearTimeout(timer);timer=setTimeout(()=>{if(!ready){started=false;switchSummary('지도 API 연결 실패 · 인증 도메인 확인');}},18000)}
   else if(ready){send('resize');send('rows',rows);if(selection)send('select',selection)}
  }
  function openSettings(connect){
   let d=document.querySelector('.vw-key-dialog');if(d)d.remove();
   d=mk('dialog','vw-key-dialog'); const form=mk('form'),h=mk('h3','','브이월드 지도 연결'),p=mk('p','','발급받은 개발키를 입력하세요. 이 브라우저에만 저장하며 GitHub와 사이트 소스에는 포함하지 않습니다. 브라우저용 키는 등록 도메인에서만 사용하세요.'),input=mk('input');
   input.id='vw-api-key';input.name='vworld-key';input.type='password';input.placeholder='브이월드 인증키';input.autocomplete='off';input.value=read();input.required=true;input.setAttribute('aria-label','브이월드 인증키');
   const msg=mk('p','','');msg.setAttribute('role','status');const link=mk('a','','인증키 관리');link.href='https://www.vworld.kr/mypo/mypo_apiKey_s001.do';link.target='_blank';link.rel='noopener';
   const actions=mk('div','vw-actions'),cancel=mk('button','','취소'),remove=mk('button','','키 삭제'),submit=mk('button','','저장 및 연결');cancel.type=remove.type='button';submit.type='submit';actions.append(remove,cancel,submit);
   form.append(h,p,link,input,msg,actions);d.append(form);document.body.append(d);cancel.onclick=()=>d.close();remove.onclick=()=>{save('');ready=started=false;iframe.removeAttribute('src');clearTimeout(timer);switchSummary('인증키 삭제됨');d.close()};
   form.onsubmit=e=>{e.preventDefault();const k=input.value.trim();if(!valid(k)){msg.textContent='브이월드 개발키 형식을 확인해 주세요.';return}save(k);ready=started=false;iframe.removeAttribute('src');clearTimeout(timer);d.close();switchActual()};d.showModal();input.focus();
  }
  actual.onclick=switchActual;summary.onclick=()=>switchSummary();settings.onclick=()=>openSettings(true);if(valid(window.SUZIP_VWORLD_KEY||''))settings.hidden=true;
  window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==iframe.contentWindow||!e.data?.suzipVworld)return;const {type,data}=e.data;if(type==='ready'){ready=true;clearTimeout(timer);status.textContent='브이월드 · 실제 지도';send('rows',rows);if(selection)send('select',selection);send('resize')}else if(type==='error'){ready=started=false;clearTimeout(timer);switchSummary(data||'브이월드 연결 실패 · API 설정 확인')}else if(type==='status'){if(mode)status.textContent=data}else if(type==='pick'){options.onPick?.(data)}});
  // Existing map controls keep their original SVG event handlers in summary mode.
  for(const [selector,cmd] of [[options.zoomIn,'in'],[options.zoomOut,'out'],[options.zoomReset,'reset']]){const b=document.querySelector(selector);if(b)b.addEventListener('click',e=>{if(mode){e.stopImmediatePropagation();send('zoom',cmd)}},true)}
  if(valid(read()))switchActual();
  return {rows(list){rows=Array.isArray(list)?list:[];send('rows',rows)},select(item){selection=item||null;send('select',selection)},showSummary(){switchSummary()},isActual(){return mode}};
 }
 window.SUZIPVworld={attach};
})();
