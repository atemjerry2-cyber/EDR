function sheet(num,w=num===1?14:7,thin=true){
 const W=num===1?1549:1411,H=num===1?997:1057,data=new Uint8Array(W*H).fill(255)
 function line(x,y,X,Y,width=w){
  const a=X-x,b=Y-y
  for(let j=Math.floor(Math.min(y,Y)-width);j<Math.max(y,Y)+width;j++)for(let i=Math.floor(Math.min(x,X)-width);i<Math.max(x,X)+width;i++){
   let k=Math.min(1,Math.max(0,((i-x)*a+(j-y)*b)/(a*a+b*b)))
   let d=Math.hypot(i-x-k*a,j-y-k*b)
   data[j*W+i]=Math.min(data[j*W+i],Math.max(0,Math.round(255*(d-width/2+.5))))
  }
 }
 function chain(...points){for(let i=1;i<points.length;i++)line(...points[i-1],...points[i])}
 function arc(X,Y,r,lo,hi,thick){
   for(let j=Math.floor(Y-r-8);j<Y+r+8;j++)for(let i=Math.floor(X-r-8);i<X+r+8;i++){
    let t=Math.atan2(j-Y,i-X);if(t<lo)t+=2*Math.PI;if(t>hi)continue
    let B=thick(i,j),width=B?w:thin?1.5:0;if(!width||(!B&&Math.cos(2*Math.PI*r*t/131)>.88))continue
    const d=Math.abs(Math.hypot(i-X,j-Y)-r)
    data[j*W+i]=Math.min(data[j*W+i],Math.max(0,Math.round(255*(d-width/2+.5))))
   }
 }
 if(num===1){
  chain([139.6,333.5],[352.5,173.3],[352.5,65.8],[460.5,65.8],[460.5,438.8],[139.6,438.8],[139.6,333.5])
  line(255.2,246.7,255.2,438.8)
  chain([131.1,770.7],[254.7,590.8],[460.5,667.4],[460.5,871.2],[255.2,943.5],[131.1,770.7])
  line(352.4,627.2,352.4,909.2)
 }else{
  chain([154.8,398],[678,398],[467.7,37.9],[346.3,245.5])
  arc(311.1,398.1,156.5,-Math.PI,0,(x,y)=>x<=346.8)
  const circles=[[311.1,818.3,156.6],[467.6,715.2,210.6]]
  for(let i=0;i<2;i++){
   const [X,Y,r]=circles[1-i]
   arc(...circles[i],-Math.PI,Math.PI,(x,y)=>Math.hypot(x-X,y-Y)>=r-1)
  }
  if(thin){
   for(const [a,b]of [[245,327],[333,336],[343,348],[356,398]])line(467.7-(a-38)*.585,a,467.7-(b-38)*.585,b,1.6)
   for(const [x,y,Y]of [[311,215,421],[467.6,10,444],[311,638,996],[467.6,478,947]])for(let i=y;i<Y;i+=119)line(x,i,x,Math.min(i+104,Y),1.5)
   for(const [y,x,X]of [[715,228,700],[818,134,489]])for(let i=x;i<X;i+=119)line(i,y,Math.min(i+104,X),y,1.4)
  }
 }
 return {W,H,data}
}

const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const s=fs.readFileSync(path.join(__dirname,'next.html'),'utf8').split("<script>'use strict';")[1]
const core=s.slice(0,s.indexOf('function icon(')),checks=s.slice(s.indexOf('function modelChoices('),s.indexOf('function installModel('))
const api=Function(core+'\n'+checks+'\nreturn {modelChoices,modelOptions,validateChoice,directEdit,solve,volume,projectFit,analyze,locate,surface}')()
function model(src){
 const r=api.locate(src);assert.equal(r.pair.length,2)
 const views=r.pair.map(p=>({...p,src,th:r.th,scan:api.analyze(src,p.box,r.th)}))
 return api.solve(views)
}
function height(grid,x,y){
 const {N,w,wh,vox}=grid
 for(let i=0;i<N[2];i++)if(vox[1+Math.floor(x*N[0])+(1+Math.floor(y*N[1]))*w+(i+1)*wh])return 1-i/N[2]
 return 0
}
function check(m,num,repair){
 const kind=num===1?'planarStock':'compoundStock'
 assert(!m.ops.some(o=>o.type==='lathe'&&o.active),'misidentified single lathe, case '+num)
 assert(m.ops.some(o=>o.type===kind&&o.active),kind)
 const v=api.volume(m,168),fit=api.projectFit(m,v)
 assert(fit.maps.every(x=>x.score>.965),JSON.stringify(fit.maps.map(x=>x.score)))
 if(num===1){
  assert.equal(m.structure.plan.length,5)
  for(const y of [.32,.5,.68]) {
   assert(height(v,.8,y)>.985,'lost planar high land')
   assert(Math.abs(height(v,.42,y)-.55)<.04,'slope should be flat along depth')
  }
  assert(height(v,.06,.08)===0)
 }else{
  assert.deepEqual(m.structure.parts.map(f=>f.kind).sort(),['cone','dome'])
  const px=x=>(x-155)/523,py=y=>(y-505)/470
  for(const [x,y,h] of [[468,715,1],[468,560,.26],[468,518,.065],[311,818,.435],[311,950,.234],[664,715,.07]]){
   assert(Math.abs(height(v,px(x),py(y))-h)<.044,'wrong height '+[x,y,h,height(v,px(x),py(y))])
  }
 }
 if(!repair)return
 const active=api.modelChoices(m,m.views)
 assert(!active.some(c=>c.strong),'no auto edit on intact model')
 const options=api.modelOptions(m)
 assert(options.length>1)
 const hull=options.find(x=>!x.after.ops.some(o=>o.active&&o.type===kind)).after
 const wrong={...m,ops:[{k:1,type:'lathe',active:true,role:1,title:'回转外形'}]}
 for(const before of [wrong,hull]){
  const proposal=api.modelChoices(before,m.views)[0],auto=before===wrong||num===2
  assert(proposal&&api.validateChoice(before,proposal)&&proposal.strong===auto,'no structural repair')
  const direct=api.directEdit(before,{op:'rebuild',id:0})
  assert(direct&&api.validateChoice(before,direct)&&direct.strong===auto)
  assert.deepEqual(api.volume(direct.after,85).vox,api.volume(m,85).vox)
  assert(!api.directEdit(m,{op:'rebuild',id:0}))
  assert(!api.directEdit(m,{op:'disable',id:1}))
 }
 assert(api.directEdit(wrong,{op:'disable',id:1}))
 if(num===2)assert(api.projectFit(hull).shape<fit.shape-.1)
 assert(api.surface(v).n>100)
 console.log('case',num,'silhouettes',fit.maps.map(x=>x.score),'shape',fit.shape,'edges',fit.maps.map(x=>x.edge),'alternatives',options.length-1)
}
for(const [num,width,thin,repair] of [[1,13.6,true,true],[2,7,true,true],[2,7,false],[1,10,true],[1,15,true],[2,5,true],[2,9,true]]){
 check(model(sheet(num,width,thin)),num,repair)
}
console.log('PASS polygon and intersecting solids')

function scaled(src,s,mirror){
 const W=Math.floor(src.W*s),H=Math.floor(src.H*s),data=new Uint8Array(W*H);
 for(let i=0;i<H;i++)for(let j=0;j<W;j++){
  let x=j/s,y=i/s,X=x|0,Y=y|0,u=x-X,v=y-Y,p=X+Y*src.W;
  const a=(i,w)=>src.data[i]*(1-w)+src.data[i+1]*w;
  data[i*W+(mirror?W-j-1:j)]=Math.round(a(p,u)*(1-v)+a(p+src.W,u)*v)
 }
 return {W,H,data}
}
for(const t of [1,2])for(const k of [.4,.58,.75,.9,1,1.2])for(const mirror of [true,false]){
 const orig=sheet(t,t===1?13.6:7),src=scaled(orig,k,mirror);
 try{
 const m=model(src);assert.equal(m.structure?.kind,t===1?'planarStock':'compoundStock');if(t===2)assert.equal(m.structure.parts[+mirror].kind,'dome')
 }catch(e){throw e}
}


// The same sheets also work as left elevation and transposed plan.
// Swapping both horizontal axes must transpose the volume exactly.
for(const num of [1,2]){
 const src=sheet(num,num===1?13.6:7)
 const base=model(src),top=base.views.find(v=>v.role===1),face=base.views.find(v=>v.role===0)
 const {W,H,data}=src,rot={W:H,H:W,data:new Uint8Array(W*H)}
 for(let i=0;i<W;i++)for(let j=0;j<H;j++)rot.data[i*H+j]=data[j*W+i]
 const {l,t,r,b,w,h}=top.box,box={l:t,t:l,r:b,b:r,w:h,h:w}
 const alt=api.solve([{...face,role:2},{role:1,src:rot,box,th:top.th,scan:api.analyze(rot,box,top.th)}])
 assert.equal(alt.structure?.kind,base.structure.kind)
 const a=api.volume(base,106),v=api.volume(alt,106)
 assert(api.projectFit(alt,v).shape>.92)
 assert(api.surface(v).n>0)
 let diff=0
 for(let x=1;x<=a.N[0];x++)for(let y=1;y<=a.N[1];y++)for(let z=1;z<=a.N[2];z++)
  diff+=a.vox[x+y*a.w+z*a.wh]!==v.vox[y+x*v.w+z*v.wh]
 assert(diff<a.count*.012,'left elevation mismatch '+diff)
 const m={...base,structure:undefined,ops:[{type:'lathe',title:'回转外形',role:1,k:1,active:true}]}
 const plan=api.directEdit(m,{op:'rebuild'})
 assert(plan&&api.validateChoice(m,plan),'re-measure old stock')
}
console.log('PASS left + top, legacy stock')
