import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Worker} from 'node:worker_threads';
import {executePython,validateRun,OUTPUT_WINDOW} from './core.mjs';
import {OutputBuffer} from './output-buffer.mjs';
import {capMemory} from './memory-cap.mjs';
const manifest=JSON.parse(await readFile('runtime-dist/public/runtime-manifest.json','utf8'));
const bytes=await readFile('runtime-dist/public/'+manifest.file);
const module=await WebAssembly.compile(bytes);
function run(code,stdin=''){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./node-worker.mjs',import.meta.url),{workerData:{module,code,stdin}});
  const timer=setTimeout(()=>{worker.terminate();reject(Error('Unexpected test timeout'));},4000);
  worker.once('message',value=>{clearTimeout(timer);worker.terminate();resolve(value);});worker.once('error',e=>{clearTimeout(timer);reject(e);});
 });
}
test('real CPython computes loops/functions/math and reads Unicode stdin',async()=>{
 const r=await run('import math\ndef square(x): return x*x\nprint(sum(square(i) for i in range(10)))\nprint(math.sqrt(81))\nprint(input())','أهلاً OpenByte\n');
 assert.equal(r.exitCode,0);assert.equal(r.output,'285\n9.0\nأهلاً OpenByte\n');
});
test('Python syntax/runtime errors are actual stderr and nonzero exit',async()=>{
 const a=await run('if True print(1)');assert.notEqual(a.exitCode,0);assert.match(a.output,/SyntaxError/);
 const b=await run('print(1/0)');assert.notEqual(b.exitCode,0);assert.match(b.output,/ZeroDivisionError/);
});
test('learner Python cannot access host files, write host storage, inherit env, import JS, spawn processes or open sockets',async()=>{
 const r=await run(`import os\nprint(dict(os.environ))\nfor path in ['/etc/passwd','/proc/self/environ','/data/data/com.openbyteacademy.student/shared_prefs/secret']:\n try: open(path).read(); print('LEAK')\n except OSError: print('file denied')\ntry: open('/tmp/escape','w').write('x')\nexcept OSError: print('write denied')\ntry: os.ftruncate(0,999999999)\nexcept OSError: print('fd growth denied')\ntry: import js\nexcept ImportError: print('JS denied')\ntry: import socket; socket.socket().connect(('example.com',443))\nexcept OSError: print('socket denied')\ntry: import subprocess; subprocess.run(['sh','-c','echo LEAK'])\nexcept (OSError,ImportError): print('process denied')`);
 assert.equal(r.exitCode,0);assert.equal(r.output,'{}\nfile denied\nfile denied\nfile denied\nwrite denied\nfd growth denied\nJS denied\nsocket denied\nprocess denied\n');
});
test('large output keeps the latest window and lets the program finish',async()=>{
 const r=await run('import sys\nsys.stdout.write("x"*1000000)\nprint("LATEST")');assert.equal(r.exitCode,0);assert.ok(r.output.length<=OUTPUT_WINDOW);assert.ok(r.output.endsWith('LATEST\n'));assert.equal(r.truncated,true);
});
test('256 MiB WASM maximum is enforced and Python allocation exhaustion returns MemoryError',async()=>{
 const r=await run('try:\n x=bytearray(300*1024*1024)\nexcept MemoryError:\n print("bounded")');
 assert.equal(r.output,'bounded\n');assert.equal(r.exitCode,0);assert.ok(r.memoryBytes<=256*1024*1024);
 assert.deepEqual(capMemory(bytes,4096),bytes);
});
test('fresh instances do not retain globals or previous stdin',async()=>{
 assert.equal((await run('secret="synthetic"\nprint("first")')).exitCode,0);
 const r=await run('print("secret" in globals())\ntry: print(input())\nexcept EOFError: print("empty")');assert.equal(r.output,'False\nempty\n');
});
test('worker termination really stops an infinite loop while main thread remains responsive',async()=>{
 const worker=new Worker(new URL('./node-worker.mjs',import.meta.url),{workerData:{module,code:'while True: pass'}});
 let result=false;worker.on('message',()=>result=true);
 await new Promise(resolve=>setTimeout(resolve,120));
 await worker.terminate();assert.equal(result,false);
 assert.equal((await run('print(6*7)')).output,'42\n');
});
test('long source/stdin work and invalid types/non-WASI host capabilities fail closed',async()=>{
 const source='#'+'x'.repeat(200000)+'\nprint(len(input()))';const stdin='x'.repeat(200000)+'\n';
 validateRun(source,stdin);const r=await run(source,stdin);assert.equal(r.output,'200000\n');assert.equal(r.exitCode,0);
 assert.throws(()=>validateRun(null,''));assert.throws(()=>validateRun('',{}));
 const fake=new WebAssembly.Module(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,2,7,1,1,120,1,121,0,0]));
 await assert.rejects(()=>executePython(fake,'print(1)',''));
});

test('real streaming worker runs beyond five seconds with bounded messages and can be stopped',async()=>{
 const worker=new Worker(new URL('./node-stream-worker.mjs',import.meta.url));
 let count=0,done=false,largest=0;const collected=new OutputBuffer();
 worker.on('message',value=>{if(value.type==='output'){count++;largest=Math.max(largest,value.text.length);collected.append(value.text,value.truncated);}if(value.type==='done'||value.type==='error')done=true;});
 worker.postMessage({module,code:'x = 0\nwhile True:\n print(x)\n x += 1',stdin:''});
 try{
  await new Promise(resolve=>setTimeout(resolve,5400));
  assert.equal(done,false);assert.ok(count>0&&count<60,{count});assert.ok(largest<=OUTPUT_WINDOW);assert.equal(collected.truncated,true);
 }finally{await worker.terminate();}
 assert.equal((await run('print(42)')).output,'42\n');
});
