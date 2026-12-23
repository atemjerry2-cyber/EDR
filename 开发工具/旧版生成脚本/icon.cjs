const fs=require('fs'),size=64
const head=Buffer.alloc(62),raw=Buffer.alloc(size*size*4),mask=Buffer.alloc(size*size/8)
head[2]=1;head[4]=1;head[6]=head[7]=size;head[10]=1;head[12]=32
head.writeUInt32LE(40+raw.length+mask.length,14);head[18]=22;head[22]=40
head.writeUInt32LE(size,26);head.writeUInt32LE(size*2,30);head[34]=1;head[36]=32
head.writeUInt32LE(raw.length,42)
const faces=[['175bd8',[2,10,19,1,36,10,27.6,14.6,19,10,10.5,14.6,10.5,24,19,28.5,19,38,2,29]],['103b93',[19,28.5,36,19,36,29,19,38]],['62a7ff',[10.5,24,27.5,14.6,36,19,19,28.5]],['2979eb',[19,10,19,19.3,10.5,24,10.5,14.6]]]
const inside=(x,y,poly)=>{let bit=false;for(let i=0,j=poly.length-2;i<poly.length;j=i,i+=2){
 if((poly[i+1]>y)!==(poly[j+1]>y)&&x<(poly[j]-poly[i])*(y-poly[i+1])/(poly[j+1]-poly[i+1])+poly[i])bit=!bit
}return bit}
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 const arr=[0,0,0,0]
 for(let a=0;a<4;a++)for(let b=0;b<4;b++){
 const u=(x+(a+.5)/4)*40/size-1,w=(y+(b+.5)/4)*40/size
 for(const [c,poly] of faces)if(inside(u,w,poly)){
 let color=parseInt(c,16)
 for(let j=0;j<3;j++)arr[j]+=(color>>8*j)&255
 arr[3]++;break
 }
 }
 const i=(size-y-1)*size+x
 for(let j=0;j<3;j++)raw[i*4+j]=Math.round(arr[j]/(arr[3]||1))
 raw[i*4+3]=Math.round(255*arr[3]/16)
 if(!arr[3])mask[i>>3]|=1<<(7-(i&7))
}
fs.writeFileSync(__dirname+'/logo.ico',Buffer.concat([head,raw,mask]))