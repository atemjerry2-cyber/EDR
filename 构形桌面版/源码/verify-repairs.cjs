// Run with Node from the source folder. The test uses the drawing solver only.
const fs=require('node:fs'),assert=require('node:assert/strict')
const s=fs.readFileSync(require('node:path').join(__dirname,'next.html'),'utf8').split("<script>'use strict';")[1]
const core=s.slice(0,s.indexOf('function icon(')),checks=s.slice(s.indexOf('function modelChoices('),s.indexOf('function installModel('))
const api=Function(core+'\n'+checks+'\nreturn {choices:modelChoices,check:validateChoice,solve,volume,analyze,locate,drawing}')()
const same=(a,b)=>a.count===b.count&&a.vox.length===b.vox.length&&a.vox.every((v,k)=>v===b.vox[k])
let disabled=0,missing=0
for(let i=0;i<=25;i++){
 const src=api.drawing(i),r=api.locate(src),views=r.pair.map(p=>({...p,src,th:r.th,scan:api.analyze(src,p.box,r.th)})),m=api.solve(views)
 const original=api.volume(m,75)
 const choices=api.choices(m,views)
 assert(!choices.some(c=>c.strong),'unexpected auto edit on intact drawing '+i)
 assert(same(api.volume(m,75),original),'preview modified the source')
 assert.equal(api.check(m,{after:m}),false,'no-op edit')
 for(const [idx,op] of m.ops.entries()){
  if(!['sphereSlot','circle','rect','bossSlot','squareBore','axial','rimOpening'].includes(op.type))continue
  for(const remove of [false,true]){
   if(remove&&op.type==='sphereSlot')continue
   const bad={...m,ops:remove?m.ops.filter((o,j)=>j!==idx):m.ops.map((o,j)=>j===idx?{...o,active:false}:o)}
   const before=api.volume(bad,75)
   if(same(original,before))continue
   const options=api.choices(bad,views)
   const works=options.some(c=>api.check(bad,c)&&same(api.volume(c.after,75),original))
   assert(works,'no matching repair for sample '+i+' '+op.title+' remove='+remove)
   assert(same(before,api.volume(bad,75)),'proposal mutated source')
   if(remove)missing++;else disabled++
  }
 }
}
console.log('PASS 26 samples, disabled='+disabled+', removed='+missing)