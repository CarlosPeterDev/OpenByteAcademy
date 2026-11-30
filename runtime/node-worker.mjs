// Node test harness only. Never included in a browser artifact.
import {parentPort,workerData} from 'node:worker_threads';
import {executePython} from './core.mjs';
import {OutputBuffer} from './output-buffer.mjs';
const output=new OutputBuffer();
try{const result=await executePython(workerData.module,workerData.code,workerData.stdin??'',(_stream,text,truncated)=>output.append(text,truncated));parentPort.postMessage({...result,output:output.text,truncated:output.truncated});}
catch(error){parentPort.postMessage({error:error.message,output:output.text});}
