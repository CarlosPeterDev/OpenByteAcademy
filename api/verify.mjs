import { services } from '../server/lib/firebase.mjs';
import { id } from '../server/lib/security.mjs';
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(process.env.PLATFORM_ENABLED!=='true')return res.status(503).json({error:'SETUP_REQUIRED'});
  if(req.method!=='GET'||!id(req.query.id))return res.status(400).json({error:'INVALID_REQUEST'});
  const c=(await services().db.doc(`certificates/${req.query.id}`).get()).data();
  if(!c)return res.status(404).json({status:'unknown'});
  return res.status(200).json({status:c.status,courseTitle:c.courseTitle,issuedAt:c.issuedAt,...(c.publicName?{name:c.publicName}:{})});
}
