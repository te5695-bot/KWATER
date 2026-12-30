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
 const required=['peakSupply','pipes','equipment','continuity'];
 function gradeEvidence(id,provided){
  const checks=required.map(key=>{const c=(provided||window.SUZIP_GRADE_EVIDENCE?.byId?.[id])?.[key];return c&&c.scope==='building'&&c.buildingId===id&&typeof c.pass==='boolean'&&c.criteria&&c.sourceUrl&&c.date?c:null});
  const assessed=checks.filter(Boolean).length,passes=checks.filter(c=>c?.pass).length;
  return {grade:assessed===required.length?'ABCDE'[4-passes]:null,assessed,checks};
 }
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
 function priorityLabel(id,rank){const grade=gradeEvidence(id).grade,coverage=rank.get(id);return grade?'급수환경 '+grade+' 등급':coverage!=null?'자료 '+(coverageGrade(coverage)||'미확보')+' · '+coverage+'/5 · 성능 미산정':'성능 미산정';}
 function assess(o){
  const formerRegion=String(o.region||'').includes('전남광주통합특별시')&&o.district?(/^(동구|서구|남구|북구|광산구)$/.test(o.district)?'광주광역시':'전라남도'):null;
  const region2024=formerRegion||o.region,unit=o.apartment?'단지':'건물';
  const outRegion=matched(outages,region2024),out=outages[outRegion],boost=lookup(boosters,o.region),res=lookup(reservoirs,o.region);
  const city=cities.find(x=>x.match.test(o.region||'')),province=Object.keys(use).find(x=>x!=='전국'&&String(region2024).includes(x)),usage=use[province];
  const a=age(o.approval),hh=Number(o.households),hasHH=o.households!=null&&o.households!==''&&Number.isInteger(hh)&&hh>0;
  const residential=o.apartment||o.kind==='villa'||o.kind==='room',avgPeople=persons[province],canEstimate=residential&&hasHH&&Number.isFinite(usage)&&Number.isFinite(avgPeople),estimate=canEstimate?hh*avgPeople*usage/1000:null;
  const estimateText=Number.isFinite(estimate)?(estimate>=100?Math.round(estimate):Number(estimate.toFixed(1))).toLocaleString('ko-KR'):'—';
  const categories=Array.isArray(o.categories)?o.categories:[],records=Array.isArray(o.records)?o.records:null;
  const recordCount=k=>{let index=categories.indexOf(k),v=index>=0&&records&&records[index]!=null?Number(records[index]):NaN;return Number.isInteger(v)&&v>=0?v:null};
  const pipe=recordCount('급수배관'),pump=recordCount('급수펌프'),tank=recordCount('저수조'),equip=recordCount('급수설비');
  const hasPipe=pipe!==null&&pipe>0,hasEquip=(pump!==null&&pump>0)||(tank!==null&&tank>0);
  const recordState=v=>v===null?'자료 미확보':v>0?n(v)+'건':'검색 0건';
  const groups=[
   {label:'하루 가정용수 수요',value:canEstimate?'약 '+estimateText+' ㎥/일':'산정 자료 부족',status:canEstimate?'통계 기반 추정':'미확보',ok:canEstimate,estimate:true},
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
  return {unit,region2024,outRegion,out,boost,res,city,province,usage,a,hh,hasHH,residential,avgPeople,canEstimate,estimate,estimateText,categories,records,pipe,pump,tank,equip,groups,count,grade,assessed,checks};
 }
 function gradeGauge(m,compact=false){
  const grade=m.grade||'미산정',labels=['우수','양호','보통','주의','취약'],idx='ABCDE'.indexOf(m.grade||'-');
  return '<div class="se-grade '+(compact?'se-grade-compact':'')+'"><div class="se-grade-title"><b>급수환경 추정 등급</b><span class="se-badge">'+(m.grade?'자체 평가 · 공식 등급 아님':'평가 근거 부족')+'</span></div><div class="se-grade-dial"><svg viewBox="0 0 180 110" role="img" aria-label="급수환경 추정 등급 '+grade+'">'+['#159d83','#55b798','#e6b845','#ee9251','#d85a69'].map((c,i)=>'<path d="M20 85 A70 70 0 0 1 160 85" pathLength="100" fill="none" stroke="'+(idx===i?c:'#dce8f4')+'" stroke-width="14" stroke-dasharray="17 83" stroke-dashoffset="'+(-i*20)+'" stroke-linecap="round"/>').join('')+'<text x="90" y="76" text-anchor="middle" font-size="'+(m.grade?38:25)+'" font-weight="800" fill="#081b36">'+grade+'</text><text x="90" y="97" text-anchor="middle" font-size="11" font-weight="700" fill="#526c8b">'+(m.grade?labels[idx]:'실제 성능 판정 보류')+'</text></svg><div class="se-grade-meta"><strong>'+(coverageGrade(m.count)||'미확보')+' · '+m.count+'/5</strong><small>자료 충실도 (성능 아님)</small><strong>'+m.assessed+' / 4</strong><small>성능판정 근거 확보</small></div></div><div class="se-grade-scale">'+labels.map((l,i)=>'<span class="'+(idx===i?'is-active':'')+'"><b>'+('ABCDE'[i])+'</b><small>'+l+'</small></span>').join('')+'</div>'+(compact?'':'<details class="se-grade-detail"><summary>등급 산정 기준</summary><p>단지·건물 단위의 최대 수요 대비 공급능력, 급수배관 검사, 펌프·저수조 검사, 급수 연속성 4개 항목에 대해 공식 검사·확인 자료와 명시된 판정 기준이 모두 있을 때만 자체 등급을 산정합니다. 기준 충족 4/3/2/1/0개를 A/B/C/D/E로 표시합니다. 공사 검색 건수·연식·지역 통계는 성능 판정 근거가 아닙니다. 자료 충실도 A~E는 공개자료 확인 지표 5~1개를 뜻하며 성능 등급이 아닙니다. 미확보 항목은 감점하지 않으며 등급 판단을 보류합니다.</p></details>')+'</div>';
 }
 function render(o){
  const m=assess(o),{unit,region2024,outRegion,out,boost,res,city,province,usage,a,hh,hasHH,residential,avgPeople,canEstimate,estimate,estimateText,categories,records,pipe,pump,tank,equip,groups,count}=m;
  const badge=(t,ok)=>'<span class="se-badge '+(ok?'verified':'')+'">'+e(t)+'</span>';
  const tile=(title,value,unit,status,ok)=>'<div class="se-kpi"><div class="se-label">'+e(title)+'</div><div class="se-number">'+e(value)+' <small>'+e(unit)+'</small></div>'+badge(status,ok)+'</div>';
  const bar=(label,value,max,unit)=>'<div class="se-bar"><div><span>'+e(label)+'</span><b>'+e(n(value))+' '+e(unit)+'</b></div><div class="se-track"><i style="width:'+(Number.isFinite(value)?Math.min(100,value/max*100):0)+'%"></i></div></div>';
  const link=(url,label)=>'<a class="se-source" href="'+e(url)+'" target="_blank" rel="noopener">'+e(label)+'</a>';

  const gauge='<div class="se-hero"><div class="se-hero-title"><span>'+unit+' 급수환경</span>'+badge('공공자료 기반',true)+'</div>'+gradeGauge(m)+'<div class="se-overview">'+groups.map(x=>'<div class="se-overview-row"><span class="se-check '+(x.ok?'yes':'')+'" aria-hidden="true">'+(x.ok?'✓':'–')+'</span><div><b>'+e(x.label)+'</b><small>'+e(x.value)+'</small></div><span class="se-badge '+(x.ok?(x.estimate?'estimate':'verified'):'')+'">'+e(x.status)+'</span></div>').join('')+'</div><p class="se-note">공개된 값 또는 산정 근거가 있는 지표를 집계했습니다. 시설 이력은 검색된 기록이 1건 이상인 경우만 포함합니다. 미확보·검색 0건은 불량이나 정상 판정이 아닙니다. 세대 실제 수압은 확인할 수 없습니다.</p></div>';
  const demand='<section class="se-block se-estimate"><div class="se-heading"><h5>'+unit+' 가정용수 하루 수요</h5><span class="se-badge '+(canEstimate?'estimate':'')+'">'+(canEstimate?'공공통계 기반 추정':'산정 자료 부족')+'</span></div>'+(canEstimate?'<div class="se-estimate-main"><small>등록 세대 모두 거주 가정 · 실측이 아닌 수요 추정</small><strong>'+e(estimateText)+' <span>㎥/일</span></strong></div><div class="se-equation"><div><small>공개 세대수</small><b>'+n(hh)+' 세대</b></div><i>×</i><div><small>'+e(province)+' 평균 가구원</small><b>'+n(avgPeople)+' 명</b></div><i>×</i><div><small>지역 1인 1일 사용량</small><b>'+n(usage)+' L</b></div></div><p class="se-note">세대수 × 2024 지역 평균 가구원수 × 2024 지역 1인 1일 가정용수 사용량 ÷ 1,000. 입주율·실제 거주인원·공용 및 상업용수는 미반영. 인입 급수량·순간 유량·수압이 아닙니다.</p><div class="se-links">'+link(censusUrl,'국가데이터처 인구총조사(2024)')+link('https://www.data.go.kr/data/15118034/fileData.do','K-water 가정용수 사용량(2024)')+'</div>':'<p class="se-note">'+(residential?'주거 세대수와 해당 시도 평균 자료가 함께 확인되는 건물만 추정합니다.':'실제 주거 여부 및 용도별 물 사용량이 확인되지 않아 주거용 통계를 대입하지 않습니다.')+'</p>')+'</section>';
  const building='<section class="se-block"><div class="se-heading"><h5>'+unit+' 기본 여건</h5>'+badge('공개 기본정보',true)+'</div><div class="se-two">'+(a!==null?tile('사용승인 후 경과',n(a),'년','공개 사용승인일 기준',true):'')+(hasHH?tile('세대·호실 수',n(hh),'개','공개 기본정보',true):'')+'</div>'+((a===null&&!hasHH)?'<p class="se-note">확인 가능한 사용승인일·세대수 자료가 없습니다.</p>':'')+'<p class="se-note">건물 경과 연수는 배관 자체의 연식 또는 노후 여부가 아닙니다.</p></section>';
  const recordRows=[['급수배관',pipe],['급수펌프',pump],['저수조',tank],['급수설비',equip]];
  const maxRec=Math.max(1,...recordRows.map(x=>x[1]||0));
  const maintenance='<section class="se-block"><div class="se-heading"><h5>수도시설 공개 관리 기록</h5>'+badge(records?'K-apt 키워드 검색':'미확보',!!records)+'</div>'+(records?recordRows.filter(x=>x[1]!==null).map(x=>bar(x[0],x[1],maxRec,'건')).join('')+'<p class="se-note">공개 검색 결과입니다. 0건은 공개 검색에 일치하는 기록이 없다는 뜻이며, 공사가 없었거나 설비에 문제가 있다는 뜻이 아닙니다. 기록은 공사 완료나 현재 시설 상태를 보장하지 않습니다.</p>':'<p class="se-note">이 유형의 건물에 연결할 수 있는 공개 관리 기록은 현재 확보되지 않았습니다. 아파트 자료를 대신 적용하지 않습니다.</p>')+'</section>';
  const regional='<section class="se-block"><div class="se-heading"><h5>지역 급수 안정성</h5>'+badge(outRegion?(outRegion==='전남광주통합특별시'?'2024 광주·전남 합계':outRegion+' · 2024'):'자료 미확보',!!out)+'</div>'+(out?'<div class="se-three">'+tile('연간 단수 건수',n(out[0]),'건','공개 통계',true)+tile('누적 단수 시간',n(out[1]),'시간','공개 통계',true)+tile('동파 계량기 수',n(out[2]),'개','공개 통계',true)+'</div>'+link('https://www.data.go.kr/data/15118069/fileData.do','K-water 국가상수도 단수 및 동파 (2024)')+'<p class="se-note">지역 전체 집계로 선택 '+unit+'의 직접적인 단수·동파 이력이나 수압을 의미하지 않습니다.</p>':'<p class="se-note">일치하는 지역의 공개 통계가 없습니다.</p>')+'</section>';
  const supplyStats=city?'<div class="se-heading se-subheading"><h5>'+e(city.name)+' 공급 현황</h5>'+badge('2024 지자체 공표',true)+'</div><div class="se-two">'+(Number.isFinite(city.supply)?tile('1인 1일 급수량',n(city.supply),'L/인·일','지자체 공표',true):'')+(Number.isFinite(city.capacity)?tile('시설용량',n(city.capacity),city.capacityUnit,'지자체 공표',true):'')+(Number.isFinite(city.daily)?tile('일 급수량',n(city.daily),'㎥/일','지자체 공표',true):'')+(Number.isFinite(city.coverage)?tile('상수도 보급률',n(city.coverage),'%','지자체 공표',true):'')+'</div>'+link(city.url,city.name+' 상수도 현황 (2024)'):'';
  const supply='<section class="se-block"><div class="se-heading"><h5>지역 물 사용 및 공급 현황</h5>'+badge('2024 공개통계',true)+'</div>'+(Number.isFinite(usage)?'<div class="se-subheading"><b>1인 1일 가정용수 사용량</b></div>'+bar(province,usage,Math.max(196.6,usage)*1.1,'L')+bar('전국 평균',196.6,Math.max(196.6,usage)*1.1,'L')+link('https://www.data.go.kr/data/15118034/fileData.do','K-water 국가상수도 업종별 부과량 분석'):'<p class="se-note">일치하는 지역 가정용수 통계가 없습니다.</p>')+supplyStats+'<p class="se-note">급수량·시설용량은 공개 자료가 확보된 지역만 표시합니다. 사용량과 공급량은 서로 다른 지표이며 직접적인 수압이나 물줄기 세기가 아닙니다.</p></section>';
  const facilities=(boost||res)?'<section class="se-block"><div class="se-heading"><h5>지역 공개 가압·배수 시설</h5>'+badge('2024 공개 미리보기 일부',true)+'</div><div class="se-two">'+(boost?'<div class="se-kpi"><div class="se-label">가압시설</div><div class="se-facility-list">'+boost.map(x=>'<span>'+e(x)+'</span>').join('')+'</div></div>':'')+(res?'<div class="se-kpi"><div class="se-label">배수시설</div><div class="se-facility-list">'+res.map(x=>'<span>'+e(x)+'</span>').join('')+'</div></div>':'')+'</div><p class="se-note">동일 행정구역에 위치한 공개 미리보기 시설만 표시. '+unit+'의 실제 공급시설 여부는 확인되지 않았습니다.</p><div class="se-links">'+(boost?link('https://www.data.go.kr/data/15131384/fileData.do','가압시설 원문'):'')+(res?link('https://www.data.go.kr/data/15131383/fileData.do','배수시설 원문'):'')+'</div></section>':'';
  return '<div class="supply-environment">'+gauge+demand+building+maintenance+regional+supply+facilities+'</div>';
 }
 function propertyInput(r,kind,region=''){
  return {id:r.id,kind,region:[region,r.address].filter(Boolean).join(' '),approval:r.approval,households:r.households||(kind==='room'&&String(r.detail||'').match(/다가구주택\s*\(\s*(\d+)\s*가구\s*\)/)?.[1])||null,records:null,categories:[]};
 }
 function compact(m){
  return gradeGauge(m,true)+'<div class="se-compact-list">'+m.groups.map(x=>'<div><span>'+e(x.label)+'</span><b>'+e(x.value)+'</b><small>'+e(x.status)+'</small></div>').join('')+'</div>';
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
 return {render,assess,compact,gradeGauge,automaticFlow,propertyInput,loadPriority,prioritize,priorityLabel,gradeEvidence,coverageGrade};
})();
