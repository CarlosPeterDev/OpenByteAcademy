import { mkdir,writeFile } from 'node:fs/promises';
const required=['KEYSTORE_B64','KEYSTORE_PASSWORD','KEY_PASSWORD','KEY_ALIAS','STUDENT_ANDROID','ADMIN_ANDROID','STUDENT_WEB','ADMIN_WEB','STUDENT_SERVICES','ADMIN_SERVICES'];
if(required.some(k=>!process.env[k]))throw Error('Required owner configuration is missing.');
await mkdir('config',{recursive:true});
await writeFile('android/upload.jks',Buffer.from(process.env.KEYSTORE_B64,'base64'),{mode:0o600});
const prop=s=>s.replaceAll('\\','\\\\').replaceAll('\n','\\n').replaceAll('\r','').replaceAll('=','\\=').replaceAll(':','\\:');
await writeFile('android/key.properties',`storeFile=../upload.jks\nstorePassword=${prop(process.env.KEYSTORE_PASSWORD)}\nkeyPassword=${prop(process.env.KEY_PASSWORD)}\nkeyAlias=${prop(process.env.KEY_ALIAS)}\n`,{mode:0o600});
for(const [flavor,prefix]of [['student','STUDENT'],['admin','ADMIN']]){
 for(const target of ['android','web']){const content=process.env[`${prefix}_${target.toUpperCase()}`];const c=JSON.parse(content);if(c.FIREBASE_CONFIGURED!==true)throw Error('Firebase must be configured before release');await writeFile(`config/${flavor}-${target}.json`,content);}
 await mkdir(`android/app/src/${flavor}`,{recursive:true});await writeFile(`android/app/src/${flavor}/google-services.json`,process.env[`${prefix}_SERVICES`]);
}
