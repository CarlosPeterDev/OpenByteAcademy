import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readDraftFiles } from '../lib/package.mjs';
import { DEFAULT_REWARDS, validateRewards, lessonReward } from '../lib/rewards.mjs';
import { createHandler } from '../../api/platform.mjs';

test('draft editor validates schema, paths and canonical retry identity', async () => {
  const manifest=JSON.parse(await readFile('fixtures/valid/manifest.json','utf8'));
  const lesson=JSON.parse(await readFile('fixtures/valid/lessons/l1.json','utf8'));
  const files={'manifest.json':manifest,'lessons/l1.json':lesson};
  const first=readDraftFiles(files);
  const reordered={'lessons/l1.json':{blocks:lesson.blocks,title:lesson.title,id:lesson.id},'manifest.json':Object.fromEntries(Object.entries(manifest).reverse())};
  assert.equal(readDraftFiles(reordered).checksum,first.checksum);
  assert.throws(()=>readDraftFiles({...files,'../unsafe.json':{}}));
  assert.throws(()=>readDraftFiles({...files,'lessons/unreferenced.json':lesson}));
  assert.throws(()=>readDraftFiles({...files,'lessons/l1.json':{...lesson,blocks:[{id:'x',type:'html',text:'<script/>'}]}}));
});
test('reward changes never reaward old lessons or retroactively recalculate XP', () => {
  assert.throws(()=>validateRewards({expectedVersion:1,xpPerLesson:1001,milestones:[1]}));
  assert.throws(()=>validateRewards({expectedVersion:1,xpPerLesson:10,milestones:[10,1]}));
  assert.throws(()=>validateRewards({expectedVersion:1,xpPerLesson:10,milestones:[1,1]}));
  const policy=validateRewards({expectedVersion:1,xpPerLesson:25,milestones:[2]});
  const current={completed:['one'],xp:10,achievements:['lessons-1'],policyVersion:1};
  assert.deepEqual(lessonReward(current,['one'],policy),{xp:10,policyVersion:1,achievements:['lessons-1']});
  assert.deepEqual(lessonReward(current,['one','two'],policy),{xp:35,policyVersion:2,achievements:['lessons-1','lessons-2']});
  assert.equal(lessonReward({completed:[],xp:0},['one'],DEFAULT_REWARDS).xp,10);
});
test('new owner operations deny ordinary Google users before any mutation', async () => {
  for (const op of ['validateDraft','saveDraft','draftSource','versions','rewardPolicy','saveRewardPolicy']) {
    let wrote=false;
    const svc={auth:{verifyIdToken:async()=>({uid:'student',email_verified:true,firebase:{sign_in_provider:'google.com'}})},appCheck:{verifyToken:async()=>({appId:'synthetic-app'})},db:{doc:()=>({get:async()=>({data:()=>({uid:'owner',enabled:true,epoch:1})})}),batch:()=>{wrote=true;}}};
    const handler=createHandler(()=>svc,{PLATFORM_ENABLED:'true',APP_CHECK_REQUIRED:'true',FIREBASE_ALLOWED_APP_IDS:'synthetic-app'});
    const res={setHeader(){},status(code){this.code=code;return this;},json(value){this.body=value;}};
    await handler({method:'POST',headers:{'content-type':'application/json',authorization:'Bearer synthetic','x-firebase-appcheck':'synthetic'},body:{operation:op,data:{},requestId:'synthetic-request'}},res);
    assert.equal(res.code,403);assert.equal(wrote,false);
  }
});
