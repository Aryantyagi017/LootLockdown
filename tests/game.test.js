"use strict";
const test=require("node:test"),assert=require("node:assert/strict");const{Room,CONFIG,GATES,WALLS,dist}=require("../server/game");
function setup(){const r=new Room("TESTX",{countdown:.1});const a=r.add("A",0),b=r.add("B",1);a.ready=b.ready=true;r.start(a);r.tick(.11);assert.equal(r.state,"playing");return{r,a,b}}
test("room requires two real ready players, host authority, max six",()=>{
 const r=new Room("ROOMX");const a=r.add("Alpha");a.ready=true;assert.throws(()=>r.start(a),/real friend/);
 const b=r.add("Beta");assert.throws(()=>r.start(a),/ready/);b.ready=true;assert.throws(()=>r.start(b),/host/);
 for(let i=0;i<4;i++)r.add("C"+i);assert.throws(()=>r.add("Overflow"),/full/);
});
test("authoritative pickup is exclusive; invalid client fields cannot award treasure",()=>{
 const{r,a,b}=setup();let t=r.item("gem",6,6);r.loot=[t];a.x=b.x=6;a.y=b.y=6;r.move(a,0);r.move(b,0);
 assert.equal(a.value,50);assert.equal(b.value,0);assert.equal(r.loot.length,0);
 r.applyInput(b,{seq:1,dx:100,dy:100,value:99999,secured:99999,weight:99999});assert(Math.hypot(b.dx,b.dy)<=1.001);assert.equal(b.secured,0);assert.equal(b.value,0);
 assert.equal(r.snapshot(a).players.some(q=>"token" in q),false);
});
test("shove spill, cooldown, shield and collection protection",()=>{
 const{r,a,b}=setup();r.clock=10;a.x=6;a.y=6;b.x=6.8;b.y=6;b.bag=[r.item("gold",0,0),r.item("gem",0,0)];r.recalc(b);
 assert(r.shove(a));assert(b.value<75);assert(r.loot.some(t=>t.blockedId===b.id));let v=b.value;assert.equal(r.shove(a),false);assert.equal(b.value,v);
 r.clock=15;b.shieldUntil=20;a.x=b.x-.6;a.y=b.y;b.immuneUntil=0;a.shoveUntil=0;assert.equal(r.shove(a),false);assert.equal(b.value,v);assert.equal(b.shieldUntil,0);
});
test("capacity, gate extraction, score and rematch",()=>{
 const{r,a,b}=setup();r.clock=5;r.remaining=115;a.bag=Array.from({length:3},()=>r.item("relic",0,0));r.recalc(a);a.x=6;a.y=6;r.loot=[r.item("relic",6,6)];r.move(a,0);assert.equal(a.weight,27);assert.equal(r.loot.length,1);
 a.x=GATES[0].x;a.y=GATES[0].y;a.dx=a.dy=0;for(let i=0;i<45;i++)r.move(a,1/30);assert(a.extracted);assert.equal(a.secured,300);
 r.finish("done");assert.equal(r.results[0].id,a.id);assert.equal(r.results[0].won,true);assert.equal(r.results[1].secured,0);
 r.lobby(a);assert.equal(r.state,"lobby");assert.equal(a.ready,false);assert.equal(b.ready,false);
});
test("distinct spawn positions and both exit routes connected",()=>{
 const r=new Room("MAPXX",{countdown:0});for(let i=0;i<6;i++){let p=r.add("P"+i);p.ready=true}r.start(r.players[0]);r.tick(.01);
 assert.equal(new Set(r.players.map(p=>p.x+","+p.y)).size,6);
 for(const p of r.players)for(const g of GATES){
  const q=[[Math.round(p.x),Math.round(p.y)]],seen=new Set(q.map(a=>a.join(",")));let found=false;
  for(let i=0;i<q.length;i++){let [x,y]=q[i];if(Math.hypot(x-g.x,y-g.y)<1.2){found=true;break}for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){let a=x+dx,b=y+dy,k=a+","+b;if(seen.has(k)||r.blocked(a,b,.42))continue;seen.add(k);q.push([a,b])}}
  assert(found,"spawn must reach gate "+g.id);
 }
});
test("host leaves, room continues with new host and no invented winner",()=>{
 const{r,a,b}=setup();r.remove(a);assert.equal(r.host,b.id);assert.equal(r.state,"playing");r.finish("done");assert.equal(r.results.some(x=>x.won),false);r.lobby(b);assert.equal(r.players.length,1);
});
test("both arenas have six clear spawns and connected exit and Sunstone routes",()=>{
 for(const arena of ["vault","temple"]){
  const r=new Room("MAP02",{countdown:0});r.configureArena(arena);
  for(let i=0;i<6;i++)r.add("P"+i).ready=true;
  r.start(r.players[0]);r.tick(.01);
  assert.equal(r.snapshot(r.players[0]).mapId,arena);
  assert.equal(r.snapshot(r.players[0]).barrier.active,false);
  for(const p of r.players){
   assert(!r.blocked(p.x,p.y));
   assert(r.loot.some(t=>dist(t,p)<1&&r.clearLine(p,t)&&!r.blocked(t.x,t.y,.1)));
   const queue=[[Math.round(p.x),Math.round(p.y)]],seen=new Set(queue.map(a=>a.join(",")));
   for(let i=0;i<queue.length;i++){let [x,y]=queue[i];for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){let a=x+dx,b=y+dy,k=a+","+b;if(seen.has(k)||r.blocked(a,b,.42))continue;seen.add(k);queue.push([a,b])}}
   for(const target of [...GATES,r.arena.relic])assert(queue.some(([x,y])=>Math.hypot(x-target.x,y-target.y)<1.2),arena+" unreachable target");
  }
 }
});
test("arena selection is host-only, validates ID, resets readiness and locks in match",()=>{
 const r=new Room("MAP03"),a=r.add("A"),b=r.add("B");a.ready=b.ready=true;
 assert.throws(()=>r.selectArena(b,"temple"),/host/);
 assert.throws(()=>r.selectArena(a,"__proto__"),/Unknown/);
 r.selectArena(a,"temple");assert.equal(r.map,"Sunstone Temple");assert(!a.ready&&!b.ready);
 a.ready=b.ready=true;r.start(a);assert.throws(()=>r.selectArena(a,"vault"),/lobby/);
});
test("Sunstone spawns once, can be carried and extracted for 160, then resets",()=>{
 for(const arena of ["vault","temple"]){
  const r=new Room("RUSHX",{countdown:0}),a=r.add("A"),b=r.add("B");r.configureArena(arena);a.ready=b.ready=true;r.start(a);r.tick(.01);
  assert.equal(r.rushSnapshot().state,"waiting");
  r.loot=[];a.bag=[];r.recalc(a);r.clock=r.rush.at-.01;r.tick(.04);const stone=r.loot.find(t=>t.kind==="sunstone");
  assert(stone);assert.equal(stone.value,160);assert.equal(stone.weight,10);assert.equal(r.rushSnapshot().state,"loose");
  r.loot=[stone];a.x=stone.x;a.y=stone.y;r.move(a,0);assert.equal(a.value,160);assert.equal(r.rushSnapshot().holder,a.id);
  r.tick(.05);assert(!r.loot.some(t=>t.kind==="sunstone"));
  a.x=GATES[0].x;a.y=GATES[0].y;r.loot=[];r.move(a,1.4);assert.equal(a.secured,160);assert.equal(r.rushSnapshot().state,"secured");
  r.finish("done");r.lobby(a);a.ready=b.ready=true;r.start(a);assert.equal(r.rushSnapshot().state,"waiting");
 }
});
