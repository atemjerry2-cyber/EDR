const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8'),write=(f,t)=>fs.writeFileSync(f,t);
let src=read('App.cs'),i=src.indexOf('   v.DownloadStarting+='),j=src.indexOf('   string html;',i);
if(i<0||j<0||!src.includes('window.exportOk'))throw Error();
src=src.slice(0,i)+'   v.DownloadStarting+=(s,e)=>e.Cancel=true;\n'+src.slice(j);
src=src.replace('public string msg{get;set;}','public string msg{get;set;}public string ext{get;set;}public int size{get;set;}')
.replace(' async void Receive',()=>read('save.cs.txt')+'\n async void Receive')
.replace('   if(m.kind=="test"', '   if(m.kind=="fileStart"||m.kind=="fileData"||m.kind=="fileSave"){ExportMessage(m);return;}\n   if(m.kind=="test"')
.replace(/document\.querySelector\('\[data-export=html\]'\).*?throw Error\('Desktop export'\);/,"for(const ext of ['html','stl','png']){ let result=null;assistant.addEventListener('message',e=>{if(e.data.kind==='fileResult'&&e.data.ext===ext)result=e.data});document.querySelector('[data-export='+ext+']').click();for(let i=0;i<100&&!result;i++)await wait(100);if(!result?.ok)throw Error('Desktop export '+ext+' '+result?.text);}");
if(src.includes('window.exportOk'))throw Error();
write('App.cs',src);
write('ai.js',read('save.js.txt')+'\n'+read('ai.js').replace("  if(d.kind==='status'){","  if(d.kind==='fileResult'){savingFile=false;say(d.text);return}\n  if(d.kind==='status'){"));
write('assist.cjs',read('assist.cjs')+'\n'+`edit(" a.href=URL.createObjectURL(blob);"," if(assistant){nativeDownload(blob,ext,a.download);return}\\n a.href=URL.createObjectURL(blob);")`+'\n');