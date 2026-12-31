(function(){
 'use strict';
 const send=(type,data)=>parent.postMessage({suzipVworld:true,type,data},location.origin),note=document.querySelector('#map-note'),boundary=document.querySelector('#layerButton');
 const key=window.SUZIP_VWORLD_KEY||localStorage.getItem('suzip.vworld.key.v1')||'',domain=location.origin;
 let map,source,selectedSource,wms,selection=null,serial=0,rows=[],batch=0;
 const colors={A:'#10856c',B:'#1888ac',C:'#397bd2',D:'#d88724',E:'#c44e52'};
 const say=t=>{note.textContent=t;send('status',t)};
 const coordOk=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=124&&x<=132&&y>=33&&y<=39.5;
 const coordinate=(x,y)=>ol.proj.transform([x,y],'EPSG:4326',map.getView().getProjection());
 const style=(count,grade,selected)=>new ol.style.Style({image:new ol.style.Circle({radius:selected?11:count>1?Math.min(24,10+Math.log(count)*2.5):7,fill:new ol.style.Fill({color:count>1?'#187bc7':colors[grade]||'#7593ad'}),stroke:new ol.style.Stroke({color:'#fff',width:selected?3:2})}),text:new ol.style.Text({text:count>1?String(count):grade||'',font:'bold 11px sans-serif',fill:new ol.style.Fill({color:'#fff'})})});
 function point(item){return new ol.Feature({geometry:new ol.geom.Point(coordinate(+item.lon,+item.lat)),item:item})}
 function markerData(list){batch++;source.clear();const items=list.filter(x=>coordOk(+x.lon,+x.lat)&&x.lon!==null&&x.lat!==null);source.addFeatures(items.map(point));}
 function reset(){map.getView().setCenter(coordinate(127.9,36.1));map.getView().setZoom(7)}
 function move(item){selectedSource.clear();if(!coordOk(+item.lon,+item.lat))return;selectedSource.addFeature(point(item));map.getView().setCenter(coordinate(+item.lon,+item.lat));map.getView().setZoom(16);say(item.name+' · '+(item.origin||'공개 좌표')+(item.grade?' · 추정 '+item.grade+'등급':''));}
 function jsonp(endpoint,params){return new Promise((resolve,reject)=>{const cb='suzipVw_'+Date.now()+'_'+Math.random().toString(36).slice(2),s=document.createElement('script');let timer;const finish=(fn,val)=>{clearTimeout(timer);delete window[cb];s.remove();fn(val)};window[cb]=data=>finish(resolve,data);s.onerror=()=>finish(reject,new Error('API 연결 실패'));s.src='https://api.vworld.kr/req/'+endpoint+'?'+new URLSearchParams({...params,key,domain,format:'json',callback:cb});timer=setTimeout(()=>finish(reject,new Error('응답 시간 초과')),8000);document.head.append(s)})}
 const norm=s=>String(s||'').replace(/\s|[(),]/g,'').replace(/^서울시/,'서울특별시').replace(/^경기/,'경기').toLowerCase();
 async function geocode(item){
  // Prefer the actual published road address; only accept matching API response. No inferred point.
  const queries=[['ROAD',item.road||item.address],['PARCEL',item.lot]].filter(x=>x[1]&&/\d/.test(x[1]));
  for(const [type,address] of queries){try{const r=(await jsonp('address',{service:'address',request:'getcoord',version:'2.0',crs:'epsg:4326',refine:'true',simple:'false',type,address})).response;
   const p=r?.result?.point;if(r?.status==='OK'&&coordOk(+p?.x,+p?.y))return {...item,lon:+p.x,lat:+p.y,origin:'브이월드 주소 좌표'};
  }catch{}}
  if(item.name&&item.address){try{const r=(await jsonp('search',{service:'search',request:'search',version:'2.0',type:'place',query:item.name,size:'10',crs:'EPSG:4326'})).response;const exact=(r?.result?.items||[]).filter(x=>norm(x.title)===norm(item.name)&&[x.address?.road,x.address?.parcel].some(a=>a&&[item.address,item.road,item.lot].some(b=>b&&norm(a)===norm(b)))&&coordOk(+x.point?.x,+x.point?.y));if(exact.length===1){const p=exact[0].point;return {...item,lon:+p.x,lat:+p.y,origin:'브이월드 명칭·주소 일치'}}}catch{}}
  return null;
 }
 async function locateRows(list){const job=++batch;const found=[];say('현재 결과 최대 10곳 주소 확인 중…');for(const item of list){if(job!==batch)return;const r=coordOk(+item.lon,+item.lat)?item:await geocode(item);if(job!==batch)return;if(r)found.push(r)}source.clear();source.addFeatures(found.map(point));if(found.length){if(found.length===1){map.getView().setCenter(coordinate(+found[0].lon,+found[0].lat));map.getView().setZoom(16)}else map.getView().fit(source.getExtent(),map.getSize(),{padding:[50,50,50,50],maxZoom:16});}say('주소 확인 '+found.length+' / '+list.length+'곳 · 미확인 위치는 미표시');}
 async function select(item){
  selection=item;const token=++serial;selectedSource.clear();if(!item){say('브이월드 · 건물 선택');return}
  if(item.lon!==null&&item.lat!==null&&coordOk(+item.lon,+item.lat)){move(item);return}
  say(item.name+' · 주소 좌표 확인 중…');const matched=await geocode(item);if(token!==serial)return;if(matched)move(matched);else say(item.name+' · 주소 좌표 미확인 (임의 위치 없음)');
 }
 function init(){try{
  if(!window.vw?.ol3?.Map||!window.ol)throw Error('브이월드 SDK 로드 실패');
  const opt={basemapType:vw.ol3.BasemapType.GRAPHIC,controlDensity:vw.ol3.DensityType.EMPTY,interactionDensity:vw.ol3.DensityType.BASIC,controlsAutoArrange:true,homePosition:vw.ol3.CameraPosition,initPosition:vw.ol3.CameraPosition};
  map=new vw.ol3.Map('vmap',opt);if(typeof map.getView!=='function')throw Error('지도 객체 초기화 실패');
  source=new ol.source.Vector();selectedSource=new ol.source.Vector();
  const cluster=new ol.source.Cluster({distance:35,source}),styles={};
  map.addLayer(new ol.layer.Vector({source:cluster,style:f=>{const arr=f.get('features'),g=arr.length===1?arr[0].get('item').grade:'',k=arr.length+':'+g;return styles[k]||(styles[k]=style(arr.length,g,false))}}));
  map.addLayer(new ol.layer.Vector({source:selectedSource,style:f=>style(1,f.get('item').grade,true)}));
  map.on('singleclick',e=>{const f=map.forEachFeatureAtPixel(e.pixel,x=>x);if(!f)return;const arr=f.get('features')||[f];if(arr.length>1){map.getView().setCenter(f.getGeometry().getCoordinates());map.getView().setZoom(Math.min(17,map.getView().getZoom()+2));return}const item=arr[0].get('item');if(item?.id)send('pick',item.id)});
  boundary.hidden=false;boundary.onclick=()=>{if(!wms){try{wms=new ol.layer.Tile({visible:false,source:new ol.source.TileWMS({url:'https://api.vworld.kr/req/wms',params:{service:'WMS',request:'GetMap',version:'1.3.0',layers:'lt_c_adsigg',styles:'lt_c_adsigg',format:'image/png',transparent:true,key,domain}})});map.getLayers().insertAt(1,wms)}catch{say('법정구역 경계 연결 불가');return}}const on=!wms.getVisible();wms.setVisible(on);boundary.setAttribute('aria-pressed',String(on));boundary.textContent=on?'법정구역 경계 끄기':'법정구역 경계'};
  reset();send('ready');say('브이월드 실제 지도 · 건물을 선택하세요');
 }catch(e){send('error','브이월드 지도 연결 실패 · 인증키 및 도메인 확인')}}
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent||!e.data?.suzipVworld||!map)return;const {type,data}=e.data;if(type==='rows'){rows=Array.isArray(data)?data:[];markerData(rows)}else if(type==='select')select(data);else if(type==='locateRows')locateRows(data);else if(type==='resize')map.updateSize();else if(type==='zoom'){if(data==='reset'){reset();selectedSource.clear();say('전국 지도 · 건물 선택')}else map.getView().setZoom(Math.max(6,Math.min(19,map.getView().getZoom()+(data==='in'?1:-1))))}});
 if(document.readyState==='complete')init();else window.addEventListener('load',init,{once:true});
})();
