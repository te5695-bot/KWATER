/* Public apartment search: name and legal locality only, never unit/room numbers. */
(function(root){
 const norm=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[\s\-·ㆍ.,()\[\]]/g,'');
 const labels={all:'전체',name:'아파트명',dong:'동(읍·면)'};
 const placeholders={all:'아파트명·지역명·주소로 검색',name:'아파트명을 입력하세요',dong:'동·읍·면 이름을 입력하세요 (예: 복대동)'};
 const match=(s,q)=>!s||!q?-1:s===q?1000:s.startsWith(q)?800-Math.min(100,s.length-q.length):s.includes(q)?500-Math.min(100,s.indexOf(q)):-1;
 const localityBase=s=>s.replace(/(?:동|읍|면|리)$/,'');
 function score(row,query,mode='all'){
  const q=norm(query);if(!q)return 0;
  const name=norm(row.name),dong=norm(row.emd),area=norm([row.sido,row.sigg,row.emd].filter(Boolean).join(' '));
  const nameScore=match(name,q),dongScore=match(dong,q),base=localityBase(dong);
  if(mode==='name')return nameScore;
  if(mode==='dong'){
   if(!dong)return -1;
   if(dongScore>=0)return dongScore;
   if(q===base&&base)return 950;
   if(q.length>dong.length&&area.endsWith(q))return 990;
   const terms=String(query).trim().split(/\s+/).map(norm).filter(Boolean);
   if(terms.length>1&&terms.every(t=>area.includes(t))&&terms.some(t=>match(dong,t)>=0||t===base))return 850;
   return -1;
  }
  return Math.max(nameScore,dongScore,match(area,q)-100,match(norm(row.road),q)-150,match(norm(row.jibun),q)-150);
 }
 const collator=new Intl.Collator('ko',{numeric:true,sensitivity:'base'});
 function rank(rows,query,mode='all',get=x=>x){
  return rows.map((row,i)=>{const x=get(row);return {row,x,i,score:score(x,query,mode)}}).filter(v=>v.score>=0)
   .sort((a,b)=>b.score-a.score||collator.compare(a.x.name||'',b.x.name||'')||collator.compare([a.x.sido,a.x.sigg,a.x.emd].join(' '),[b.x.sido,b.x.sigg,b.x.emd].join(' '))||a.i-b.i).map(x=>x.row);
 }
 let promise,byId=new Map();
 function load(){
  return promise||(promise=fetch('/data/apt-search-index.json').then(r=>{if(!r.ok)throw Error('index');return r.json()}).then(rows=>{const data=rows.map(([id,name,sido,sigg,emd,road,jibun])=>({id,name,sido,sigg,emd,road,jibun}));byId=new Map(data.map(x=>[x.id,x]));return data}).catch(e=>{promise=null;throw e}));
 }
 function modes(initial='all',onChange=()=>{}){
  const el=document.createElement('div');el.className='apt-search-modes';el.setAttribute('role','group');el.setAttribute('aria-label','아파트 검색 기준');
  let current=labels[initial]?initial:'all';
  for(const [key,label] of Object.entries(labels)){
   const b=document.createElement('button');b.type='button';b.dataset.mode=key;b.className='apt-search-mode';b.textContent=label;b.setAttribute('aria-pressed',String(key===current));
   b.onclick=()=>{current=key;el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.mode===key)));onChange(key)};el.append(b);
  }return el;
 }
 function fill(container,rows,onPick,query,mode){
  container.replaceChildren();if(!query.trim())return;
  const heading=document.createElement('div');heading.className='apt-suggest-heading';heading.textContent=labels[mode]+' 검색 · 관련도순 · '+rows.length.toLocaleString('ko-KR')+'개 단지';container.append(heading);
  for(const r of rows.slice(0,12)){
   const b=document.createElement('button');b.type='button';b.className='apt-suggest-option item';const name=document.createElement('b'),loc=document.createElement('small');name.textContent=r.name;loc.textContent=[r.sido,r.sigg,r.emd].filter(Boolean).join(' ')+(r.road?' · '+r.road:'');b.append(name,loc);b.onclick=()=>onPick(r.id);container.append(b);
  }
  if(!rows.length){const p=document.createElement('div');p.className='apt-suggest-heading';p.textContent='일치하는 아파트가 없습니다. 검색어를 바꿔보세요.';container.append(p)}
 }
 function attachForm(form,input,out,options={}){
  if(form.dataset.aptSearchAttached)return;form.dataset.aptSearchAttached='1';let mode='all',tick=0,rows=[],open=false,composing=false;
  const originalPlaceholder=input.placeholder,select=options.typeSelect;
  const strip=modes('all',m=>{mode=m;input.placeholder=m==='all'?originalPlaceholder:placeholders[m];input.focus();if(m==='all'){tick++;out.replaceChildren();input.dispatchEvent(new Event('input',{bubbles:true}));}else show()});
  form.parentNode.insertBefore(strip,form);if(options.publicMode&&select)strip.hidden=select.value!=='apartment';
  if(select)select.addEventListener('change',()=>{strip.hidden=select.value!=='apartment';tick++;out.replaceChildren()});
  function active(){return mode!=='all'&&(!select||select.value==='apartment')}
  function pick(id){location.href='/dashboard.html?only=explore&apt='+encodeURIComponent(id)+'#explore'}
  async function show(){const q=input.value.trim(),rev=++tick;rows=[];open=!!q;out.replaceChildren();if(!q)return;
   const pending=document.createElement('div');pending.className='apt-suggest-heading';pending.textContent='아파트 검색 중…';out.append(pending);
   try{const data=await load();if(rev!==tick||!form.isConnected||!active()||!open)return;rows=rank(data,q,mode);fill(out,rows,pick,q,mode)}catch{if(rev===tick)pending.textContent='검색 자료를 불러오지 못했습니다.'}
  }
  for(const event of ['input','focus'])input.addEventListener(event,e=>{if(active()){e.stopImmediatePropagation();if(!composing)show()}},true);
  input.addEventListener('compositionstart',()=>composing=true);
  input.addEventListener('compositionend',()=>{composing=false;if(active())show()});
  form.addEventListener('submit',e=>{if(!active())return;e.preventDefault();e.stopImmediatePropagation();if(rows[0])pick(rows[0].id);else if(input.value.trim())location.href='/dashboard.html?only=explore&mode='+mode+'&q='+encodeURIComponent(input.value.trim())+'#explore'},true);
  form.addEventListener('focusout',()=>setTimeout(()=>{if(active()&&!form.contains(document.activeElement)&&!strip.contains(document.activeElement)){tick++;open=false;out.replaceChildren()}},170));
  input.addEventListener('keydown',e=>{if(active()&&e.key==='ArrowDown'){const b=out.querySelector('button');if(b){e.preventDefault();b.focus()}}else if(active()&&e.key==='Escape'){tick++;open=false;out.replaceChildren()}});
  strip.addEventListener('pointerenter',()=>{load().catch(()=>{})},{once:true});
  load().catch(()=>{});
 }
 const api={norm,score,rank,labels,placeholders,load,lookup:id=>byId.get(id),modes,fill,attachForm};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SUZIPAptSearch=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
  const scan=()=>{for(const form of document.querySelectorAll('form.search:not([data-apt-search-attached])')){const input=form.querySelector('input'),out=form.querySelector('.results');if(input&&out)attachForm(form,input,out)}
   const pub=document.querySelector('form#search:not([data-apt-search-attached])');if(pub&&pub.querySelector('#query')){const out=document.createElement('div');out.className='apt-public-results';pub.append(out);attachForm(pub,pub.querySelector('#query'),out,{publicMode:true,typeSelect:pub.querySelector('#type')})}
  };
  scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});
 });
})(typeof window==='undefined'?globalThis:window);
