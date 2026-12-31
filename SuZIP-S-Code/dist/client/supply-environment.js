/* Verified public statistics, not predictions of individual fixture performance. */
window.SUZIPSupply=(()=>{
 const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const n=v=>Number.isFinite(v)?v.toLocaleString('ko-KR'):'—';
 // Publicly checked 2024 local-government water supply statistics.
 const cities=[
 {name:'고양시',match:/고양시/,supply:317,capacity:492000,capacityUnit:'톤/일',coverage:99.8,url:'https://water.goyang.go.kr/introduce/general.do'},
 {name:'구미시',match:/구미시/,supply:374.4,capacity:264300,capacityUnit:'㎥/일',daily:167969,coverage:99.8,url:'https://www.gumi.go.kr/portal/contents.do?mid=0306030800'}
 ];
 // K-water, 2024 national waterworks statistics: household water use, not supply or pressure.
 const use={'전국':196.6,'서울특별시':196.4,'부산광역시':170.5,'대구광역시':197.2,'광주광역시':201.7,'세종특별자치시':190.5,'경기도':198.6,'충청남도':199.1,'인천광역시':191.3,'대전광역시':199.2,'울산광역시':193,'전라남도':187.2,'경상북도':205,'강원특별자치도':209.3,'강원도':209.3,'충청북도':212.5,'전북특별자치도':201.6,'전라북도':201.6,'경상남도':187.1,'제주특별자치도':271.8,'제주도':271.8};
 // 2024 regional average persons per general household, Statistics Korea census.
 const persons={'서울특별시':2.1,'부산광역시':2.1,'대구광역시':2.2,'인천광역시':2.3,'광주광역시':2.2,'대전광역시':2.1,'울산광역시':2.3,'세종특별자치시':2.4,'경기도':2.3,'강원특별자치도':2.0,'강원도':2.0,'충청북도':2.1,'충청남도':2.1,'전북특별자치도':2.1,'전라북도':2.1,'전라남도':2.1,'경상북도':2.0,'경상남도':2.2,'제주특별자치도':2.3,'제주도':2.3};
 const censusUrl='https://www.kostat.go.kr/boardDownload.es?bid=10820&list_no=443371&seq=9#page=50';
 // K-water 2024 national waterworks outage/frozen-meter full public preview (18 rows).
 const outages={
 '서울특별시':[1148,23079,2001],'부산광역시':[208,1355,93],'대구광역시':[120,273,33],
 '인천광역시':[214,447.7,576],'광주광역시':[130,331,54],'대전광역시':[480,1281,38],
 '울산광역시':[1,1,0],'세종특별자치시':[11,59,23],'경기도':[1223,4062.5,2097],
 '강원특별자치도':[1016,1416.5,314],'강원도':[1016,1416.5,314],'충청북도':[764,804,558],
 '충청남도':[1179,2664,131],'전북특별자치도':[566,999,480],'전라북도':[566,999,480],
 '전라남도':[961,1991,138],'전남광주통합특별시':[1091,2322,192],
 '경상북도':[2589,4046.5,519],'경상남도':[1832,3144.7,79],'제주특별자치도':[495,755,20],'제주도':[495,755,20]
 };
 // Public preview rows only, not the total number of facilities and no assumed supply relationship.
 const boosters={'서울특별시 강북구':['4.19','미아'],'서울특별시 송파구':['가락1 증압장','가락2 증압장','거마 가압장'],'서울특별시 구로구':['개봉'],'서울특별시 종로구':['경내','구기','동숭','명륜','낙산'],'서울특별시 동대문구':['경희'],'서울특별시 강남구':['구룡','도곡','도곡2'],'서울특별시 도봉구':['도봉'],'서울특별시 용산구':['도원','남산1'],'서울특별시 은평구':['독박골1'],'서울특별시 금천구':['동일'],'서울특별시 강서구':['등촌'],'서울특별시 중구':['만리'],'서울특별시 마포구':['만리가압장'],'서울특별시 강동구':['명일 증압장'],'서울특별시 양천구':['목동131']};
 const reservoirs={'서울특별시 노원구':['공릉'],'서울특별시 용산구':['남산'],'서울특별시 양천구':['목동'],'서울특별시 관악구':['봉천11소'],'서울특별시 동작구':['봉천6-2'],'서울특별시 성북구':['성북1']};
 const matched=(data,region)=>Object.keys(data).find(x=>String(region||'').includes(x));
 const lookup=(data,region)=>data[matched(data,region)];
 function age(date){let y=String(date||'').match(/^(\d{4})/);return y&&+y[1]>1900&&+y[1]<=new Date().getFullYear()?new Date().getFullYear()-+y[1]:null}

 // Category-specific assessment protocol. These are project-defined checks, not legal performance grades.
 const profiles={
 apartment:{name:'아파트',focus:'단지 공용 급수 · 고층 급수 구역',checks:[
 ['피크 시간대 공급','출퇴근 동시 사용 시 급수 구역별 말단 동수압·유량이 해당 기구 설계 요구치를 충족'],
 ['공용 급수배관','입상관·공용관의 누수, 막힘, 부식 등 점검 결과가 적합'],
 ['펌프·저수조·감압','급수 구역별 펌프 성능 및 해당 저수조·감압밸브의 점검 결과가 적합'],
 ['급수 연속성','단지별 단수·압력 저하 기록 및 공급 연속성 점검 결과가 적합']]},
 villa:{name:'빌라·투룸 후보',focus:'건물 공용관 · 최상층 직결 또는 가압',checks:[
 ['최상층 동수압','최상층 또는 가장 불리한 말단 기구에서 동시 사용 시 설계 요구치 충족'],
 ['공용관·노후배관','건물 공용 급수관의 누수·막힘·부식 검사 적합'],
 ['직결·가압 설비','직결 시 인입 최저압 확인 또는 가압 방식인 경우 펌프 성능 적합'],
 ['공동 급수 안정성','해당 건물의 동시 사용 및 단수 기록을 확인한 결과 적합']]},
 room:{name:'원룸 후보',focus:'여러 가구의 동시 샤워 · 다가구 공용관',checks:[
 ['동시 샤워 수압','여러 가구의 대표 동시 사용 조건에서 가장 불리한 샤워기 동수압·유량 충족'],
 ['다가구 공용 배관','가구 분기 및 공용관의 누수·막힘·부식 검사 적합'],
 ['가압·급수 방식','확인된 급수 방식과 최상층 공급 여건의 설비 점검 적합'],
 ['시간대별 급수 안정성','해당 건물의 사용 집중 시간대 급수 연속성 확인 적합']]},
 officetel:{name:'오피스텔',focus:'고층·용도 혼합 · 감압 및 급수 구역',checks:[
 ['급수 구역별 말단 압력','고층과 저층의 주거·업무 피크 조건에서 말단 기구 설계 요구치 충족'],
 ['수직 배관과 분기','입상관·용도별 분기 및 배관 누수·부식 검사 적합'],
 ['가압·감압 구역','급수 조닝, 펌프 및 감압밸브 기능 검사 적합'],
 ['혼합 용도 급수 연속성','주거·업무 사용 집중 시 급수 연속성 점검 적합']]},
 retail:{name:'상가',focus:'업종별 피크 수요 · 영업시간 공급',checks:[
 ['업종별 최대 공급','확인된 실제 업종·기구를 기준으로 최대 동시수요에서 압력·유량 충족'],
 ['분기·공용 배관','상가별 분기, 공용 급수관 누수·막힘 검사 적합'],
 ['공급 설비 용량','영업 피크의 공급 용량 및 해당 펌프·밸브 설비 점검 적합'],
 ['영업시간 안정성','영업 피크 및 해당 건물 급수 연속성 점검 적합']]},
 office:{name:'사무실·업무시설',focus:'근무시간 집중 사용 · 층별 화장실',checks:[
 ['근무시간 피크 공급','근무 집중시간 화장실·탕비실 등 말단 기구 동수압·유량 충족'],
 ['층별 급수배관','층별 분기·입상관 누수·막힘·부식 검사 적합'],
 ['층별 가압·감압','업무시설 층별 공급 구역 및 해당 설비의 기능 검사 적합'],
 ['업무시간 연속성','근무시간 급수 연속성 및 단수 기록 점검 적합']]}
 };
 function profileOf(o){if(o.apartment||o.kind==='apartment')return 'apartment';if(o.kind==='commercial')return /업무|청사|사무/.test(o.use||'')?'office':'retail';return Object.hasOwn(profiles,o.kind)?o.kind:'apartment'}
 const required=['peakSupply','pipes','equipment','continuity'];
 function gradeEvidence(id,provided){
  const checks=required.map(key=>{const c=(provided||window.SUZIP_GRADE_EVIDENCE?.byId?.[id])?.[key];return c&&c.scope==='building'&&c.buildingId===id&&typeof c.pass==='boolean'&&c.criteria&&c.sourceUrl&&c.date?c:null});
  const assessed=checks.filter(Boolean).length,passes=checks.filter(c=>c?.pass).length;
  return {grade:assessed===required.length?'ABCDE'[4-passes]:null,assessed,checks};
 }
 // Project-defined screening score: environmental conditions, not availability of records.
 const population={'서울특별시':9331828,'부산광역시':3266598,'대구광역시':2363629,'인천광역시':3021010,'광주광역시':1408422,'대전광역시':1439157,'울산광역시':1098049,'세종특별자치시':390685,'경기도':13694685,'강원특별자치도':1517766,'강원도':1517766,'충청북도':1591177,'충청남도':2136574,'전북특별자치도':1738690,'전라북도':1738690,'전라남도':1788819,'경상북도':2531384,'경상남도':3228380,'제주특별자치도':670368,'제주도':670368,'전남광주통합특별시':3197241};
 const clamp=(x,min=0,max=100)=>Math.min(max,Math.max(min,x));
 const scoreGrade=s=>!Number.isFinite(s)?null:s>=85?'A':s>=70?'B':s>=55?'C':s>=40?'D':'E';
 const ageScore=a=>a===null?null:a<5?98:a<10?82:a<15?66:a<25?48:25;
 function regionScore(region){
  const o=lookup(outages,region),p=lookup(population,region);if(!o||!p)return null;
  const outage=o[0]*100000/p,freeze=o[2]*100000/p;
  // National 2024 reference: 12,937 interruptions and 7,154 frozen meters / 51,217,221 residents.
  const ratio=.7*outage/(12937*100000/51217221)+.3*freeze/(7154*100000/51217221);
  return {score:clamp(100-40*ratio),outage,freeze,population:p};
 }
 function proxyGrade(a,details,region='',city=null){
  const base=ageScore(a),regional=regionScore(region),now=new Date(),cut=new Date(now);cut.setFullYear(now.getFullYear()-5);
  const renewals=(Array.isArray(details)?details:[]).filter(r=>{
   const title=String(r?.[2]||'').replace(/\s/g,''),date=new Date(r?.[1]);
   return r?.[0]==='C'&&date>=cut&&date<=now&&/(급수배관|급수관|급수펌프|가압펌프|부스터펌프)/.test(title)&&/(전면|전체)/.test(title)&&/교체/.test(title)&&!/(부분|일부|부품|수리|설계|감리|용역|세대|개별|소화|스프링|입찰|취소|관리동|\d+동)/.test(title);
  }).sort((a,b)=>String(b[1]).localeCompare(String(a[1])));
  const pipeRenewal=renewals.find(r=>/급수배관|급수관/.test(r[2])),pumpRenewal=renewals.find(r=>/급수펌프|가압펌프|부스터펌프/.test(r[2]));
  const bonus=Math.min(12,(pipeRenewal?8:0)+(pumpRenewal?4:0));
  // Only matching published capacity and daily supply in the same local-government table.
  const utilization=city&&city.capacity>0&&Number.isFinite(city.daily)?city.daily/city.capacity*100:null;
  const capacityScore=utilization===null?null:clamp(100-Math.max(0,utilization-60)*2);
  const context=regional?(capacityScore===null?regional.score:.75*regional.score+.25*capacityScore):capacityScore;
  const score=base===null?context:clamp((context===null?base:.8*base+.2*context)+bonus);
  return {letter:scoreGrade(score),score:score===null?null:Math.floor(score),base:scoreGrade(base),baseScore:base,regional,utilization,capacityScore,bonus,renewal:renewals[0]||null,regionOnly:base===null&&score!==null};
 }
 const proxyRank=g=>g?'ABCDE'.length-'ABCDE'.indexOf(g):0;
 const rankGrade=r=>r>=1&&r<=5?'ABCDE'[5-r]:null;
 const priorityCache=new Map();
 function loadPriority(kind){
  if(!priorityCache.has(kind))priorityCache.set(kind,fetch('data/properties/priority-'+kind+'.json').then(r=>{if(!r.ok)throw Error('priority');return r.json()}).then(b=>new Map(b.flatMap((ids,count)=>ids.map(id=>[id,count])))).catch(()=>new Map()));
  return priorityCache.get(kind);
 }
 function prioritize(rows,rank,kind,idOf=x=>x.id){
  const top=new Map((window.SUZIP_PRIORITY?.top?.[kind]||[]).map((x,i)=>[x.id,i]));
  const gradeIds=new Set(Object.keys(window.SUZIP_GRADE_EVIDENCE?.byId||{}).filter(id=>gradeEvidence(id).grade));
  return rows.slice().sort((a,b)=>{const x=idOf(a),y=idOf(b);return Number(gradeIds.has(y))-Number(gradeIds.has(x))||(rank.get(y)??-1)-(rank.get(x)??-1)||(top.get(x)??100)-(top.get(y)??100)});
 }
 function coverageGrade(count){return Number.isInteger(count)&&count>=1&&count<=5?'ABCDE'[5-count]:null;}
 function priorityLabel(id,rank){const grade=gradeEvidence(id).grade,score=rank.get(id),proxy=score==null?null:rankGrade(Math.floor(score/6)),scope=score==null?0:score%6;return grade?'검사 기반 '+grade+' 등급':proxy?(scope===1?'지역 기반 임시 추정 ':'급수환경 추정 ')+proxy+' 등급':'추정 근거 없음';}
 function assess(o){
  const live=window.SUZIP_API_ENRICHMENT?.byId?.[o.id]||{};
  // Official matching only, never substitute a nearby building or a facility measurement.
  o={...o,approval:o.approval||live.approval};
  const formerRegion=String(o.region||'').includes('전남광주통합특별시')&&o.district?(/^(동구|서구|남구|북구|광산구)$/.test(o.district)?'광주광역시':'전라남도'):null;
  const region2024=formerRegion||o.region,unit=o.apartment?'단지':'건물',profileKey=profileOf(o),profile=profiles[profileKey];
  const outRegion=matched(outages,region2024),out=outages[outRegion],boost=lookup(boosters,o.region),res=lookup(reservoirs,o.region);
  const city=cities.find(x=>x.match.test(o.region||'')),province=Object.keys(use).find(x=>x!=='전국'&&String(region2024).includes(x)),usage=use[province];
  const a=age(o.approval),hh=Number(o.households),hasHH=o.households!=null&&o.households!==''&&Number.isInteger(hh)&&hh>0;
  const residential=o.apartment||o.kind==='apartment'||o.kind==='villa'||o.kind==='room',avgPeople=persons[province],canEstimate=(profileKey==='apartment'||profileKey==='villa')&&hasHH&&Number.isFinite(usage)&&Number.isFinite(avgPeople),estimate=canEstimate?hh*avgPeople*usage/1000:null;
  const estimateText=Number.isFinite(estimate)?(estimate>=100?Math.round(estimate):Number(estimate.toFixed(1))).toLocaleString('ko-KR'):'—';
  const categories=Array.isArray(o.categories)?o.categories:[],records=Array.isArray(o.records)?o.records:null;
  const recordCount=k=>{let index=categories.indexOf(k),v=index>=0&&records&&records[index]!=null?Number(records[index]):NaN;return Number.isInteger(v)&&v>=0?v:null};
  const pipe=recordCount('급수배관'),pump=recordCount('급수펌프'),tank=recordCount('저수조'),equip=recordCount('급수설비');
  const hasPipe=pipe!==null&&pipe>0,hasEquip=(pump!==null&&pump>0)||(tank!==null&&tank>0);
  const recordState=v=>v===null?'자료 미확보':v>0?n(v)+'건':'검색 0건';
  const area=Number(o.area),hasArea=Number.isFinite(area)&&area>0;
  const demandGroup=profileKey==='room'?{label:'동시사용 규모 참고',value:hasHH?n(hh)+'가구 · 동시 사용률 미확인':'가구 수 미확보',status:hasHH?'공개 가구 수':'미확보',ok:hasHH}:profileKey==='officetel'?{label:'호실 수 · 용도 확인',value:hasHH?n(hh)+'호실 · 실제 거주 여부 미확인':'호실 수 미확보',status:hasHH?'공개 호실 수':'미확보',ok:hasHH}:['retail','office'].includes(profileKey)?{label:'용도 · 이용 규모 참고',value:hasArea?n(area)+'㎡ · 피크 수요 미확인':'연면적 미확보',status:hasArea?'공개 연면적':'미확보',ok:hasArea}:{label:'하루 가정용수 수요',value:canEstimate?'약 '+estimateText+' ㎥/일':'산정 자료 부족',status:canEstimate?'통계 기반 추정':'미확보',ok:canEstimate,estimate:true};
  const groups=[
   demandGroup,
   {label:'건물 경과 연수',value:a!==null?n(a)+'년':'자료 미확보',status:a!==null?'공개자료':'미확보',ok:a!==null},
   {label:'급수배관 관리 이력',value:recordState(pipe),status:hasPipe?'공개기록':pipe===0?'검색 결과 없음':'미확보',ok:hasPipe},
   {label:'펌프·저수조 관리 이력',value:pump!==null&&tank!==null?'펌프 '+n(pump)+'건 · 저수조 '+n(tank)+'건':hasEquip?'일부 공개기록':'자료 미확보',status:hasEquip?'공개기록':pump===0&&tank===0?'검색 결과 없음':'미확보',ok:hasEquip},
   {label:'지역 단수·동파',value:out?'단수 '+n(out[0])+'건 · 동파 '+n(out[2])+'개':'자료 미확보',status:out?'지역통계':'미확보',ok:!!out}
  ];
  const count=groups.filter(x=>x.ok).length;
  // A–E is a service-specific environmental assessment, not a statutory grade.
  // Each check needs building-specific documented test/inspection criteria and an explicit result.
  // Regional totals, age, estimated demand and tender counts never count as pass/fail.
  const {grade,assessed,checks}=gradeEvidence(o.id,o.verifiedChecks);
  const proxy=proxyGrade(a,profileKey==='apartment'?o.recordDetails:[],region2024,city);
  return {id:o.id,live,proxy,profile,profileKey,area:hasArea?area:null,buildingUse:o.use||'',inlet:inletPressure(o.id),unit,region2024,outRegion,out,boost,res,city,province,usage,a,hh,hasHH,residential,avgPeople,canEstimate,estimate,estimateText,categories,records,pipe,pump,tank,equip,groups,count,grade,assessed,checks};
 }
 function inletPressure(id){
  const x=window.SUZIP_INLET_PRESSURE?.byId?.[id];
  if(!x||x.scope!=='building-inlet'||!x.sourceUrl||!x.sourceTitle||!x.measuredAt||!x.point)return null;
  const valid=v=>Number.isFinite(v)&&v>=0;
  return valid(x.staticKpa)||valid(x.dynamicKpa)?{...x,staticKpa:valid(x.staticKpa)?x.staticKpa:null,dynamicKpa:valid(x.dynamicKpa)?x.dynamicKpa:null}:null;
 }
 function profileDetails(m){
  const p=m.profile||profiles.apartment;
  return '<p><b>'+e(p.name)+'</b> · '+e(p.focus)+'</p><div class="se-compact-list">'+p.checks.map((c,i)=>'<div><span>'+e(c[0])+'</span><b>'+ (m.checks[i]?(m.checks[i].pass?'적합':'부적합'):'검사 미확보')+'</b><small>'+e(c[1])+'</small></div>').join('')+'</div><p><b>검사 등급:</b> 건물별 4개 검사 모두 확인 시 적합 4개 A, 3개 B, 2개 C, 1개 D, 0개 E. 하나라도 없으면 검사 등급 미산정. 기준은 水ZIP 자체 선별 기준이며 법정 성능 등급이 아닙니다.</p><p><b>공개자료 추정 등급:</b> 건물 연식 80%, 지역 단수·동파 및 공급 여건 20%, 최근 전면교체 계약 최대 12점 가산. 지역만 확인된 경우 지역 기반 임시 추정으로 표시합니다. <a href="/sources.html">자료 및 산정식 전체 보기</a>.</p>';
 }
 function pressurePanel(m){
  const x=m.inlet;
  const actual=x?'<section class="se-block"><div class="se-heading"><h5>건물 인입 수압</h5><span class="se-badge verified">실측</span></div><div class="se-two">'+(x.staticKpa!==null?'<div class="se-kpi"><span class="se-label">인입 정수압</span><div class="se-number">'+e(n(x.staticKpa))+' <small>kPa</small></div></div>':'')+(x.dynamicKpa!==null?'<div class="se-kpi"><span class="se-label">인입 동수압</span><div class="se-number">'+e(n(x.dynamicKpa))+' <small>kPa</small></div></div>':'')+'</div><p class="se-note">'+e(x.point)+' · '+e(x.measuredAt)+' · <a href="'+e(x.sourceUrl)+'" target="_blank" rel="noopener">'+e(x.sourceTitle)+'</a> · 인입부 측정값</p></section>':'';
  return actual+'<section class="se-block"><div class="se-kwater-live" data-kwater-panel><div class="se-heading"><h5>K-water 공급시설 수압</h5><span class="se-badge">조회 중</span></div><p class="se-note">공급시설 센서 자료 · 건물의 실측 수압과 별개</p></div></section>';
 }
 function gradeGauge(m,compact=false){
  const p=m.proxy||{},letter=m.grade||p.letter;if(!letter)return '';const labels=['매우 양호 예상','양호 예상','보통 예상','주의 필요','우선 점검'],idx='ABCDE'.indexOf(letter);
  const parts=[p.baseScore!==null&&p.baseScore!==undefined?'건물 연식 '+m.a+'년 · '+p.baseScore+'점':null,p.regional?'지역 단수 '+p.regional.outage.toFixed(1)+'건 / 동파 '+p.regional.freeze.toFixed(1)+'개 (인구 10만 명당) · '+Math.round(p.regional.score)+'점':null,p.utilization!==null&&p.utilization!==undefined?'시설용량 대비 일 급수량 '+p.utilization.toFixed(1)+'% · '+Math.round(p.capacityScore)+'점':null,p.bonus?'전면교체 계약 +'+p.bonus+'점 (완료 미확인)':null].filter(Boolean);
  return '<div class="se-grade '+(compact?'se-grade-compact':'')+'"><div class="se-grade-title"><b>급수환경 '+(m.grade?'검사 기반':p.regionOnly?'지역 기반 임시 추정':'추정')+' 등급</b><span class="se-badge">'+(m.grade?'건물 검사':p.regionOnly?'건물 연식 미확인':'공개자료 기반 추정')+'</span></div><div class="se-grade-dial"><svg viewBox="0 0 180 110" role="img" aria-label="급수환경 등급 '+letter+'">'+['#159d83','#55b798','#e6b845','#ee9251','#d85a69'].map((c,i)=>'<path d="M20 85 A70 70 0 0 1 160 85" pathLength="100" fill="none" stroke="'+(idx===i?c:'#dce8f4')+'" stroke-width="14" stroke-dasharray="17 83" stroke-dashoffset="'+(-i*20)+'" stroke-linecap="round"/>').join('')+'<text x="90" y="76" text-anchor="middle" font-size="38" font-weight="800" fill="#081b36">'+letter+'</text><text x="90" y="97" text-anchor="middle" font-size="11" font-weight="700" fill="#526c8b">'+labels[idx]+'</text></svg><div class="se-grade-meta"><strong>'+(m.grade?'검사 '+letter:p.score+' / 100')+'</strong><small>'+ (m.grade?'건물 검사 결과':'급수환경 추정 점수')+'</small></div></div><div class="se-grade-scale">'+labels.map((l,i)=>'<span class="'+(idx===i?'is-active':'')+'"><b>'+('ABCDE'[i])+'</b><small>'+l+'</small></span>').join('')+'</div>'+(!m.grade?'<div class="se-compact-list">'+parts.map(x=>'<div><span>'+e(x)+'</span></div>').join('')+'</div>':'')+'<p class="se-note">'+(p.regionOnly?'지역 통계만 적용한 임시 추정으로 건물 상태는 확인되지 않았습니다. ':'')+'실제 세대 수압·유량을 보장하지 않는 자체 선별 지표입니다.</p>'+(compact?'':'<a class="se-source" href="/limitations.html#criteria">산정 기준</a> · <a class="se-source" href="/sources.html">자료 출처</a>')+'</div>';
 }
 // Monthly public aggregate consumption; distinct from inlet/fixture flow.
 function energyPanel(m,compact=false){
  if(m.profileKey!=='apartment'||!/^A\d{8}$/.test(m.id||''))return compact?'':'<section class="se-block"><div class="se-heading"><h5>건물 실제 수도사용량</h5><span class="se-badge">단지 API 미지원</span></div><p class="se-note">이 건물 유형에는 공동주택 단지별 사용량 API를 연결할 수 없습니다. 확인 가능한 건물·지역 통계만 별도로 표시합니다.</p></section>';
  const kst=new Date(Date.now()+9*3600000),d=new Date(Date.UTC(kst.getUTCFullYear(),kst.getUTCMonth()-2,1)),month=d.toISOString().slice(0,7),max=new Date(Date.UTC(kst.getUTCFullYear(),kst.getUTCMonth(),1)).toISOString().slice(0,7);
  return '<section class="se-block se-energy-panel'+(compact?' se-energy-compact':'')+'" data-energy-id="'+e(m.id)+'" data-energy-hh="'+(m.hasHH?m.hh:'')+'" data-energy-estimate="'+(m.canEstimate?m.estimate:'')+'"><div class="se-heading"><h5>실제 수도사용량</h5><span class="se-badge">국토교통부 공개 집계</span></div><div class="se-energy-controls"><label>기준 월 <input type="month" value="'+month+'" min="2015-01" max="'+max+'" aria-label="수도사용량 조회 월"></label><button type="button" data-energy-query>조회</button><button type="button" class="se-energy-secondary" data-energy-history>12개월 추이</button></div><div class="se-energy-result" role="status" aria-live="polite">최근 공개 월의 자료를 조회합니다.</div><div class="se-energy-history"></div><p class="se-note">월간 사용량은 단지 수요 지표입니다. 공급능력·수압·급수환경 등급으로 직접 환산하지 않습니다. <a href="https://www.data.go.kr/data/15012964/openapi.do" target="_blank" rel="noopener">API 출처</a></p></section>';
 }
 function render(o){
  const m=assess(o),{unit,region2024,outRegion,out,boost,res,city,province,usage,a,hh,hasHH,residential,avgPeople,canEstimate,estimate,estimateText,categories,records,pipe,pump,tank,equip,groups,count}=m;
  const badge=(t,ok)=>'<span class="se-badge '+(ok?'verified':'')+'">'+e(t)+'</span>';
  const tile=(title,value,unit,status,ok)=>'<div class="se-kpi"><div class="se-label">'+e(title)+'</div><div class="se-number">'+e(value)+' <small>'+e(unit)+'</small></div>'+badge(status,ok)+'</div>';
  const bar=(label,value,max,unit)=>'<div class="se-bar"><div><span>'+e(label)+'</span><b>'+e(n(value))+' '+e(unit)+'</b></div><div class="se-track"><i style="width:'+(Number.isFinite(value)?Math.min(100,value/max*100):0)+'%"></i></div></div>';
  const link=(url,label)=>'<a class="se-source" href="'+e(url)+'" target="_blank" rel="noopener">'+e(label)+'</a>';

  const gauge='<div class="se-hero"><div class="se-hero-title"><span>'+unit+' 급수환경</span>'+badge('공공자료 기반',true)+'</div>'+gradeGauge(m)+'<div class="se-overview">'+groups.filter(x=>x.ok).map(x=>'<div class="se-overview-row"><span class="se-check '+(x.ok?'yes':'')+'" aria-hidden="true">'+(x.ok?'✓':'–')+'</span><div><b>'+e(x.label)+'</b><small>'+e(x.value)+'</small></div><span class="se-badge '+(x.ok?(x.estimate?'estimate':'verified'):'')+'">'+e(x.status)+'</span></div>').join('')+'</div><p class="se-note">확인된 공개 자료만 표시합니다. <a href="/limitations.html" class="se-source">데이터 범위 및 한계</a></p></div>';
  const demand='<section class="se-block se-estimate"><div class="se-heading"><h5>'+ (m.profileKey==='room'?'다가구 사용 규모':m.profileKey==='officetel'?'오피스텔 사용 규모':['retail','office'].includes(m.profileKey)?'건물 용도와 이용 규모':unit+' 가정용수 하루 수요')+'</h5><span class="se-badge '+(canEstimate?'estimate':'')+'">'+(canEstimate?'공공통계 기반 추정':'산정 자료 부족')+'</span></div>'+(canEstimate?'<div class="se-estimate-main"><small>등록 세대 모두 거주 가정 · 실측이 아닌 수요 추정</small><strong>'+e(estimateText)+' <span>㎥/일</span></strong></div><div class="se-equation"><div><small>공개 세대수</small><b>'+n(hh)+' 세대</b></div><i>×</i><div><small>'+e(province)+' 평균 가구원</small><b>'+n(avgPeople)+' 명</b></div><i>×</i><div><small>지역 1인 1일 사용량</small><b>'+n(usage)+' L</b></div></div><p class="se-note">세대수 × 2024 지역 평균 가구원수 × 2024 지역 1인 1일 가정용수 사용량 ÷ 1,000. 입주율·실제 거주인원·공용 및 상업용수는 미반영. 인입 급수량·순간 유량·수압이 아닙니다.</p><div class="se-links">'+link(censusUrl,'국가데이터처 인구총조사(2024)')+link('https://www.data.go.kr/data/15118034/fileData.do','K-water 가정용수 사용량(2024)')+'</div>':'<p class="se-note">'+(m.profileKey==='room'?'가구 수는 건물 사용 규모 참고치입니다. 원룸 여부, 실제 거주 인원 및 동시 샤워 조건이 확인되지 않아 일반 가구 평균으로 산정하지 않습니다.':residential?'주거 세대수와 해당 시도 평균 자료가 함께 확인되는 건물만 추정합니다.':'실제 주거 여부 및 용도별 물 사용량이 확인되지 않아 주거용 통계를 대입하지 않습니다.')+'</p>')+'</section>';
  const energy=energyPanel(m);
  const apiMeta=m.live||{}, apiPanel='<section class="se-block"><div class="se-heading"><h5>API 추가 확인 정보</h5>'+badge(apiMeta.waterSupply||apiMeta.approval?'공공 API 연결 자료':'API 자료 미수집',!!(apiMeta.waterSupply||apiMeta.approval))+'</div><div class="se-two">'+(apiMeta.waterSupply?tile('급수방식',apiMeta.waterSupply,'','K-apt 상세정보',true):'')+(apiMeta.approval?tile('건축물대장 사용승인일',apiMeta.approval,'','주소 일치 확인',true):'')+(Number.isInteger(apiMeta.floors)?tile('지상 층수',n(apiMeta.floors),'층','건축물대장',true):'')+(Number.isFinite(apiMeta.heightM)?tile('건축물 높이',n(apiMeta.heightM),'m','건축물대장',true):'')+'</div>'+(apiMeta.fetchedAt?'<p class="se-note">수집 시각 '+e(apiMeta.fetchedAt)+' · '+link(apiMeta.source,'원문 API')+'</p>':'<p class="se-note">공공 API에서 정확히 일치한 건물 자료에만 표시합니다.</p>')+'<p class="se-note">급수방식·층수는 실제 압력과 함께 사용할 수 있는 보조 지표이며 방식만으로 성능을 상향 또는 하향하지 않습니다.</p></section>';
  const pressureRows=(window.SUZIP_API_ENRICHMENT?.pressure||[]).filter(x=>x.scope==='facility'&&Number.isFinite(x.value));
  const apiPressure=pressureRows.length?'<section class="se-block"><div class="se-heading"><h5>공급시설 수압 실측 (참고)</h5>'+badge('K-water 시설 센서',true)+'</div><p class="se-note">선택 건물의 인입부와 연결 확인되지 않은 공급시설의 공개 표본입니다. 현재 건물 등급·수압·3D 유량에는 반영하지 않습니다.</p><div class="se-compact-list">'+pressureRows.slice(0,12).map(x=>'<div><span>'+e(x.facility)+' · '+e(x.point||'측정점')+'</span><b>'+e(n(x.value))+' '+e(x.unit)+'</b><small>'+e(x.time)+'</small></div>').join('')+'</div>'+link('https://www.data.go.kr/data/15058037/openapi.do','K-water 시간 압력 API')+'</section>':'';
  const building='<section class="se-block"><div class="se-heading"><h5>'+unit+' 기본 여건</h5>'+badge('공개 기본정보',true)+'</div><div class="se-two">'+(a!==null?tile('사용승인 후 경과',n(a),'년','공개 사용승인일 기준',true):'')+(hasHH?tile('세대·호실 수',n(hh),'개','공개 기본정보',true):'')+'</div>'+((a===null&&!hasHH)?'<p class="se-note">확인 가능한 사용승인일·세대수 자료가 없습니다.</p>':'')+'<p class="se-note">건물 경과 연수는 배관 자체의 연식 또는 노후 여부가 아닙니다.</p></section>';
  const recordRows=[['급수배관',pipe],['급수펌프',pump],['저수조',tank],['급수설비',equip]];
  const maxRec=Math.max(1,...recordRows.map(x=>x[1]||0));
  const maintenance='<section class="se-block"><div class="se-heading"><h5>수도시설 공개 관리 기록</h5>'+badge(records?'K-apt 키워드 검색':'미확보',!!records)+'</div>'+(records?recordRows.filter(x=>x[1]!==null).map(x=>bar(x[0],x[1],maxRec,'건')).join('')+'<p class="se-note">공개 검색 결과입니다. 0건은 공개 검색에 일치하는 기록이 없다는 뜻이며, 공사가 없었거나 설비에 문제가 있다는 뜻이 아닙니다. 기록은 공사 완료나 현재 시설 상태를 보장하지 않습니다.</p>':'<p class="se-note">이 유형의 건물에 연결할 수 있는 공개 관리 기록은 현재 확보되지 않았습니다. 아파트 자료를 대신 적용하지 않습니다.</p>')+'</section>';
  const regional='<section class="se-block"><div class="se-heading"><h5>지역 급수 안정성</h5>'+badge(outRegion?(outRegion==='전남광주통합특별시'?'2024 광주·전남 합계':outRegion+' · 2024'):'자료 미확보',!!out)+'</div>'+(out?'<div class="se-three">'+tile('연간 단수 건수',n(out[0]),'건','공개 통계',true)+tile('누적 단수 시간',n(out[1]),'시간','공개 통계',true)+tile('동파 계량기 수',n(out[2]),'개','공개 통계',true)+'</div>'+link('https://www.data.go.kr/data/15118069/fileData.do','K-water 국가상수도 단수 및 동파 (2024)')+'<p class="se-note">지역 전체 집계로 선택 '+unit+'의 직접적인 단수·동파 이력이나 수압을 의미하지 않습니다.</p>':'<p class="se-note">일치하는 지역의 공개 통계가 없습니다.</p>')+'</section>';
  const supplyStats=city?'<div class="se-heading se-subheading"><h5>'+e(city.name)+' 공급 현황</h5>'+badge('2024 지자체 공표',true)+'</div><div class="se-two">'+(Number.isFinite(city.supply)?tile('1인 1일 급수량',n(city.supply),'L/인·일','지자체 공표',true):'')+(Number.isFinite(city.capacity)?tile('시설용량',n(city.capacity),city.capacityUnit,'지자체 공표',true):'')+(Number.isFinite(city.daily)?tile('일 급수량',n(city.daily),'㎥/일','지자체 공표',true):'')+(Number.isFinite(city.coverage)?tile('상수도 보급률',n(city.coverage),'%','지자체 공표',true):'')+'</div>'+link(city.url,city.name+' 상수도 현황 (2024)'):'';
  const supply='<section class="se-block"><div class="se-heading"><h5>지역 물 사용 및 공급 현황</h5>'+badge('2024 공개통계',true)+'</div>'+(Number.isFinite(usage)?'<div class="se-subheading"><b>1인 1일 가정용수 사용량</b></div>'+bar(province,usage,Math.max(196.6,usage)*1.1,'L')+bar('전국 평균',196.6,Math.max(196.6,usage)*1.1,'L')+link('https://www.data.go.kr/data/15118034/fileData.do','K-water 국가상수도 업종별 부과량 분석'):'<p class="se-note">일치하는 지역 가정용수 통계가 없습니다.</p>')+supplyStats+'<p class="se-note">급수량·시설용량은 공개 자료가 확보된 지역만 표시합니다. 사용량과 공급량은 서로 다른 지표이며 직접적인 수압이나 물줄기 세기가 아닙니다.</p></section>';
  const facilities=(boost||res)?'<section class="se-block"><div class="se-heading"><h5>지역 공개 가압·배수 시설</h5>'+badge('2024 공개 미리보기 일부',true)+'</div><div class="se-two">'+(boost?'<div class="se-kpi"><div class="se-label">가압시설</div><div class="se-facility-list">'+boost.map(x=>'<span>'+e(x)+'</span>').join('')+'</div></div>':'')+(res?'<div class="se-kpi"><div class="se-label">배수시설</div><div class="se-facility-list">'+res.map(x=>'<span>'+e(x)+'</span>').join('')+'</div></div>':'')+'</div><p class="se-note">동일 행정구역에 위치한 공개 미리보기 시설만 표시. '+unit+'의 실제 공급시설 여부는 확인되지 않았습니다.</p><div class="se-links">'+(boost?link('https://www.data.go.kr/data/15131384/fileData.do','가압시설 원문'):'')+(res?link('https://www.data.go.kr/data/15131383/fileData.do','배수시설 원문'):'')+'</div></section>':'';
  return '<div class="supply-environment" data-evidence-input="'+e(JSON.stringify(o))+'">'+gauge+energy+pressurePanel(m)+(canEstimate?demand:'')+((a!==null||hasHH)?building:'')+((apiMeta.waterSupply||apiMeta.approval||Number.isInteger(apiMeta.floors))?apiPanel:'')+((pipe>0||pump>0||tank>0||equip>0)?maintenance:'')+(out?regional:'')+((Number.isFinite(usage)||city)?supply:'')+facilities+apiPressure+'</div>';
 }
 function propertyInput(r,kind,region=''){
  return {id:r.id,kind,lookup:{name:r.name,regionCode:r.regionCode,lot:r.lot||r.address},use:r.use,area:r.area,region:[region,r.address].filter(Boolean).join(' '),approval:r.approval,households:r.households||(kind==='room'&&String(r.detail||'').match(/다가구주택\s*\(\s*(\d+)\s*가구\s*\)/)?.[1])||null,records:null,categories:[]};
 }
 function compact(m){
  return gradeGauge(m,true)+energyPanel(m,true)+(m.live?.waterSupply||m.live?.approval?'<p class="se-note">API 확인: '+e([m.live.waterSupply,m.live.approval?'사용승인 '+m.live.approval:'',m.live.floors?'지상 '+m.live.floors+'층':''].filter(Boolean).join(' · '))+'</p>':'')+'<div class="se-compact-list">'+m.groups.filter(x=>x.ok).map(x=>'<div><span>'+e(x.label)+'</span><b>'+e(x.value)+'</b><small>'+e(x.status)+'</small></div>').join('')+'</div>';
 }
 function automaticFlow(id,items=[]){
  // Only fixture-specific public measurement, or documented identical-fixture dynamic-pressure inference.
  const positive=v=>Number.isFinite(v)&&v>0;
  const rows=items.filter(x=>x.apartment_id===id||x.building_id===id);
  const publicSource=x=>x.source&&x.measurement_date&&x.measurement_location&&/샤워|shower/i.test(x.measurement_location);
  const direct=rows.find(x=>positive(x.flow_lpm)&&publicSource(x));
  if(direct)return {q:direct.flow_lpm,source:'공개 실측',note:[direct.source,direct.measurement_date,direct.measurement_location].join(' · '),url:direct.source_url};
  const inferred=rows.find(x=>x.mode==='fixture-inference'&&publicSource(x)&&x.same_non_compensating_fixture===true&&positive(x.reference_flow_lpm)&&positive(x.reference_dynamic_kpa)&&positive(x.target_fixture_dynamic_kpa)&&x.reference_source&&x.target_pressure_source);
  if(inferred){const q=inferred.reference_flow_lpm*Math.sqrt(inferred.target_fixture_dynamic_kpa/inferred.reference_dynamic_kpa);return {q,source:'조건부 추론',note:'Q = '+inferred.reference_flow_lpm+' × √('+inferred.target_fixture_dynamic_kpa+' / '+inferred.reference_dynamic_kpa+') · '+inferred.reference_source+' · '+inferred.target_pressure_source,url:inferred.source_url};}
  return {q:null,source:'미측정',note:'공개 샤워기 실측 유량 또는 동일 기구의 시험 유량·기준 및 대상 동수압 미확보. 급수환경 등급·지역 통계에서 유량으로 환산하지 않습니다.'};
 }
 return {render,assess,compact,gradeGauge,profiles,profileOf,inletPressure,automaticFlow,propertyInput,loadPriority,prioritize,priorityLabel,gradeEvidence,coverageGrade,proxyGrade,proxyRank,regionScore,scoreGrade,energyPanel};
})();


// Live server-side API. The key never reaches the browser; results are facility scope only.
if(typeof document!=='undefined'&&typeof MutationObserver!=='undefined'){
 let responsePromise;
 const node=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el};
 const statusText={verified_samples:'실측 자료 확인',no_valid_samples:'응답 확인 · 검증 수치 없음',upstream_error:'기관 응답 오류',not_configured:'인증 미설정'};
 function draw(el,p){
  el.replaceChildren();const header=node('div','se-heading');header.append(node('h5','','K-water 공급시설 수압'),node('span','se-badge'+(p.status==='verified_samples'?' verified':''),p.status==='verified_samples'?'시설 실측':'공개자료'));el.append(header);
  el.append(node('p','se-note','공급시설 센서 실측값이며, 선택 건물의 세대 수압과 별개입니다.'));
  if(p.pressure?.length){
   const list=node('div','se-compact-list');for(const x of p.pressure.slice(0,12)){const row=node('div');row.append(node('span','',x.facility+(x.point?' · '+x.point:'')),node('b','',String(x.value)+' '+x.unit),node('small','',x.time));list.append(row)}el.append(list);
  }else {el.replaceChildren();const link=node('a','se-source','공급시설 데이터 범위 및 조회 상태');link.href='/limitations.html#pressure';el.append(link);return;}
  if(p.checkedAt)el.append(node('p','se-note','확인 시각 '+new Date(p.checkedAt).toLocaleString('ko-KR')));const source=node('a','se-source','K-water 수압 자료 출처 및 한계');source.href='/limitations.html#pressure';el.append(source);
 }
 function scan(){
  for(const el of document.querySelectorAll('[data-kwater-panel]:not([data-kwater-loaded])')){
   el.dataset.kwaterLoaded='1';
   responsePromise||=fetch('/api/kwater-pressure',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('request');return r.json()}).catch(()=>({status:'unavailable',pressure:[]}));
   responsePromise.then(p=>{if(el.isConnected)draw(el,p)});
  }
 }
 const start=()=>{scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true})};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}

// Fetch enrichment only when a user opens building-level supply details.
if(typeof document!=='undefined'&&typeof MutationObserver!=='undefined'){
 const pending=new Map();let legal;
 async function paramsFor(o){
  if(o.apartment||o.kind==='apartment')return /^A\d{8}$/.test(o.id)?new URLSearchParams({kind:'apt',id:o.id}):null;
  const l=o.lookup;if(!l||!/^\d{5}$/.test(l.regionCode||''))return null;
  const addr=String(l.lot||'').replace(/\s*\([^)]*\)\s*$/,'').trim();
  if(/외\s*\d|\d\s*~\s*\d|,/.test(addr))return null;
  const m=addr.match(/(?:^|\s)([가-힣0-9]+(?:동|읍|면|리|가))\s+(산\s*)?(\d{1,4})(?:-(\d{1,4}))?$/);
  if(!m)return null;
  legal||=fetch('/data/legal-dong-lookup.json').then(r=>r.json()).catch(()=>({}));
  const codes=await legal,bjdongCd=codes[l.regionCode]?.[m[1]];
  if(!/^\d{5}$/.test(bjdongCd||''))return null;
  return new URLSearchParams({kind:'building',name:String(l.name||'').slice(0,150),sigunguCd:l.regionCode,bjdongCd,platGbCd:m[2]?'1':'0',bun:m[3].padStart(4,'0'),ji:(m[4]||'0').padStart(4,'0')});
 }
 async function getEvidence(o){
  const p=await paramsFor(o);if(!p)return null;
  const key=p.toString();
  if(!pending.has(key)){
   if(pending.size>=120)pending.delete(pending.keys().next().value);
   pending.set(key,fetch('/api/property-evidence?'+key,{credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null));
  }
  return pending.get(key);
 }
 const scan=()=>{for(const el of document.querySelectorAll('[data-evidence-input]:not([data-evidence-loaded])')){
  el.dataset.evidenceLoaded='1';let o;try{o=JSON.parse(el.dataset.evidenceInput)}catch{continue}
  if(!o.id||window.SUZIP_API_ENRICHMENT?.byId?.[o.id]?.fetchedAt)continue;
  getEvidence(o).then(p=>{
   if(p?.status!=='verified'||!p.data||!o.id)return;
   window.SUZIP_API_ENRICHMENT||={byId:{},pressure:[]};window.SUZIP_API_ENRICHMENT.byId||={};
   window.SUZIP_API_ENRICHMENT.byId[o.id]=p.data;
   if(!el.isConnected)return;
   const template=document.createElement('template');template.innerHTML=window.SUZIPSupply.render(o);const next=template.content.firstElementChild;next.dataset.evidenceLoaded='1';el.replaceWith(next);
  });
 }};
 const start=()=>{scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true})};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}

if(typeof document!=='undefined')(()=>{
 const cache=new Map(),queue=[];let running=0;
 const make=(tag,cls,value)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(value!=null)el.textContent=value;return el};
 const fmt=(n,d=0)=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:d,minimumFractionDigits:d});
 const checkMonth=m=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(m);
 const monthOffset=(m,delta)=>{const [y,n]=m.split('-').map(Number);return new Date(Date.UTC(y,n-1+delta,1)).toISOString().slice(0,7)};
 const monthDays=m=>{const [y,n]=m.split('-').map(Number);return new Date(Date.UTC(y,n,0)).getUTCDate()};
 const tick=()=>{while(running<2&&queue.length){running++;queue.shift()().finally(()=>{running--;tick()})}};
 function fetchMonth(id,month){
  const key=id+':'+month,old=cache.get(key);if(old&&Date.now()-old.at<900000)return old.promise;
  const promise=new Promise(resolve=>{queue.push(async()=>{let data;try{const r=await fetch('/api/apt-water-usage?'+new URLSearchParams({id,month:month.replace('-','')}),{credentials:'same-origin'});data=r.ok?await r.json():{status:'upstream_error'};if(data.status==='verified'&&(data.id!==id||data.month!==month.replace('-','')||!Number.isFinite(data.waterM3)||data.waterM3<0))data={status:'invalid_response'}}catch{data={status:'upstream_error'}}if(!['verified','no_data'].includes(data.status))cache.delete(key);resolve(data)});});if(cache.size>1000)cache.delete(cache.keys().next().value);cache.set(key,{at:Date.now(),promise});tick();return promise;
 }
 const statusText=p=>p.status==='no_data'?'해당 월의 공개 사용량이 없습니다.':p.status==='not_configured'?'API 인증이 설정되지 않았습니다.':p.status==='busy'?'조회 요청이 많습니다. 다시 조회해 주세요.':'기관 응답 오류. 다시 조회해 주세요.';
 function showMonth(box,month,p,fallback){
  const out=box.querySelector('.se-energy-result');out.replaceChildren();
  if(p.status!=='verified'){out.append(make('p','se-note',statusText(p)));return}
  const day=p.waterM3/monthDays(month),hh=Number(box.dataset.energyHh),est=Number(box.dataset.energyEstimate);
  const top=make('div','se-energy-top'),main=make('div','se-energy-primary');
  main.append(make('span','se-label',month.replace('-','년 ')+'월 · 실제 단지 수도사용량'),make('strong','se-energy-value',fmt(p.waterM3)+' ㎥'));
  top.append(main,make('span','se-badge verified','API 확인'));out.append(top);
  const grid=make('div','se-energy-metrics');
  const tile=(label,value)=>{const node=make('div','se-energy-metric');node.append(make('small','',label),make('strong','',value));grid.append(node)};
  tile('단지 일평균',fmt(day,1)+' ㎥/일');if(hh>0)tile('등록 세대당 일평균',fmt(day*1000/hh,1)+' L/세대·일');
  if(p.hotWaterTon!=null&&Number.isFinite(p.hotWaterTon))tile('급탕 사용량 (별도)',fmt(p.hotWaterTon)+' 톤/월');
  out.append(grid);
  if(est>0){const ref=make('div','se-energy-benchmark');ref.append(make('b','','지역 평균 가구원·사용량 기준 수요 추정과 비교'));const max=Math.max(day,est,1);
   for(const [label,val,cls]of [['실제 단지 일평균',day,'actual'],['지역통계 기반 예상',est,'expected']]){const row=make('div','se-energy-bar-row');row.append(make('span','',label+' · '+fmt(val,1)+' ㎥/일'));const track=make('div','se-energy-track'),bar=make('i',cls);bar.style.width=(val/max*100)+'%';track.append(bar);row.append(track);ref.append(row)}
   ref.append(make('p','se-note','예상 대비 '+fmt(day/est*100,1)+'% · 입주율·공용 사용·급탕 집계범위가 달라 차이 자체를 급수 이상으로 판단하지 않습니다.'));out.append(ref);
  }
  if(fallback)out.append(make('p','se-note','최근 기준 월 자료가 없어 확인된 이전 월을 표시했습니다.'));
  if(p.waterM3===0)out.append(make('p','se-note','기관 응답이 0으로 기록되어 있습니다. 미사용 또는 집계 상태를 별도 확인해야 합니다.'));
 }
 const revisions=new WeakMap();
 async function load(box,auto=false){
  const input=box.querySelector('input'),month=input.value;if(!checkMonth(month))return;
  const rev=(revisions.get(box)||0)+1;revisions.set(box,rev);
  box.querySelector('.se-energy-history').replaceChildren();const out=box.querySelector('.se-energy-result'),b=box.querySelector('[data-energy-query]');b.disabled=true;out.textContent='공개 사용량 조회 중…';
  try{let m=month,p=await fetchMonth(box.dataset.energyId,m);if(auto){for(let back=1;back<=2&&p.status==='no_data';back++){if(!box.isConnected||revisions.get(box)!==rev)return;m=monthOffset(month,-back);p=await fetchMonth(box.dataset.energyId,m)}}if(!box.isConnected||revisions.get(box)!==rev)return;if(p.status==='verified'&&m!==month)input.value=m;showMonth(box,m,p,m!==month)}finally{if(revisions.get(box)===rev)b.disabled=false}
 }
 async function history(box){
  const input=box.querySelector('input'),end=input.value;if(!checkMonth(end))return;
  const rev=(revisions.get(box)||0)+1;revisions.set(box,rev);const target=box.querySelector('.se-energy-history'),btn=box.querySelector('[data-energy-history]'),records=[];
  btn.disabled=true;box.querySelector('[data-energy-query]').disabled=false;target.textContent='월별 사용량 조회 중 (0/12)…';
  try{for(let i=11;i>=0;i--){if(!box.isConnected||revisions.get(box)!==rev)return;const month=monthOffset(end,-i);const p=await fetchMonth(box.dataset.energyId,month);records.push({month,p});if(!box.isConnected||revisions.get(box)!==rev)return;target.textContent='월별 사용량 조회 중 ('+records.length+'/12)…'}
   target.replaceChildren();target.append(make('h6','','최근 12개월 수도사용량'));
   const ok=records.filter(r=>r.p.status==='verified');if(!ok.length){target.append(make('p','se-note','확인된 월별 데이터가 없습니다.'));return}
   const chart=make('div','se-energy-chart'),max=Math.max(1,...ok.map(r=>r.p.waterM3));
   for(const r of records){const col=make('div','se-energy-chart-column'),cap=make('span','se-energy-chart-label',r.month.slice(5)+'월'),slot=make('div','se-energy-chart-slot'),valid=r.p.status==='verified',bar=make('div','se-energy-chart-bar'+(!valid?' missing':''));bar.style.height=valid?Math.max(2,r.p.waterM3/max*100)+'%':'2%';bar.title=r.month+' · '+(valid?fmt(r.p.waterM3)+' ㎥':'자료 없음');slot.append(bar);col.append(make('small','',valid?fmt(r.p.waterM3):'—'),slot,cap);chart.append(col)}
   target.append(make('p','se-note',records[0].month+' ~ '+end+' · 단위 ㎥/월 · '+ok.length+'/12개월 확인'),chart);
   const total=ok.reduce((a,r)=>a+r.p.waterM3,0),days=ok.reduce((a,r)=>a+monthDays(r.month),0),hh=Number(box.dataset.energyHh);target.append(make('p','se-note','확인 월 합계 '+fmt(total)+' ㎥ · 해당 기간 일평균 '+fmt(total/days,1)+' ㎥/일'+(hh>0?' · 등록 세대당 '+fmt(total/days*1000/hh,1)+' L/일':'')));
   if(ok.length<12)target.append(make('p','se-note','미확보·오류 월은 차트에 —로 표시하며 0으로 대체하지 않습니다.'));
  }finally{if(revisions.get(box)===rev)btn.disabled=false;else if(box.isConnected)btn.disabled=false}
 }
 function scan(){for(const box of document.querySelectorAll('[data-energy-id]:not([data-energy-started])')){box.dataset.energyStarted='1';load(box,true)}}
 document.addEventListener('click',ev=>{const b=ev.target.closest('[data-energy-query],[data-energy-history]');if(!b)return;const box=b.closest('[data-energy-id]');if(b.hasAttribute('data-energy-query'))load(box);else history(box)});
 const start=()=>{scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true})};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
