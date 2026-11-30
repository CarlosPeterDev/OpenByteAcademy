import { services } from '../server/lib/firebase.mjs';
const {auth,db}=services();
const email=process.env.ADMIN_EMAIL;const uid=process.env.ADMIN_UID;const revoke=process.argv.includes('--revoke');
if(!email||!uid)throw new Error('Set ADMIN_EMAIL and ADMIN_UID privately in this process.');
const user=await auth.getUser(uid);
if(user.email?.toLowerCase()!==email.toLowerCase()||!user.emailVerified||!user.providerData.some(p=>p.providerId==='google.com'))throw new Error('Verified Google account mismatch.');
const ref=db.doc('config/owner');const prev=(await ref.get()).data();
if(prev?.enabled&&prev.uid!==uid)throw new Error('Revoke current owner before recovery.');
const epoch=(prev?.epoch??0)+1;
// Binding denied first: interrupted provisioning fails closed.
await ref.set({uid,epoch,enabled:false});
await auth.setCustomUserClaims(uid,{...user.customClaims,admin:!revoke,adminEpoch:epoch});
await auth.revokeRefreshTokens(uid);
if(!revoke)await ref.update({enabled:true});
console.log(revoke?'Owner revoked.':'Owner provisioned. Sign out, then sign in again.');
