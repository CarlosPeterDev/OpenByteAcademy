// Owner-run maintenance, no paid scheduler/TTL. Does not delete course history.
import { services } from '../server/lib/firebase.mjs';
import { Timestamp } from 'firebase-admin/firestore';
const {db}=services();
for(const [collection,field,cutoff]of [['deletionRequests','completedAt',Timestamp.fromMillis(Date.now()-30*86400000)],['rateLimits','expiresAt',Timestamp.now()],['notificationRequests','at',Timestamp.fromMillis(Date.now()-30*86400000)],['audit','at',Timestamp.fromMillis(Date.now()-90*86400000)]]){
 const docs=await db.collection(collection).where(field,'<',cutoff).limit(200).get();const batch=db.batch();for(const d of docs.docs)batch.delete(d.ref);if(!docs.empty)await batch.commit();console.log(`${collection}: removed ${docs.size}; rerun if 200.`);
}
