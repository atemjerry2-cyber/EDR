using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Reflection;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Net.Http;
using System.Web.Script.Serialization;
using System.Runtime.InteropServices;
using System.Text;
using System.Linq;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("构形 · 两视图三维重建")]
[assembly: AssemblyProduct("构形")]
[assembly: AssemblyVersion("1.3.2.0")]
[assembly: AssemblyFileVersion("1.3.2.0")]
partial class MainApp:Form {
 [DllImport("user32.dll")]static extern bool SetProcessDPIAware();
 readonly WebView2 web=new WebView2();
 readonly bool testing,deployOnStart;
 static bool testAI;
 int checkNumber;
 readonly string data;
 readonly string report=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"test-result.txt");
 readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=12582912};
 [STAThread]static void Main(string[] args){
  SetProcessDPIAware();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  testAI=args.Length==1&&args[0]=="--test-ai";
  bool test=testAI||args.Length==1&&args[0]=="--self-test";
  try{Application.Run(new MainApp(test,args.Length==1&&args[0]=="--setup-ai"));}
  catch(Exception ex){if(test)File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"test-result.txt"),ex.ToString());else MessageBox.Show(ex.Message,"构形");}
 }
 MainApp(bool test,bool deploy){
  deployOnStart=deploy;
  testing=test;
  FormClosing+=(s,e)=>CancelReview();
  var local=test||File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"portable.ini"));
  data=Path.Combine(local?AppDomain.CurrentDomain.BaseDirectory:Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),test?"QA-data":"GouxingData");
  Directory.CreateDirectory(data);LoadPrefs();
  Text="构形  ·  两视图三维重建";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  StartPosition=FormStartPosition.CenterScreen;Width=1400;Height=900;MinimumSize=new Size(780,580);
  BackColor=Color.White;web.Dock=DockStyle.Fill;Controls.Add(web);
  if(test){Opacity=0;ShowInTaskbar=false;}
  Shown+=async (s,e)=>await Start();
 }
 void Trace(string message){if(testing)File.AppendAllText(report+".log",DateTime.Now.ToString("T")+" "+message+Environment.NewLine);}
 async Task Start(){
  Trace("Starting");
  try{
   CoreWebView2Environment.SetLoaderDllFolderPath(AppDomain.CurrentDomain.BaseDirectory);
   var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(data,"WebView2"),null);
   Trace("Environment ready");await web.EnsureCoreWebView2Async(env);Trace("WebView ready");
   var v=web.CoreWebView2;
   v.Settings.AreDevToolsEnabled=false;v.Settings.IsStatusBarEnabled=false;v.Settings.AreDefaultContextMenusEnabled=false;
   v.Settings.AreHostObjectsAllowed=false;v.Settings.IsWebMessageEnabled=true;v.Settings.IsZoomControlEnabled=false;
   bool initialPage=true;v.NavigationStarting+=(s,e)=>{if(initialPage&&(e.Uri=="about:blank"||e.Uri.StartsWith("data:text/html",StringComparison.OrdinalIgnoreCase))){initialPage=false;return;}e.Cancel=true;};
   v.NewWindowRequested+=(s,e)=>e.Handled=true;
   v.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
   v.WebMessageReceived+=Receive;
   if(testing){v.NavigationCompleted+=(s,e)=>Trace("Navigation "+e.IsSuccess+" "+e.WebErrorStatus);v.ProcessFailed+=(s,e)=>Trace(e.ProcessFailedKind.ToString());}
   v.DownloadStarting+=(s,e)=>e.Cancel=true;
   string html;
   using(var reader=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("ui"),Encoding.UTF8))html=reader.ReadToEnd();
   html=html.Replace("<script>'use strict';","<script>'use strict';window.__GOUXING_DESKTOP__=true;window.__GOUXING_POWER__=\u0027"+power+"\u0027;window.__GOUXING_FIX__="+(autoRepair?"true":"false")+";window.__GOUXING_AUTO__="+(File.Exists(Path.Combine(data,"manual-ai"))?"false":"true")+";");
   if(deployOnStart)html=html.Replace("</body>","<script>(()=>{let ticks=0;const timer=setInterval(()=>{if(ready||installing||++ticks>80){clearInterval(timer);return}if($('aiOpen').dataset.stage==='off'){clearInterval(timer);if(!$('aiDesk').open)$('aiDesk').showModal();$('aiSetup').click()}},250)})()</script></body>");
   if(testAI)html=html.Replace("</body>",@"<script>setTimeout(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const finish=msg=>chrome.webview.postMessage({kind:'test',msg});
 async function until(fn,ms){const end=Date.now()+ms;while(!fn()&&Date.now()<end)await wait(100);if(!fn())throw Error('超时 '+$('aiState').textContent+' '+$('aiAnswer').textContent)}
 try{
  await until(()=>ready&&!warming,200000);
  const hot=$('aiQuick').textContent;
  if(hot!=='已就绪')throw Error('预热失败 '+$('aiState').textContent);
  const normal=vol.count,slot=current.ops.find(o=>o.type==='sphereSlot');
  slot.active=false;build();const wrong=vol.count;
  if(wrong<=normal)throw Error('未构造缺失开口');
  $('aiOpen').click();const start=Date.now();$('aiAnalyze').click();
  await until(()=>!processing,195000);
  const elapsed=Date.now()-start;
  if(vol.count!==normal||!historyAI||$('aiUndoQuick').hidden)throw Error('未修正 '+$('aiAnswer').textContent+' '+$('aiRepairNote').textContent);
  const corrected=vol.count;
  $('aiUndoQuick').click();
  if(vol.count!==wrong||historyAI)throw Error('撤销失败');
  $('aiFix').checked=false;current.broken=true;considerAssistant();current.broken=false;
  await until(()=>!processing,195000);
  if(!proposal||vol.count!==wrong)throw Error('需确认模式失败 '+$('aiAnswer').textContent);
  $('aiUse').click();
  if(vol.count!==normal)throw Error('手动应用失败');
  $('aiAnalyze').click();$('aiCancel').click();if(processing)throw Error('取消失败');
  $('aiAnalyze').click();showSample(20);await wait(500);
  if(processing||proposal||historyAI||current.ops[0].family!=='housing')throw Error('状态污染');
  finish('PASS '+hot+' first real '+elapsed+'ms; voxels '+wrong+' to '+corrected+'; undo, confirm, automatic review, cancel, switch')
 }catch(e){finish('FAIL '+e.stack)}
},800)</script></body>");
   else if(testing)html=html.Replace("</body>","<script>window.addEventListener('error',e=>chrome.webview.postMessage({kind:'test',msg:'JS ERROR '+e.message}));setTimeout(async()=>{ try{  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));    for(let i=0;i<65&&$('aiState').textContent==='正在检查模型';i++)await wait(100);  const state=$('aiState').textContent;  if(!assistant||state==='正在检查模型'||$('aiOpen').hidden)throw Error('No native reply');  $('aiOpen').click();if(!$('aiDesk').open)throw Error('AI panel');  $('aiClose').click();  $('adjust').click();$('profileCut').click();  if(!current.spherical||mesh.n<5000||section().axis!==1)throw Error('Sphere/section');  let first=vol.count;showSample(20);  if(current.ops[0].family!=='housing')throw Error('Housing');  showSample(21);if(vol.count!==first)throw Error('Repeat');  const g=surface(vol),stl=binarySTL(g,100),count=new DataView(stl).getUint32(80,true);  if(count<50000||stl.byteLength!==84+count*50||count!==g.T.length/3)throw Error('STL export');  const page=exportPage(vol);  new Function(page.split('<scr'+'ipt>')[1].split('</scr'+'ipt>')[0]);  for(const ext of ['html','stl','png']){ let result=null;assistant.addEventListener('message',e=>{if(e.data.kind==='fileResult'&&e.data.ext===ext)result=e.data});document.querySelector('[data-export='+ext+']').click();for(let i=0;i<100&&!result;i++)await wait(100);if(!result?.ok)throw Error('Desktop export '+ext+' '+result?.text);}  chrome.webview.postMessage({kind:'test',msg:'PASS voxels='+first+' triangles='+count+' STL='+stl.byteLength+' HTML='+page.length+' '+state}); }catch(e){chrome.webview.postMessage({kind:'test',msg:e.stack})}},900)</script></body>");
   Trace("Navigate "+html.Length);v.NavigateToString(html);
   if(testing){await Task.Delay(testAI?430000:40000);if(!IsDisposed){File.WriteAllText(report,"Startup timeout");Close();}}
  }catch(Exception ex){
   if(testing)File.WriteAllText(report,ex.ToString());
   else if(MessageBox.Show("桌面组件启动失败。请检查 Microsoft Edge WebView2 运行时。\n"+ex.Message+"\n打开微软官方下载页？","构形",MessageBoxButtons.YesNo)==DialogResult.Yes)
    Process.Start("https://developer.microsoft.com/microsoft-edge/webview2/");
   Close();
  }
 }
 void Send(object obj){if(!closing&&!Disposing&&!IsDisposed&&web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsJson(json.Serialize(obj));}
 void Status(string text,bool ready=false,bool busy=false,bool canStart=false){Send(new {kind="status",text,ready,busy,canStart});}
 bool installing=false;
 public class Msg {public string turnState{get;set;}public bool ramp{get;set;}public bool structure{get;set;}public bool canRebuild{get;set;}public bool direct{get;set;}public string mode{get;set;}public string[] choices{get;set;}public string kind{get;set;}public bool enabled{get;set;}public string[] photos{get;set;}public string evidence{get;set;}public int ticket{get;set;}public string msg{get;set;}public string ext{get;set;}public int size{get;set;}}
 // Files go through a user-selected path. The renderer never supplies a directory.
 MemoryStream exportBuffer;
 string extension, exportName;
 int exportLength;
 bool saving;
 void ExportMessage(Msg m){
  if(saving)return;
  try{
   if(m.kind=="fileStart"){
    if(exportBuffer!=null)exportBuffer.Dispose();
    if(m.ext!="html"&&m.ext!="stl"&&m.ext!="png")throw new InvalidDataException();
    if(m.size<1||m.size>192*1024*1024)throw new InvalidDataException("导出文件超过大小限制。");
    extension=m.ext;exportLength=m.size;
    exportName=Path.GetFileName(m.msg);
    if(String.IsNullOrWhiteSpace(exportName)||exportName.Length>100||Path.GetExtension(exportName)!="."+extension||exportName.IndexOfAny(Path.GetInvalidFileNameChars())>=0)exportName="构形_模型."+extension;
    exportBuffer=new MemoryStream(exportLength);
   }else if(exportBuffer!=null&&m.kind=="fileData"){
    var chunk=Convert.FromBase64String(m.msg);
    if(chunk.Length>512*1024||exportBuffer.Length+chunk.Length>exportLength)throw new InvalidDataException();
    exportBuffer.Write(chunk,0,chunk.Length);
   }else if(exportBuffer!=null&&m.kind=="fileSave"){
    if(exportBuffer.Length!=exportLength)throw new InvalidDataException("接收的文件不完整。");
    saving=true;BeginInvoke((Action)SaveExport);
   }
  }catch(Exception ex){ExportDone(false,"导出未完成。"+ex.Message);}
 }
 void ExportDone(bool success,string info){
  if(exportBuffer!=null)exportBuffer.Dispose();
  exportBuffer=null;saving=false;
  Send(new{kind="fileResult",ok=success,text=info,ext=extension});
 }
 void SaveExport(){
  try{
   string dest;
   if(testing)dest=Path.Combine(data,Guid.NewGuid().ToString("N")+"."+extension);
   else using(var save=new SaveFileDialog()){
    save.FileName=exportName;save.Title="导出模型";save.DefaultExt=extension;
    save.Filter=extension.ToUpperInvariant()+" 文件|*."+extension;save.RestoreDirectory=true;
    if(save.ShowDialog(this)!=DialogResult.OK){ExportDone(false,"已取消导出");return;}
    if(!String.Equals(Path.GetExtension(save.FileName),"."+extension,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("请保留文件扩展名 ."+extension);
    dest=save.FileName;
   }
   using(var file=new FileStream(dest,FileMode.Create,FileAccess.Write)){exportBuffer.WriteTo(file);}
   if(testing){
    var bytes=File.ReadAllBytes(dest);
    if(bytes.Length!=exportLength||bytes.Length<100||
       (extension=="html"&&!Encoding.UTF8.GetString(bytes).Contains("liteView("))||
       (extension=="stl"&&84L+50L*BitConverter.ToUInt32(bytes,80)!=bytes.Length)||
       (extension=="png"&&(bytes[0]!=137||bytes[1]!=80||bytes[2]!=78||bytes[3]!=71)))throw new InvalidDataException("Export failed "+extension);
    Trace("Export "+extension+" "+bytes.Length);
   }
   ExportDone(true,"已保存 "+Path.GetFileName(dest));
  }catch(Exception ex){ExportDone(false,"保存未完成。"+ex.Message);}
 }
 async void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs e){
  try{
   Trace("message "+e.Source.Substring(0,Math.Min(e.Source.Length,44)));if(e.Source!="about:blank")return;
   var m=json.Deserialize<Msg>(e.WebMessageAsJson);
   if(m.kind=="fileStart"||m.kind=="fileData"||m.kind=="fileSave"){ExportMessage(m);return;}
   if(m.kind=="test"&&testing){Trace(m.msg);File.WriteAllText(report,m.msg);BeginInvoke((Action)Close);return;}
   if(m.kind=="prefs"){SetPrefs(m);return;}
   if(m.kind=="boot"||m.kind=="check"){StartWarm(m.kind=="boot");return;}
   if(m.kind=="cancelReview")CancelReview(m.ticket);
   if(m.kind=="review"){StopWarm();++checkNumber;await Review(m);}
   if(m.kind=="auto"){
    var f=Path.Combine(data,"manual-ai");if(m.enabled)File.Delete(f);else File.WriteAllText(f,"manual");
   }
   if(m.kind=="web"&&!testing)Process.Start("https://ollama.com/download/windows");
   if((m.kind=="setup"||m.kind=="startOnly")&&!testing&&!installing){
    StopWarm();++checkNumber;
    installing=true;
    try{await Task.Yield();await Deploy(m.kind=="startOnly");}finally{installing=false;}
   }
  }catch(Exception ex){Status("操作未完成。"+ex.GetBaseException().Message);}
 }
}