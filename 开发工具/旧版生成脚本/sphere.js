// Arc endpoints may be connected to thin outline extensions, axes or nothing.
// Isolate the heavy runs only for fitting. Keep the original for chord tests.
const arcCache=new WeakMap();
function arcViews(src,mask){
 if(arcCache.has(src))return arcCache.get(src);
 const {W,H,data}=src;
 if(!mask){const th=threshold(src);mask=data.map(t=>t<th);mendInk(mask,W,H)}
 const line=U8(mask.length);
 for(let i=W+1;i<mask.length-W-1;i++)line[i]=mask[i]&&mask[i-1]&&mask[i+1]&&mask[i-W]&&mask[i+W];
 const pieces=connected(line,W,H).filter(o=>o.h>=Math.max(32,.06*H)&&o.w>.078*o.h&&o.w<.57*o.h&&o.n<.52*o.w*o.h)
  .sort((a,b)=>b.h-a.h).slice(0,20);
 const out=[];
 for(const a of pieces)for(const b of pieces){
  if(b.l<a.r+3||Math.abs(a.t-b.t)+Math.abs(a.b-b.b)>a.h*.18||b.r-a.l>2.15*a.h||b.r-a.l<.91*a.h)continue;
  const cx=(a.l+b.r)/2,cy=(a.t+a.b+b.t+b.b)/4;
  const thickness=(o,y)=>{const j=Math.round(y)*W;let n=0;for(let x=o.l;x<=o.r;x++)n+=line[j+x];return n};
  const width=(thickness(a,cy+3)+thickness(b,cy-3)+thickness(a,cy-3)+thickness(b,cy+3))/4;
  const r=(b.r-a.l-width+1)/2;
  if(width<1||width>.21*r||r<18||Math.abs(a.w-b.w)>.21*r)continue;
  let good=true;const chord=[];
  for(const [o,s] of [[a,-1],[b,1]]){
   const x=s<0?o.r-(width-1)/2:o.l+(width-1)/2;
   const h=Math.sqrt(Math.max(0,r*r-(x-cx)**2));
   if(Math.abs(x-cx)>.9*r||Math.abs(o.h-width-2*h)>.135*r){good=false;break}
   let hits=0,solid=0;
   for(let j=0;j<60;j++){
    const d=(2*j/59-1)*h*.93,y=Math.round(cy+d),px=Math.round(cx+s*Math.sqrt(r*r-d*d));
    if(line[y*W+px]||line[y*W+px+1]||line[y*W+px-1])hits++;
    if(line[y*W+Math.round(cx+s*.46*r)])solid++
   }
   if(hits<51||solid>18){good=false;break}
   let best=0,at=x;
   const tol=Math.max(2,Math.round(.45*width));
   for(let i=Math.round(x)-tol;i<=Math.round(x)+tol;i++){
    let count=0;
    for(let j=0;j<60;j++)if(data[Math.round(cy+(j/59*2-1)*h*.77)*W+i]<233)count++;
    if(count>best){best=count;at=i}
   }
   if(best<27){good=false;break}
   chord.push(.5+(at-cx)/(2*r))
  }
  if(!good||chord[1]-chord[0]<.08||chord[0]>=.5||chord[1]<=.5)continue;
  const l=Math.max(0,Math.floor(a.l-3)),t=Math.max(0,Math.floor(cy-r-width*.6-2));
  const box={l,t,w:Math.min(W,b.r+4)-l,h:Math.min(H,Math.ceil(cy+r+width*.6+3))-t};
  const arc={cx,cy,r,chord};
  out.push({...box,arc,score:box.w*box.h})
 }
 arcCache.set(src,out);return out
}
function arcSheet(src,m,boxes,th){
 const arcs=arcViews(src,m);
 if(!arcs.length)return;
 const aligned=(a,b)=>Math.abs(a.arc.cy-b.arc.cy)<.23*a.arc.r&&Math.abs(a.arc.r-b.arc.r)<.14*a.arc.r;
 const order=arcs.slice().sort((a,b)=>a.l-b.l);
 for(const a of order){
  const side=order.find(b=>b.l>a.l+a.w*.8&&aligned(a,b));
  for(const box of boxes.slice(0,8)){
   if(box.t<a.t+.78*a.h||Math.abs(box.l+box.w/2-a.arc.cx)>.22*a.arc.r||Math.abs(box.w-a.w)>.15*a.w||Math.abs(box.w-box.h)>.11*box.w)continue;
   let s;try{s=analyze(src,box,th)}catch(e){continue}
   const f=s.features.find(o=>o.type==='rect');
   if(!s.round||!f||!arcMatches(a.arc,f.x,f.u)||side&&!arcMatches(side.arc,f.y,f.v))continue;
   return {th,boxes:[a,box,...(side?[side]:[])],pair:[{role:0,box:a},{role:1,box}]}
  }
  if(side)return {th,boxes:[a,side],pair:[{role:0,box:a},{role:2,box:side}]}
 }
 if(arcs.length===1&&boxes.every(b=>b.l>aOrLeft(arcs[0])&&b.l+b.w<=arcs[0].l+arcs[0].w+10&&Math.abs(b.t+b.h/2-arcs[0].arc.cy)<arcs[0].arc.r*.4))return {th,boxes:arcs,pair:null}
 function aOrLeft(a){return a.l-10}
}
function arcMatches(arc,lo,hi){
 return Math.abs(arc.chord[0]-lo)<.046&&Math.abs(arc.chord[1]-hi)<.046
}
function arcForCrop(src,box){
 if(box.arc)return box.arc;
 return arcViews(src).find(a=>Math.abs(a.arc.cx-box.l-box.w/2)<.25*a.arc.r&&Math.abs(a.arc.cy-box.t-box.h/2)<.27*a.arc.r&&box.w>1.85*a.arc.r&&box.w<2.95*a.arc.r)?.arc
}
function sphereFit(views){
 const front=views.find(o=>o.role===0)?.scan.arc,side=views.find(o=>o.role===2)?.scan.arc;
 const plan=views.find(o=>o.role===1)?.scan;
 if(!front&&!side)return;
 let x=front?.chord,y=side?.chord;
 if(plan){
  const f=plan.features.find(o=>o.type==='rect');
  if(!plan.round||!f||plan.features.length!==1||Math.abs(plan.sw-plan.sh)>.07*plan.sw||
     front&&!arcMatches(front,f.x,f.u)||side&&!arcMatches(side,f.y,f.v))return;
  x=[f.x,f.u];y=[f.y,f.v]
 }
 if(!x||!y||Math.hypot(Math.max(.5-x[0],x[1]-.5),Math.max(.5-y[0],y[1]-.5))>=.5)return;
 const stock={role:front?0:2,k:1,type:'profileStock',family:'sphere',title:'球体',active:true,source:'两侧圆弧拟合球面',hub:{y:mid(y),x:mid(x)}};
 const hole={role:plan?1:0,k:1,type:'sphereSlot',title:'矩形开口',source:plan?'矩形边界与球面弦线相符':'主视与左视的弦线分别确定长宽',active:true,cx:mid(x),cy:mid(y),sx:x[1]-x[0],sy:y[1]-y[0],depth:1,end:false};
 return {A:null,B:null,order:[0,2,1],shared:0,dims:[1,1,1],ops:[stock,hole],views,broken:false,spherical:true}
}
function sphereVolume(m,res){
 const f=m.ops.find(o=>o.type==='sphereSlot'),n=res,w=n+2,wh=w*w,vox=U8(wh*w);
 let count=0;
 for(let z=0;z<n;z++){
  const t=(z+.5)/n,g=.25-(t-.5)**2,cut=f.active&&(f.end?1-t:t)<=f.depth;
  for(let y=0;y<n;y++){
   const b=(y+.5)/n,h=g-(b-.5)**2;if(h<=0)continue;
   const d=Math.sqrt(h),p=(z+1)*wh+(y+1)*w+1;
   const lo=Math.ceil((.5-d)*n-.5),hi=Math.floor((.5+d)*n-.5);
   const slot=cut&&Math.abs(b-f.cy)<f.sy*.5;
   for(let x=lo;x<=hi;x++){
    if(slot&&Math.abs((x+.5)/n-f.cx)<f.sx*.5)continue;
    vox[p+x]=1;count++
   }
  }
 }
 return {vox,w,h:w,d:w,wh,N:[n,n,n],count,res}
}
