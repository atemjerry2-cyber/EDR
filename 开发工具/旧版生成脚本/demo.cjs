function pack(data){
 const stream=[];
 for(let i=0;i<data.length;){
  let j=i+1;while(j<data.length&&data[j]===data[i]&&j-i<65535)j++;
  const n=j-i;
  if(n>=4||data[i]===255)stream.push(255,n%256,n>>8,data[i]);else for(let k=i;k<j;k++)stream.push(data[i]);i=j
 }
 return Buffer.from(stream).toString('base64')
}
const src=a.read('092956'),scans=s.match(/const practiceScans=(.*);/)[1],arr=JSON.parse(scans);if(arr.length!==8)throw Error('version')
edit('const practiceScans='+scans+';','const practiceScans='+JSON.stringify([...arr,[src.W,src.H,pack(src.data)]])+';')
edit("'空腔箱形支架'];","'空腔箱形支架','矩形开孔球体'];")
edit('const groups=[[20,19,18,17,13,14,15]', 'const groups=[[21,20,19,18,17,13,14,15]')
edit('showGroup();showSample(20);','showGroup();showSample(21);')
edit('<div><h3>核对凸台与箱体内腔', '<div><h3>核对球面开口</h3><p>两侧弧段可通过圆心、曲率和弦线配对。开口长宽可来自主视和左视的两组弦线，或由俯视图矩形直接确定。默认按贯通处理，如开口没有贯通，可在“识别与校正”调整深度与开口方向。</p></div><div><h3>核对凸台与箱体内腔')