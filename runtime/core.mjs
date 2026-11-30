import {WASI, File, OpenFile, ConsoleStdout} from '@bjorn3/browser_wasi_shim';
import {OUTPUT_WINDOW} from './output-buffer.mjs';
export {OUTPUT_WINDOW} from './output-buffer.mjs';
export function validateRun(code,stdin){
 if(typeof code!=='string'||typeof stdin!=='string')throw Error('Code and input must be text.');
}
export async function executePython(module,code,stdin,onOutput=()=>{}){
 validateRun(code,stdin);
 const b64=s=>{const bytes=new TextEncoder().encode(s);let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);};
 // ASCII-only CLI arguments avoid ABI string-length ambiguity; user code is data.
 const wrapper=`import sys,io,base64\nsys.stdin=io.StringIO(base64.b64decode('${b64(stdin)}').decode('utf-8'))\nexec(compile(base64.b64decode('${b64(code)}').decode('utf-8'),'main.py','exec'))`;
 const decoder={stdout:new TextDecoder(),stderr:new TextDecoder()};
 const output=kind=>new ConsoleStdout(bytes=>{const trimmed=bytes.length>OUTPUT_WINDOW*2;const tail=trimmed?bytes.subarray(bytes.length-OUTPUT_WINDOW*2):bytes;onOutput(kind,decoder[kind].decode(tail,{stream:true}),trimmed);});
 // No inherited environment, preopened directories, host filesystem, JS bridge,
 // DOM handles, tokens, sockets, package installer, native bindings or credentials.
 const wasi=new WASI(['python','-I','-S','-B','-u','-c',wrapper],[],[new OpenFile(new File([],{readonly:true})),output('stdout'),output('stderr')],{debug:false});
 for(const name of Object.keys(wasi.wasiImport)){
  if(name.startsWith('sock_'))wasi.wasiImport[name]=()=>52;
  if(name.startsWith('path_')||['fd_allocate','fd_filestat_set_size','fd_filestat_set_times','fd_pwrite'].includes(name))wasi.wasiImport[name]=()=>76;
 }
 const imports=WebAssembly.Module.imports(module);
 if(imports.some(i=>i.module!=='wasi_snapshot_preview1'||i.kind!=='function'||!(i.name in wasi.wasiImport)))throw Error('Unexpected runtime capability');
 const instance=await WebAssembly.instantiate(module,{wasi_snapshot_preview1:wasi.wasiImport});
 const exitCode=wasi.start(instance);
 for(const kind of ['stdout','stderr']){const tail=decoder[kind].decode();if(tail)onOutput(kind,tail);}
 return {exitCode,memoryBytes:instance.exports.memory.buffer.byteLength};
}
