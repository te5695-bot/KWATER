import assert from 'node:assert/strict'
import {duration,fill,median,network} from './math.mjs'
import {STATE_VERSION,STATE_KEY,stateDefaults,migrateState,loadState,isSynced} from './state.mjs'

let count=0
const check=(fn)=>{fn();count++}

/* 계산 로직 */
check(()=>assert.equal(duration(2,6),20))
check(()=>assert.equal(duration(2,10),12))
check(()=>assert.equal(duration(5,10),30))
check(()=>assert.equal(duration(10,6),100))
check(()=>assert.equal(fill(6,2,6),.3))
check(()=>assert.equal(fill(6,2,10),.5))
check(()=>assert.equal(fill(15,2,10),1))
check(()=>assert.equal(median([9,8,6]),8))
check(()=>assert.ok(network(20,15,25,[8])>network(20,15,25,[8,6])))
check(()=>assert.ok(network(20,15,25,[8])<network(20,20,25,[8])))

/* 상태 스키마 버전·마이그레이션 (A2) */
const memStore=(init={})=>{const m=new Map(Object.entries(init));return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),_m:m}}

check(()=>{
  const s=migrateState(null),d=stateDefaults()
  assert.equal(s.v,STATE_VERSION)
  assert.deepEqual(s.qc,d.qc)
  assert.equal(s.qBuilding,null)
  assert.deepEqual(s.slots,[{},{}])
})
check(()=>{
  const old={cap:5,rate:2,slots:[{q:8}],recent:['A1'],fav:['A2'],logs:[{q:8,tap:'욕실 샤워기'}],place:'A1',flow:12}
  const s=migrateState(old)
  assert.equal(s.v,STATE_VERSION)
  assert.equal(s.cap,5);assert.equal(s.rate,2);assert.equal(s.flow,12);assert.equal(s.place,'A1')
  assert.equal(s.slots[0].q,8);assert.deepEqual(s.slots[1],{})
  assert.deepEqual(s.recent,['A1']);assert.deepEqual(s.fav,['A2']);assert.equal(s.logs[0].q,8)
  assert.deepEqual(s.qc,stateDefaults().qc)
})
check(()=>{
  // 모르는 필드(분석 체크리스트 state[단지코드+항목id] 등)는 보존
  const s=migrateState({A13003404chk1:true,cap:2,v:1})
  assert.equal(s.A13003404chk1,true)
  assert.equal(s.v,STATE_VERSION)
})
check(()=>{
  const s=migrateState({cap:'x',rate:-1,flow:null,slots:'bad',logs:'x',fav:[1,'A1'],recent:null,qc:5,qBuilding:'x'})
  const d=stateDefaults()
  assert.equal(s.cap,d.cap);assert.equal(s.rate,d.rate);assert.equal(s.flow,d.flow)
  assert.deepEqual(s.slots,d.slots);assert.deepEqual(s.logs,d.logs)
  assert.deepEqual(s.fav,['A1']);assert.deepEqual(s.recent,d.recent)
  assert.deepEqual(s.qc,d.qc);assert.equal(s.qBuilding,null)
})
check(()=>assert.ok(isSynced({id:1,server:true})&&!isSynced({q:8})&&!isSynced(null)))
check(()=>{
  // 구버전 데이터 → 마이그레이션 후 저장 + 원본은 wlc3.bak 에 1회 백업
  const text=JSON.stringify({cap:3,logs:[{q:8}]}),st=memStore({[STATE_KEY]:text})
  const s=loadState(st)
  assert.equal(s.v,STATE_VERSION);assert.equal(s.cap,3);assert.equal(s.logs[0].q,8)
  assert.equal(JSON.parse(st.getItem(STATE_KEY)).v,STATE_VERSION)
  assert.equal(st.getItem(STATE_KEY+'.bak'),text)
  st.setItem(STATE_KEY,JSON.stringify({cap:9,v:STATE_VERSION}))
  assert.equal(st.getItem(STATE_KEY+'.bak'),text)
})
check(()=>{
  // 손상된 JSON → 기본값으로 동작, 원본 백업
  const st=memStore({[STATE_KEY]:'{bad'})
  const s=loadState(st)
  assert.equal(s.v,STATE_VERSION);assert.equal(st.getItem(STATE_KEY+'.bak'),'{bad')
})
check(()=>{
  // 저장소 없음/비어 있음/저장 실패 → 예외 없이 기본값
  assert.equal(loadState(null).v,STATE_VERSION)
  assert.equal(loadState(memStore()).v,STATE_VERSION)
  const broken={getItem:()=>{throw new Error('denied')},setItem:()=>{throw new Error('denied')}}
  assert.equal(loadState(broken).v,STATE_VERSION)
})

console.log(count+' checks passed')
