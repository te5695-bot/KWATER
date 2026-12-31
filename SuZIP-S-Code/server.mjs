// Local / Node hosting adapter for the same server module used by the deployed site.
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname} from 'node:path';
import {Readable} from 'node:stream';
import worker from './dist/server/index.js';

const root=fileURLToPath(new URL('./dist/client/',import.meta.url));
if(existsSync(new URL('./.env',import.meta.url)))process.loadEnvFile(fileURLToPath(new URL('./.env',import.meta.url)));
const mimes={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.wasm':'application/wasm','.txt':'text/plain; charset=utf-8'};
const assets={async fetch(input){
  const url=new URL(input.url);
  let rel;try{rel=decodeURIComponent(url.pathname)}catch{return new Response('Bad request',{status:400})}
  const base=resolve(root);
  const candidate=resolve(base,'.'+rel);
  if(candidate!==base&&!candidate.startsWith(base+sep))return new Response('Forbidden',{status:403});
  const possible=rel.endsWith('/')?[resolve(candidate,'index.html')]:[candidate,(!extname(candidate)?candidate+'.html':null)].filter(Boolean);
  for(const p of possible){
    try{if(!(await stat(p)).isFile())continue;const data=await readFile(p);return new Response(input.method==='HEAD'?null:data,{headers:{'Content-Type':mimes[extname(p).toLowerCase()]||'application/octet-stream','X-Content-Type-Options':'nosniff'}})}catch{}
  }
  return new Response('Not found',{status:404});
}};
const port=Number(process.env.PORT||8000),host=process.env.HOST||'127.0.0.1';
const env={...process.env,ASSETS:assets};
const server=createServer(async(req,res)=>{
  try{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
    const url=new URL(req.url,'http://localhost:'+port);
    const request=new Request(url,{method:req.method,headers:req.headers});
    const out=await worker.fetch(request,env);
    res.writeHead(out.status,Object.fromEntries(out.headers));
    if(out.body&&req.method!=='HEAD')Readable.fromWeb(out.body).pipe(res);else res.end();
  }catch{if(!res.headersSent)res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'});res.end('Server error')}
});
server.listen(port,host,()=>console.log('SuZIP running at http://'+host+':'+server.address().port));
