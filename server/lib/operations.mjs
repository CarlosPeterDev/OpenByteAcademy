import { cleanAccount } from './deletion.mjs';
import { exportCertificate } from './certificate.mjs';
import { randomBytes, createHash } from 'node:crypto';
import { FieldValue, Timestamp, FieldPath } from 'firebase-admin/firestore';
import { fail, exact, text, id, grade, safeDestination } from './security.mjs';
import { readPackage, readDraftFiles } from './package.mjs';
import { DEFAULT_REWARDS, validateRewards, lessonReward } from './rewards.mjs';
import { GAME_OPERATIONS, gameOperation, awardCompletion } from './gamification.mjs';
const stamp=()=>FieldValue.serverTimestamp();
const opaque=()=>randomBytes(24).toString('base64url');
const hash=s=>createHash('sha256').update(s).digest('hex');
const adminOps=new Set(['import','validateDraft','saveDraft','draftSource','versions','rewardPolicy','saveRewardPolicy','publish','unpublish','archive','grant','revokeTester','lookup','adminSummary','feedbackStatus','notify','revokeCertificate','processDeletion']);
async function persistDraft(p, db, uid, emulator) {
  const {manifest:m,lessons}=p;
  if(m.synthetic&&!emulator)fail(400,'SYNTHETIC_PRODUCTION_DENIED');
  const vr=db.doc(`courses/${m.courseId}/versions/${m.versionId}`);const old=await vr.get();
  if(old.exists){if(old.data().checksum!==p.checksum)fail(409,'VERSION_IMMUTABLE');return {courseId:m.courseId,versionId:m.versionId,checksum:p.checksum,reused:true};}
  const batch=db.batch();const {exam,...publicManifest}=m;
  batch.set(db.doc(`courses/${m.courseId}`),{title:m.title,archived:false,updatedAt:stamp()},{merge:true});
  batch.create(vr,{...publicManifest,checksum:p.checksum,complete:true,lessonIds:lessons.map(l=>l.id),createdAt:stamp()});
  batch.create(db.doc(`examKeys/${m.courseId}~${m.versionId}`),{...exam});batch.create(db.doc(`importReports/${m.courseId}~${m.versionId}`),{courseId:m.courseId,versionId:m.versionId,checksum:p.checksum,lessonCount:lessons.length,status:'imported',at:stamp()});
  for(const lesson of lessons)batch.create(vr.collection('lessons').doc(lesson.id),lesson);
  batch.create(db.collection('audit').doc(),{uid,action:'import',courseId:m.courseId,versionId:m.versionId,at:stamp()});await batch.commit();
  return {courseId:m.courseId,versionId:m.versionId,checksum:p.checksum,lessons:lessons.length};
}
export const isAdminOperation=op=>adminOps.has(op);
export async function rateLimit(db,uid,op){
  const minute=Math.floor(Date.now()/60000);const ref=db.doc(`rateLimits/${hash(`${uid}:${op}:${minute}`)}`);
  await db.runTransaction(async t=>{const d=await t.get(ref);const n=d.data()?.count??0;if(n>=20)fail(429,'RATE_LIMIT');t.set(ref,{count:n+1,expiresAt:Timestamp.fromMillis((minute+2)*60000)});});
}
export async function operate(op,b,{db,auth,messaging},uid,{emulator=false,requestId}={}){
  if(GAME_OPERATIONS.has(op))return gameOperation(op,b,{db},uid,{requestId});
  if(op==='profile'){
    exact(b,[]);const user=await auth.getUser(uid);const ref=db.doc(`users/${uid}`);const old=await ref.get();
    if(!old.exists)await ref.create({createdAt:stamp(),schemaVersion:1});
    return {uid,displayName:user.displayName??'Learner'};
  }
  if(op==='adminSummary'){
    exact(b,[]);const [users,courses,feedback]=await Promise.all([db.collection('users').count().get(),db.collection('courses').limit(20).get(),db.collection('feedback').limit(20).get()]);
    return {registeredUsers:users.data().count,courses:courses.docs.map(d=>({id:d.id,...d.data()})),feedback:feedback.docs.map(d=>({id:d.id,...d.data()}))};
  }
  if(op==='lookup'){
    exact(b,['email']);const email=text(b.email,254);let u;try{u=await auth.getUserByEmail(email);}catch{fail(404,'USER_NOT_FOUND');}
    if(!u.emailVerified||!u.providerData.some(p=>p.providerId==='google.com'))fail(400,'VERIFIED_GOOGLE_REQUIRED');
    return {uid:u.uid,email:u.email,disabled:u.disabled};
  }
  if(op==='rewardPolicy'){
    exact(b,[]);return (await db.doc('config/rewards').get()).data()??DEFAULT_REWARDS;
  }
  if(op==='saveRewardPolicy'){
    const next=validateRewards(b);const ref=db.doc('config/rewards');
    return db.runTransaction(async t=>{
      const old=(await t.get(ref)).data()??DEFAULT_REWARDS;
      if(old.version!==b.expectedVersion)fail(409,'POLICY_VERSION_CONFLICT');
      t.set(ref,next);t.create(db.doc(`rewardPolicies/v${next.version}`),{...next,at:stamp(),uid});
      return next;
    });
  }
  if(op==='versions'){
    exact(b,['courseId','after']);if(!id(b.courseId)||b.after!==undefined&&!id(b.after))fail(400,'INVALID_ID');
    let query=db.collection(`courses/${b.courseId}/versions`).orderBy(FieldPath.documentId()).limit(21);
    if(b.after)query=query.startAfter(b.after);
    const [rows,cat]=await Promise.all([query.get(),db.doc(`catalog/${b.courseId}`).get()]);
    const list=rows.docs.slice(0,20);
    return {versions:list.map(d=>({id:d.id,title:d.data().title,complete:d.data().complete===true,checksum:d.data().checksum,lessonCount:d.data().lessonIds?.length??0,published:cat.data()?.publishedVersion===d.id})),next:rows.size>20?list.at(-1).id:null};
  }
  if(op==='draftSource'){
    exact(b,['courseId','versionId']);if(!id(b.courseId)||!id(b.versionId))fail(400,'INVALID_ID');
    const path=`courses/${b.courseId}/versions/${b.versionId}`;
    const [version,key]=await Promise.all([db.doc(path).get(),db.doc(`examKeys/${b.courseId}~${b.versionId}`).get()]);
    const v=version.data();if(!v?.complete||!key.exists)fail(404,'VERSION_NOT_FOUND');
    const names=['schemaVersion','courseId','versionId','title','summary','scope','language','modules','projects','sources','synthetic'];
    const manifest=Object.fromEntries(names.map(n=>[n,v[n]]));manifest.exam=key.data();
    const docs=await db.getAll(...v.lessonIds.map(l=>db.doc(`${path}/lessons/${l}`)));
    if(docs.some(d=>!d.exists))fail(409,'INCOMPLETE_VERSION');
    const files={'manifest.json':manifest};for(const d of docs){const {id:lessonId,title,blocks}=d.data();files[`lessons/${lessonId}.json`]={id:lessonId,title,blocks};}
    // Reuse the same schema and size checks; answers are returned only by this owner-authorized operation.
    readDraftFiles(files);return {files};
  }
  if(op==='saveDraft'){
    exact(b,['files']);return persistDraft(readDraftFiles(b.files),db,uid,emulator);
  }
  if(op==='validateDraft'){
    exact(b,['files']);const p=readDraftFiles(b.files);
    if(p.manifest.synthetic&&!emulator)fail(400,'SYNTHETIC_PRODUCTION_DENIED');
    return {courseId:p.manifest.courseId,versionId:p.manifest.versionId,lessons:p.lessons.length,checksum:p.checksum};
  }
  if(op==='import'){
    exact(b,['zip']);if(typeof b.zip!=='string'||b.zip.length>1333400||! /^[A-Za-z0-9+/]*={0,2}$/.test(b.zip))fail(400,'ZIP_SIZE');
    return persistDraft(await readPackage(Buffer.from(b.zip,'base64')),db,uid,emulator);
  }
  if(['publish','unpublish','archive'].includes(op)){
    exact(b,['courseId','versionId','confirmed']);if(!id(b.courseId)||b.confirmed!==true)fail(400,'CONFIRM_REQUIRED');
    const cr=db.doc(`catalog/${b.courseId}`);
    await db.runTransaction(async t=>{
      if(op==='publish'){
        if(!id(b.versionId))fail(400,'INVALID_VERSION');const vr=db.doc(`courses/${b.courseId}/versions/${b.versionId}`);const [versionSnapshot,ratingSnapshot]=await Promise.all([t.get(vr),t.get(db.doc(`ratingStats/${b.courseId}`))]);const v=versionSnapshot.data();
        if(!v?.complete||v.synthetic&&!emulator)fail(409,'INCOMPLETE_VERSION');
        const {title,summary,scope,language}=v;t.set(cr,{title,summary,scope,language,ratingSum:ratingSnapshot.data()?.ratingSum??0,ratingCount:ratingSnapshot.data()?.ratingCount??0,publishedVersion:b.versionId,updatedAt:stamp()},{merge:true});t.set(db.doc(`courses/${b.courseId}`),{archived:false},{merge:true});
      }else{t.delete(cr);if(op==='archive')t.set(db.doc(`courses/${b.courseId}`),{archived:true,updatedAt:stamp()},{merge:true});}
      t.create(db.collection('audit').doc(),{uid,action:op,courseId:b.courseId,at:stamp()});
    });return {status:op};
  }
  if(op==='grant'||op==='revokeTester'){
    exact(b,['courseId','versionId','email','days']);if(!id(b.courseId)||!id(b.versionId))fail(400,'INVALID_ID');text(b.email,254);
    const user=await auth.getUserByEmail(b.email);if(!user.emailVerified||!user.providerData.some(p=>p.providerId==='google.com'))fail(400,'VERIFIED_GOOGLE_REQUIRED');
    const vr=await db.doc(`courses/${b.courseId}/versions/${b.versionId}`).get();if(!vr.exists)fail(404,'VERSION_NOT_FOUND');
    const ref=db.doc(`testerGrants/${user.uid}/versions/${b.courseId}~${b.versionId}`);
    if(op==='revokeTester')await ref.delete();else{if(!Number.isInteger(b.days)||b.days<1||b.days>30)fail(400,'INVALID_EXPIRY');await ref.set({expiresAt:Timestamp.fromMillis(Date.now()+b.days*86400000)});}
    return {status:op,uid:user.uid};
  }
  if(op==='bookmark'){
    exact(b,['courseId','enabled']);if(!id(b.courseId)||typeof b.enabled!=='boolean')fail(400,'INVALID_BOOKMARK');
    if(b.enabled&&!(await db.doc(`catalog/${b.courseId}`).get()).exists)fail(404,'COURSE_NOT_FOUND');
    const ref=db.doc(`users/${uid}/bookmarks/${b.courseId}`);if(b.enabled)await ref.set({courseId:b.courseId,at:stamp()});else await ref.delete();return {enabled:b.enabled};
  }
  if(op==='completeLesson'){
    exact(b,['courseId','versionId','lessonId']);if(![b.courseId,b.versionId,b.lessonId].every(id))fail(400,'INVALID_ID');
    const ref=db.doc(`users/${uid}/progress/${b.courseId}`);
    return db.runTransaction(async t=>{
      const [cat,ver,progress,policyDoc]=await Promise.all([t.get(db.doc(`catalog/${b.courseId}`)),t.get(db.doc(`courses/${b.courseId}/versions/${b.versionId}`)),t.get(ref),t.get(db.doc('config/rewards'))]);
      if(cat.data()?.publishedVersion!==b.versionId||!ver.data()?.lessonIds.includes(b.lessonId))fail(403,'PUBLISHED_LESSON_REQUIRED');
      const current=progress.data()??{completed:[],xp:0,policyVersion:1};
      // Stable lesson IDs prevent duplicate awards after version changes/retries.
      const completed=Array.from(new Set([...current.completed,b.lessonId]));
      const day=new Date().toISOString().slice(0,10);const yesterday=new Date(Date.now()-86400000).toISOString().slice(0,10);
      const newlyCompleted=completed.length>current.completed.length;
      const streak=newlyCompleted?(current.lastActiveDay===day?current.streak??1:current.lastActiveDay===yesterday?(current.streak??0)+1:1):current.streak??0;
      const reward=lessonReward(current,completed,policyDoc.data()??DEFAULT_REWARDS);
      const awarded=await awardCompletion(t,db,uid,{isNew:newlyCompleted,xpPerLesson:(policyDoc.data()??DEFAULT_REWARDS).xpPerLesson});
      reward.xp=(current.xp??0)+awarded.xp;
      const result={completed,...reward,versionId:b.versionId,lastLesson:b.lessonId,streak,lastActiveDay:newlyCompleted?day:current.lastActiveDay??null,updatedAt:stamp()};t.set(ref,result);return {completed:completed.length,xp:result.xp,streak,awardedXp:awarded.xp,awardedGems:awarded.gems};
    });
  }
  if(op==='rating'){
    exact(b,['courseId','value']);if(!id(b.courseId)||!Number.isInteger(b.value)||b.value<1||b.value>5)fail(400,'INVALID_RATING');
    if(!(await db.doc(`catalog/${b.courseId}`).get()).exists)fail(404,'COURSE_NOT_FOUND');
    await db.runTransaction(async t=>{const ref=db.doc(`ratings/${b.courseId}/users/${uid}`);const catalog=db.doc(`catalog/${b.courseId}`);const stats=db.doc(`ratingStats/${b.courseId}`);const [prev,c,summary]=await Promise.all([t.get(ref),t.get(catalog),t.get(stats)]);if(!c.exists)fail(404,'COURSE_NOT_FOUND');const sum=(summary.data()?.ratingSum??0)-(prev.data()?.value??0)+b.value;const count=(summary.data()?.ratingCount??0)+(prev.exists?0:1);t.set(ref,{uid,value:b.value,at:stamp()});t.set(stats,{ratingSum:sum,ratingCount:count});t.update(catalog,{ratingSum:sum,ratingCount:count});});return {value:b.value};
  }
  if(op==='feedback'){
    exact(b,['message','courseId']);const message=text(b.message,2000);if(b.courseId!==null&&!id(b.courseId))fail(400,'INVALID_ID');
    await db.collection('feedback').add({uid,message,courseId:b.courseId,status:'open',at:stamp()});return {status:'received'};
  }
  if(op==='feedbackStatus'){
    exact(b,['id','status']);if(!id(b.id)||!['open','reviewing','resolved'].includes(b.status))fail(400,'INVALID_STATUS');await db.doc(`feedback/${b.id}`).update({status:b.status});return {status:b.status};
  }
  if(op==='startExam'){
    exact(b,['courseId']);if(!id(b.courseId))fail(400,'INVALID_ID');
    const cat=(await db.doc(`catalog/${b.courseId}`).get()).data();if(!cat)fail(404,'COURSE_NOT_FOUND');
    const key=(await db.doc(`examKeys/${b.courseId}~${cat.publishedVersion}`).get()).data();if(!key)fail(409,'EXAM_UNAVAILABLE');
    const attemptId=opaque();const counter=db.doc(`examCounters/${hash(JSON.stringify([uid,b.courseId,cat.publishedVersion]))}`);
    const expiresAt=Date.now()+key.durationMinutes*60000;
    const startRef=db.doc(`examStarts/${hash(`${uid}:${requestId}`)}`);
    const started=await db.runTransaction(async t=>{const [previous,count]=await Promise.all([t.get(startRef),t.get(counter)]);if(previous.exists){if(previous.data().courseId!==b.courseId)fail(409,'IDEMPOTENCY_CONFLICT');return previous.data();}const c=count.data()?.count??0;if(c>=key.maxAttempts)fail(409,'ATTEMPT_LIMIT');const result={uid,courseId:b.courseId,attemptId,expiresAt};t.set(counter,{uid,count:c+1});t.create(startRef,result);t.create(db.doc(`examAttempts/${attemptId}`),{uid,courseId:b.courseId,versionId:cat.publishedVersion,expiresAt,status:'started',createdAt:stamp()});return result;});
    return {attemptId:started.attemptId,expiresAt:started.expiresAt,questions:key.questions.map(({correct,...q})=>q)};
  }
  if(op==='submitExam'){
    exact(b,['attemptId','answers','publicName']);if(!id(b.attemptId)||!Array.isArray(b.answers)||b.answers.length>80)fail(400,'INVALID_SUBMISSION');
    const publicName=b.publicName===null?null:text(b.publicName,80);const ar=db.doc(`examAttempts/${b.attemptId}`);const certificateId=opaque();
    return db.runTransaction(async t=>{
      const a=(await t.get(ar)).data();if(!a||a.uid!==uid)fail(403,'ATTEMPT_DENIED');
      if(a.status==='submitted')return a.result;
      if(a.expiresAt<Date.now())fail(409,'ATTEMPT_EXPIRED');
      const k=(await t.get(db.doc(`examKeys/${a.courseId}~${a.versionId}`))).data();const v=(await t.get(db.doc(`courses/${a.courseId}/versions/${a.versionId}`))).data();
      const score=grade(k.questions,b.answers);const passed=score>=k.passPercent;const result={score,passed,certificateId:passed?certificateId:null};
      t.update(ar,{status:'submitted',result,submittedAt:stamp()});
      if(passed){const cert={courseTitle:v.title,courseId:a.courseId,versionId:a.versionId,publicName,status:'valid',issuedAt:new Date().toISOString()};t.create(db.doc(`certificates/${certificateId}`),{...cert,uid});t.create(db.doc(`users/${uid}/certificates/${certificateId}`),cert);}
      return result;
    });
  }
  if(op==='device'){
    exact(b,['token','enabled']);const token=text(b.token,4096);if(typeof b.enabled!=='boolean')fail(400,'INVALID_DEVICE');const ref=db.doc(`users/${uid}/devices/${hash(token)}`);
    if(b.enabled){const devices=await db.collection(`users/${uid}/devices`).limit(10).get();if(devices.size>=10&&!devices.docs.some(d=>d.id===ref.id))fail(409,'DEVICE_LIMIT');await ref.set({token,optedIn:true,updatedAt:stamp()});await messaging.subscribeToTopic([token],'public-announcements');}else{await messaging.unsubscribeFromTopic([token],'public-announcements');await ref.delete();}return {enabled:b.enabled};
  }
  if(op==='notify'){
    exact(b,['title','message','destination','recipients','confirmed','broadcast']);if(b.confirmed!==true)fail(400,'CONFIRM_REQUIRED');const title=text(b.title,120);const body=text(b.message,1000);const destination=safeDestination(b.destination);
    if(typeof b.broadcast!=='boolean'||!Array.isArray(b.recipients)||!b.broadcast&&!b.recipients.length||b.recipients.length>20||!b.recipients.every(id))fail(400,'INVALID_RECIPIENTS');
    const rr=db.doc(`notificationRequests/${requestId}`);let already=false;
    await db.runTransaction(async t=>{const prev=await t.get(rr);if(prev.exists){already=true;return;}t.create(rr,{status:'reserved',uid,at:stamp()});});
    if(already)return {status:'already_accepted_or_uncertain'};
    if(b.broadcast){await messaging.send({topic:'public-announcements',notification:{title,body},data:destination?{destination}:{}});await db.doc(`announcements/${requestId}`).set({title,body,destination,public:true,at:stamp()});await rr.update({status:'accepted',providerAccepted:true});return {status:'accepted',delivery:'not_guaranteed'};}
    const tokens=[];for(const recipient of b.recipients){const docs=await db.collection(`users/${recipient}/devices`).where('optedIn','==',true).limit(10).get();for(const d of docs.docs)tokens.push(d.data().token);}
    if(!tokens.length){await rr.update({status:'no_opted_in_devices'});return {status:'no_opted_in_devices'};}
    // Reserve before external send: no automatic retry after an ambiguous FCM result.
    const result=await messaging.sendEachForMulticast({tokens:[...new Set(tokens)],notification:{title,body},data:destination?{destination}:{}});
    const inbox=db.batch();for(const recipient of b.recipients)inbox.set(db.doc(`users/${recipient}/notifications/${requestId}`),{title,body,destination,at:stamp()});await inbox.commit();await rr.update({status:'accepted',accepted:result.successCount,failed:result.failureCount});return {status:'accepted',accepted:result.successCount,failed:result.failureCount};
  }
  if(op==='downloadCertificate'){
    exact(b,['certificateId']);if(!id(b.certificateId))fail(400,'INVALID_ID');const c=(await db.doc(`certificates/${b.certificateId}`).get()).data();if(!c||c.uid!==uid)fail(403,'CERTIFICATE_DENIED');return exportCertificate(c,b.certificateId,process.env.CERTIFICATE_VERIFY_ORIGIN);
  }
  if(op==='revokeCertificate'){
    exact(b,['certificateId','confirmed']);if(!id(b.certificateId)||b.confirmed!==true)fail(400,'CONFIRM_REQUIRED');const ref=db.doc(`certificates/${b.certificateId}`);const c=(await ref.get()).data();if(!c)fail(404,'CERTIFICATE_NOT_FOUND');const batch=db.batch();batch.update(ref,{status:'revoked'});batch.update(db.doc(`users/${c.uid}/certificates/${b.certificateId}`),{status:'revoked'});await batch.commit();return {status:'revoked'};
  }
  if(op==='deleteAccount'){
    exact(b,['confirmed']);if(b.confirmed!==true)fail(400,'CONFIRM_REQUIRED');
    const binding=(await db.doc('config/owner').get()).data();if(binding?.uid===uid&&binding.enabled)fail(409,'REVOKE_OWNER_FIRST');
    await db.doc(`deletionRequests/${uid}`).set({uid,status:'pending',requestedAt:stamp()});
    await auth.updateUser(uid,{disabled:true});await auth.revokeRefreshTokens(uid);
    return cleanAccount({db,auth},uid);
  }
  if(op==='processDeletion'){
    exact(b,['uid']);if(!id(b.uid))fail(400,'INVALID_ID');
    const request=(await db.doc(`deletionRequests/${b.uid}`).get()).data();if(!request)fail(404,'DELETION_REQUEST_REQUIRED');
    if(request.status==='complete')return {status:'already_deleted'};
    const binding=(await db.doc('config/owner').get()).data();if(binding?.uid===b.uid&&binding.enabled)fail(409,'REVOKE_OWNER_FIRST');
    await auth.updateUser(b.uid,{disabled:true});await auth.revokeRefreshTokens(b.uid);return cleanAccount({db,auth},b.uid);
  }
  fail(404,'OPERATION_NOT_FOUND');
}
