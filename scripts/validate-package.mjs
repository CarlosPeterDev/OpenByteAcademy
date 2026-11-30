import { readFile } from 'node:fs/promises';
import { readPackage } from '../server/lib/package.mjs';
try{const p=await readPackage(await readFile(process.argv[2]));console.log(JSON.stringify({valid:true,courseId:p.manifest.courseId,versionId:p.manifest.versionId,lessons:p.lessons.length,checksum:p.checksum}));}catch(e){console.error(JSON.stringify({valid:false,code:e.message}));process.exitCode=1;}
