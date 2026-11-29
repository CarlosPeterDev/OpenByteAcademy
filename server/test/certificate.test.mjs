import jsQR from 'jsqr';
import sharp from 'sharp';
import test from 'node:test';
import assert from 'node:assert/strict';
import { exportCertificate } from '../lib/certificate.mjs';
test('PNG and PDF contain a QR verification destination from trusted data',async()=>{
 const c={status:'valid',courseTitle:'Synthetic exam',publicName:null,issuedAt:'2026-11-29T12:00:00Z'};
 const r=await exportCertificate(c,'abcdefghijklmnopqrstuvwxyz123456','https://academy.example');
 assert.equal(Buffer.from(r.png,'base64').subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(Buffer.from(r.pdf,'base64').subarray(0,4).toString(),'%PDF');assert.equal(r.verification,'https://academy.example/verify/abcdefghijklmnopqrstuvwxyz123456');
 const pixels=await sharp(Buffer.from(r.png,'base64')).extract({left:950,top:560,width:180,height:180}).ensureAlpha().raw().toBuffer();const decoded=jsQR(new Uint8ClampedArray(pixels),180,180);assert.equal(decoded?.data,r.verification);
 await assert.rejects(()=>exportCertificate({...c,status:'revoked'},'id','https://academy.example'));
 await assert.rejects(()=>exportCertificate(c,'id','http://untrusted.example'));
});
