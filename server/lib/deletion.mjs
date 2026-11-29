import { FieldValue } from 'firebase-admin/firestore';
import { removeLeaderboardEntries } from './gamification.mjs';
// Bounded and resumable: disabled accounts can be cleaned by the bound owner.
export async function cleanAccount(svc,uid){
  const {db,auth}=svc;
  const remove=async query=>{const docs=await query.limit(50).get();if(docs.empty)return false;const batch=db.batch();for(const d of docs.docs)batch.delete(d.ref);await batch.commit();return docs.size===50;};
  for(const collection of ['examAttempts','examCounters','examStarts','certificates','feedback']){
    if(await remove(db.collection(collection).where('uid','==',uid)))return {status:'pending_owner_cleanup'};
  }
  const ratings=await db.collectionGroup('users').where('uid','==',uid).limit(50).get();
  for(const r of ratings.docs){
    await db.runTransaction(async t=>{const prev=await t.get(r.ref);const course=r.ref.parent.parent?.id;if(!course){t.delete(r.ref);return;}const cat=db.doc(`catalog/${course}`);const stats=db.doc(`ratingStats/${course}`);const [c,summary]=await Promise.all([t.get(cat),t.get(stats)]);if(prev.exists){const updated={ratingSum:Math.max(0,(summary.data()?.ratingSum??0)-(prev.data().value??0)),ratingCount:Math.max(0,(summary.data()?.ratingCount??0)-1)};t.set(stats,updated);if(c.exists)t.update(cat,updated);}t.delete(r.ref);});
  }
  if(ratings.size===50)return {status:'pending_owner_cleanup'};
  if(await removeLeaderboardEntries(db,uid))return {status:'pending_owner_cleanup'};
  for(const name of ['progress','bookmarks','certificates','devices','preferences','notifications','game','activityDays','inventory','shopRequests']){
    if(await remove(db.collection(`users/${uid}/${name}`)))return {status:'pending_owner_cleanup'};
  }
  if(await remove(db.collection(`testerGrants/${uid}/versions`)))return {status:'pending_owner_cleanup'};
  await db.doc(`testerGrants/${uid}`).delete();await db.doc(`users/${uid}`).delete();
  try{await auth.deleteUser(uid);}catch(e){if(e.code!=='auth/user-not-found')throw e;}
  await db.doc(`deletionRequests/${uid}`).set({uid,status:'complete',completedAt:FieldValue.serverTimestamp()});
  return {status:'deleted'};
}
