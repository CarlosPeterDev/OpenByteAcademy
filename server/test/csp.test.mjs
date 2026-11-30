import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

test('strict application CSP permits the pinned upstream SDK loader, not altered inline code',()=>{
 const config=JSON.parse(readFileSync(new URL('../../vercel.json',import.meta.url)));
 const csp=config.headers.flatMap(row=>row.headers).find(h=>h.key==='Content-Security-Policy').value;
 const script=csp.split(';').find(d=>d.trim().startsWith('script-src '));
 assert.ok(!script.includes("'unsafe-inline'"));assert.ok(!script.includes("'unsafe-eval'"));assert.ok(!script.includes('*'));
 // Exact loader bytes observed from the locked upstream SDK on a real browser.
 const loader='            window.ff_trigger_firebase_core = async (callback) => {\n              console.debug("Initializing Firebase firebase_core");\n              callback(await import("https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js"));\n            };\n          ';
 const hash=text=>"'sha256-"+createHash('sha256').update(text).digest('base64')+"'";
 assert.ok(script.includes(hash(loader)));
 assert.ok(!script.includes(hash(loader.replace('firebase_core =','unapproved_loader ='))));
 assert.ok(script.includes('https://accounts.google.com/gsi/client'));
 // Firebase popup/redirect auth loads the Google API loader and its iframe module.
 assert.ok(script.split(/\s+/).includes('https://apis.google.com'));
 assert.ok(!script.includes('https://*.google.com'));
 assert.ok(!script.includes('https:;')); 
 assert.ok(csp.includes("frame-ancestors 'none'"));
 const lock=readFileSync(new URL('../../pubspec.lock',import.meta.url),'utf8');
 const block=lock.match(/\n  firebase_core_web:[\s\S]*?(?=\n  [a-zA-Z_]|$)/)?.[0]??'';
 assert.match(block,/version: "3\.12\.0"/,'Review CSP loader hashes when changing FlutterFire.');
 assert.ok(config.headers.find(row=>row.source==='/').headers.some(h=>h.key==='Cache-Control'&&h.value==='no-store'));
});
