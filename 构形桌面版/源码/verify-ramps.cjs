// Draw orthographic lines only. No feature IDs or mesh are passed to the solver.
function rampDrawing({width=12,sides=3,divisions=true,hiddenRails=false,extra=false,low=216.6,high=90,left=320.9,right=510.9,offset=-8,scale=1,dashed=false,join=true}={}){
 const W=Math.round(2041*scale),H=Math.round(1024*scale),data=new Uint8Array(W*H).fill(255);
 function line(x,y,X,Y){
  const w=width*scale;
  x*=scale;X*=scale;y*=scale;Y*=scale;
  for(let j=Math.floor(y-w);j<=Y+w;j++)for(let i=Math.floor(x-w);i<=X+w;i++){
   const dx=Math.max(x-i,i-X,0),dy=Math.max(y-j,j-Y,0),d=Math.hypot(dx,dy)-w/2+.5;
   data[j*W+i]=Math.min(data[j*W+i],Math.max(0,Math.round(255*d)))
  }
 }
 const a=148.5,b=690.8;
 const side=(x,u,top,bit)=>{
  line(x,top,u,top);
  if(sides&bit){
   if(dashed)for(let i=x;i<u;i+=35)line(i,low,Math.min(i+19,u),low);
   else line(x,low,u,low)
  }
 };
 side(a,left,86.8,1);side(right,b,high,2);
 line(a,85.5,a,361.7);line(b,high,b,361);line(a,361.2,b+3,361.2);
 line(left,86.8,left,low);line(right,high+(join?4:0),right,low);line(left,low,right,low);
 const L=155.5,R=701.1,t=544,z=755.1;
 for(const y of [t,z])line(L,y,R,y);
 for(const x of [L,R])line(x,t,x,z);
 if(divisions)for(const x of [L+(left-a)/(b-a)*(R-L)+offset,L+(right-a)/(b-a)*(R-L)+offset/2]){
  if(hiddenRails)for(let i=t;i<z;i+=35)line(x,i,x,Math.min(i+19,z));
  else line(x,t,x,z)
 }
 if(extra)line(L,660,R,660);
 return {W,H,data}
}

const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const s=fs.readFileSync(process.argv[2]||path.join(__dirname,'next.html'),'utf8').split("<script>'use strict';")[1]
const core=s.slice(0,s.indexOf('function icon(')),checks=s.slice(s.indexOf('function modelChoices('),s.indexOf('function installModel('))
const api=Function(core+'\n'+checks+'\nreturn {standard,spans,modelChoices,modelOptions,validateChoice,directEdit,solve,volume,projectFit,analyze,locate,surface,drawing}')()
function solveSheet(src){
 const r=api.locate(src);assert.equal(r.pair.length,2)
 const views=r.pair.map(p=>({...p,src,th:r.th,scan:api.analyze(src,p.box,r.th)}))
 return api.solve(views)
}
function height(v,x,y){
 const {N,w,wh,vox}=v
 for(let i=0;i<N[2];i++)if(vox[1+Math.floor(x*N[0])+(1+Math.floor(y*N[1]))*w+(i+1)*wh])return 1-i/N[2]
 return 0
}
const model=solveSheet(rampDrawing())
const heights=m=>{let v=api.volume(m,208);return [.15,.5,.84].map(x=>[.05,.5,.95].map(y=>+height(v,x,y).toFixed(3)))}
const summary=m=>({ops:m.ops.map(f=>f.title),size:m.dims.map(x=>+(100*x).toFixed(1)),profiles:heights(m),fit:api.projectFit(m).maps.map(x=>[x.score,x.edge]),section:api.projectFit(m).shape})
console.log(summary(model))


assert.equal(model.structure?.kind,'rampStock','no triangular end profiles')
assert.equal(model.structure.ramps.filter(r=>r.sloped).length,2)
function testProfiles(m){
 const v=api.volume(m,208),f=m.structure,fit=api.projectFit(m)
 assert(fit.shape>.93&&fit.maps.every(a=>a.score>.95),'bad projections')
 for(const x of [.12,.84]){
  const t=height(v,x,.04),middle=height(v,x,.50),b=height(v,x,.96)
  assert(t>.91&&b>.49&&b<.59&&Math.abs((t+b)/2-middle)<.02,'expected triangular section')
 }
 for(const y of [.01,.4,.95])assert(Math.abs(height(v,.5,y)-.525)<.033,'slot height')
 assert(api.surface(v).n>1000)
}
testProfiles(model)
const choices=api.modelOptions(model)
assert.equal(choices.length,2)
const flat=choices[1].after
assert(!flat.ops.length)
console.log('flat comparison',summary(flat))
assert(api.projectFit(flat).shape<.5)
assert(api.projectFit(model).score>.95&&api.projectFit(flat).score>.95)
assert(!api.directEdit(model,{op:'rebuild'}))
const correct=api.volume(model,90)
for(const alt of [flat,{...flat,structure:undefined}]){
 const manual=api.directEdit(alt,{op:'rebuild'})
 const proposed=api.modelChoices(alt,alt.views)[0]
 for(const c of [manual,proposed]){
  assert(c&&api.validateChoice(alt,c)&&c.strong,'blocked verified repair')
  assert.deepEqual(api.volume(c.after,90).vox,correct.vox)
 }
}
for(const variation of [{width:9},{width:14,scale:.75},{width:8,scale:.55},{width:11,scale:.44},{width:13,scale:1.1},{offset:0},{width:11.8,join:false}]){
 const m=solveSheet(rampDrawing(variation))
 assert.equal(m.structure?.kind,'rampStock',JSON.stringify(variation))
 testProfiles(m)
}
for(const variation of [{sides:0},{sides:0,width:8,scale:.6},{divisions:false},{offset:-40},{extra:true},{dashed:true},{hiddenRails:true}]){
 const m=solveSheet(rampDrawing(variation))
 assert(!m.structure?.ramps,'spurious ramp '+JSON.stringify(variation))
 assert(!api.directEdit(m,{op:'rebuild'}),'unsupported AI rebuild '+JSON.stringify(variation))
 if(variation.sides===0)for(const i of [0,2])assert(heights(m)[i].every(h=>h>.92),'square U damaged')
}
for(const sides of [1,2,3]){
 const m=solveSheet(rampDrawing({sides,left:265,right:538,low:241,high:109,offset:0}))
 assert.equal(m.structure?.kind,'rampStock')
 const v=api.volume(m,180)
 for(const [x,bit] of [[.12,1],[.88,2]]){
  const rise=height(v,x,.08)-height(v,x,.92)
  assert(sides&bit?rise>.32:rise===0)
 }
}
console.log('PASS paired ramps, mixed ends, square U, missing rails, ledges, dashes, AI recovery')