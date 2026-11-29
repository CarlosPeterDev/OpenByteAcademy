import {executePython} from './core.mjs';
let started=false;
self.onmessage=async({data})=>{
 if(started)return;started=true;
 let pending={stdout:'',stderr:''};
 const flush=()=>{for(const stream of ['stdout','stderr'])if(pending[stream]){self.postMessage({type:'output',stream,text:pending[stream]});pending[stream]='';}};
 try{
  const result=await executePython(data.module,data.code,data.stdin,(stream,text)=>{pending[stream]+=text;if(pending[stream].length>=4096)flush();});
  flush();
  self.postMessage({type:'done',...result});
 }catch(error){flush();self.postMessage({type:'error',message:error instanceof Error?error.message:'Execution failed.'});}
 finally{self.close();}
};
