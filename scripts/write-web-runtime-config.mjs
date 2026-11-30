import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { webConfig, dartConfig, httpsOrigin } from './firebase-config.mjs';

const fields = ['FIREBASE_API_KEY','FIREBASE_APP_ID','FIREBASE_PROJECT_ID','FIREBASE_MESSAGING_SENDER_ID','FIREBASE_AUTH_DOMAIN','APP_CHECK_SITE_KEY','GOOGLE_WEB_CLIENT_ID','API_ORIGIN','FCM_VAPID_KEY'];
export function publicWebConfig(input, product, origin) {
  if (!['student','admin'].includes(product) || !input || typeof input !== 'object' || Array.isArray(input)) throw Error('Invalid product/configuration.');
  if (Object.keys(input).some(k => !fields.includes(k) && k !== 'FIREBASE_CONFIGURED') || fields.some(k => typeof input[k] !== 'string')) throw Error('Only public configuration fields are allowed.');
  if (!/^[a-z][a-z0-9-]{4,29}$/.test(input.FIREBASE_PROJECT_ID)) throw Error('Invalid project identifier.');
  if (!/^AIza[0-9A-Za-z_-]{35}$/.test(input.FIREBASE_API_KEY) || !/^[A-Za-z0-9_-]{20,200}$/.test(input.APP_CHECK_SITE_KEY)) throw Error('Invalid public key format.');
  if (input.API_ORIGIN !== httpsOrigin(origin) || !origin || input.API_ORIGIN !== origin) throw Error('Same-origin API required.');
  const sdk = webConfig({ apiKey:input.FIREBASE_API_KEY, appId:input.FIREBASE_APP_ID, projectId:input.FIREBASE_PROJECT_ID, messagingSenderId:input.FIREBASE_MESSAGING_SENDER_ID, authDomain:input.FIREBASE_AUTH_DOMAIN }, input.FIREBASE_PROJECT_ID);
  const checked = dartConfig(sdk, { platform:'web', origin, siteKey:input.APP_CHECK_SITE_KEY, googleWebClientId:input.GOOGLE_WEB_CLIENT_ID, vapidKey:input.FCM_VAPID_KEY, enable:true });
  return { PRODUCT:product, ...Object.fromEntries(fields.map(k => [k,checked[k]])) };
}
export async function writeWebRuntimeConfig(env=process.env, root='.') {
  const config = publicWebConfig(JSON.parse(env.FIREBASE_PUBLIC_WEB_CONFIG ?? ''), env.APP_PRODUCT, env.ALLOWED_ORIGINS);
  const directory=resolve(root,'public'); await mkdir(directory,{recursive:true});
  const {FIREBASE_API_KEY:apiKey,FIREBASE_APP_ID:appId,FIREBASE_PROJECT_ID:projectId,FIREBASE_AUTH_DOMAIN:authDomain,FIREBASE_MESSAGING_SENDER_ID:messagingSenderId}=config;
  await writeFile(resolve(directory,'firebase-client-config.json'),JSON.stringify(config)+'\n');
  await writeFile(resolve(directory,'firebase-messaging-sw.js'),`importScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js');\nimportScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js');\nfirebase.initializeApp(${JSON.stringify({apiKey,appId,projectId,authDomain,messagingSenderId})});\nfirebase.messaging();\n`);
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) writeWebRuntimeConfig().catch(()=>{console.error('Public Firebase configuration rejected. No configuration values are printed.');process.exitCode=1;});
