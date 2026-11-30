import {OutputBuffer} from './output-buffer.mjs';
const $=id=>document.getElementById(id);
const code=$('code'),stdin=$('stdin'),run=$('run'),stop=$('stop'),status=$('status'),result=$('result'),output=$('output'),retry=$('retry');
function applyTheme(){const flags=new URLSearchParams(location.hash.slice(1));for(const key of ['dark','ocean','midnight'])document.body.classList.toggle(key,flags.get('theme')===key||key==='dark'&&(flags.has('dark')?flags.get('dark')==='1':matchMedia('(prefers-color-scheme: dark)').matches));}
applyTheme();addEventListener('hashchange',applyTheme);matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);
let module,worker,loadAbort,sequence=0;let displayed=new OutputBuffer();
const setResult=label=>{result.textContent=label+(displayed.truncated?' · Showing latest output':'');};
const counter=()=>{$('code-count').textContent=`${code.value.length.toLocaleString()} characters`;};code.addEventListener('input',counter);counter();
code.addEventListener('keydown',event=>{if(event.key==='Tab'){event.preventDefault();const a=code.selectionStart,b=code.selectionEnd;code.setRangeText('    ',a,b,'end');code.dispatchEvent(new Event('input'));}if((event.ctrlKey||event.metaKey)&&event.key==='Enter'&&!run.disabled){event.preventDefault();run.click();}});
function finish(label){if(worker)worker.terminate();worker=null;sequence++;stop.disabled=true;run.disabled=!module;status.textContent=label;}
async function load(){
 retry.hidden=true;status.textContent='Loading Python…';run.disabled=true;loadAbort?.abort();loadAbort=new AbortController();
 const abortTimer=setTimeout(()=>loadAbort.abort(),45000);
 try{
  const manifest=await (await fetch('/runtime-manifest.json',{credentials:'omit',cache:'no-store',signal:loadAbort.signal})).json();
  if(!/^[a-f0-9]{64}$/.test(manifest.sha256)||manifest.file!==`python-${manifest.sha256}.wasm`||manifest.maxMemoryBytes!==268435456)throw Error('Invalid runtime manifest');
  const response=await fetch('/'+manifest.file,{credentials:'omit',signal:loadAbort.signal});if(!response.ok)throw Error('Download failed');
  if(Number(response.headers.get('content-length'))>30000000)throw Error('Runtime size mismatch');
  const reader=response.body.getReader(),pieces=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>30000000){await reader.cancel();throw Error('Runtime size mismatch');}pieces.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const piece of pieces){bytes.set(piece,offset);offset+=piece.length;}
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==manifest.sha256)throw Error('Runtime verification failed');
  module=await WebAssembly.compile(bytes);status.textContent='Ready';run.disabled=false;
 }catch(_){module=null;status.textContent='Python could not load. Check your connection and retry.';retry.hidden=false;}
 finally{clearTimeout(abortTimer);}
}
run.addEventListener('click',()=>{
 if(!module||worker)return;
 const active=++sequence;displayed=new OutputBuffer();output.textContent='';setResult('Running…');$('output-panel').scrollIntoView({block:'nearest'});status.textContent='Running';run.disabled=true;stop.disabled=false;
 try{worker=new Worker('/worker.js');
  worker.onmessage=({data})=>{
   if(active!==sequence)return;
   if(data.type==='output'&&typeof data.text==='string'){
    displayed.append(data.text,data.truncated===true);output.textContent=displayed.text;
    output.scrollTop=output.scrollHeight;setResult('Running…');
   }else if(data.type==='done'){setResult(`Exited with code ${data.exitCode}`);finish(data.exitCode===0?'Finished':'Python error');}
   else if(data.type==='error'){setResult(data.message);finish('Execution stopped');}
  };
  worker.onerror=()=>{if(active===sequence){result.textContent='Python stopped unexpectedly. Try a smaller program.';finish('Execution stopped');}};
  worker.postMessage({module,code:code.value,stdin:stdin.value});
 }catch(_){result.textContent='This browser could not start Python. Update your browser and retry.';finish('Execution could not start');}
});
stop.addEventListener('click',()=>{setResult('Stopped by you.');finish('Stopped');});
$('reset').addEventListener('click',()=>{finish(module?'Ready':'Loading Python…');code.value='';stdin.value='';displayed=new OutputBuffer();output.textContent='';setResult('Ready for your next idea.');counter();});
$('expand-output').addEventListener('click',()=>{const expanded=document.body.classList.toggle('output-expanded');$('expand-output').setAttribute('aria-pressed',String(expanded));$('expand-output').textContent=expanded?'Back to editor':'Expand output';$('output-panel').scrollIntoView({block:'nearest'});});
retry.addEventListener('click',load);
addEventListener('pagehide',()=>{loadAbort?.abort();finish('Stopped');});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&worker){result.textContent='Stopped while the playground was hidden.';finish('Stopped');}});
load();
