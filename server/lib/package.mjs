import Ajv2020 from 'ajv/dist/2020.js';
import { readFileSync } from 'node:fs';
const ajv=new Ajv2020({allErrors:false,strict:true});
const manifestSchema=ajv.compile(JSON.parse(readFileSync(new URL('../../schemas/manifest-v1.schema.json',import.meta.url),'utf8')));
const lessonSchema=ajv.compile(JSON.parse(readFileSync(new URL('../../schemas/lesson-v1.schema.json',import.meta.url),'utf8')));
import yauzl from 'yauzl';
import { createHash } from 'node:crypto';
import { fail, exact, id, text } from './security.mjs';
import { validateBlock } from './content.mjs';
export const LIMITS = Object.freeze({ zip: 1000000, expanded: 3000000, files: 120, file: 200000, lessons: 80 });
export function readDraftFiles(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400, 'INVALID_DRAFT_FILES');
  const entries = Object.entries(value);
  if (!entries.length || entries.length > LIMITS.files) fail(400, 'FILE_LIMIT');
  let total = 0;
  for (const [path, content] of entries) {
    if (!/^(manifest\.json|lessons\/[a-zA-Z0-9_-]+\.json)$/.test(path)) fail(400, 'UNSAFE_FILE_PATH');
    const size = Buffer.byteLength(JSON.stringify(content), 'utf8');
    total += size;
    if (size > LIMITS.file || total > LIMITS.zip) fail(400, 'DRAFT_SIZE_LIMIT');
  }
  entries.sort(([a], [b]) => a.localeCompare(b));
  const validated=validatePackage(new Map(entries));
  const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
  return { ...validated, checksum: createHash('sha256').update(JSON.stringify(canonical(entries))).digest('hex') };
}
export function validatePackage(files) {
  const manifest = files.get('manifest.json');
  if(!manifestSchema(manifest))fail(400,'SCHEMA_MANIFEST');
  exact(manifest,['schemaVersion','courseId','versionId','title','summary','scope','language','modules','projects','exam','sources','synthetic']);
  if(manifest.schemaVersion!==1||!id(manifest.courseId)||!id(manifest.versionId)||manifest.language!=='python'||manifest.synthetic!==true&&manifest.synthetic!==false)fail(400,'INVALID_MANIFEST');
  text(manifest.title,120);text(manifest.summary,1000);text(manifest.scope,300);
  if(!Array.isArray(manifest.sources)||manifest.sources.length>20)fail(400,'INVALID_SOURCES');
  for(const s of manifest.sources){exact(s,['url','license','notes']);if(typeof s.url!=='string'||s.url.length>2000||!/^https:\/\//.test(s.url))fail(400,'INVALID_SOURCE');let source;try{source=new URL(s.url);}catch{fail(400,'INVALID_SOURCE');}if(source.protocol!=='https:'||!source.hostname||source.username||source.password||/[\x00-\x20]/.test(s.url))fail(400,'INVALID_SOURCE');text(s.license,200);text(s.notes,2000);}
  if(!Array.isArray(manifest.modules)||!manifest.modules.length||manifest.modules.length>30||!Array.isArray(manifest.projects)||manifest.projects.length>20)fail(400,'INVALID_MODULES');
  const used = new Set(['manifest.json']); const lessonIds=new Set(); const moduleIds=new Set(); const lessons=[];
  for(const mod of manifest.modules){
    exact(mod,['id','title','lessons']);if(!id(mod.id)||moduleIds.has(mod.id)||!Array.isArray(mod.lessons)||!mod.lessons.length)fail(400,'INVALID_MODULE');moduleIds.add(mod.id);text(mod.title,120);
    for(const path of mod.lessons){
      if(typeof path!=='string'||!/^lessons\/[a-zA-Z0-9_-]+\.json$/.test(path)||used.has(path))fail(400,'INVALID_REFERENCE');used.add(path);
      const lesson=files.get(path);if(!lessonSchema(lesson))fail(400,'SCHEMA_LESSON');exact(lesson,['id','title','blocks']);if(!id(lesson.id)||lessonIds.has(lesson.id)||!Array.isArray(lesson.blocks)||!lesson.blocks.length||lesson.blocks.length>80)fail(400,'INVALID_LESSON');
      if(path!==`lessons/${lesson.id}.json`)fail(400,'LESSON_PATH_ID_MISMATCH');text(lesson.title,160);lessonIds.add(lesson.id); const blocks=new Set(); for(const b of lesson.blocks){validateBlock(b);if(blocks.has(b.id))fail(400,'DUPLICATE_BLOCK');blocks.add(b.id);}lessons.push({...lesson,moduleId:mod.id,order:lessons.length});
    }
  }
  if(lessons.length>LIMITS.lessons)fail(400,'LESSON_LIMIT');
  const projectIds=new Set();for(const project of manifest.projects){exact(project,['id','title','brief']);if(!id(project.id)||projectIds.has(project.id))fail(400,'INVALID_PROJECT');projectIds.add(project.id);text(project.title,120);text(project.brief,5000);}
  const exam=manifest.exam;exact(exam,['durationMinutes','passPercent','maxAttempts','questions']);
  if(!Number.isInteger(exam.durationMinutes)||exam.durationMinutes<1||exam.durationMinutes>120||!Number.isInteger(exam.passPercent)||exam.passPercent<1||exam.passPercent>100||!Number.isInteger(exam.maxAttempts)||exam.maxAttempts<1||exam.maxAttempts>10||!Array.isArray(exam.questions)||!exam.questions.length||exam.questions.length>80)fail(400,'INVALID_EXAM');
  const qids=new Set();for(const q of exam.questions){exact(q,['id','prompt','options','correct']);if(!id(q.id)||qids.has(q.id)||!Array.isArray(q.options)||q.options.length<2||q.options.length>8||!q.options.includes(q.correct)||new Set(q.options).size!==q.options.length)fail(400,'INVALID_QUESTION');qids.add(q.id);text(q.prompt,2000);for(const o of q.options)text(o,400);}
  if(files.size!==used.size)fail(400,'UNREFERENCED_FILE');
  return {manifest,lessons};
}
export async function readPackage(buffer) {
  if(!Buffer.isBuffer(buffer)||buffer.length>LIMITS.zip||buffer.length<22)fail(400,'ZIP_SIZE');
  return new Promise((resolve,reject)=>yauzl.fromBuffer(buffer,{lazyEntries:true,decodeStrings:true,validateEntrySizes:true,strictFileNames:true},(err,zip)=>{
    if(err)return reject(new Error('INVALID_ZIP'));const files=new Map();let total=0;let count=0;
    const abort=e=>{zip.close();reject(e);};zip.on('error',()=>abort(new Error('INVALID_ZIP')));
    zip.on('entry',entry=>{try{
      if(++count>LIMITS.files||entry.generalPurposeBitFlag&1||entry.fileName.endsWith('/')||!(/^(manifest\.json|lessons\/[a-zA-Z0-9_-]+\.json)$/).test(entry.fileName)||files.has(entry.fileName)||((entry.externalFileAttributes>>>16)&0xf000)===0xa000)fail(400,'UNSAFE_ZIP_ENTRY');
      total+=entry.uncompressedSize;if(entry.uncompressedSize>LIMITS.file||total>LIMITS.expanded)fail(400,'ZIP_EXPANSION_LIMIT');
      zip.openReadStream(entry,(error,stream)=>{if(error)return abort(new Error('INVALID_ZIP'));const chunks=[];let size=0;
        stream.on('data',chunk=>{size+=chunk.length;if(size>LIMITS.file){stream.destroy();abort(new Error('ZIP_EXPANSION_LIMIT'));}else chunks.push(chunk);});
        stream.on('error',()=>abort(new Error('INVALID_ZIP')));stream.on('end',()=>{try{const data=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));files.set(entry.fileName,JSON.parse(data));zip.readEntry();}catch{abort(new Error('INVALID_JSON'));}});
      });
    }catch(e){abort(e);}});
    zip.on('end',()=>{try{resolve({...validatePackage(files),checksum:createHash('sha256').update(buffer).digest('hex')});}catch(e){reject(e);}});zip.readEntry();
  }));
}
