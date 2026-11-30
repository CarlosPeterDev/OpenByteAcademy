import { createHash } from 'node:crypto';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

// Vercel build-time downloader for CI-built PUBLIC web assets only.
// Deployment-specific URL and SHA256 are public immutable provenance, supplied as env.
const url=process.env.PREVIEW_BUNDLE_URL,expected=process.env.PREVIEW_BUNDLE_SHA256;
if(!/^https:\/\/github\.com\/CarlosPeterDev\/OpenByteAcademy\/releases\/download\/preview-\d+\/OpenByteAcademy-(?:(student|admin)-web-(?:preview|firebase)|python-runtime)\.tar\.gz$/.test(url??'')||!/^([a-f0-9]{64})$/.test(expected??''))throw Error('Verified preview bundle required.');
const response=await fetch(url,{redirect:'follow'});
if(!response.ok)throw Error('Could not fetch CI preview bundle.');
const chunks=[];let size=0;for await(const chunk of response.body){size+=chunk.length;if(size>100000000)throw Error('Preview bundle too large.');chunks.push(chunk);}
const bytes=Buffer.concat(chunks);
if(createHash('sha256').update(bytes).digest('hex')!==expected)throw Error('Preview bundle checksum mismatch.');
const archive=resolve('preview-bundle.tar.gz');await writeFile(archive,bytes);
try{
 const names=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split('\n');
 if(names.some(n=>!n.startsWith('public/')||n.split('/').includes('..')||n.includes('\\')))throw Error('Unsafe preview archive path.');
 await mkdir('public',{recursive:true});execFileSync('tar',['-xzf',archive,'--no-same-owner','-C',process.cwd()]);
}finally{await rm(archive,{force:true});}
console.log('Verified and extracted the CI-built setup preview.');
