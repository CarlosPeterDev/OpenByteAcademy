import {WASI, File, OpenFile, ConsoleStdout} from '@bjorn3/browser_wasi_shim';
export const MAX_OUTPUT=32768;
export function validateRun(code,stdin){
 if(typeof code!=='string'||code.length>16000||typeof stdin!=='string'||stdin.length>4000)throw Error('Input limit exceeded.');
}
export async function executePython(module,code,stdin,onOutput=()=>{}){
 validateRun(code,stdin);
 const b64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
 // ASCII-only CLI arguments avoid ABI string-length ambiguity; user code is data.
 const wrapper=`import sys,io,base64\nsys.stdin=io.StringIO(base64.b64decode('${b64(stdin)}').decode('utf-8'))\nexec(compile(base64.b64decode('${b64(code)}').decode('utf-8'),'main.py','exec'))`;
 let used=0;const decoder={stdout:new TextDecoder(),stderr:new TextDecoder()};
 const output=kind=>new ConsoleStdout(bytes=>{if(used+bytes.length>MAX_OUTPUT)throw Error('Output limit reached (32 KiB).');used+=bytes.length;onOutput(kind,decoder[kind].decode(bytes,{stream:true}));});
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
