
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const s=fs.readFileSync(process.argv[2]||path.join(__dirname,'next.html'),'utf8').split("<script>'use strict';")[1]
const core=s.slice(0,s.indexOf('function icon(')),checks=s.slice(s.indexOf('function modelChoices('),s.indexOf('function installModel('))
const api=Function(core+'\n'+checks+'\nreturn {waistEvidence,hiddenChord,turnComparison,turnCorrection,withFeature,standard,spans,modelChoices,modelOptions,validateChoice,directEdit,solve,volume,projectFit,analyze,locate,surface,drawing}')()
function solveSheet(src){
 const r=api.locate(src);assert.equal(r.pair.length,2)
 const views=r.pair.map(p=>({...p,src,th:r.th,scan:api.analyze(src,p.box,r.th)}))
 return api.solve(views)
}

// Parametric orthographic test drawing, without reference geometry.
function chordDrawing({width=14,thin=3,neck=101,shift=0,style='dash',axis=true,top=338,bottom=421,scale=1}={}){
 const W=Math.round(1576*scale),H=Math.round(1024*scale),data=new Uint8Array(W*H).fill(255);
 const c=293.7,r=165.5,Y=710.5;
 function line(x,y,X,B,w=width,ink=0){
  const dx=X-x,dy=B-y;
  for(let j=Math.floor((Math.min(y,B)-w)*scale);j<(Math.max(y,B)+w)*scale;j++)
   for(let i=Math.floor((Math.min(x,X)-w)*scale);i<(Math.max(x,X)+w)*scale;i++){
    const a=i/scale-x,b=j/scale-y,t=Math.min(1,Math.max(0,(a*dx+b*dy)/(dx*dx+dy*dy)));
    const d=(Math.hypot(a-dx*t,b-dy*t)-w/2)*scale+.5;
    data[j*W+i]=Math.min(data[j*W+i],Math.max(ink,Math.round(255*d)))
   }
 }
 if(axis){
  for(let y=49;y<917;y+=159){line(c,y,c,Math.min(y+128,917),1.45,97);if(y+150<917)line(c,y+138,c,y+149,1.45,97)}
  line(87,Y,501,Y,1.35,98)
 }
 for(const sign of [-1,1]){
  const x=c+sign*r,u=c+sign*neck,z=c+sign*(neck+shift);
  line(c,90,x,255.5);line(x,255.5,x,top);line(x,top,u,top);
  line(u,top,u,bottom);line(u,bottom,x,bottom);line(x,bottom,x,462);
  if(style==='none'||style==='one'&&sign>0||style==='circle')continue;
  const half=Math.sqrt(r*r-(z-c)**2);
  if(style==='solid')line(z,Y-half,z,Y+half,thin);
  else if(style==='short')for(let i=-2;i<2;i++)line(z,Y+i*23,z,Y+i*23+15,thin);
  else if(style==='center')for(let j=-half;j<half;j+=107){
   line(z,Y+j,z,Y+Math.min(half,j+77),thin);
   if(j+88<half)line(z,Y+j+88,z,Y+Math.min(half,j+96),thin)
  }
  else for(let j=-half-(sign>0?46:9);j<half;j+=63){
   const a=Math.max(-half,j),b=Math.min(half,j+51);
   if(b>a)line(z,Y+a,z,Y+b,thin)
  }
 }
 line(c-r,462,c+r,462);
 for(let i=0;i<240;i++){
  const a=i*Math.PI/120,b=(i+1)*Math.PI/120;
  line(c+r*Math.cos(a),Y+r*Math.sin(a),c+r*Math.cos(b),Y+r*Math.sin(b));
  if(style==='circle'&&i%20<15)line(c+neck*Math.cos(a),Y+neck*Math.sin(a),c+neck*Math.cos(b),Y+neck*Math.sin(b),thin)
 }
 return {W,H,data}
}
// The two silhouettes alone cannot distinguish the two solids. Exercise the
// actual switch in both directions, including the previous version's state.
for(const params of [{},{axis:false},{thin:1.5},{width:9,thin:2},{width:11,scale:.7,neck:80},
                     {neck:71},{neck:125},{top:300,bottom:400},{scale:.4},{scale:.55},{scale:.85},{scale:1.15}]){
 const m=solveSheet(chordDrawing(params))
 assert.equal(m.ops.length,1)
 assert.equal(m.ops[0].type,'lathe')
 assert.equal(m.ops[0].active,false,JSON.stringify(params))
 const bad=api.withFeature(m,0,{active:true}),test=api.turnComparison(bad)
 assert(test.confirmed&&test.off.fit.hidden>=.88&&test.on.fit.hidden<.45)
 assert(test.off.fit.score>.95&&test.on.fit.score>.95)
 const a=api.volume(m,120),b=api.volume(bad,120)
 const choices=api.modelChoices(bad,bad.views),direct=api.directEdit(bad,{op:'disable',id:1})
 assert.equal(choices.length,1)
 for(const c of [choices[0],direct]){
  assert(c&&api.validateChoice(bad,c)&&c.strong&&c.hiddenGain>.42)
  assert.deepEqual(api.volume(c.after,120).vox,a.vox)
 }
 assert.deepEqual(api.volume(bad,120).vox,b.vox)
 assert.equal(api.directEdit(bad,{op:'disable',id:2}),null)
 assert.equal(api.directEdit(m,{op:'enable',id:1}),null)
 assert(!api.modelChoices(m,m.views).some(c=>c.strong))
 assert.equal(api.modelOptions(m).length,2)
 assert.equal(api.modelOptions(bad).length,2)
 if(!Object.keys(params).length){
  const at=(v,x,y,z)=>v.vox[1+Math.floor(x*v.N[0])+(1+Math.floor(y*v.N[1]))*v.w+(1+Math.floor(z*v.N[2]))*v.wh]
  for(const x of [.23,.77])for(const y of [.24,.76]){
   assert(at(a,x,y,.77)&&!at(b,x,y,.77),'flat waist width')
   assert(!at(a,x<.5?.12:.88,y,.77),'slot not open')
  }
  assert(at(a,.5,.21,.1)&&!at(b,.5,.21,.1),'ridge lost')
  assert(at(a,.12,.5,.95)&&at(a,.12,.5,.55),'shoulder damaged')
  console.log('hidden wall support',test.on.fit.hidden,test.off.fit.hidden)
 }
}
const crossed=chordDrawing({axis:false})
crossed.data.fill(255,709*crossed.W,712*crossed.W)
assert(!solveSheet(crossed).ops[0].active,'axis dropout')
for(const params of [{style:'one'},{style:'center'},{style:'solid'},{style:'none'},{style:'circle'},{style:'short'},{shift:21}]){
 const m=solveSheet(chordDrawing(params))
 assert(m.ops[0].active&&!api.turnComparison(m)?.confirmed,JSON.stringify(params))
 const edit=api.directEdit(m,{op:'disable',id:1})
 assert(!edit||!edit.strong)
 assert(!api.modelChoices(m,m.views).some(c=>c.strong))
}
const m=solveSheet(chordDrawing())
for(const alt of [{...m,broken:true},{...m,B:{...m.B,section:true}},{...m,ops:[...m.ops,{type:'circle',active:false}]}]){
 assert(!api.turnComparison(alt)?.confirmed)
}
console.log('PASS hidden chord comparison, validated disable, ridge and waist, axis dropout, controls')