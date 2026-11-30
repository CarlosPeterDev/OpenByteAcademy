import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { FieldPath, FieldValue } from 'firebase-admin/firestore';
import { exact, fail, id } from './security.mjs';

export const SHOP = JSON.parse(readFileSync(new URL('../../schemas/shop-v1.json', import.meta.url), 'utf8'));
export const GAME_OPERATIONS = new Set(['learningStats','setLearningPreferences','weeklyLeaderboard','shopCatalog','buyItem','equipItem']);
const hash = value => createHash('sha256').update(value).digest('hex');
export const utcDay = now => new Date(now).toISOString().slice(0, 10);
export function weekKey(now) {
  const date = new Date(now); date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return utcDay(date);
}
const stamp = () => FieldValue.serverTimestamp();
const stateRef = (db, uid) => db.doc(`users/${uid}/game/state`);
const entryRef = (db, uid, week) => db.doc(`leaderboards/${week}/entries/${hash(uid)}`);
const blank = () => ({schemaVersion:1,totalXp:0,totalLessons:0,gems:0,streak:0,bestStreak:0,lastDay:null,week:null,weeklyXp:0,weeklyLessons:0,weeklyDays:[],history:[],dailyGoal:1,weeklyGoal:5,leaderboardEnabled:false,restDays:0,activeTheme:null,activeBadge:null});

async function readState(t, db, uid) {
  const ref = stateRef(db, uid), doc = await t.get(ref);
  if (doc.exists) return {ref,state:doc.data(),exists:true};
  // One-time bounded migration preserves existing course XP. No historical gems,
  // weekly ranking points or quest rewards are invented from legacy records.
  const legacy = await t.get(db.collection(`users/${uid}/progress`).limit(101));
  if (legacy.size > 100) fail(409,'BOUNDED_MIGRATION_REQUIRED');
  const state = blank();
  for (const row of legacy.docs) {
    const p = row.data();
    if (!Number.isSafeInteger(p.xp ?? 0) || (p.xp ?? 0) < 0 || !Array.isArray(p.completed ?? [])) fail(409,'MIGRATION_DATA_REVIEW_REQUIRED');
    state.totalXp += p.xp ?? 0; state.totalLessons += p.completed?.length ?? 0;
  }
  return {ref,state,exists:false};
}
export function nextCompletion(state, daily, xpPerLesson, now) {
  const day = utcDay(now), week = weekKey(now);
  const next = structuredClone(state), priorWeek = next.week;
  if (priorWeek !== week) {
    if (priorWeek) next.history = [{week:priorWeek,xp:next.weeklyXp,lessons:next.weeklyLessons},...(next.history ?? [])].slice(0,8);
    next.week = week; next.weeklyXp = 0; next.weeklyLessons = 0; next.weeklyDays = [];
  }
  const rewarded = (daily.lessons ?? 0) < 30;
  const xp = rewarded ? xpPerLesson : 0;
  let gems = rewarded ? 2 : 0;
  const yesterday = utcDay(now - 86400000), twoDaysAgo = utcDay(now - 2 * 86400000);
  if (next.lastDay !== day) {
    if (next.lastDay === yesterday) next.streak += 1;
    else if (next.lastDay === twoDaysAgo && next.restDays > 0) { next.streak += 1; next.restDays -= 1; }
    else next.streak = 1;
  }
  next.lastDay = day; next.bestStreak = Math.max(next.bestStreak, next.streak);
  next.totalXp += xp; next.totalLessons += 1; next.weeklyXp += xp; next.weeklyLessons += 1;
  next.weeklyDays = [...new Set([...next.weeklyDays,day])];
  if (rewarded && next.dailyQuestDay !== day) { gems += 5; next.dailyQuestDay = day; }
  if (rewarded && next.weeklyLessons >= 5 && next.weeklyQuestWeek !== week) { gems += 20; next.weeklyQuestWeek = week; }
  if (rewarded && next.weeklyDays.length >= 3 && next.daysQuestWeek !== week) { gems += 15; next.daysQuestWeek = week; }
  next.gems += gems;
  return {state:next,xp,gems,day,week,daily:{lessons:(daily.lessons ?? 0)+1,xp:(daily.xp ?? 0)+xp,gems:(daily.gems ?? 0)+gems}};
}
function leagueEntry(uid, state) {
  return {alias:`Coder-${hash(uid).slice(0,8).toUpperCase()}`,xp:state.weeklyXp,badge:state.activeBadge,updatedAt:stamp()};
}
export async function awardCompletion(t, db, uid, {isNew,xpPerLesson,now=Date.now()}) {
  const current = await readState(t,db,uid);
  if (!isNew) { if (!current.exists) t.set(current.ref,current.state); return {xp:0,gems:0}; }
  const dayRef = db.doc(`users/${uid}/activityDays/${utcDay(now)}`);
  const daily = (await t.get(dayRef)).data() ?? {};
  const result = nextCompletion(current.state,daily,xpPerLesson,now);
  t.set(current.ref,result.state); t.set(dayRef,result.daily);
  if (result.state.leaderboardEnabled) {
    t.set(entryRef(db,uid,result.week),leagueEntry(uid,result.state));
    t.set(db.doc(`users/${uid}/leaderboardWeeks/${result.week}`),{week:result.week});
  }
  return {xp:result.xp,gems:result.gems};
}
export async function gameOperation(op,b,{db},uid,{requestId,now=Date.now()}={}) {
  const day = utcDay(now), week = weekKey(now);
  if (op === 'shopCatalog') { exact(b,[]); return SHOP; }
  if (op === 'learningStats') {
    exact(b,[]);
    const state = await db.runTransaction(async t=>{const value=await readState(t,db,uid);if(!value.exists)t.set(value.ref,value.state);return value.state;});
    const start = utcDay(now - 6 * 86400000);
    const [rows,inventory] = await Promise.all([db.collection(`users/${uid}/activityDays`).orderBy(FieldPath.documentId()).startAt(start).endAt(day).limit(7).get(),db.collection(`users/${uid}/inventory`).limit(20).get()]);
    const days = new Map(rows.docs.map(d=>[d.id,d.data()]));
    const activity = Array.from({length:7},(_,i)=>{const date=utcDay(now-(6-i)*86400000);return {day:date,...(days.get(date)??{lessons:0,xp:0,gems:0})};});
    const sameWeek = state.week === week;
    return {totalXp:state.totalXp,totalLessons:state.totalLessons,gems:state.gems,level:1+Math.floor(state.totalXp/100),levelXp:state.totalXp%100,
      streak:state.lastDay===day||state.lastDay===utcDay(now-86400000)||state.lastDay===utcDay(now-2*86400000)&&state.restDays>0?state.streak:0,bestStreak:state.bestStreak,
      week,weeklyXp:sameWeek?state.weeklyXp:0,weeklyLessons:sameWeek?state.weeklyLessons:0,weeklyDays:sameWeek?state.weeklyDays.length:0,
      dailyGoal:state.dailyGoal,weeklyGoal:state.weeklyGoal,leaderboardEnabled:state.leaderboardEnabled,restDays:state.restDays,
      activeTheme:state.activeTheme,activeBadge:state.activeBadge,ownedItems:inventory.docs.map(d=>d.id),history:state.history,activity,
      quests:[{id:'daily-lesson',title:'Complete a new lesson',progress:days.get(day)?.lessons??0,target:1,reward:5,claimed:state.dailyQuestDay===day},
        {id:'weekly-lessons',title:'Complete five new lessons this week',progress:sameWeek?state.weeklyLessons:0,target:5,reward:20,claimed:state.weeklyQuestWeek===week},
        {id:'weekly-days',title:'Learn on three different days this week',progress:sameWeek?state.weeklyDays.length:0,target:3,reward:15,claimed:state.daysQuestWeek===week}]};
  }
  if (op === 'setLearningPreferences') {
    exact(b,['dailyGoal','weeklyGoal','leaderboardEnabled']);
    if(!Number.isInteger(b.dailyGoal)||b.dailyGoal<1||b.dailyGoal>10||!Number.isInteger(b.weeklyGoal)||b.weeklyGoal<1||b.weeklyGoal>50||typeof b.leaderboardEnabled!=='boolean')fail(400,'INVALID_LEARNING_PREFERENCES');
    return db.runTransaction(async t=>{
      const {ref,state}=await readState(t,db,uid);
      const next={...state,dailyGoal:b.dailyGoal,weeklyGoal:b.weeklyGoal,leaderboardEnabled:b.leaderboardEnabled};
      t.set(ref,next);
      if(b.leaderboardEnabled&&state.week===week&&state.weeklyXp>0){t.set(entryRef(db,uid,week),leagueEntry(uid,next));t.set(db.doc(`users/${uid}/leaderboardWeeks/${week}`),{week});}
      else t.delete(entryRef(db,uid,week));
      return {saved:true};
    });
  }
  if (op === 'weeklyLeaderboard') {
    exact(b,[]);
    const {state}=await db.runTransaction(t=>readState(t,db,uid));
    if(!state.leaderboardEnabled)return {joined:false,week,rows:[],ownXp:state.week===week?state.weeklyXp:0};
    const rows=await db.collection(`leaderboards/${week}/entries`).orderBy('xp','desc').limit(20).get();
    return {joined:true,week,ownXp:state.week===week?state.weeklyXp:0,rows:rows.docs.map((d,i)=>({rank:i+1,alias:d.data().alias,xp:d.data().xp,badge:d.data().badge,isYou:d.id===hash(uid)}))};
  }
  if (op === 'buyItem') {
    exact(b,['itemId','expectedPrice']);const item=SHOP.items.find(i=>i.id===b.itemId);
    if(!item||!id(requestId))fail(400,'INVALID_SHOP_REQUEST');
    if(b.expectedPrice!==item.price)fail(409,'SHOP_PRICE_CHANGED');
    return db.runTransaction(async t=>{
      const request=db.doc(`users/${uid}/shopRequests/${requestId}`),inventory=db.doc(`users/${uid}/inventory/${item.id}`);
      const [previous,owned,current]=await Promise.all([t.get(request),t.get(inventory),readState(t,db,uid)]);
      if(previous.exists){if(previous.data().itemId!==item.id)fail(409,'IDEMPOTENCY_CONFLICT');return previous.data().result;}
      if(item.kind!=='restDay'&&owned.exists)return {status:'already_owned'};
      if(item.kind==='restDay'&&current.state.restDays>=2)fail(409,'REST_DAY_LIMIT');
      if(current.state.gems<item.price)fail(409,'INSUFFICIENT_GEMS');
      const next={...current.state,gems:current.state.gems-item.price};if(item.kind==='restDay')next.restDays+=1;
      const result={status:'purchased',itemId:item.id,gems:next.gems};
      t.set(current.ref,next);t.set(inventory,{itemId:item.id,kind:item.kind,purchasedAt:stamp()});
      t.create(request,{itemId:item.id,result,at:stamp()});return result;
    });
  }
  if (op === 'equipItem') {
    exact(b,['itemId']);const item=SHOP.items.find(i=>i.id===b.itemId);
    if(!item||item.kind==='restDay')fail(400,'INVALID_EQUIPMENT');
    return db.runTransaction(async t=>{
      const [{ref,state},owned]=await Promise.all([readState(t,db,uid),t.get(db.doc(`users/${uid}/inventory/${item.id}`))]);
      if(!owned.exists)fail(403,'ITEM_NOT_OWNED');
      const next={...state,[item.kind==='editorTheme'?'activeTheme':'activeBadge']:item.id};t.set(ref,next);
      if(next.leaderboardEnabled&&next.week===week&&next.weeklyXp>0)t.set(entryRef(db,uid,week),leagueEntry(uid,next));
      return {equipped:item.id};
    });
  }
  fail(404,'OPERATION_NOT_FOUND');
}
export async function removeLeaderboardEntries(db,uid) {
  const rows=await db.collection(`users/${uid}/leaderboardWeeks`).limit(50).get();
  const batch=db.batch();for(const row of rows.docs){batch.delete(entryRef(db,uid,row.id));batch.delete(row.ref);}if(!rows.empty)await batch.commit();
  return rows.size===50;
}
