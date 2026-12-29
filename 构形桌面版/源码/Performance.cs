using System;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Drawing;
using System.Diagnostics;
using System.Windows.Forms;

partial class MainApp {
 string power="balanced";
 bool autoRepair=true,closing=false,booted=false,sawWarm=false;
 CancellationTokenSource background;
 readonly System.Windows.Forms.Timer monitor=new System.Windows.Forms.Timer{Interval=55000};
 bool monitoring;
 string Lease{get{return power=="eco"?"30s":power=="fast"?"4m":"30m";}}
 string PrefFile{get{return Path.Combine(data,"ai-prefs.txt");}}
 static bool KnownMode(string mode){return mode=="eco"||mode=="balanced"||mode=="fast";}
 void LoadPrefs(){
  if(!testing&&File.Exists(PrefFile)){
   try{
    var lines=File.ReadAllLines(PrefFile);
    if(lines.Length>=2&&KnownMode(lines[0])){power=lines[0];autoRepair=lines[1]=="auto";}
   }catch(IOException){}catch(UnauthorizedAccessException){}
  }
  monitor.Tick+=async(s,e)=>await MonitorModel();
  FormClosing+=(s,e)=>{closing=true;monitor.Stop();StopWarm();};
 }
 void SetPrefs(Msg m){
  if(!KnownMode(m.mode))return;
  bool changed=m.mode!=power;
  power=m.mode;autoRepair=m.enabled;
  if(!testing){
   try{File.WriteAllLines(PrefFile,new[]{power,autoRepair?"auto":"review"});}
   catch(Exception){Send(new{kind="prefError",text="本次设置已生效，无法写入本地偏好。"});}
  }
  if(!changed)return;
  StopWarm();
  if(activeReview==null&&!installing)StartWarm(false,true);
 }
 void StopWarm(){
  if(background!=null){var old=background;background=null;old.Cancel();}
 }
 void WarmStatus(string stage,string text,bool ready=false,bool canStart=false){
  if(!closing)Send(new{kind="status",stage,text,ready,canStart,busy=false});
 }
 Process StartLocalService(string exe){
  var run=new ProcessStartInfo(exe,"serve"){UseShellExecute=false,CreateNoWindow=true};
  using(var client=Local(4))run.EnvironmentVariables["OLLAMA_HOST"]=client.BaseAddress.Authority;
  run.EnvironmentVariables["OLLAMA_NO_CLOUD"]="1";
  run.EnvironmentVariables["OLLAMA_NOPRUNE"]="1";
  // A private, writable driver cache for the process launched by this app only.
  if(String.IsNullOrWhiteSpace(run.EnvironmentVariables["CUDA_CACHE_PATH"])){
   try{
    var cache=Directory.CreateDirectory(Path.Combine(data,"gpu-cache"));
    run.EnvironmentVariables["CUDA_CACHE_PATH"]=cache.FullName;
   }catch(IOException){}catch(UnauthorizedAccessException){}
  }
  return Process.Start(run);
 }
 static string WarmImage(){
  using(var image=new Bitmap(352,208))using(var g=Graphics.FromImage(image))using(var pen=new Pen(Color.Black,4))using(var bytes=new MemoryStream()){
   g.Clear(Color.White);
   g.DrawRectangle(pen,18,45,140,118);g.DrawEllipse(pen,60,76,56,56);
   g.DrawEllipse(pen,184,32,144,144);g.DrawEllipse(pen,228,76,56,56);
   image.Save(bytes,System.Drawing.Imaging.ImageFormat.Png);
   return Convert.ToBase64String(bytes.ToArray());
  }
 }
 async Task<bool> Resident(CancellationToken token){
  using(var c=Local(5))using(var res=await c.GetAsync("api/ps",token)){
   if(!res.IsSuccessStatusCode)return false;
   var entries=json.Deserialize<Listing>(await res.Content.ReadAsStringAsync());
   return entries!=null&&entries.models!=null&&entries.models.Any(e=>e!=null&&e.name==Model);
  }
 }
 async Task Prime(bool visual,CancellationToken token){
  object payload;
  var options=new{num_ctx=5120,num_predict=2,temperature=0};
  if(visual)payload=new{model=Model,stream=false,raw=true,keep_alive=Lease,options,
   images=new[]{WarmImage()},prompt="<|im_start|>user\n[img-0]\n回答数字1。<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"};
  else payload=new{model=Model,stream=false,keep_alive=Lease,options};
  using(var c=Local(155))
  using(var res=await c.PostAsync("api/generate",new StringContent(json.Serialize(payload),Encoding.UTF8,"application/json"),token)){
   res.EnsureSuccessStatusCode();
   var frame=json.Deserialize<Frame>(await res.Content.ReadAsStringAsync());
   if(frame==null||!frame.done||!String.IsNullOrEmpty(frame.error)||visual&&frame.prompt_eval_count<1)throw new IOException("预热未完成");
   Trace("warm "+(visual?"vision":"load")+" input="+frame.prompt_eval_count+" lease="+Lease);
  }
 }
 async void StartWarm(bool boot,bool modeChanged=false){
  if(closing||installing||background!=null||activeReview!=null)return;
  if(testing&&!testAI){Status("自检模式 · 未启动 AI");return;}
  if(!booted){booted=true;monitor.Start();}
  ++checkNumber;
  var source=new CancellationTokenSource(TimeSpan.FromSeconds(185));
  var token=source.Token;background=source;
  var timer=Stopwatch.StartNew();
  bool known=false;
  try{
   WarmStatus("checking","正在检测本机 Ollama");
   string state;
   try{state=await ModelState(token);}catch{state="off";}
   token.ThrowIfCancellationRequested();
   var exe=OllamaExe();
   if(state=="off"&&power!="eco"&&exe!=null&&(boot||modeChanged)&&!deployOnStart){
    WarmStatus("starting","正在启动本机 Ollama");
    using(var p=StartLocalService(exe)){
     for(int n=0;n<12&&state=="off";n++){
      await Task.Delay(650,token);
      try{state=await ModelState(token);}catch{}
      token.ThrowIfCancellationRequested();
      if(p!=null&&p.HasExited&&state=="off")break;
     }
    }
   }
   if(state!="ok"){
    sawWarm=false;
    WarmStatus("off",state=="off"?(exe!=null?"Ollama 尚未启动":"未检测到本机 Ollama"):"Ollama 已连接，请部署 Qwen3-VL 4B",false,state=="off"&&exe!=null);
    return;
   }
   known=true;
   if(power=="eco"){
    if(modeChanged&&sawWarm&&await Resident(token))await Prime(false,token);
    sawWarm=false;WarmStatus("idle","已检测到模型 · 按需加载",true);return;
   }
   if(sawWarm&&await Resident(token)){
    if(modeChanged)await Prime(false,token);
    token.ThrowIfCancellationRequested();WarmStatus("hot","AI 已就绪 · 仅在本机处理",true);return;
   }
   sawWarm=false;
   WarmStatus("loading","正在将模型载入内存",true);
   await Prime(false,token);token.ThrowIfCancellationRequested();
   Trace("model load "+timer.ElapsedMilliseconds+"ms");
   WarmStatus("vision","正在用内置线稿预热视觉模型",true);
   await Prime(true,token);token.ThrowIfCancellationRequested();
   sawWarm=true;
   Trace("vision ready "+timer.ElapsedMilliseconds+"ms");
   WarmStatus("hot","AI 已就绪 · 仅在本机处理",true);
  }catch(Exception ex){
   Trace("warm "+ex.GetType().Name);
   if(background==source&&!closing)WarmStatus(known?"idle":"off",known?"预热未完成 · 仍可直接复核":"服务未连接，请检查本机 Ollama",known,!known&&OllamaExe()!=null);
  }finally{
   if(background==source)background=null;
   source.Dispose();
  }
 }
 async Task MonitorModel(){
  if(closing||monitoring||activeReview!=null||background!=null||installing||power=="eco"||!sawWarm)return;
  monitoring=true;
  int version=checkNumber;
  try{
   bool alive=await Resident(CancellationToken.None);
   if(version!=checkNumber||closing||activeReview!=null||background!=null||installing)return;
   if(power=="fast"){
    if(alive)await Prime(false,CancellationToken.None);
    else{sawWarm=false;StartWarm(false);}
   }else if(!alive){sawWarm=false;WarmStatus("idle","模型已休眠 · 复核时重新加载",true);}
  }catch{
   if(!closing&&version==checkNumber){sawWarm=false;WarmStatus("off","本机服务已断开，请重新检测",false,OllamaExe()!=null);}
  }finally{monitoring=false;}
 }
}