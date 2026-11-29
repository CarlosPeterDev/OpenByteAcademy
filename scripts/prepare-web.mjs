import { cp, mkdir, writeFile, readFile } from 'node:fs/promises';
const flavor=process.argv[2];if(!['student','admin'].includes(flavor))throw Error('student or admin required');
const output=`dist/${flavor}`;await mkdir(output,{recursive:true});await cp('build/web',`${output}/public`,{recursive:true});
const config=JSON.parse(await readFile(`config/${flavor}-web.json`,'utf8'));
const {FIREBASE_API_KEY:apiKey,FIREBASE_APP_ID:appId,FIREBASE_PROJECT_ID:projectId,FIREBASE_AUTH_DOMAIN:authDomain,FIREBASE_MESSAGING_SENDER_ID:messagingSenderId}=config;
const publicConfig={apiKey,appId,projectId,authDomain,messagingSenderId};
await writeFile(`${output}/public/firebase-messaging-sw.js`,`importScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js');\nimportScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js');\nfirebase.initializeApp(${JSON.stringify(publicConfig)});\nfirebase.messaging();\n`);
// Both products use the same reviewed API. Their Vercel environments carry separate origin allowlists.
await cp('api',`${output}/api`,{recursive:true});await cp('server/lib',`${output}/server/lib`,{recursive:true});await cp('package.json',`${output}/package.json`);await cp('package-lock.json',`${output}/package-lock.json`);
await cp('schemas',`${output}/schemas`,{recursive:true});
await cp('vercel.json',`${output}/vercel.json`);
