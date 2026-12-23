const a=require('./lib.cjs'),assert=require('node:assert/strict');process.env.OLD='1';delete require.cache[require.resolve('./lib.cjs')];const b=require('./lib.cjs')
for(let src of [a.read(),a.read('092956'),a.drawing(21)]){
 const m=a.model(src),v=a.volume(m,208),[az,el]=a.overview(m),mesh=a.surface(v),d=a.extent(m.dims,az,el)
 assert(m.spherical)
 const point=(x,y,z)=>v.vox[1+Math.floor(x*208)+(1+Math.floor(y*208))*v.w+(1+Math.floor(z*208))*v.wh]
 for(let i=0;i<208;i++)assert(!point(.5,.5,i/208))
 assert(point(.5,.1,.5)&&point(.78,.5,.5)&&!point(.83,.85,.91))
 const W=600,H=470,pix=a.project(mesh,W,H,{az,el,dx:0,dy:0,zoom:1},'solid',Math.min((W-20)/d[0],(H-20)/d[1]))
 a.ff(['-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-i','-','-frames:v','1',__dirname+'/ball.png'],pix)
 console.log('sphere',mesh.n,v.count)
}
for(let i=0;i<21;i++){
 const ma=a.model(a.drawing(i)),mb=b.model(b.drawing(i))
 assert(!ma.spherical);assert.equal(Buffer.compare(a.volume(ma,155).vox,b.volume(mb,155).vox),0)
 console.log(i,'OK')
}