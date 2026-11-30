import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { requireOwner, requireStudent, checkOrigin, grade, safeDestination } from '../lib/security.mjs';
import { validateBlock } from '../lib/content.mjs';
import { readPackage,validatePackage } from '../lib/package.mjs';
import { createHandler } from '../../api/platform.mjs';
const google={uid:'owner',email_verified:true,firebase:{sign_in_provider:'google.com'},admin:true,adminEpoch:2};
test('owner requires Google, verification, UID, claim and active epoch',()=>{
 const binding={uid:'owner',enabled:true,epoch:2};requireOwner(google,binding);
 for(const t of [{...google,uid:'attacker'},{...google,admin:false},{...google,email_verified:false},{...google,adminEpoch:1},{...google,firebase:{sign_in_provider:'password'}}])assert.throws(()=>requireOwner(t,binding));
 assert.throws(()=>requireOwner(google,{...binding,enabled:false}));assert.throws(()=>requireStudent(null));
});
test('origin and notification destinations are strict',()=>{assert.throws(()=>checkOrigin('https://evil.test',['https://academy.test']));for(const d of ['https://evil.test','//evil.test','/courses/../admin','/admin'])assert.throws(()=>safeDestination(d));assert.equal(safeDestination('/courses/a'),'/courses/a');});
test('grading derives score and rejects forged or malformed answers',()=>{assert.equal(grade([{correct:'A'},{correct:'B'}],['A','C']),50);assert.throws(()=>grade([{correct:'A'}],[]));assert.equal(grade([{correct:'A'}],[{score:100}]),0);});
test('unsafe blocks, HTML, bad dimensions, missing labels rejected',()=>{
 for(const b of [{id:'a',type:'html',text:'safe'},{id:'a',type:'markdown',text:'<img src=x>'},{id:'a',type:'markdown',text:'[x](javascript:alert(1))'},{id:'a',type:'geometry',label:'x',data:{points:[{x:Infinity,y:0,label:'a'}],closed:true}},{id:'a',type:'flowchart',data:{}}])assert.throws(()=>validateBlock(b));
});
test('valid bounded synthetic ZIP validates without execution',async()=>{const p=await readPackage(await readFile('fixtures/synthetic-v1.zip'));assert.equal(p.lessons[0].blocks.length,13);assert.equal(p.checksum.length,64);});
for(const name of ['traversal','html','duplicate'])test(`reject ${name} ZIP`,async()=>assert.rejects(()=>readFile(`fixtures/invalid-${name}.zip`).then(readPackage)));
test('setup disabled before touching any service',async()=>{let called=false;const h=createHandler(()=>{called=true;throw Error();},{});const res={setHeader(){},status(s){this.code=s;return this;},json(b){this.body=b;}};await h({method:'POST',headers:{}},res);assert.equal(res.code,503);assert.equal(called,false);});
test('unauthenticated notifications fail before database access',async()=>{const h=createHandler(()=>({}),{PLATFORM_ENABLED:'true',ALLOWED_ORIGINS:'https://academy.test'});const res={setHeader(){},status(s){this.code=s;return this;},json(b){this.body=b;}};await h({method:'POST',headers:{'content-type':'application/json'},body:{operation:'notify',data:{},requestId:'test'}},res);assert.equal(res.code,401);});
test('missing App Check and unbound owner cannot invoke notification endpoint',async()=>{
 const run=async({token=google,appCheckRequired='true',binding={enabled:true,uid:'different',epoch:2},appValid=true}={})=>{
  const h=createHandler(()=>({auth:{verifyIdToken:async()=>token},appCheck:{verifyToken:async()=>{if(!appValid)throw Error();return {appId:'test-app'};}},db:{doc:()=>({get:async()=>({data:()=>binding})})}}),{PLATFORM_ENABLED:'true',APP_CHECK_REQUIRED:appCheckRequired,FIREBASE_ALLOWED_APP_IDS:'test-app'});
  const res={setHeader(){},status(s){this.code=s;return this;},json(b){this.body=b;}};
  await h({method:'POST',headers:{'content-type':'application/json',authorization:'Bearer synthetic','x-firebase-appcheck':'synthetic'},body:{operation:'notify',requestId:'synthetic',data:{}}},res);return res.code;
 };
 assert.equal(await run(),403);assert.equal(await run({appValid:false}),403);assert.equal(await run({appCheckRequired:'false'}),503);
});
test('Markdown external images and oversized math are rejected',()=>{
 assert.throws(()=>validateBlock({id:'x',type:'markdown',text:'![tracking](https://example.test/track)'}));assert.throws(()=>validateBlock({id:'x',type:'math',text:'a'.repeat(2001)}));
});

test('duplicate project IDs and malformed source URLs fail package validation',async()=>{
 const manifest=JSON.parse(await readFile('fixtures/valid/manifest.json','utf8'));const lesson=JSON.parse(await readFile('fixtures/valid/lessons/l1.json','utf8'));
 const files=new Map([['manifest.json',manifest],['lessons/l1.json',lesson]]);
 manifest.projects.push({...manifest.projects[0]});assert.throws(()=>validatePackage(files));manifest.projects.pop();
 manifest.sources=[{url:'https://',license:'Synthetic',notes:'Synthetic only'}];assert.throws(()=>validatePackage(files));
});
