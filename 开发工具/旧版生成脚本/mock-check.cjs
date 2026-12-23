const fs=require('fs')
const read=f=>fs.readFileSync(f,'utf8')
let app=read('App.cs'), ai=read('AI.cs')
if(!fs.existsSync('mock'))fs.mkdirSync('mock')
for(const name of ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll'])fs.copyFileSync('bin/'+name,'mock/'+name)
ai=ai.replace('new HttpClientHandler{UseProxy=false,AllowAutoRedirect=false}','new TestHandler()')
ai+=String.raw`
class TestHandler:HttpMessageHandler{
 static bool pulled;
 protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage req,System.Threading.CancellationToken cancellation){
  var j=new System.Web.Script.Serialization.JavaScriptSerializer{MaxJsonLength=15000000};
  if(req.RequestUri.Host!="127.0.0.1"||req.RequestUri.Port!=11434)throw new Exception("Non-local request");
  string model="qwen3-vl:4b",response;
  if(req.RequestUri.AbsolutePath=="/api/tags"){
    response=pulled?j.Serialize(new{models=new[]{new{name=model}}}):"{\"models\":[]}";
  }else if(req.RequestUri.AbsolutePath=="/api/pull"){
    string input=await req.Content.ReadAsStringAsync();
    if(!input.Contains(model))throw new Exception("Missing model");
    response="{\"status\":\"pulling\",\"total\":3300000000,\"completed\":2700000000}\n{\"status\":\"success\"}\n";
    pulled=true;
  }else if(req.RequestUri.AbsolutePath=="/api/chat"){
    var input=await req.Content.ReadAsStringAsync();
    string[] terms={model,"/9j/","format","images","shape","evidence","action"};
    foreach(string term in terms)if(!input.Contains(term))throw new Exception("Missing "+term);
    response=j.Serialize(new{message=new{content=j.Serialize(new{shape="TEST_SHAPE",evidence="TEST_EVIDENCE",action="TEST_ACTION"})}});
  }else throw new Exception("Unexpected API");
  return new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(response,Encoding.UTF8,"application/json")};
 }
}
`
let js="if(ready||!state.includes('尚未下载'))throw Error('Model state '+state);$('aiSetup').click();for(let i=0;i<50&&!ready;i++)await wait(100);if(!ready)throw Error('deploy '+$('aiState').textContent);$('aiAnalyze').click();for(let i=0;i<50&&processing;i++)await wait(100);if(!$('aiAnswer').textContent.includes('TEST_ACTION'))throw Error('Review '+$('aiAnswer').textContent);$('aiClose').click();let before=vol.count;clearReview();current.broken=true;considerAssistant();for(let i=0;i<50&&processing;i++)await wait(100);if(!$('aiAnswer').textContent.includes('TEST_SHAPE')||vol.count!==before)throw Error('Auto review');chrome.webview.postMessage({kind:'test',msg:'PASS test double: tags, pull, JPEGs, structured review, auto review'});"
app=app.replace('m.kind=="setup"&&!testing','m.kind=="setup"&&testing').replace(/\$\('aiClose'\)\.click\(\);.*?}catch\(e\){chrome.webview.postMessage/,()=>js+"}catch(e){chrome.webview.postMessage")
if(!app.includes('test double'))throw Error('bad test')
fs.writeFileSync('mock/App.cs',app);fs.writeFileSync('mock/AI.cs',ai)
