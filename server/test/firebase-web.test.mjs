import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { publicWebConfig, writeWebRuntimeConfig } from '../../scripts/write-web-runtime-config.mjs';
import { prepareFirebaseWeb } from '../../scripts/prepare-firebase-web.mjs';

const input=()=>({FIREBASE_CONFIGURED:false,FIREBASE_API_KEY:'AIza'+'a'.repeat(35),FIREBASE_APP_ID:'1:123:web:student',FIREBASE_PROJECT_ID:'demo-openbyteacademy',FIREBASE_MESSAGING_SENDER_ID:'123',FIREBASE_AUTH_DOMAIN:'demo-openbyteacademy.firebaseapp.com',APP_CHECK_SITE_KEY:'synthetic_public_site_key',GOOGLE_WEB_CLIENT_ID:'',API_ORIGIN:'https://student.test',FCM_VAPID_KEY:'B'+'a'.repeat(86)});
test('runtime configuration rejects secret fields, wrong origin and mismatched SDK identity',()=>{
 const base=input();assert.equal(publicWebConfig(base,'student',base.API_ORIGIN).PRODUCT,'student');
 for(const patch of [{private_key:'synthetic-private'},{ADMIN_EMAIL:'synthetic@example.invalid'},{API_ORIGIN:'https://other.test'},{FIREBASE_APP_ID:'1:456:web:student'},{FIREBASE_AUTH_DOMAIN:'other.test'},{APP_CHECK_SITE_KEY:''}])assert.throws(()=>publicWebConfig({...base,...patch},'student',base.API_ORIGIN));
 assert.throws(()=>publicWebConfig(base,'../admin',base.API_ORIGIN));
});
test('public writer never copies server environment or credentials and validates before writing',async()=>{
 const root=await mkdtemp(join(tmpdir(),'oba-public-'));
 try{
  const env={FIREBASE_PUBLIC_WEB_CONFIG:JSON.stringify(input()),APP_PRODUCT:'student',ALLOWED_ORIGINS:input().API_ORIGIN,FIREBASE_SERVICE_ACCOUNT_JSON:'synthetic-server-private'};
  await assert.rejects(writeWebRuntimeConfig({...env,FIREBASE_PUBLIC_WEB_CONFIG:JSON.stringify({...input(),private_key:'synthetic-private'})},root));
  assert.deepEqual(await readdir(root),[]);
  await writeWebRuntimeConfig(env,root);
  const data=await readFile(join(root,'public/firebase-client-config.json'),'utf8');
  assert.equal(JSON.parse(data).PRODUCT,'student');assert.ok(!data.includes('synthetic-server-private'));assert.ok(!data.includes('FIREBASE_CONFIGURED'));
  const worker=await readFile(join(root,'public/firebase-messaging-sw.js'),'utf8');assert.ok(worker.includes('firebase.messaging()'));assert.ok(!worker.includes('synthetic-server-private'));
 }finally{await rm(root,{recursive:true,force:true});}
});
test('Firebase web artifacts need the runtime loader and contain only public assets',async()=>{
 const root=await mkdtemp(join(tmpdir(),'oba-firebase-build-'));
 try{
  execFileSync('git',['init',root],{stdio:'ignore'});execFileSync('git',['-C',root,'-c','user.name=Test','-c','user.email=test@example.invalid','commit','--allow-empty','-m','Synthetic'],{stdio:'ignore'});
  await mkdir(join(root,'build/web'),{recursive:true});await writeFile(join(root,'build/web/main.dart.js'),'setup-disabled-preview');
  await assert.rejects(prepareFirebaseWeb('student',root));
  await writeFile(join(root,'build/web/main.dart.js'),'firebase-client-config.json');
  const dir=await prepareFirebaseWeb('student',root);const meta=JSON.parse(await readFile(join(dir,'public/firebase-client-build.json')));
  assert.equal(meta.firebaseConfigured,true);assert.equal(meta.backendEnabled,false);assert.equal(meta.product,'student');
  assert.deepEqual(await readdir(dir),['public']);
 }finally{await rm(root,{recursive:true,force:true});}
});
