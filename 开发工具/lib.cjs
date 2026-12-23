const fs=require('fs'),path=require('path'),cp=require('child_process')
const initial=path.resolve(__dirname,'base-v4.html'),result=path.resolve(__dirname,'../构形桌面版/源码/next.html')
const source=fs.readFileSync(process.env.OLD||!fs.existsSync(result)?initial:result,'utf8').replace(/\r\n/g,'\n').split("<script>'use strict';")[1]
const decode=source.slice(source.indexOf('let dark=0;'),source.indexOf('c.width=c.height=0;return'))
const core=source.slice(0,source.indexOf('function icon('))
const fn=source.slice(source.indexOf('function hasRearSlot('),source.indexOf('function changePose('))+source.slice(source.indexOf('function extent('),source.indexOf('function draw('))
const api=Function(core+fn+';return {solve,analyze,volume,surface,project,extent,overview,locate,spans,mid,meanLine,nearby,drawing,sampleNames,standard,connected,mendInk,distMap,threshold,readRGBA(W,H,rgba){let data=U8(W*H);'+decode+'return {W,H,data}}}')()
const shot=(id='092933')=>path.join(__dirname,'../核验资料',id+'.png')
const ff=(args,input)=>cp.execFileSync('ffmpeg',['-loglevel','error',...args],{input,maxBuffer:52800000,windowsHide:true})
function read(id='092933',scale=1,fmt='png'){
 const orig=shot(id),img=fs.readFileSync(orig),W=Math.floor(img.readUInt32BE(16)*scale),H=Math.floor(img.readUInt32BE(20)*scale)
 const cache=path.join(__dirname,'cache');fs.mkdirSync(cache,{recursive:true});const f=path.join(cache,id+'-'+scale+'-'+fmt+'.buf')
 if(!fs.existsSync(f)){
 let input=fmt==='png'?null:ff(['-i',orig,'-c:v',fmt==='jpg'?'mjpeg':'libwebp',...(fmt==='jpg'?['-q:v','5']:['-quality','80']),'-f','image2pipe','-'])
 const rgba=ff(['-i',input?'-':orig,'-vf','scale='+W+':'+H,'-f','rawvideo','-pix_fmt','rgba','-'],input)
 fs.writeFileSync(f,rgba)
 }
 return api.readRGBA(W,H,fs.readFileSync(f))
}
function model(src){
 const p=api.locate(src)
 if(!p.pair)throw Error('pair')
 const vs=p.pair.map(z=>({...z,scan:api.analyze(src,z.box,p.th)}))
 return api.solve(vs)
}
module.exports={...api,read,model,source,core,ff,initial,result,shot}
if(require.main===module)for(const id of ['092933','092956']){
 let i=read(id),{W,H,data}=i,th=api.threshold(i),m=data.map(t=>t<th)
 api.mendInk(m,W,H)
 let d=api.distMap(m,W,H,true)
 for(let r of [2,3,4]){
 let c=api.connected(d.map(t=>t>=r),W,H).filter(c=>c.n>200)
 console.log(id,th,r,c.map(o=>[o.l,o.t,o.w,o.h,o.n]))
 }
 let p=api.locate(i);console.log(p.boxes.slice(0,6).map(o=>[o.l,o.t,o.w,o.h]));console.log(model(i).ops.map(q=>q.title))
}