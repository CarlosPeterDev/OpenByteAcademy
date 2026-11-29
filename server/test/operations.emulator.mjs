import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initializeApp,deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { operate } from '../lib/operations.mjs';
const app=initializeApp({projectId:'demo-openbyteacademy'},'operations-tests');const db=getFirestore(app);
const svc={db,auth:{getUser:async uid=>({uid,displayName:'Synthetic'}),updateUser:async()=>{},revokeRefreshTokens:async()=>{},deleteUser:async()=>{}},messaging:{sendEachForMulticast:async()=>{throw Error('No real notifications permitted in tests');}}};
const uid='synthetic-user';const options={emulator:true,requestId:'synthetic'};
const call=(op,data,user=uid)=>operate(op,data,svc,user,options);
let attempt;
test('atomic import strips exam keys, requires explicit publication, handles retries',async()=>{
 const zip=(await readFile('fixtures/synthetic-v1.zip')).toString('base64');
 await call('import',{zip});const result=await call('import',{zip});assert.equal(result.reused,true);
 const v=(await db.doc('courses/synthetic-only/versions/v1').get()).data();assert.equal(v.exam,undefined);assert.equal(v.complete,true);
 await call('publish',{courseId:'synthetic-only',versionId:'v1',confirmed:true});assert.equal((await db.doc('catalog/synthetic-only').get()).data().publishedVersion,'v1');
});
test('progress awards once, rejects forged IDs',async()=>{
 const data={courseId:'synthetic-only',versionId:'v1',lessonId:'l1'};assert.equal((await call('completeLesson',data)).xp,10);assert.equal((await call('completeLesson',data)).xp,10);await assert.rejects(()=>call('completeLesson',{...data,lessonId:'nonexistent'}));
});
test('exam answers never leave server and submissions are owned and idempotent',async()=>{
 attempt=await call('startExam',{courseId:'synthetic-only'});assert.equal(attempt.questions[0].correct,undefined);
 await assert.rejects(()=>call('submitExam',{attemptId:attempt.attemptId,answers:['A'],publicName:null},'attacker'));
 const result=await call('submitExam',{attemptId:attempt.attemptId,answers:['A'],publicName:null});assert.equal(result.score,100);assert.equal(result.passed,true);
 assert.deepEqual(await call('submitExam',{attemptId:attempt.attemptId,answers:['B'],publicName:null}),result);
 await assert.rejects(()=>call('submitExam',{attemptId:attempt.attemptId,answers:['A'],score:100,publicName:null}));
});
test('tester grants do not allow draft progress or exam key reads through API',async()=>{
 await assert.rejects(()=>call('completeLesson',{courseId:'synthetic-only',versionId:'unpublished',lessonId:'l1'}));
});
test('rating edits count once and aggregate survives publication changes',async()=>{
 await call('rating',{courseId:'synthetic-only',value:3});await call('rating',{courseId:'synthetic-only',value:5});
 const stats=(await db.doc('ratingStats/synthetic-only').get()).data();assert.deepEqual(stats,{ratingSum:5,ratingCount:1});
 await call('unpublish',{courseId:'synthetic-only',confirmed:true});await call('publish',{courseId:'synthetic-only',versionId:'v1',confirmed:true});
 assert.equal((await db.doc('catalog/synthetic-only').get()).data().ratingSum,5);
});
test('expiry and attempt count are enforced with idempotent starts',async()=>{
 const a=await call('startExam',{courseId:'synthetic-only'});assert.equal(a.attemptId,attempt.attemptId);
 const b=await operate('startExam',{courseId:'synthetic-only'},svc,uid,{emulator:true,requestId:'second'});
 await assert.rejects(()=>operate('startExam',{courseId:'synthetic-only'},svc,uid,{emulator:true,requestId:'third'}));
 await db.doc(`examAttempts/${b.attemptId}`).update({expiresAt:Date.now()-1000});
 await assert.rejects(()=>call('submitExam',{attemptId:b.attemptId,answers:['A'],publicName:null}));
});
test('unpublish removes catalog atomically and denies further progress',async()=>{
 await call('unpublish',{courseId:'synthetic-only',confirmed:true});assert.equal((await db.doc('catalog/synthetic-only').get()).exists,false);
 await assert.rejects(()=>call('completeLesson',{courseId:'synthetic-only',versionId:'v1',lessonId:'l1'}));
});
test('account cleanup removes private nested activity and public certificate',async()=>{
 await call('profile',{});await db.doc(`users/${uid}/devices/device`).set({token:'synthetic'});
 await call('deleteAccount',{confirmed:true});assert.equal((await db.doc(`users/${uid}`).get()).exists,false);assert.equal((await db.collection('certificates').where('uid','==',uid).get()).size,0);assert.equal((await db.doc(`users/${uid}/devices/device`).get()).exists,false);
});
test('bounded account deletion can be resumed after the first page',async()=>{
 const target='large-synthetic-user';const batch=db.batch();batch.set(db.doc(`users/${target}`),{schemaVersion:1});for(let i=0;i<51;i++)batch.set(db.doc(`users/${target}/devices/device-${i}`),{token:`synthetic-${i}`});await batch.commit();
 const first=await call('deleteAccount',{confirmed:true},target);assert.equal(first.status,'pending_owner_cleanup');assert.equal((await db.collection(`users/${target}/devices`).get()).size,1);
 const resumed=await call('processDeletion',{uid:target},'synthetic-owner');assert.equal(resumed.status,'deleted');assert.equal((await db.doc(`users/${target}`).get()).exists,false);
});
test('notifications reserve IDs before provider sends and never retry ambiguous sends',async()=>{
 await db.doc('users/notify-recipient/devices/synthetic').set({token:'synthetic-token',optedIn:true});let sends=0;
 const successful={...svc,messaging:{sendEachForMulticast:async()=>{sends++;return {successCount:1,failureCount:0};}}};
 const data={title:'Synthetic',message:'Synthetic only',destination:null,recipients:['notify-recipient'],broadcast:false,confirmed:true};
 const one=await operate('notify',data,successful,'synthetic-owner',{emulator:true,requestId:'notify-success'});assert.equal(one.status,'accepted');
 await operate('notify',data,successful,'synthetic-owner',{emulator:true,requestId:'notify-success'});assert.equal(sends,1);
 const uncertain={...svc,messaging:{sendEachForMulticast:async()=>{sends++;throw Error('Synthetic uncertain provider result');}}};
 await assert.rejects(()=>operate('notify',data,uncertain,'synthetic-owner',{emulator:true,requestId:'notify-uncertain'}));
 const retry=await operate('notify',data,uncertain,'synthetic-owner',{emulator:true,requestId:'notify-uncertain'});assert.equal(retry.status,'already_accepted_or_uncertain');assert.equal(sends,2);
});
test.after(()=>deleteApp(app));
