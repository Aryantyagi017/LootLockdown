"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const career=require("../web/progression");
const {Room,GATES}=require("../server/game");
const today=Date.parse("2026-12-22T10:00:00Z"),tomorrow=today+86400000;
function result(matchId=1,mode="classic",overrides={}){
 return {code:"TESTX",you:"player-a",matchId,mode,results:[{id:"player-a",completed:true,xp:55,reward:25,extracted:true,secured:180,won:false,shoveHits:2,abilitiesUsed:2,sunstoneSecured:true,...overrides}]};
}
test("existing coins/skins and stats survive upgrade; career starts at level one",()=>{
 const p={coins:320,skin:3,unlocked:9,matches:7,wins:2,best:300};
 const c=career.normalize(p,today);
 assert.equal(c.xp,0);assert.equal(career.level(c.xp).number,1);assert.equal(p.coins,320);assert.equal(p.skin,3);assert.equal(p.matches,7);
});
test("mission completion, level bonus and match XP award exactly once per result",()=>{
 const p={coins:10,matches:0,wins:0};
 const first=career.apply(p,result(),today);assert.equal(first.xp,55);assert.equal(first.missionCoins,0);
 const second=career.apply(p,result(2),today);
 assert.equal(second.levelUp,1);assert.equal(second.levelCoins,20);assert.equal(second.missionCoins,80);assert.equal(second.goals.length,3);
 assert.equal(p.coins,160);assert.equal(p.career.xp,110);assert.equal(p.matches,2);assert.equal(p.career.sunstones,2);assert.equal(career.level(p.career.xp).progress,10);
 const old=JSON.stringify(p);assert(career.apply(p,result(2),today).duplicate);assert.equal(JSON.stringify(p),old);
 const third=career.apply(p,result(3),today);assert.equal(third.missionCoins,0);
});
test("daily goals reset at UTC midnight, lifetime career persists and practice cannot advance missions",()=>{
 const p={coins:0};career.apply(p,result(),today);let before=p.career.xp;let next=career.normalize(p,tomorrow);
 assert.equal(next.xp,before);assert.deepEqual(next.daily.progress,{heists:0,secured:0,powers:0});
 career.apply(p,result(2,"practice"),tomorrow);assert.equal(p.career.xp,before+55);assert.deepEqual(p.career.daily.progress,{heists:0,secured:0,powers:0});
 let prev=JSON.stringify(p);career.apply(p,result(3,"classic",{completed:false}),tomorrow);assert.equal(JSON.stringify(p),prev);
});
test("match XP is computed from authoritative server stats, practice pays half, disconnected earns zero",()=>{
 const r=new Room("CAREER",{countdown:0});const a=r.add("A"),b=r.add("B");a.ready=b.ready=true;r.start(a);r.tick(.01);
 r.clock=5;a.x=6;a.y=6;b.x=6.8;b.y=6;r.loot=[r.item("gold",6,6)];r.move(a,0);
 assert.equal(a.lootCollected,25);
 b.bag=[r.item("gem",0,0)];r.recalc(b);assert(r.shove(a));assert.equal(a.shoveHits,1);
 a.ability="shield";assert(r.useAbility(a));assert.equal(a.abilitiesUsed,1);
 a.bag=[r.item("sunstone",0,0)];r.recalc(a);r.loot=[];a.x=GATES[0].x;a.y=GATES[0].y;r.move(a,1.4);assert(a.extracted);
 r.finish("done");let own=r.results.find(x=>x.id===a.id);
 assert.equal(own.xp,79);assert.equal(own.shoveHits,1);assert.equal(own.abilitiesUsed,1);assert.equal(own.sunstoneSecured,true);
 r.mode="practice";r.finish("done");assert.equal(r.results.find(x=>x.id===a.id).xp,39);
 b.connected=false;r.finish("done");assert.equal(r.results.find(x=>x.id===b.id).xp,0);
});
