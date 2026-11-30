import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export async function prepareFirebaseWeb(product,root='.') {
  if(!['student','admin'].includes(product))throw Error('Unknown product.');
  const build=resolve(root,'build/web'),output=resolve(root,`firebase-dist/${product}`);
  const main=await readFile(resolve(build,'main.dart.js'),'utf8');
  if(!main.includes('firebase-client-config.json'))throw Error('Runtime configuration loader required.');
  await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
  await cp(build,resolve(output,'public'),{recursive:true});
  const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  await writeFile(resolve(output,'public/firebase-client-build.json'),JSON.stringify({product,sourceCommit,firebaseConfigured:true,backendEnabled:false,configuration:'same-origin-runtime',buildKind:'firebase-setup'},null,2)+'\n');
  return output;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)prepareFirebaseWeb(process.argv[2]).catch(()=>{console.error('Firebase setup packaging rejected.');process.exitCode=1;});
