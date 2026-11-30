import {executePython} from './core.mjs';
import {OutputBuffer} from './output-buffer.mjs';
let started=false;
self.onmessage=async({data})=>{
 if(started)return;started=true;
 const pending=new OutputBuffer();let lastFlush=performance.now();
 const flush=()=>{if(pending.text){self.postMessage({type:'output',...pending.take()});lastFlush=performance.now();}};
 try{
  const result=await executePython(data.module,data.code,data.stdin,(_stream,text,truncated)=>{
   pending.append(text,truncated);
   // WASI execution is synchronous: throttle here so print loops cannot flood
   // the browser message queue. Completion always flushes even a short run.
   if(performance.now()-lastFlush>=100)flush();
  });
  flush();self.postMessage({type:'done',...result});
 }catch(error){flush();self.postMessage({type:'error',message:error instanceof Error?error.message:'Execution failed.'});}
 finally{self.close();}
};
