using System;
using System.IO;
using System.Diagnostics;
using System.Drawing;
using System.Text;
using System.Reflection;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using Microsoft.Win32;
[assembly:AssemblyTitle("构形安装程序")]
[assembly:AssemblyProduct("构形")]
[assembly:AssemblyVersion("1.3.2.0")]
class Setup:Form {
 const string Key=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\GouxingDesktop";
 static readonly string Dest=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Gouxing");
 static readonly string[] Files={"Gouxing.exe","Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll"};
 static readonly string StartLink=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"构形 · 两视图三维重建.lnk");
 static readonly string DeskLink=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"构形 · 两视图三维重建.lnk");
 static readonly string Uninstall=Path.Combine(Dest,"GouxingSetup.exe");
 static string AppFile=Path.Combine(Dest,Files[0]);
 [DllImport("user32.dll")]static extern bool SetProcessDPIAware();
 [STAThread]static int Main(string[] args){
  SetProcessDPIAware();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  bool qa=args.Length==1&&args[0]=="--verify";
  try{
   if(qa){
    string dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"verify-"+Guid.NewGuid().ToString("N"));
    Extract(dir);
    using(var proc=Process.Start(new ProcessStartInfo(Path.Combine(dir,Files[0]),"--self-test"){UseShellExecute=false,WorkingDirectory=dir,WindowStyle=ProcessWindowStyle.Hidden})){
     if(!proc.WaitForExit(55000))throw new Exception("Test timeout");
    }
    string result=File.ReadAllText(Path.Combine(dir,"test-result.txt"));
    File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"verification.txt"),result);
    return result.StartsWith("PASS")?0:2;
   }
   if(args.Length==1&&args[0]=="/remove"){
    if(MessageBox.Show("卸载构形桌面程序和快捷方式？图纸、导出模型和 Ollama 将保留。","构形",MessageBoxButtons.OKCancel)!=DialogResult.OK)return 0;
    if(String.Equals(Application.ExecutablePath,Uninstall,StringComparison.OrdinalIgnoreCase)){
     var copy=Path.Combine(Path.GetTempPath(),"Gouxing-maintenance-"+Guid.NewGuid().ToString("N")+".exe");
     File.Copy(Application.ExecutablePath,copy);Process.Start(copy,"/finish");return 0;
    }
    Remove();return 0;
   }
   if(args.Length==1&&args[0]=="/finish"&&Path.GetFileName(Application.ExecutablePath).StartsWith("Gouxing-maintenance-")){
    System.Threading.Thread.Sleep(750);Remove();return 0;
   }
   Application.Run(new Setup());return 0;
  }catch(Exception e){
   if(qa)File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"verification.txt"),e.ToString());
   else MessageBox.Show(e.Message,"构形",MessageBoxButtons.OK,MessageBoxIcon.Warning);
   return 1;
  }
 }
 static void CheckFolder(string dir){
  if(Directory.Exists(dir)&&(File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0)throw new IOException("安装目录不能是重解析点。");
 }
 static byte[] Bytes(string file){
  using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream(file))using(var mem=new MemoryStream()){input.CopyTo(mem);return mem.ToArray();}
 }
 static string Hash(byte[] bytes){using(var sha=SHA256.Create())return Convert.ToBase64String(sha.ComputeHash(bytes));}
 static void Extract(string dir){
  CheckFolder(dir);Directory.CreateDirectory(dir);
  foreach(string name in Files){
   string file=Path.Combine(dir,name);var bytes=Bytes(name);
   if(File.Exists(file)&&Hash(File.ReadAllBytes(file))!=Hash(bytes))throw new IOException("目录中存在其他版本，请先卸载旧版。");
  }
  foreach(string name in Files){
   string file=Path.Combine(dir,name);var bytes=Bytes(name);
   if(!File.Exists(file))using(var stream=new FileStream(file,FileMode.CreateNew,FileAccess.Write)){stream.Write(bytes,0,bytes.Length);}
   if(Hash(File.ReadAllBytes(file))!=Hash(bytes))throw new IOException("文件校验失败 "+name);
  }
 }
 static string Digest(string path){
  if(!File.Exists(path))return "";
  if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("安装文件不能为链接。");
  using(var f=File.OpenRead(path))using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(f)).Replace("-","");
 }
 static void InstallTo(string dir){
  CheckFolder(dir);
  string app=Path.Combine(dir,Files[0]),setup=Path.Combine(dir,"GouxingSetup.exe");
  // Only verified original 1.0.0, 1.0.1, 1.1.0, 1.2.0, 1.3.0 and 1.3.1 pairs are eligible for replacement.
  string oldApp="512356A33D720CBD7CC82769AB89C1A2FF55A4317444E0CA9493B4B46821ACDC";
  string oldSetup="8382526444CC37B0A2BF264DE7ED40638CC668F298C0FAF93919EC336E7A3F7E";
  string package=Application.ExecutablePath;
  if(Digest(app)=="0C5685EF29B9D66B1D8C0DE3257E6AE2FF136197D3F2B9E1DBC9BEBC1B58D4BA"){
   oldApp="0C5685EF29B9D66B1D8C0DE3257E6AE2FF136197D3F2B9E1DBC9BEBC1B58D4BA";
   oldSetup="C8A4C7B172156692CF00C1F612DD76CA72DE90D00FB937F8D23EF27C8BB38D51";
  }
  if(Digest(app)=="FE30D21568E264A6B8AD656497AF6E83B287ED0E4E629D5705BDC16B07F3C104"){
   oldApp="FE30D21568E264A6B8AD656497AF6E83B287ED0E4E629D5705BDC16B07F3C104";
   oldSetup="38F1A2CF24A4FC94685A6EB88D96E63010B80564878F2A23DB4FF6E096941320";
  }
  if(Digest(app)=="5D289AF938D4C153875F328333D6D71D27352184347E60C1E897F4227340B84C"){
   oldApp="5D289AF938D4C153875F328333D6D71D27352184347E60C1E897F4227340B84C";
   oldSetup="464E99DD58AB1952E1A6012E2EAEABBA8EAFC6E74887822BC7D09FB91130438D";
  }
  if(Digest(app)=="5A8C79AD554F9108D53E833F37A3F03F83B0657839FCDCE5DB07035D0DF8EA4C"){
   oldApp="5A8C79AD554F9108D53E833F37A3F03F83B0657839FCDCE5DB07035D0DF8EA4C";
   oldSetup="FDB806350EA124C3194DD178F14E1329F733354EE550129FFAE2D69771FE7736";
  }
  if(Digest(app)=="2839FA54A9ECCB8C41CC7819BDC4D3EDD09302E47F846760654CB47922C7B241"){
   oldApp="2839FA54A9ECCB8C41CC7819BDC4D3EDD09302E47F846760654CB47922C7B241";
   oldSetup="487D496245865203317A2B8B78FDC4F3E1B3AAC784E530F788D1A2C38DF239D6";
  }
  if(Digest(app)!=oldApp||Digest(setup)!=oldSetup){
   if(File.Exists(setup)&&Digest(setup)!=Digest(package))throw new IOException("该安装版本不支持直接更新。请先卸载旧版，或使用免安装版。");
   Extract(dir);
   if(!File.Exists(setup))File.Copy(package,setup);
   return;
  }
  foreach(string name in Files){
   if(name==Files[0])continue;
   string dep=Path.Combine(dir,name);
   if(Digest(dep)==""||Hash(File.ReadAllBytes(dep))!=Hash(Bytes(name)))throw new IOException("组件与原版不一致，请先卸载旧版，或使用免安装版。");
  }
  // Stage and validate before switching. Roll back both files if either step fails.
  var stage=Path.Combine(dir,"update-"+Guid.NewGuid().ToString("N"));
  string old1=Path.Combine(stage,"previous-app"),old2=Path.Combine(stage,"previous-setup");
  Directory.CreateDirectory(stage);
  try{
   Extract(stage);
   var installer=Path.Combine(stage,"GouxingSetup.exe");
   File.Copy(package,installer);
   if(Digest(app)=="5D289AF938D4C153875F328333D6D71D27352184347E60C1E897F4227340B84C"){
   oldApp="5D289AF938D4C153875F328333D6D71D27352184347E60C1E897F4227340B84C";
   oldSetup="464E99DD58AB1952E1A6012E2EAEABBA8EAFC6E74887822BC7D09FB91130438D";
  }
  if(Digest(app)=="5A8C79AD554F9108D53E833F37A3F03F83B0657839FCDCE5DB07035D0DF8EA4C"){
   oldApp="5A8C79AD554F9108D53E833F37A3F03F83B0657839FCDCE5DB07035D0DF8EA4C";
   oldSetup="FDB806350EA124C3194DD178F14E1329F733354EE550129FFAE2D69771FE7736";
  }
  if(Digest(app)=="2839FA54A9ECCB8C41CC7819BDC4D3EDD09302E47F846760654CB47922C7B241"){
   oldApp="2839FA54A9ECCB8C41CC7819BDC4D3EDD09302E47F846760654CB47922C7B241";
   oldSetup="487D496245865203317A2B8B78FDC4F3E1B3AAC784E530F788D1A2C38DF239D6";
  }
  if(Digest(app)!=oldApp||Digest(setup)!=oldSetup||Digest(installer)!=Digest(package))throw new IOException("文件已变化，更新取消。");
   File.Replace(Path.Combine(stage,Files[0]),app,old1);
   File.Replace(installer,setup,old2);
   if(Hash(File.ReadAllBytes(app))!=Hash(Bytes(Files[0]))||Digest(setup)!=Digest(package))throw new IOException("更新校验失败。");
  }catch{
   if(File.Exists(old2))File.Replace(old2,setup,null);
   if(File.Exists(old1))File.Replace(old1,app,null);
   throw;
  }
  try{
   foreach(string name in Files)File.Delete(Path.Combine(stage,name));
   File.Delete(old1);File.Delete(old2);Directory.Delete(stage,false);
  }catch(IOException){}
 }
 static void Link(string file,bool erase){
  Type t=Type.GetTypeFromProgID("WScript.Shell");dynamic shell=Activator.CreateInstance(t);
  dynamic shortcut=shell.CreateShortcut(file);
  if(File.Exists(file)&&!String.Equals(shortcut.TargetPath,AppFile,StringComparison.OrdinalIgnoreCase))return;
  if(erase){if(File.Exists(file))File.Delete(file);return;}
  shortcut.TargetPath=AppFile;shortcut.WorkingDirectory=Dest;shortcut.IconLocation=AppFile+",0";shortcut.Save();
 }
 static void Remove(){
  CheckFolder(Dest);
  if(!File.Exists(Uninstall)||Hash(File.ReadAllBytes(Uninstall))!=Hash(File.ReadAllBytes(Application.ExecutablePath)))throw new IOException("没有找到对应版本的安装记录。");
  foreach(string name in Files){
   string file=Path.Combine(Dest,name);
   if(File.Exists(file)&&Hash(File.ReadAllBytes(file))==Hash(Bytes(name)))File.Delete(file);
  }
  Link(StartLink,true);Link(DeskLink,true);File.Delete(Uninstall);
  if(Directory.GetFileSystemEntries(Dest).Length==0)Directory.Delete(Dest,false);
  Registry.CurrentUser.DeleteSubKey(Key,false);
  MessageBox.Show("构形已卸载。","构形");
 }
 Label LabelAt(string title,int y,int h,float size,Color fg,bool bold=false){
  var b=new Label{Text=title,Font=new Font("Microsoft YaHei UI",size,bold?FontStyle.Bold:FontStyle.Regular),ForeColor=fg,Location=new Point(30,y),Size=new Size(484,h)};Controls.Add(b);return b;
 }
 Setup(){
  AutoScaleMode=AutoScaleMode.Dpi;AutoScaleDimensions=new SizeF(96,96);Text="安装构形";BackColor=Color.White;StartPosition=FormStartPosition.CenterScreen;
  Font=new Font("Microsoft YaHei UI",10);ClientSize=new Size(544,419);MaximizeBox=false;FormBorderStyle=FormBorderStyle.FixedDialog;
  Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  var blue=Color.FromArgb(24,92,213);var ink=Color.FromArgb(26,46,77);var grey=Color.FromArgb(75,94,120);
  LabelAt("构形  1.3.2    /    WINDOWS  64 位",26,32,11,blue,true);
  LabelAt("两视图三维重建",64,48,21,ink,true);
  LabelAt("离线读图、旋转剖切与模型导出。可选的本地 AI 在安装后单独部署，需要 Ollama 和约 3.3 GB 的模型文件。",126,58,10,grey);
  LabelAt("当前用户安装目录",198,24,10,ink,true);LabelAt(Dest,226,42,9,grey);
  var desk=new CheckBox{Text="创建桌面快捷方式",Checked=true,Location=new Point(30,278),Size=new Size(260,28)};Controls.Add(desk);
  var ai=new CheckBox{Text="安装后检查本地 AI（缺少模型时需联网）",Checked=false,Location=new Point(30,308),Size=new Size(460,28)};Controls.Add(ai);
  var btn=new Button{Text=File.Exists(AppFile)?"更新构形":"安装构形",FlatStyle=FlatStyle.Flat,Size=new Size(140,42),Location=new Point(370,350),ForeColor=Color.White,BackColor=blue};btn.FlatAppearance.BorderSize=0;Controls.Add(btn);
  var link=LabelAt("请先关闭正在运行的构形",364,28,9,grey);link.Width=320;AcceptButton=btn;
  btn.Click+=(s,e)=>{
   try{
    btn.Enabled=false;InstallTo(Dest);
    Link(StartLink,false);if(desk.Checked)Link(DeskLink,false);
    using(var k=Registry.CurrentUser.CreateSubKey(Key)){
     k.SetValue("DisplayName","构形 · 两视图三维重建");k.SetValue("DisplayIcon",AppFile);
     k.SetValue("DisplayVersion","1.3.2");k.SetValue("InstallLocation",Dest);k.SetValue("UninstallString","\""+Uninstall+"\" /remove");
     k.SetValue("NoModify",1);k.SetValue("NoRepair",1);
    }
    Process.Start(AppFile,ai.Checked?"--setup-ai":"");Close();
   }catch(Exception ex){btn.Enabled=true;MessageBox.Show(ex.Message,"构形安装");}
  };
 }
}