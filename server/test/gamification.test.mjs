import test from 'node:test';
import assert from 'node:assert/strict';
import { utcDay, weekKey, nextCompletion, SHOP } from '../lib/gamification.mjs';
const blank = () => ({schemaVersion:1,totalXp:0,totalLessons:0,gems:0,streak:0,bestStreak:0,lastDay:null,week:null,weeklyXp:0,weeklyLessons:0,weeklyDays:[],history:[],dailyGoal:1,weeklyGoal:5,leaderboardEnabled:false,restDays:0,activeTheme:null,activeBadge:null});
test('weeks and daily boundaries are derived from server UTC across year changes',()=>{
 assert.equal(weekKey(Date.parse('2027-01-03T23:59:59Z')),'2026-12-28');
 assert.equal(weekKey(Date.parse('2027-01-04T00:00:00Z')),'2027-01-04');
 assert.equal(utcDay(Date.parse('2026-11-29T23:59:59Z')),'2026-11-29');
});
test('daily and weekly quests pay once, rewards are capped, and week rollover preserves progress',()=>{
 let state=blank(),daily={};const now=Date.parse('2026-11-23T12:00:00Z');
 for(let i=0;i<31;i++){const r=nextCompletion(state,daily,10,now);state=r.state;daily=r.daily;}
 assert.equal(state.totalLessons,31);assert.equal(state.totalXp,300);assert.equal(state.gems,2*30+5+20);assert.equal(state.streak,1);
 const monday=nextCompletion(state,{},10,Date.parse('2026-11-30T12:00:00Z'));
 assert.equal(monday.state.weeklyXp,10);assert.equal(monday.state.totalXp,310);assert.equal(monday.state.history[0].xp,300);assert.equal(monday.state.streak,1);
});
test('rest-day token protects one missed day without inventing activity or deleting earned progress',()=>{
 const first=nextCompletion(blank(),{},10,Date.parse('2026-11-23T12:00:00Z')).state;
 const next=nextCompletion({...first,restDays:1},{},10,Date.parse('2026-11-25T12:00:00Z')).state;
 assert.equal(next.streak,2);assert.equal(next.restDays,0);assert.equal(next.weeklyDays.length,2);assert.equal(next.totalXp,20);
 assert.equal(nextCompletion(first,{},10,Date.parse('2026-11-25T12:00:00Z')).state.streak,1);
 assert.ok(SHOP.items.every(i=>Number.isInteger(i.price)&&i.price>0));
});
