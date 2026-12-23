const fs=require('fs'),a=require('./lib.cjs')
let s=fs.readFileSync(a.initial,'utf8').replace(/\r\n/g,'\n')
function edit(x,y){if(!s.includes(x))throw Error(x.slice(0,100));s=s.replace(x,()=>y)}
const local=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
edit("function locate(src,override){",local("sphere.js").replace("b.l>aOrLeft(arcs[0])","b.l>arcs[0].l-10").replace(" function aOrLeft(a){return a.l-10}","")+"\nfunction locate(src,override){")
edit(" // Two disconnected bands"," const fitted=arcSheet(src,m,candidates,th);if(fitted)return fitted;\n // Two disconnected bands")
edit("function analyze(src,box,th,weight=1,scaled=false){",`function analyze(src,box,th,weight=1,scaled=false){
 const scan=scanView(src,box,th,weight,scaled);
 const arc=!scaled&&arcForCrop(src,box);
 if(arc){
  scan.arc=arc;scan.crop={l:box.l,t:box.t,w:box.w,h:box.h}
 }
 return scan
}
function scanView(src,box,th,weight=1,scaled=false){`)
edit("const scan=analyze({W:nw,H:nh,data:pix}", "const scan=scanView({W:nw,H:nh,data:pix}")
edit(" const key=pair.map(v=>v.role).join('');"," const ball=sphereFit(pair);if(ball)return ball;\n const key=pair.map(v=>v.role).join('');")
edit("function volume(model,res=170){","function volume(model,res=170){\n if(model.spherical)return sphereVolume(model,res);")
edit("function overview(m){","function overview(m){\n if(m?.spherical)return [.46,.68];")
edit("function orientation(pair){",`function orientation(pair){
 const arcs=pair.filter(o=>o.scan.arc);
 if(arcs.length===2){if(!pair.some(v=>v.role===2))pair[1].role=2;if(!pair.some(v=>v.role===0))pair.find(v=>v.role!==2).role=0;return}
 if(arcs.length===1&&pair.some(v=>v.scan.round&&v.scan.rects.length)){
  const other=pair.find(v=>!v.scan.arc),rect=other.scan.rects[0],arc=arcs[0].scan.arc;
  const ok=arcMatches(arc,rect.x,rect.u),side=arcMatches(arc,rect.y,rect.v);
  if(ok||side){other.role=1;arcs[0].role=side&&(!ok||arcs[0].role===2)?2:0;return}
 }`)
edit("  const title={housing:", "  const title={sphere:'沿矩形开口中心剖切',housing:")
edit(" if(stock?.family==='housing'){",` if(stock?.family==='sphere'){
  $('features').querySelector('.note').textContent='由相对的圆弧拟合球面。矩形开口默认贯通，可按题意调整切入方向和深度。尺寸百分比以球径为准。'
 }
 if(stock?.family==='housing'){`)
edit("  if(op.type==='squareBore'){",`  if(op.type==='sphereSlot'){
   for(const [key,label] of [['sx','开口长度'],['sy','开口宽度']]){
    const row=document.createElement('div');row.className='depth';
    row.innerHTML=label+'<input type="range" aria-label="'+label+'" min="2" max="96" step="0.5" value="'+Math.round(op[key]*200)/2+'"><output></output>';
    const r=row.querySelector('input');r.oninput=()=>r.nextElementSibling.textContent=r.value+'%';
    r.onchange=()=>{op[key]=+r.value/100;build()};r.oninput();part.append(row)
   }
  }
  if(op.type==='squareBore'){`)
edit("  $('metrics').textContent='长 × 宽 × 高　'+current.dims", "  $('metrics').textContent=current.spherical?'球径　100　相对值':'长 × 宽 × 高　'+current.dims")
edit('const resolution=current.ops.some','const resolution=current.spherical?208:current.ops.some')
if(fs.existsSync(__dirname+'/demo.cjs'))eval(local('demo.cjs'))
if(fs.existsSync(__dirname+'/assist.cjs'))eval(local('assist.cjs'))
new Function(s.split("<script>'use strict';")[1].split('</script>')[0])
fs.writeFileSync(a.result,s)