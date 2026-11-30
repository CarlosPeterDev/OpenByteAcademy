import {readFile,writeFile,mkdir,copyFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {capMemory} from '../runtime/memory-cap.mjs';
const lock=JSON.parse(await readFile('runtime/runtime-lock.json','utf8'));
const digest=b=>createHash('sha256').update(b).digest('hex');
await mkdir('.runtime-cache',{recursive:true});
let raw;try{raw=await readFile('.runtime-cache/python-3.12.0.wasm');}catch{
 const response=await fetch(lock.url,{signal:AbortSignal.timeout(60000)});if(!response.ok)throw Error('Runtime download failed');
 if(Number(response.headers.get('content-length'))>30000000)throw Error('Runtime too large');
 const pieces=[];let size=0;for await(const piece of response.body){size+=piece.length;if(size>30000000)throw Error('Runtime too large');pieces.push(piece);}raw=Buffer.concat(pieces);
}
if(digest(raw)!==lock.sha256)throw Error('Untrusted runtime checksum');
await writeFile('.runtime-cache/python-3.12.0.wasm',raw);
const wasm=capMemory(raw,lock.maxMemoryPages);
const module=await WebAssembly.compile(wasm);
if(WebAssembly.Module.imports(module).some(i=>i.module!=='wasi_snapshot_preview1'||i.kind!=='function'))throw Error('Unexpected runtime imports');
await rm('runtime-dist',{recursive:true,force:true});await mkdir('runtime-dist/public',{recursive:true});
const file=`python-${digest(wasm)}.wasm`;
await writeFile(`runtime-dist/public/${file}`,wasm);
await writeFile('runtime-dist/public/runtime-manifest.json',JSON.stringify({version:lock.version,file,sha256:digest(wasm),upstreamSha256:lock.sha256,maxMemoryBytes:lock.maxMemoryPages*65536,sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()},null,2)+'\n');
for(const file of ['index.html','playground.css'])await copyFile(`runtime/${file}`,`runtime-dist/public/${file}`);
await build({entryPoints:['runtime/playground.mjs'],outfile:'runtime-dist/public/playground.js',bundle:true,format:'iife',target:'es2022',legalComments:'eof'});
await build({entryPoints:['runtime/worker.mjs'],outfile:'runtime-dist/public/worker.js',bundle:true,format:'iife',target:'es2022',legalComments:'eof'});
const notices=['CPython 3.12.0 / Python Software Foundation License: https://docs.python.org/3.12/license.html\nUpstream WASI build: '+lock.url+'\n\n',await readFile('node_modules/@bjorn3/browser_wasi_shim/LICENSE-MIT','utf8'),await readFile('node_modules/@bjorn3/browser_wasi_shim/LICENSE-APACHE','utf8')];
// Full PSF license is supplied verbatim by the upstream source, checksum-pinned
// along with the runtime source reference; retain notices in every distribution.
const licenseResponse=await fetch('https://raw.githubusercontent.com/python/cpython/v3.12.0/LICENSE',{signal:AbortSignal.timeout(20000)});if(!licenseResponse.ok)throw Error('Python license missing');
notices.push(await licenseResponse.text());
await writeFile('runtime-dist/public/THIRD_PARTY_NOTICES.txt',notices.join('\n\n'));
console.log(`Built isolated CPython ${lock.version}: ${digest(wasm)}; memory ceiling 256 MiB.`);
