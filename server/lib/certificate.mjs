import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import { fail } from './security.mjs';
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export async function exportCertificate(c,identifier,origin){
  if(c.status!=='valid')fail(409,'CERTIFICATE_REVOKED');
  const u=new URL(origin);if(u.protocol!=='https:'||u.pathname!=='/'||u.username||u.password)fail(503,'VERIFICATION_SETUP_REQUIRED');
  const verification=`${u.origin}/verify/${identifier}`;
  const qr=await QRCode.toDataURL(verification,{width:180,margin:2,errorCorrectionLevel:'M'});
  const title=escape(c.courseTitle);const name=escape(c.publicName??'Private learner');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#f7f9fc"/><rect x="30" y="30" width="1140" height="740" rx="18" fill="white" stroke="#2563eb" stroke-width="3"/><g fill="#17223b" font-family="sans-serif" text-anchor="middle"><text x="600" y="130" font-size="30" fill="#2563eb">OpenByteAcademy</text><text x="600" y="240" font-size="48">Certificate of completion</text><text x="600" y="330" font-size="32">${name}</text><text x="600" y="405" font-size="24">Verified final exam completed</text><text x="600" y="455" font-size="24">${title}</text><text x="600" y="530" font-size="18">Issued ${escape(c.issuedAt.slice(0,10))}</text><text x="480" y="650" font-size="16">Scan to verify current status. No formal accreditation.</text></g><image href="${qr}" x="950" y="560" width="180" height="180"/></svg>`;
  const png=await sharp(Buffer.from(svg)).png().toBuffer();
  const pdf=await new Promise((resolve,reject)=>{const doc=new PDFDocument({size:'A4',layout:'landscape',margin:50});const chunks=[];doc.on('data',d=>chunks.push(d));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.fontSize(24).fillColor('#2563eb').text('OpenByteAcademy',{align:'center'});doc.moveDown().fontSize(32).fillColor('#17223b').text('Certificate of completion',{align:'center'});doc.moveDown().fontSize(22).text(c.publicName??'Private learner',{align:'center'});doc.moveDown().fontSize(18).text(c.courseTitle,{align:'center'});doc.fontSize(12).text(`Verified final exam · Issued ${c.issuedAt.slice(0,10)}`,{align:'center'});doc.image(Buffer.from(qr.split(',')[1],'base64'),640,360,{width:130});doc.fontSize(10).text('Scan to verify current status. No formal accreditation.',50,440);doc.text(verification,{link:verification});doc.end();});
  return {png:png.toString('base64'),pdf:pdf.toString('base64'),verification};
}
