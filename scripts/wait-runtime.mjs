// Post-deployment emulator gate: never test an older deployed runtime by mistake.
import {execFileSync} from 'node:child_process';
const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const deadline=Date.now()+10*60*1000;
while(Date.now()<deadline){
 try{const response=await fetch('https://openbyteacademy-python.vercel.app/runtime-manifest.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(response.ok){const data=await response.json();if(data.sourceCommit===source){console.log('Matching isolated runtime is deployed.');process.exit(0);}}}catch{ /* No credentials, metadata or non-runtime endpoints are queried. */ }
 await new Promise(resolve=>setTimeout(resolve,5000));
}
throw Error('Matching runtime was not deployed before the emulator verification deadline.');
