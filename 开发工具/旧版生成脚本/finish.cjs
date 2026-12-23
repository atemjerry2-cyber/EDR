const fs=require('fs')
function update(file,replacements){
 let s=fs.readFileSync(file,'utf8')
 for(let [x,y] of replacements){if(!s.includes(x))throw Error(x);s=s.replace(x,()=>y)}
 fs.writeFileSync(file,s)
}
update('Setup.cs',[
 ['new Size(544,380)','new Size(544,419)'],
 ['  var btn=new Button','  var ai=new CheckBox{Text="安装后部署本地 AI（需联网下载）",Checked=false,Location=new Point(30,308),Size=new Size(460,28)};Controls.Add(ai);\n  var btn=new Button'],
 ['new Point(370,310)','new Point(370,350)'],['",324,28,9,grey)','",364,28,9,grey)'],
 ['Process.Start(AppFile);Close();','Process.Start(AppFile,ai.Checked?"--setup-ai":"");Close();']
])
update('App.cs',[
 [' readonly bool testing;', ' readonly bool testing,deployOnStart;'],
 ['new MainApp(test)', 'new MainApp(test,args.Length==1&&args[0]=="--setup-ai")'],
 ['MainApp(bool test){','MainApp(bool test,bool deploy){\n  deployOnStart=deploy;'],
 ['data=Path.Combine(test?AppDomain.CurrentDomain.BaseDirectory:', 'var local=test||File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"portable.ini"));\n  data=Path.Combine(local?AppDomain.CurrentDomain.BaseDirectory:'],
 ['   if(testing)html=html.Replace', '   if(deployOnStart)html=html.Replace("</body>","<script>setTimeout(()=>{if(!ready&&!installing){document.getElementById(\'aiDesk\').showModal();document.getElementById(\'aiSetup\').click()}},800)</script></body>");\n   if(testing)html=html.Replace'],
 ['    try{await Deploy();}finally{installing=false;}','    try{await Task.Yield();await Deploy();}finally{installing=false;}'],
 ['let initial=$(\'aiState\').textContent;', ''],
 ['if(e.Uri!="about:blank"&&!e.Uri.StartsWith("data:text/html",StringComparison.OrdinalIgnoreCase))','if(e.Uri!="about:blank")']
])
update('compile.ps1',[
 ["$run=Start-Process","if(Test-Path -LiteralPath 'bin\\test-result.txt'){Remove-Item -LiteralPath 'bin\\test-result.txt'}\n$run=Start-Process"],
 ["Get-Content 'bin\\test-result.txt' -Encoding UTF8","$result=Get-Content 'bin\\test-result.txt' -Encoding UTF8 -Raw\n$result\nif($run.ExitCode -ne 0 -or !$result.StartsWith('PASS')){throw 'App test failed'}"]
])
