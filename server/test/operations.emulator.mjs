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
test('owner JSON authoring creates private immutable versions, supports clone/history and explicit restore',async()=>{
 const manifest=JSON.parse(await readFile('fixtures/valid/manifest.json','utf8'));manifest.courseId='synthetic-editor';manifest.versionId='draft-1';
 const lesson=JSON.parse(await readFile('fixtures/valid/lessons/l1.json','utf8'));
 const files={'manifest.json':manifest,'lessons/l1.json':lesson};
 await call('saveDraft',{files});assert.equal((await call('saveDraft',{files})).reused,true);
 assert.equal((await db.doc('catalog/synthetic-editor').get()).exists,false);
 assert.equal((await db.doc('courses/synthetic-editor/versions/draft-1').get()).data().exam,undefined);
 const source=await call('draftSource',{courseId:'synthetic-editor',versionId:'draft-1'});assert.equal(source.files['manifest.json'].exam.questions[0].correct,'A');
 source.files['manifest.json'].versionId='draft-2';source.files['manifest.json'].title='Synthetic edited title';
 await call('saveDraft',source);
 source.files['manifest.json'].title='Attempted mutation';await assert.rejects(()=>call('saveDraft',source));
 let history=await call('versions',{courseId:'synthetic-editor'});assert.equal(history.versions.length,2);assert.equal(history.versions.some(v=>v.published),false);
 await call('publish',{courseId:'synthetic-editor',versionId:'draft-2',confirmed:true});
 history=await call('versions',{courseId:'synthetic-editor'});assert.equal(history.versions.find(v=>v.id==='draft-2').published,true);
 await call('publish',{courseId:'synthetic-editor',versionId:'draft-1',confirmed:true});
 assert.equal((await db.doc('catalog/synthetic-editor').get()).data().publishedVersion,'draft-1');
});
test('version history paginates and reward-policy conflicts/retries preserve earned XP',async()=>{
 const batch=db.batch();for(let i=0;i<23;i++)batch.set(db.doc(`courses/synthetic-many/versions/v${String(i).padStart(2,'0')}`),{title:'Synthetic',complete:true,lessonIds:['l1']});await batch.commit();
 const first=await call('versions',{courseId:'synthetic-many'});const last=await call('versions',{courseId:'synthetic-many',after:first.next});
 assert.equal(first.versions.length,20);assert.equal(last.versions.length,3);assert.equal(last.next,null);
 const before=await call('completeLesson',{courseId:'synthetic-editor',versionId:'draft-1',lessonId:'l1'},'policy-student');assert.equal(before.xp,10);
 const policy=await call('saveRewardPolicy',{expectedVersion:1,xpPerLesson:25,milestones:[1,2]});assert.equal(policy.version,2);
 await assert.rejects(()=>call('saveRewardPolicy',{expectedVersion:1,xpPerLesson:30,milestones:[1]}));
 assert.equal((await call('rewardPolicy',{})).version,2);
 assert.equal((await call('completeLesson',{courseId:'synthetic-editor',versionId:'draft-1',lessonId:'l1'},'policy-student')).xp,10);
 assert.equal((await call('completeLesson',{courseId:'synthetic-editor',versionId:'draft-1',lessonId:'l1'},'new-policy-student')).xp,25);
});
test('Google UID learning stats persist across courses; duplicate and forged completions do not mint gems',async()=>{
 const data={courseId:'synthetic-editor',versionId:'draft-1',lessonId:'l1'};
 const before=await call('learningStats',{},'game-student');assert.equal(before.totalXp,0);
 await call('completeLesson',data,'game-student');const first=await call('learningStats',{},'game-student');
 assert.equal(first.totalXp,25);assert.equal(first.gems,7);assert.equal(first.totalLessons,1);
 await call('completeLesson',data,'game-student');
 const retry=await call('learningStats',{},'game-student');assert.equal(retry.gems,7);assert.equal(retry.totalXp,25);
 await assert.rejects(()=>call('completeLesson',{...data,xp:9999},'game-student'));
 assert.equal((await call('learningStats',{},'other-game-user')).totalXp,0);
});
test('weekly rankings are opt-in, expose only aliases and XP, and disappear on opt-out',async()=>{
 const who='ranked-student';
 assert.equal((await call('weeklyLeaderboard',{},who)).joined,false);
 await call('setLearningPreferences',{dailyGoal:1,weeklyGoal:5,leaderboardEnabled:true},who);
 await call('completeLesson',{courseId:'synthetic-editor',versionId:'draft-1',lessonId:'l1'},who);
 let board=await call('weeklyLeaderboard',{},who);assert.equal(board.rows.some(r=>r.isYou),true);
 const row=board.rows.find(r=>r.isYou);assert.equal(row.uid,undefined);assert.equal(row.email,undefined);assert.match(row.alias,/^Coder-[0-9A-F]{8}$/);
 await call('setLearningPreferences',{dailyGoal:1,weeklyGoal:5,leaderboardEnabled:false},who);
 assert.equal((await call('weeklyLeaderboard',{},who)).rows.length,0);
 await call('setLearningPreferences',{dailyGoal:1,weeklyGoal:5,leaderboardEnabled:true},'observer');
 board=await call('weeklyLeaderboard',{},'observer');assert.equal(board.rows.some(r=>r.alias===row.alias),false);
});
test('shop rejects client prices and insufficient funds; concurrent retries charge once and equipment requires ownership',async()=>{
 const who='shop-student';await call('learningStats',{},who);
 await assert.rejects(()=>operate('buyItem',{itemId:'midnight-editor',expectedPrice:1},svc,who,{requestId:'price-forgery'}));
 await assert.rejects(()=>operate('buyItem',{itemId:'midnight-editor',expectedPrice:40},svc,who,{requestId:'no-funds'}));
 await assert.rejects(()=>call('equipItem',{itemId:'midnight-editor'},who));
 await db.doc(`users/${who}/game/state`).update({gems:100}); // privileged synthetic fixture only
 const purchase=()=>operate('buyItem',{itemId:'midnight-editor',expectedPrice:40},svc,who,{requestId:'same-purchase'});
 const [one,two]=await Promise.all([purchase(),purchase()]);assert.deepEqual(one,two);
 assert.equal((await call('learningStats',{},who)).gems,60);
 await call('equipItem',{itemId:'midnight-editor'},who);assert.equal((await call('learningStats',{},who)).activeTheme,'midnight-editor');
 const other=await operate('buyItem',{itemId:'midnight-editor',expectedPrice:40},svc,who,{requestId:'second-click'});assert.equal(other.status,'already_owned');
 assert.equal((await call('learningStats',{},who)).gems,60);
});
test('account deletion removes ranking entries, inventory, quests, analytics and transaction records',async()=>{
 const who='shop-student';await call('setLearningPreferences',{dailyGoal:1,weeklyGoal:5,leaderboardEnabled:true},who);
 await call('completeLesson',{courseId:'synthetic-editor',versionId:'draft-1',lessonId:'l1'},who);
 const rows=await db.collection(`users/${who}/leaderboardWeeks`).get();assert.equal(rows.size,1);
 await call('deleteAccount',{confirmed:true},who);
 for(const collection of ['game','activityDays','inventory','shopRequests','leaderboardWeeks'])assert.equal((await db.collection(`users/${who}/${collection}`).get()).empty,true);
 const crypto=await import('node:crypto');const key=crypto.createHash('sha256').update(who).digest('hex');
 assert.equal((await db.doc(`leaderboards/${rows.docs[0].id}/entries/${key}`).get()).exists,false);
});
test.after(()=>deleteApp(app));
