import { execFileSync } from 'node:child_process';
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

// This is invoked only by the trusted same-repository preview publication step.
// Native admin binaries are never copied into this public release.
const repo=process.env.GITHUB_REPOSITORY;
const run=process.env.GITHUB_RUN_NUMBER;
if(repo!=='CarlosPeterDev/OpenByteAcademy'||!/^\d+$/.test(run??'')||!process.env.GH_TOKEN)throw Error('Trusted preview publication context required.');
const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const dir=resolve('preview-release');await mkdir(dir,{recursive:true});
const apk='OpenByteAcademy-student-preview-debug.apk',aab='OpenByteAcademy-student-preview-unsigned.aab';
await copyFile('build/app/outputs/flutter-apk/app-student-debug.apk',resolve(dir,apk));
await copyFile('build/app/outputs/bundle/studentRelease/app-student-release.aab',resolve(dir,aab));
const artifacts={};
{
 const metadata=JSON.parse(await readFile('runtime-dist/public/runtime-manifest.json','utf8'));
 if(metadata.sourceCommit!==source)throw Error('Runtime provenance mismatch.');
 const name='OpenByteAcademy-python-runtime.tar.gz';
 execFileSync('tar',['-czf',resolve(dir,name),'-C','runtime-dist','public']);
 const bytes=await readFile(resolve(dir,name));
 artifacts.python={file:name,sha256:createHash('sha256').update(bytes).digest('hex'),size:bytes.length};
}
for(const product of ['student','admin']){
 const metadata=JSON.parse(await readFile(`preview-dist/${product}/public/setup-preview.json`,'utf8'));
 if(metadata.sourceCommit!==source||metadata.firebaseConfigured!==false||metadata.backendEnabled!==false)throw Error('Preview provenance mismatch.');
 const name=`OpenByteAcademy-${product}-web-preview.tar.gz`;
 execFileSync('tar',['-czf',resolve(dir,name),'-C',`preview-dist/${product}`,'public']);
 const bytes=await readFile(resolve(dir,name));
 artifacts[product]={file:name,sha256:createHash('sha256').update(bytes).digest('hex'),size:bytes.length};
}
for(const product of ['student','admin']){
 const metadata=JSON.parse(await readFile(`firebase-dist/${product}/public/firebase-client-build.json`,'utf8'));
 if(metadata.sourceCommit!==source||metadata.firebaseConfigured!==true||metadata.backendEnabled!==false||metadata.product!==product)throw Error('Firebase setup provenance mismatch.');
 const name=`OpenByteAcademy-${product}-web-firebase.tar.gz`;
 execFileSync('tar',['-czf',resolve(dir,name),'-C',`firebase-dist/${product}`,'public']);
 const bytes=await readFile(resolve(dir,name));
 artifacts[`${product}Firebase`]={file:name,sha256:createHash('sha256').update(bytes).digest('hex'),size:bytes.length,firebaseConfigured:true,backendEnabled:false};
}
const tag=`preview-${run}`;
const report={sourceCommit:source,workflowRun:process.env.GITHUB_RUN_ID,tag,release:`https://github.com/${repo}/releases/tag/${tag}`,products:artifacts,firebaseConfigured:false,backendEnabled:false};
await writeFile(resolve(dir,'preview-build.json'),JSON.stringify(report,null,2)+'\n');
const names=[apk,aab,...Object.values(artifacts).map(a=>a.file),'preview-build.json'];
const sums=[];for(const name of names){const data=await readFile(resolve(dir,name));sums.push(`${createHash('sha256').update(data).digest('hex')}  ${name}`);}
await writeFile(resolve(dir,'SHA256SUMS.txt'),sums.join('\n')+'\n');
const notes=`Account-setup preview from ${source}.\n\nStudent APK is a DEBUG QA build signed with the CI debug key, not the owner's upload key. Student AAB is UNSIGNED and cannot be submitted to Google Play as-is. APK and AAB are separate assets, not bundled together. Admin native binaries were built for QA but are not published in this public repository.\n\nPython runs locally through a separate credential-free WASI runtime with bounded memory and rolling output. Its web bundle is a separate artifact. Default previews and Android builds keep account services disabled. Additional web-firebase archives contain a same-origin public configuration loader for Google sign-in setup; they contain no service credentials. Trusted backend operations remain disabled until provider and owner setup are verified. No real courses or test learner records are included. Gems are earned-only and have no cash value. No paid services are enabled.\n\nBuild provenance and archive checksums are in preview-build.json and SHA256SUMS.txt. This is not a production-ready account platform.\n`;
await writeFile(resolve(dir,'release-notes.md'),notes);
const gh=args=>execFileSync('gh',args,{stdio:'inherit'});
let exists=false;try{execFileSync('gh',['release','view',tag,'--repo',repo,'--json','tagName'],{stdio:'pipe'});exists=true;}catch{ /* creation below reports authentication/network failures */ }
const paths=[...names,'SHA256SUMS.txt'].map(n=>resolve(dir,n));
if(exists){gh(['release','upload',tag,...paths,'--repo',repo,'--clobber']);gh(['release','edit',tag,'--repo',repo,'--latest','--notes-file',resolve(dir,'release-notes.md')]);}
else gh(['release','create',tag,...paths,'--repo',repo,'--target',source,'--latest','--title',`OpenByteAcademy setup preview ${run} (debug / unsigned)`,'--notes-file',resolve(dir,'release-notes.md')]);
console.log(`Published separate student preview assets and web bundles: ${report.release}`);
