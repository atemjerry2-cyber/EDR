let savingFile=false;
async function nativeDownload(blob,ext,name){
 if(savingFile){say('请先完成当前文件的保存');return}
 if(blob.size>192*1024*1024){say('导出文件超过大小限制');return}
 savingFile=true;
 try{
  assistant.postMessage({kind:'fileStart',ext,size:blob.size,msg:name});
  for(let i=0;i<blob.size;i+=393216){
   const msg=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;
    reader.readAsDataURL(blob.slice(i,i+393216))
   });
   assistant.postMessage({kind:'fileData',msg})
  }
  assistant.postMessage({kind:'fileSave'})
 }catch(e){savingFile=false;say('导出失败，请重试')}
}
// The optional desktop bridge has no network endpoint in the HTML edition.
let assistant=null,reviewTicket=0,ready=false,processing=false,installing=false;
function aiControls(){
 $('aiSetup').hidden=ready;$('aiSetup').disabled=installing;
 $('aiAnalyze').disabled=!ready||processing||!slots.some(v=>v.src);
 $('aiAnalyze').textContent=processing?'正在复核…':'复核当前图纸';
 $('aiCheck').disabled=installing;$('aiEdit').disabled=!mesh;
 $('aiHint').hidden=ready;$('aiWeb').hidden=ready
}
function clearReview(){
 if(!assistant)return;
 ++reviewTicket;processing=false;$('aiAnswer').textContent='';$('aiAnswer').hidden=true;
 $('aiDot').dataset.ready=ready?'yes':'no'
}
function considerAssistant(){
 if(!assistant||!ready||!$('aiAuto').checked||!slots.some(v=>v.src))return;
 if(current&&(current.broken||!current.ops.length)||!current&&slots.every(v=>v.src))requestReview(true)
}
function requestReview(auto){
 if(!assistant||processing||!ready)return;
 const inputs=slots.filter(v=>v.src);
 if(!inputs.length)return;
 const photos=[],seen=new Set();
 function jpeg(src,box,max){
  const img=rawCanvas(src,box),scale=Math.min(1,max/Math.max(img.width,img.height));
  const out=document.createElement('canvas');out.width=Math.max(1,Math.round(img.width*scale));out.height=Math.max(1,Math.round(img.height*scale));
  out.getContext('2d').drawImage(img,0,0,out.width,out.height);return out.toDataURL('image/jpeg',.94).split(',')[1]
 }
 for(const v of inputs)if(!seen.has(v.src)){seen.add(v.src);photos.push(jpeg(v.src,null,1200))}
 if(photos.length===1&&inputs.length===2)for(const v of inputs)if(v.box)photos.push(jpeg(v.src,v.box,550));
 const evidence=inputs.map(v=>labels[v.role]+(v.scan?.broken?'（断线）':'')).join('、')+'。当前推断 '+(current?.ops.map(o=>o.title).join('，')||'缺少特征');
 processing=true;aiControls();
 assistant.postMessage({kind:'review',ticket:++reviewTicket,photos,evidence,auto});
 if(auto)say('几何线索不足，正在用本机模型复核')
}
function initAssistant(){
 if(!window.chrome?.webview||!window.__GOUXING_DESKTOP__)return;
 assistant=window.chrome.webview;$('aiOpen').hidden=false;
 const ask=kind=>assistant.postMessage({kind});
 $('aiAuto').checked=window.__GOUXING_AUTO__!==false;
 $('aiAuto').onchange=()=>assistant.postMessage({kind:'auto',enabled:$('aiAuto').checked});
 $('aiOpen').onclick=()=>{aiControls();$('aiDesk').showModal();if(!installing&&!processing)ask('check')};
 $('aiClose').onclick=()=>$('aiDesk').close();
 $('aiEdit').onclick=()=>{$('aiDesk').close();if($('settings').hidden)$('adjust').click()};
 $('aiAnalyze').onclick=()=>requestReview(false);
 $('aiSetup').onclick=()=>{installing=true;aiControls();ask('setup')};
 $('aiCheck').onclick=()=>ask('check');$('aiWeb').onclick=()=>ask('web');
 assistant.addEventListener('message',e=>{
  const d=e.data;
  if(d.kind==='fileResult'){savingFile=false;say(d.text);return}
  if(d.kind==='status'){
   ready=!!d.ready;installing=!!d.busy;
   $('aiState').textContent=d.text;$('aiDot').dataset.ready=ready?'yes':'no'
  }else if(d.kind==='reply'&&d.ticket===reviewTicket){
   processing=false;$('aiAnswer').textContent=d.text;$('aiAnswer').hidden=false;
   if(!$('aiDesk').open){$('aiDot').dataset.ready='notice';say(d.ok?'本地复核完成，点击「本地 AI」查看建议':'本地复核未完成，点击「本地 AI」查看原因')}
  }
  aiControls()
 });
 ask('check')
}