const a=require('./lib.cjs'),get=Function(a.core+';return arcViews')()
for(let id of ['092933','092956'])for(let [s,fmt] of [[1,'png'],[1,'webp'],[1,'jpg'],[.55,'png'],[.35,'png'],[1.35,'png']]){
 try{
 let i=a.read(id,s,fmt),p=a.locate(i),m=a.model(i),v=a.volume(m,128)
 console.log(id,s,fmt,p.pair.map(q=>q.role),m.ops.map(o=>o.title),m.ops.at(-1)?.sx,m.ops.at(-1)?.sy,v.count)
 if(!m.spherical||s===1&&fmt==='png')console.log(get(i).map(q=>q.arc),m.views.map(o=>[o.scan.round,o.scan.features.map(q=>q.type)]))
 }catch(e){console.log(e.message)}
}