import { getApps, initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getAppCheck } from 'firebase-admin/app-check';
import { getMessaging } from 'firebase-admin/messaging';
export function services() {
  if(!getApps().length){
    const credential=process.env.FIREBASE_SERVICE_ACCOUNT_JSON?cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)):applicationDefault();
    initializeApp({credential,projectId:process.env.FIREBASE_PROJECT_ID});
  }
  return {auth:getAuth(),db:getFirestore(),appCheck:getAppCheck(),messaging:getMessaging()};
}
