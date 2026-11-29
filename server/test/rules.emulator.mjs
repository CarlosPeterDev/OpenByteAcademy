import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc,getDoc,setDoc,deleteDoc,Timestamp,collection,getDocs,query,limit } from 'firebase/firestore';
const env=await initializeTestEnvironment({projectId:'demo-openbyteacademy',firestore:{rules:await readFile('firestore.rules','utf8')}});
const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}};
await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();for(const [path,data]of Object.entries({'config/owner':{uid:'owner',enabled:true,epoch:1},'catalog/c1':{publishedVersion:'v1'},'courses/c1/versions/v1':{title:'Published'},'courses/c1/versions/v2':{title:'Draft'},'courses/c1/versions/v1/lessons/l1':{title:'Visible'},'courses/c1/versions/v2/lessons/l1':{title:'Secret'},'examKeys/c1~v1':{correct:'A'},'users/u1/progress/c1':{xp:10}}))await setDoc(doc(db,path),data);});
const guest=env.unauthenticatedContext().firestore();const u1=env.authenticatedContext('u1',claims).firestore();const u2=env.authenticatedContext('u2',claims).firestore();
const owner=env.authenticatedContext('owner',{...claims,admin:true,adminEpoch:1}).firestore();
const forged=env.authenticatedContext('u2',{...claims,admin:true,adminEpoch:1}).firestore();
test('guest reads published content, denies direct draft access',async()=>{await assertSucceeds(getDoc(doc(guest,'courses/c1/versions/v1/lessons/l1')));await assertFails(getDoc(doc(guest,'courses/c1/versions/v2/lessons/l1')));});
test('unbounded catalog denied, bounded catalog allowed',async()=>{await assertFails(getDocs(collection(guest,'catalog')));await assertSucceeds(getDocs(query(collection(guest,'catalog'),limit(20))));});
test('cross-user reads, arbitrary XP, guest activity and answer keys denied',async()=>{await assertSucceeds(getDoc(doc(u1,'users/u1/progress/c1')));await assertFails(getDoc(doc(u2,'users/u1/progress/c1')));await assertFails(setDoc(doc(u1,'users/u1/progress/c1'),{xp:999}));await assertFails(setDoc(doc(guest,'users/g/progress/c1'),{xp:1}));await assertFails(getDoc(doc(owner,'examKeys/c1~v1')));});
test('claim alone cannot escalate; bound owner can preview',async()=>{await assertFails(getDoc(doc(forged,'courses/c1/versions/v2')));await assertSucceeds(getDoc(doc(owner,'courses/c1/versions/v2')));await assertFails(setDoc(doc(owner,'catalog/c1'),{publishedVersion:'v2'}));});
test('tester grant is version-scoped and immediate revocation is enforced',async()=>{
 const ref='testerGrants/u2/versions/c1~v2';
 await env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),ref),{expiresAt:Timestamp.fromMillis(Date.now()+60000)}));
 await assertSucceeds(getDoc(doc(u2,'courses/c1/versions/v2/lessons/l1')));
 await assertFails(getDoc(doc(u2,'examKeys/c1~v1')));
 await env.withSecurityRulesDisabled(c=>deleteDoc(doc(c.firestore(),ref)));
 await assertFails(getDoc(doc(u2,'courses/c1/versions/v2/lessons/l1')));
});
test('tester composite IDs cannot collide across underscored course/version IDs',async()=>{
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore();for(const [p,d]of Object.entries({'catalog/scope_a':{publishedVersion:'public'},'catalog/scope':{publishedVersion:'public'},'courses/scope_a/versions/v1':{title:'Allowed'},'courses/scope/versions/a_v1':{title:'Private'},'testerGrants/u2/versions/scope_a~v1':{expiresAt:Timestamp.fromMillis(Date.now()+60000)}}))await setDoc(doc(db,p),d);
 });
 await assertSucceeds(getDoc(doc(u2,'courses/scope_a/versions/v1')));await assertFails(getDoc(doc(u2,'courses/scope/versions/a_v1')));
});
test('raw push tokens stay server-only even for owner and device user',async()=>{
 await env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),'users/u1/devices/synthetic'),{token:'synthetic-only'}));
 await assertFails(getDoc(doc(u1,'users/u1/devices/synthetic')));await assertFails(getDoc(doc(owner,'users/u1/devices/synthetic')));
});
test('owner revocation denies existing token immediately',async()=>{await env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),'config/owner'),{uid:'owner',enabled:false,epoch:2}));await assertFails(getDoc(doc(owner,'courses/c1/versions/v2')));});
test.after(async()=>env.cleanup());
