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
[assembly:AssemblyVersion("1.0.0.0")]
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
  LabelAt("构形    /    WINDOWS  64 位",26,32,11,blue,true);
  LabelAt("两视图三维重建",64,48,21,ink,true);
  LabelAt("离线读图、旋转剖切与模型导出。可选的本地 AI 在安装后单独部署，需要 Ollama 和约 3.3 GB 的模型文件。",126,58,10,grey);
  LabelAt("当前用户安装目录",198,24,10,ink,true);LabelAt(Dest,226,42,9,grey);
  var desk=new CheckBox{Text="创建桌面快捷方式",Checked=true,Location=new Point(30,278),Size=new Size(260,28)};Controls.Add(desk);
  var ai=new CheckBox{Text="安装后部署本地 AI（需联网下载）",Checked=false,Location=new Point(30,308),Size=new Size(460,28)};Controls.Add(ai);
  var btn=new Button{Text="安装构形",FlatStyle=FlatStyle.Flat,Size=new Size(140,42),Location=new Point(370,350),ForeColor=Color.White,BackColor=blue};btn.FlatAppearance.BorderSize=0;Controls.Add(btn);
  var link=LabelAt("包含离线示例  ·  无需管理员权限",364,28,9,grey);link.Width=320;AcceptButton=btn;
  btn.Click+=(s,e)=>{
   try{
    btn.Enabled=false;Extract(Dest);
    if(!File.Exists(Uninstall))File.Copy(Application.ExecutablePath,Uninstall);
    else if(Hash(File.ReadAllBytes(Uninstall))!=Hash(File.ReadAllBytes(Application.ExecutablePath)))throw new IOException("检测到旧版安装程序，请先卸载旧版。");
    Link(StartLink,false);if(desk.Checked)Link(DeskLink,false);
    using(var k=Registry.CurrentUser.CreateSubKey(Key)){
     k.SetValue("DisplayName","构形 · 两视图三维重建");k.SetValue("DisplayIcon",AppFile);
     k.SetValue("DisplayVersion","1.0.0");k.SetValue("InstallLocation",Dest);k.SetValue("UninstallString","\""+Uninstall+"\" /remove");
     k.SetValue("NoModify",1);k.SetValue("NoRepair",1);
    }
    Process.Start(AppFile,ai.Checked?"--setup-ai":"");Close();
   }catch(Exception ex){btn.Enabled=true;MessageBox.Show(ex.Message,"构形安装");}
  };
 }
}