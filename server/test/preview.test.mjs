import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { preparePreview } from '../../scripts/prepare-preview.mjs';
import previewApi from '../../deployment/preview/api/[...path].mjs';

test('preview packaging refuses production builds and never copies backend source', async()=>{
 const root=await mkdtemp(join(tmpdir(),'oba-preview-'));
 try{
  execFileSync('git',['init',root],{stdio:'ignore'});
  execFileSync('git',['-C',root,'-c','user.name=Test','-c','user.email=test@example.invalid','commit','--allow-empty','-m','Synthetic'],{stdio:'ignore'});
  await mkdir(join(root,'build/web'),{recursive:true});
  await writeFile(join(root,'build/web/main.dart.js'),'production build');
  await assert.rejects(()=>preparePreview('student',root),/without the setup-preview/);
  await assert.rejects(()=>preparePreview('../admin',root),/Unknown product/);
  await writeFile(join(root,'build/web/main.dart.js'),'Setup preview: explore the interface and editor.');
  await writeFile(join(root,'private-server.mjs'),'must not ship');
  const output=await preparePreview('student',root);
  const metadata=JSON.parse(await readFile(join(output,'public/setup-preview.json'),'utf8'));
  assert.equal(metadata.firebaseConfigured,false);assert.equal(metadata.backendEnabled,false);
  assert.match(metadata.sourceCommit,/^[a-f0-9]{40}$/);
  await assert.rejects(()=>readFile(join(output,'public/private-server.mjs')));
 }finally{await rm(root,{recursive:true,force:true});}
});
test('preview API cannot activate even with production environment flags',()=>{
 const headers={};let status,body;
 const response={setHeader:(k,v)=>headers[k]=v,status:code=>{status=code;return response;},json:value=>body=value};
 const previous=process.env.PLATFORM_ENABLED;process.env.PLATFORM_ENABLED='true';
 try{previewApi({method:'POST',body:{op:'buyItem'}},response);assert.equal(status,503);assert.equal(body.error,'SETUP_PENDING');assert.equal(headers['Cache-Control'],'no-store');}
 finally{if(previous===undefined)delete process.env.PLATFORM_ENABLED;else process.env.PLATFORM_ENABLED=previous;}
});
