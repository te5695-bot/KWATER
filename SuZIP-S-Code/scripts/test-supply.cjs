const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const ctx={window:{},Date,Number,Math,Map,Set};vm.createContext(ctx);
for(const f of ['dist/client/data/supply_assessments.js','dist/client/data/supply-priority.js','dist/client/supply-environment.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const S=ctx.window.SUZIPSupply;
let x=S.assess({id:'test',apartment:true,region:'서울특별시',approval:'2000-01-01',households:4424,categories:['급수배관','급수펌프','저수조'],records:[4,4,1]});
assert.equal(x.count,5);assert.equal(x.grade,null);assert.equal(x.assessed,0);assert.ok(Math.abs(x.estimate-1824.63456)<.1);
assert.equal(x.proxy.letter,'E');assert.equal(S.proxyGrade(null,[]).letter,null);
assert.deepEqual([0,4,5,9,10,14,15,24,25].map(a=>S.proxyGrade(a,[]).letter),['A','A','B','B','C','C','D','D','E']);
const recent=new Date().toISOString().slice(0,10);
assert.equal(S.proxyGrade(20,[['C',recent,'급수배관 전체 교체 공사']]).letter,'C');
for(const rec of [['B',recent,'급수관 전체 교체'],['C',recent,'급수관 전체 교체 설계용역'],['C','2001-01-01','급수관 전체 교체'],['C',recent,'급수관 부분 교체']])assert.equal(S.proxyGrade(20,[rec]).letter,'D');
assert.equal(S.priorityLabel('test',new Map([['test',33]])),'급수환경 추정 A 등급');
assert.equal(S.coverageGrade(5),'A');assert.equal(S.coverageGrade(1),'E');assert.equal(S.coverageGrade(0),null);
const verify={scope:'building',buildingId:'test',pass:true,criteria:'test-only criteria',sourceUrl:'https://example.test',date:'2026-01-01'};
const verifiedChecks=Object.fromEntries(['peakSupply','pipes','equipment','continuity'].map(k=>[k,{...verify}]));
assert.equal(S.assess({id:'test',verifiedChecks}).grade,'A');
verifiedChecks.pipes.pass=false;assert.equal(S.assess({id:'test',verifiedChecks}).grade,'B');delete verifiedChecks.equipment;assert.equal(S.assess({id:'test',verifiedChecks}).grade,null);
assert.equal(S.automaticFlow('test',[]).q,null);
assert.equal(S.automaticFlow('test',[{apartment_id:'test',flow_lpm:8}]).q,null);
assert.equal(S.automaticFlow('test',[{building_id:'test',flow_lpm:8,measurement_location:'욕실 샤워기',measurement_date:'2026-01-01',source:'test-only source'}]).q,8);
assert.equal(S.automaticFlow('test',[{building_id:'test',mode:'fixture-inference',reference_flow_lpm:8,reference_dynamic_kpa:100,target_fixture_dynamic_kpa:25,same_non_compensating_fixture:true,measurement_location:'욕실 샤워기',measurement_date:'2026-01-01',source:'test-only source',reference_source:'test',target_pressure_source:'test'}]).q,4);
const totals=ctx.window.SUZIP_PRIORITY.counts;
assert.equal(totals.apartment.total,22671);assert.equal(totals.apartment.byCoverage[5],1463);
for(const [kind,t] of Object.entries(totals)){assert.equal(t.graded,0);assert.equal(Object.values(t.byGrade).reduce((a,b)=>a+b,0),t.estimated);assert.equal(ctx.window.SUZIP_PRIORITY.top[kind].length,10);assert.equal(t.byCoverage.reduce((a,b)=>a+b,0),t.total);}
console.log('Supply checks passed, including grade withholding, fixture-flow guards, and 50 priority candidates.');
assert.equal(S.profileOf({kind:'commercial',use:'업무시설'}),'office');
assert.equal(S.profileOf({kind:'commercial',use:'판매시설'}),'retail');
for(const kind of ['villa','room','officetel','commercial']){
 const m=S.assess({id:'test',kind,region:'인천광역시',households:'4',area:'150',use:'판매시설'});
 assert.ok(m.proxy.letter);assert.equal(m.proxy.regionOnly,true);assert.equal(m.grade,null);assert.equal(m.inlet,null);
 assert.equal(m.profile.checks.length,4);const html=S.render({id:'test',kind,region:'인천광역시'});assert.ok(html.includes('K-water 공급시설 수압'));assert.ok(!html.includes('미산정'));assert.ok(html.includes('se-grade-dial'));assert.ok(S.gradeGauge(m).includes('지역 기반 임시 추정'));
}
assert.notEqual(S.profiles.villa.checks[0][1],S.profiles.room.checks[0][1]);
assert.notEqual(S.profiles.retail.checks[0][1],S.profiles.office.checks[0][1]);
assert.equal(S.assess({id:'test',kind:'room',region:'인천광역시',households:4}).estimate,null);
assert.equal(S.assess({id:'test',kind:'officetel',region:'대구광역시',households:100}).estimate,null);
console.log('Type-specific rules and missing pressure checks passed.');

assert.equal(S.proxyGrade(20,[], '울산광역시').letter,'C');
assert.ok(S.proxyGrade(20,[], '울산광역시').score>S.proxyGrade(20,[], '충청북도').score);
assert.equal(S.proxyGrade(null,[], '서울특별시').regionOnly,true);
assert.ok(S.proxyGrade(12,[], '경상북도',{capacity:264300,daily:167969}).utilization>63);
assert.ok(!S.gradeGauge(x).includes('자료 충실도'));
// Real usage panel is available for a matched apartment in both detail and comparison cards.
const energyInput = {id:'A21074103',apartment:true,region:'강원특별자치도',approval:'2014-08-27',households:820};
const energyAssessment=S.assess(energyInput);
assert.equal(energyAssessment.id,'A21074103');
assert.ok(S.render(energyInput).includes('data-energy-id="A21074103"'));
assert.ok(S.compact(energyAssessment).includes('data-energy-history'));
assert.ok(S.compact(energyAssessment).includes('data-energy-hh="820"'));
assert.ok(S.render({id:'TEST',kind:'villa',region:'충청북도'}).includes('단지 API 미지원'));
assert.ok(!S.compact(S.assess({id:'TEST',kind:'room',region:'충청북도'})).includes('data-energy-id'));
console.log('Energy detail/compare panels and category guards passed.');
