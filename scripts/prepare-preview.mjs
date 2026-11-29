import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export async function preparePreview(product, root='.') {
  if(!['student','admin'].includes(product))throw Error('Unknown product.');
  const build=resolve(root,'build/web'),output=resolve(root,`preview-dist/${product}`);
  const main=await readFile(resolve(build,'main.dart.js'),'utf8');
  if(!main.includes('Setup preview: explore the interface and editor.'))throw Error('Refusing a web build without the setup-preview banner.');
  await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
  await cp(build,resolve(output,'public'),{recursive:true});
  const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  await writeFile(resolve(output,'public/setup-preview.json'),JSON.stringify({product,sourceCommit,firebaseConfigured:false,backendEnabled:false,realCourses:false,buildKind:'setup-preview'},null,2)+'\n');
  return output;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  preparePreview(process.argv[2]).then(path=>console.log(`Prepared ${path}: setup-disabled, no backend credentials.`)).catch(()=>{console.error('Preview packaging rejected.');process.exitCode=1;});
}
