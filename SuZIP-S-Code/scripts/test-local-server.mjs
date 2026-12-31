import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const env={...process.env,HOST:'127.0.0.1',PORT:'0',KAPT_ENERGY_API_KEY:'',KWATER_API_KEY:'',DATA_GO_KR_API_KEY:'',VWORLD_API_KEY:''};
const child=spawn(process.execPath,['server.mjs'],{env,stdio:['ignore','pipe','pipe']});
try{
  let logs='';
  const base=await new Promise((resolve,reject)=>{
    const t=setTimeout(()=>reject(new Error('Local server startup timeout')),10000);
    child.stdout.on('data',x=>{logs+=x;const m=logs.match(/http:\/\/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(t);resolve(m[0])}});
    child.on('error',e=>{clearTimeout(t);reject(e)});
    child.on('exit',code=>{clearTimeout(t);reject(new Error('Local server exited: '+code))});
  });
  for(const path of ['/','/public-interest.html','/property-map.html','/limitations.html','/sources.html','/supply-environment.js','/data/apt-search-index.json']){
    const r=await fetch(base+path);assert.equal(r.status,200,path);await r.arrayBuffer();
  }
  const res=await fetch(base+'/api/apt-water-usage?id=A21074103&month=202610');
  assert.equal(res.status,200);assert.equal((await res.json()).status,'not_configured');
  const invalid=await fetch(base+'/api/apt-water-usage?id=invalid&month=202610');assert.equal((await invalid.json()).status,'invalid_request');
  const src=await fetch(base+'/sources.html').then(r=>r.text());assert.ok(src.includes('15012964'));
  console.log('Local HTTP smoke test passed: pages, assets, API safety and source ledger.');
}finally{child.kill();await once(child,'exit').catch(()=>{});}
