import { services } from '../server/lib/firebase.mjs';
import { HttpError, fail, checkOrigin, requireStudent, requireOwner, id } from '../server/lib/security.mjs';
import { operate, rateLimit, isAdminOperation } from '../server/lib/operations.mjs';
import { GAME_OPERATIONS } from '../server/lib/gamification.mjs';
export function createHandler(getServices=services, env=process.env){
  return async function handler(req,res){
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    try{
      if(env.PLATFORM_ENABLED!=='true')fail(503,'SETUP_REQUIRED');
      if(req.method!=='POST')fail(405,'POST_REQUIRED');
      const allowed=(env.ALLOWED_ORIGINS??'').split(',').filter(Boolean);checkOrigin(req.headers.origin,allowed);
      if(req.headers.origin)res.setHeader('Access-Control-Allow-Origin',req.headers.origin);
      if(!req.headers['content-type']?.startsWith('application/json'))fail(415,'JSON_REQUIRED');
      if(Number(req.headers['content-length']??0)>1400000)fail(413,'BODY_LIMIT');
      const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
      if(!body||JSON.stringify(body).length>1400000||Object.keys(body).some(k=>!['operation','data','requestId'].includes(k))||!id(body.operation)||!id(body.requestId))fail(400,'INVALID_REQUEST');
      if(!GAME_OPERATIONS.has(body.operation)&&!['profile','adminSummary','lookup','import','validateDraft','saveDraft','draftSource','versions','rewardPolicy','saveRewardPolicy','publish','unpublish','archive','grant','revokeTester','bookmark','completeLesson','rating','feedback','feedbackStatus','startExam','submitExam','device','notify','downloadCertificate','revokeCertificate','deleteAccount','processDeletion'].includes(body.operation))fail(404,'OPERATION_NOT_FOUND');
      const svc=getServices();const header=req.headers.authorization;
      if(!header?.startsWith('Bearer ')||header.length>8192)fail(401,'AUTH_REQUIRED');
      let token;try{token=await svc.auth.verifyIdToken(header.slice(7),true);}catch{fail(401,'INVALID_TOKEN');}
      requireStudent(token);
      if(env.APP_CHECK_REQUIRED!=='true')fail(503,'APP_CHECK_SETUP_REQUIRED');
      try{const a=await svc.appCheck.verifyToken(req.headers['x-firebase-appcheck']??'');if(!(env.FIREBASE_ALLOWED_APP_IDS??'').split(',').includes(a.appId))fail(403,'INVALID_APP');}catch{fail(403,'APP_CHECK_REQUIRED');}
      if(isAdminOperation(body.operation))requireOwner(token,(await svc.db.doc('config/owner').get()).data());
      await rateLimit(svc.db,token.uid,body.operation);
      const result=await operate(body.operation,body.data,svc,token.uid,{requestId:body.requestId,emulator:false});if(isAdminOperation(body.operation))await svc.db.collection('audit').add({uid:token.uid,action:body.operation,requestId:body.requestId,at:new Date()});res.status(200).json(result);
    }catch(e){res.status(e instanceof HttpError?e.status:400).json({error:e instanceof HttpError?e.message:'REQUEST_FAILED'});}
  };
}
export default createHandler();
