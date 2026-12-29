
const fs=require('fs'), s=fs.readFileSync(require('node:path').join(__dirname,'next.html'),'utf8').split("<script>'use strict';")[1]
const core=s.slice(0,s.indexOf('function icon(')),checks=s.slice(s.indexOf('function modelChoices('),s.indexOf('function installModel('))
const api=Function(core+'\n'+checks+'\nreturn {choices:modelChoices,check:validateChoice,solve,volume,analyze,locate,wall,pieces,infer,spans,projectFit:typeof projectFit==="function"&&projectFit,direct:typeof directEdit==="function"&&directEdit,options:typeof modelOptions==="function"&&modelOptions}')()
function make(width=7,center=true,diagonal=true,ri=127.7,kind='cone'){
 const W=1218,H=1075,data=new Uint8Array(W*H).fill(255)
 function line(x,y,X,Y,w=width){
  let a=X-x,b=Y-y
  for(let j=Math.floor(Math.min(y,Y)-w);j<Math.max(y,Y)+w;j++)for(let i=Math.floor(Math.min(x,X)-w);i<Math.max(x,X)+w;i++){
   let k=Math.min(1,Math.max(0,((i-x)*a+(j-y)*b)/(a*a+b*b)))
   let d=Math.hypot(i-x-k*a,j-y-k*b)
   data[j*W+i]=Math.min(data[j*W+i],Math.max(0,Math.round(255*(d-w/2+.5))))
  }
 }
 const C=350.8,T=790.5,X=127.8,R=216.9;
 if(kind==='cone'){
 for(let q of [-1,1]){
  line(C,59,C+q*33,118)
  line(C+q*X,118,C+q*X,286)
  line(C+q*X,286,C+q*R,443)
  line(C+q*X,443,C+q*X,499)
  if(diagonal)for(let [y,Y]of [[118,181],[192,198],[209,214],[222,286]])line(C+q*X*(y-59)/227,y,C+q*X*(Y-59)/227,Y,1.4)
 }
 line(C-X,118,C+X,118)
 line(C-R,443,C+R,443)
 line(C-X,499,C+X,499)
 }else{
   for(const q of [-1,1]){
    line(C+q*R,59,C+q*R,499)
    if(kind==='bore')for(let y=59;y<499;y+=33)line(C+q*ri,y,C+q*ri,Math.min(499,y+24),1.7)
   }
   for(const y of [59,499])line(C-R,y,C+R,y)
 }
 for(let r of [ri,R])for(let j=550;j<1025;j++)for(let i=110;i<597;i++){
  let d=Math.abs(Math.hypot(i-C,j-T)-r)
  data[j*W+i]=Math.min(data[j*W+i],Math.max(0,Math.round(255*(d-width/2+.5))))
 }
 if(center){
  for(const [a,b]of [[22,212],[220,229],[236,339],[351,462],[470,477],[485,534],[548,768],[775,783],[793,949],[958,967],[978,1032]])line(C,a,C,b,1.4)
  for(const [a,b]of [[106,210],[216,219],[229,453],[465,475],[489,591]])line(a,T,b,T,1.4)
 }
 return {W,H,data}
}
function get(src){
 const r=api.locate(src),views=r.pair.map(p=>({...p,src,th:r.th,scan:api.analyze(src,p.box,r.th)})),m=api.solve(views)
 return {r,views,m}
}

const assert=require('node:assert/strict')
function axial(m){return m.ops.find(o=>o.type==='circle')}
function solid(m,z=.32){let v=api.volume(m,104),[a,b,c]=v.N; return !!v.vox[1+(a>>1)+(1+(b>>1))*v.w+(1+Math.floor(z*c))*v.wh]}
let {m,views}=get(make())
assert(solid(m),'the cylinder was drilled away')
for(const args of [[7,false,true],[7,true,false],[6.5,true,true],[7.5,true,true],[7,true,true,128.5]]){
 const r=get(make(...args)).m
 assert(solid(r,.08)&&solid(r,.94)&&solid(r,.35),'lost tip or foot '+args)
}
const bad={...m,ops:m.ops.map(o=>o.type==='circle'?{...o,active:true}:o)}
assert(!solid(bad))
const restored=api.volume(m,208)
assert(restored.shell?.lines.some(l=>l.slope>.42&&l.slope<.7),'fit an exposed straight cone flank')
const extra={...m,ops:m.ops.filter(o=>o.type!=='circle')}
assert(!api.direct(extra,{op:'newCircle',view:1,x:50,y:50,w:59,depth:100}),'do not re-add wrong hole')
assert(api.projectFit(m).score>api.projectFit(bad).score)
const recovery=api.choices(bad,views).find(c=>solid(c.after))
assert(recovery&&api.check(bad,recovery)&&recovery.strong,'projection-proven restore must pass volume guard')
assert(!api.check(m,{after:bad,strong:true}),'reject a new missing tip')
const bore=get(make(7,true,true,115,'bore')).m
assert(!solid(bore)&&axial(bore).active,'genuine bore filled')
const blank={...bore,ops:bore.ops.filter(o=>o.type!=='circle')}
const add=api.direct(blank,{op:'newCircle',view:1,x:50,y:50,w:53,depth:100})
assert(add&&api.check(blank,add)&&!add.strong&&!solid(add.after))
assert(!api.direct(blank,{op:'newCircle',view:1,x:50,y:50,w:26,depth:100}))
assert(!api.direct(bore,{op:'disable',id:bore.ops.indexOf(axial(bore))+1}))
const unsure=get(make(7,true,true,115,'ambiguous')).m
assert(api.options(unsure).length>=2,'offer alternatives')
const i=unsure.ops.indexOf(axial(unsure))+1
const custom=api.direct(unsure,{op:'depth',id:i,depth:35})
assert(custom&&!custom.strong&&api.check(unsure,custom)&&axial(custom.after).depth===.35)
assert(!api.direct(unsure,{op:'disable',id:999}))
assert(!api.direct(unsure,{op:'depth',id:i,depth:-10}))
assert(!api.direct(unsure,{op:'newCircle',view:0,x:3,y:2,w:50,depth:100}))
assert(!api.direct(unsure,{op:'eval',id:i}))
assert.equal(axial(unsure).depth,1)
const ball=get(Function(core+'\nreturn drawing(21)')()).m
const closed={...ball,ops:ball.ops.map(o=>o.type==='sphereSlot'?{...o,active:false}:o)}
const reopen=api.choices(closed,ball.views)[0]
assert(api.check(closed,reopen)&&reopen.strong&&reopen.gain>.05,'projection must respect paired chords')
console.log('PASS cone and cylinder, true bore, ambiguity, projections, guarded restore, custom edits',api.projectFit(m).score,api.projectFit(bad).score)
