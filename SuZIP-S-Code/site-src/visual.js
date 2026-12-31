import {flat} from "./fallback.js"
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
export function display(el,mode){
 const cv=el.querySelector('canvas'),status=el.querySelector('.load'),building=mode==='building',room=mode==='room'
 let renderer,dead=false
 try{renderer=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true})}catch{
 return flat(cv,status,building)} 
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,50),ctl=new OrbitControls(cam,cv)
 renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<780?1.15:1.65))
 ctl.enablePan=false;ctl.minZoom=.7;ctl.maxZoom=2.2;ctl.minPolarAngle=.72;ctl.maxPolarAngle=1.77
 if(!building){ctl.minAzimuthAngle=-.92;ctl.maxAzimuthAngle=.92}
 ctl.target.set(0,building?1.35:.89,0);cam.position.set(building?3:room?-1.6:0,building?3.4:1.42,5);ctl.update();ctl.saveState()
 const pm=new T.PMREMGenerator(renderer),env=new RoomEnvironment(),map=pm.fromScene(env,.03);scene.environment=map.texture;env.dispose();pm.dispose()
 scene.add(new T.HemisphereLight(0xffffff,0xdfd6c9,1.36))
 const sun=new T.DirectionalLight(0xffffff,2.1);sun.position.set(-3,5,3);scene.add(sun)
 let w,h
 function size(){w=cv.clientWidth;h=cv.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);let y=Math.max(building?2.42:room?1.35:1.025,(building?1.95:room?1.62:.56)*h/w);cam.top=y;cam.bottom=-y;cam.right=y*w/h;cam.left=-cam.right;cam.updateProjectionMatrix()}
 size()
 const loader=new GLTFLoader()
 function free(g){g.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()})}
 function load(n){loader.load(n+'.glb',({scene:g})=>{if(dead){free(g);return}
 g.traverse(o=>{if(o.material?.name==='Glass'){o.material.transparent=true;o.material.opacity=.15;o.material.depthWrite=false;o.material.side=T.DoubleSide}
 if(o.name.startsWith('Lip')){o.material=new T.MeshStandardMaterial({color:0xffffff,metalness:.4,roughness:.12})}})
 scene.add(g);status.hidden=true},e=>{if(e.total)status.textContent='3D '+Math.round(100*e.loaded/e.total)+'%'},()=>status.textContent='모델 로드 실패')}
 load(building?'building':'shower');if(room)load('room')
 function mesh(geo,mat){let o=new T.Mesh(geo,mat);scene.add(o);return o}
 let water,surface,points,marks=[],beads=[]
 if(building){for(let i=0;i<12;i++){let o=mesh(new T.SphereGeometry(.036),new T.MeshBasicMaterial({color:0x8cffff}));beads.push(o)}}
 else{
 water=mesh(new T.CylinderGeometry(.313,.313,1,64),new T.MeshPhysicalMaterial({color:0x20b7d5,transparent:true,opacity:.64,roughness:.18,clearcoat:1}))
 surface=mesh(new T.CylinderGeometry(.316,.316,.007,64),new T.MeshStandardMaterial({color:0x8deafa,roughness:.15}))
 for(let i=1;i<=4;i++){
 let c=document.createElement('canvas');c.width=256;c.height=64;let ctx=c.getContext('2d')
 let mp=new T.CanvasTexture(c),sp=new T.Sprite(new T.SpriteMaterial({map:mp,depthTest:false}));sp.scale.set(.34,.085,1);sp.position.set(-.074,.04+.175*i,.32);sp.renderOrder=5;scene.add(sp);marks.push({ctx,mp,i,sp})}
 let geo=new T.BufferGeometry(),arr=[]
 for(let k=1;k<=4;k++)for(let j=0;j<6*k;j++)for(let i=0;i<110;i++){let a=j*Math.PI/(3*k);arr.push(.041*k*Math.sin(a),Math.random(),.041*k*Math.cos(a))}
 geo.setAttribute('position',new T.Float32BufferAttribute(arr,3))
 points=new T.Points(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},q:{value:0},qual:{value:0},bottom:{value:0},px:{value:1}},vertexShader:`
 uniform float t,q,qual,bottom,px;varying float v;
 void main(){float r=fract(sin(dot(position,vec3(34.,175.,73.)))*4532.4);
 float speed=qual>0.?1.5:q*.24;float dur=(sqrt(speed*speed+19.62*(1.565-bottom))-speed)/9.81;
 float age=fract(position.y+t/(dur+.09))*(dur+.09);float dt=max(0.,age-dur);float a=min(age,dur);
 vec3 p=vec3(position.x,1.565-speed*a-4.905*a*a,position.z);
 p.xz*=1.+a*.46;p.xz+=vec2(sin(r*310.),cos(r*310.))*(a*.012+dt*.95);p.y+=dt*(.45+r*.75)-6.*dt*dt;
 float density=qual>0.?(.10+.16*qual):min(.98,q*.077);v=r<density? .35+.64*r:0.;gl_PointSize=px*(.7+1.25*r);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:`
 varying float v;void main(){float d=length((gl_PointCoord-.5)*vec2(1.55,1.));if(d>.5)discard;gl_FragColor=vec4(.83,.96,1.,v);}`}))
 points.frustumCulled=false;points.renderOrder=3;scene.add(points)}
 let last
 return {reset(){ctl.reset()},stop(){dead=true;ctl.dispose();free(scene);map.dispose();renderer.dispose();renderer.forceContextLoss()},draw(t,q=0,f=0,cap=2,qualitative=null){
 if(dead)return;if(w!==cv.clientWidth||h!==cv.clientHeight)size()
 if(building)beads.forEach((o,i)=>o.position.set(.98,((t*.55+i*.285)%3.4)-.2,.57))
 else{if(last!==cap){last=cap;marks.forEach(({ctx,mp,i})=>{ctx.clearRect(0,0,256,64);ctx.fillStyle='white';ctx.font='bold 40px Arial';ctx.shadowColor='#163652';ctx.shadowBlur=7;ctx.fillText('— '+cap*i/4+' L',10,50);mp.needsUpdate=true})}
 marks.forEach(({sp})=>sp.visible=!qualitative);water.visible=surface.visible=!qualitative&&f>0;water.scale.y=.7*f;water.position.y=.04+.35*f;surface.position.y=.04+.7*f
 points.visible=qualitative?qualitative.level>0:q>0&&f<1;let u=points.material.uniforms;u.t.value=t;u.q.value=qualitative?0:q;u.qual.value=qualitative?.level||0;u.bottom.value=surface.position.y;u.px.value=Math.max(1.4,h/270)*renderer.getPixelRatio()}
 renderer.render(scene,cam)}}
}
