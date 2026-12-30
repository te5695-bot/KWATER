export const duration=(liters,q)=>60*liters/q
export const fill=(t,liters,q)=>Math.min(1,t/duration(liters,q))
export function median(a){let s=a.slice().sort((a,b)=>a-b);return (s[Math.floor(s.length/2)]+s[Math.floor((s.length-1)/2)])/2}
export function network(head,dmm,length,fixtures){
 const d=dmm/1000,area=Math.PI*d*d/4
 const loss=q=>(.025*length/d+3)*(q/60000/area)**2/19.62
 let lo=0,hi=head
 for(let i=0;i<55;i++){let h=(lo+hi)/2,total=fixtures.reduce((a,b)=>a+b,0)*Math.sqrt(h/15)
 if(h+loss(total)>head)hi=h;else lo=h}
 return fixtures[0]*Math.sqrt(lo/15)
}
