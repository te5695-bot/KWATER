export function flat(cv,status,building){
 status.hidden=true
 if(building){cv.style.background='url(home.png) right 17.9% / 193% auto no-repeat';cv.style.backgroundPosition='right 18%';cv.style.backgroundSize='191% 164%';return {draw(){},stop(){},reset(){}}}
 const c=cv.getContext('2d'),rnd=x=>{let v=Math.sin(x*358.6)*43658;return v-Math.floor(v)}
 function grad(x,w,colors){let g=c.createLinearGradient(x,0,x+w,0);colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g}
 function oval(x,y,w,h,color,stroke,l=1){c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);if(color){c.fillStyle=color;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}}
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 let metal=['#544f49','#cdd5dc','#fff','#887e71','#34373a','#b4c6d1','#fff','#736e66','#262525','#c7d2d7','#656269']
 return {stop(){},reset(){},draw(t,q,f,cap,qualitative=null){
 const level=qualitative?.level||0,active=qualitative?level>0:q>0,density=qualitative?(.10+.16*level):q*.086,speed=qualitative?1.5:1.2+q*.052;
 let w=cv.clientWidth,h=cv.clientHeight;if(!h||!w)return
 if(cv.width!==w*2||cv.height!==h*2){cv.width=w*2;cv.height=h*2}
 let s=Math.min(h/300,w/310);c.setTransform(s,0,0,h/300,w,0);c.clearRect(-w/s,0,w*2/s,600)
 rect(-10,0,20,105,grad(-10,20,metal));oval(0,25,29,27,grad(-29,58,metal),'#fff');oval(0,25,24,23,'#403d38','#e8ecee',2);rect(-10,23,20,91,grad(-10,20,metal));oval(0,24,10,7,grad(-10,20,metal));rect(-17,86,34,24,grad(-17,34,metal))
 const m=grad(-80,160,metal);oval(0,108,80,14,m,'white');rect(-80,108,160,18,m);oval(0,126,80,15,'#434240','#f5f6f7',2);oval(0,126,76,13,grad(-76,152,['#77736e','#484745','#8c8a83','#454747']),'#201c19')
 oval(0,562,152,17,'#492e212b');oval(0,555,111,12,'#ffffff46','#fff9',3)
 const y=550-f*201
 rect(-111,328,222,228,grad(-111,222,['#443d334d','#ffffff81','#ffffff12','#afa1881f','#fff2','#7b725523','#fff4','#554d4166']))
 if(f>0){rect(-107,y,214,551-y,grad(-107,214,['#007e987a','#88e2f6bc','#39b9d4a1','#009ab99a','#80deedbd','#00748391']));oval(0,551,107,10,'#43bed1be','#cdfaff');oval(0,y,107,10,'#b6f0f8aa','#e1ffff',2)
 for(let i=0;i<155;i++){let x=(rnd(i+2)-.5)*201;oval(x,y+4+rnd(i+66)*(547-y),rnd(i+7)*1.4,.9,'#ffffff98')}}
 for(let i=0;i<66;i++){let a=i*2.4,r=Math.sqrt(i/66),x=Math.sin(a)*70*r,b=128+Math.cos(a)*11*r
 oval(x,b,2.6,1.9,'#222','#ddd',.8)
 if(f>=1||!active||rnd(i+51)>density)continue
 c.lineWidth=.85;c.strokeStyle='#ddfaff5e';c.beginPath();c.moveTo(x,b);c.lineTo(x*1.18,y);c.stroke()
 for(let j=0;j<39;j++){let u=(rnd(i*43+j)+t*speed)%1,d=.53*u+.47*u*u,xx=x*(1+.18*d)+Math.sin(i+j+t*8)*d*2
 rect(xx,b+d*(y-b),.65+rnd(i+j),1.5+5*rnd(35*j+i),j%3?'#ffffffe0':'#acd9f4ae')}}
 if(active&&f<1)for(let i=0;i<240;i++){let u=(t*4+rnd(i))%1;oval((rnd(i+30)-.5)*(125+70*u),y+12*rnd(i+1)-6-u*(1-u)*rnd(i+24)*98,rnd(i+15)*1.85,1.5,'#ffffffbd')}
 oval(0,328,111,10,'#fff1','#ffffffe0',3);oval(0,332,109,9,null,'#554e484d')
 for(let x of [-111,109]){rect(x,328,2,229,'#ffffffdb');rect(x+5*Math.sign(-x),338,2,212,'#ffffff80')}
 oval(0,556,110,12,null,'#ffffffed',3)
 c.font='bold 15px Arial';c.fillStyle='white';c.shadowColor='#314256';c.shadowBlur=4
 if(!qualitative)for(let i=1;i<=16;i++){let a=550-i*201/16;rect(-88,a,i%4?8:17,1.8,'white');if(!(i%4))c.fillText(cap*i/16+' L',-66,a+5)}
 c.shadowBlur=0
 }}
}
