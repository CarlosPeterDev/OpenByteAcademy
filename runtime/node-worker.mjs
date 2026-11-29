// Node test harness only. This file is never included in a browser artifact.
import {parentPort,workerData} from 'node:worker_threads';
import {executePython} from './core.mjs';
let output='';
try{const result=await executePython(workerData.module,workerData.code,workerData.stdin??'',(_stream,text)=>output+=text);parentPort.postMessage({...result,output});}
catch(error){parentPort.postMessage({error:error.message,output});}
