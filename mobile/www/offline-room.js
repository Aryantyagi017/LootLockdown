/* Generated from Loot Lockdown v0.3 server/game.js for offline CPU practice only. */
(function(){
"use strict";
const crypto={
 randomBytes(n){const v=new Uint8Array(n);globalThis.crypto.getRandomValues(v);return{toString(){return Array.from(v,x=>x.toString(16).padStart(2,"0")).join("")}}},
 randomInt(min,max){const v=new Uint32Array(1);globalThis.crypto.getRandomValues(v);return min+v[0]%(max-min)}
};
const CONFIG=Object.freeze({width:28,height:18,round:120,countdown:3,capacity:32,pickupRadius:.76,baseSpeed:4.5,slowdown:.37,shoveRadius:1.58,shoveCooldown:2.3,immunity:1.4,extractHold:1.35});
const WALLS=Object.freeze([
 {x:4,y:2,w:.55,h:5.0},{x:4,y:10.4,w:.55,h:5.6},
 {x:11,y:0,w:.6,h:4.6},{x:11,y:7.3,w:.6,h:3.3},{x:11,y:13.6,w:.6,h:4.4},
 {x:17,y:0,w:.6,h:4.6},{x:17,y:7.3,w:.6,h:3.3},{x:17,y:13.6,w:.6,h:4.4},
 {x:23.4,y:2,w:.55,h:5},{x:23.4,y:10.4,w:.55,h:5.6},
 {x:7.1,y:4.5,w:3.9,h:.6},{x:17.6,y:4.5,w:3.8,h:.6},
 {x:7.1,y:12.9,w:3.9,h:.6},{x:17.6,y:12.9,w:3.8,h:.6},
 {x:13.0,y:7.7,w:2.0,h:2.6}
]);
const GATES=Object.freeze([{id:"A",x:2,y:9,r:1.5,closes:10},{id:"B",x:26,y:9,r:1.5,closes:0}]);
const SWITCHES=Object.freeze([{id:"west",x:9.5,y:6.3},{id:"east",x:19,y:11.5}]);
const BARRIER={x:13.65,y:4.95,w:.7,h:1.8};
const LASERS=Object.freeze([{x:6.2,y:8.2,w:3.7,h:.55,offset:0},{x:18.1,y:9.25,w:3.8,h:.55,offset:2.8}]);
const SPOTS=[[2,2],[26,16],[26,2],[2,16],[8,9],[20,9]];
const TEMPLE_WALLS=[
 {x:5.3,y:1.9,w:1,h:4.3},{x:5.3,y:11.8,w:1,h:4.3},
 {x:21.7,y:1.9,w:1,h:4.3},{x:21.7,y:11.8,w:1,h:4.3},
 {x:8.5,y:4,w:4,h:.8},{x:15.5,y:13.2,w:4,h:.8},
 {x:8.5,y:13.2,w:2.8,h:.8},{x:16.7,y:4,w:2.8,h:.8},
 {x:12.2,y:6.5,w:1.1,h:5},{x:15,y:6.5,w:1.1,h:5},
 {x:10.1,y:8.2,w:1.2,h:1.2},{x:16.8,y:8.2,w:1.2,h:1.2}
];
const ARENAS=Object.freeze({
 vault:Object.freeze({id:"vault",name:"Golden Vault",walls:WALLS,gates:GATES,switches:SWITCHES,barrier:BARRIER,lasers:LASERS,spawns:SPOTS,relic:{x:14,y:12}}),
 temple:Object.freeze({id:"temple",name:"Sunstone Temple",walls:TEMPLE_WALLS,gates:GATES,switches:[{id:"west",x:10,y:6.1},{id:"east",x:18.5,y:12}],barrier:{x:13.3,y:8.9,w:1.7,h:.45},lasers:[{x:7.1,y:8.6,w:2.8,h:.5,offset:1.4},{x:18.2,y:9.8,w:3.2,h:.5,offset:3.6}],spawns:SPOTS,relic:{x:14.1,y:5.3}})
});
const KINDS=Object.freeze({coin:{value:10,weight:1},gold:{value:25,weight:3},gem:{value:50,weight:5},relic:{value:100,weight:9},sunstone:{value:160,weight:10}});
const POWERS=["dash","shield","magnet"];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const hypot=Math.hypot;
const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
const token=()=>crypto.randomBytes(24).toString("hex");
function seedRng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function safeName(name){return String(name||"Raider").normalize("NFKC").replace(/[^\p{L}\p{N} ._-]/gu,"").trim().slice(0,18)||"Raider"}
function inside(x,y,r,pad=0){return x>=r.x-pad&&x<=r.x+r.w+pad&&y>=r.y-pad&&y<=r.y+r.h+pad}
function makePlayer(name,skin=0,bot=false){
 return {id:crypto.randomBytes(8).toString("hex"),token:token(),name:safeName(name),skin:clamp(Number.isInteger(skin)?skin:0,0,5),bot,ready:bot,connected:true,lastSeen:0,
 x:0,y:0,dx:0,dy:0,dir:0,seq:0,inputUntil:0,shoveSeq:0,abilitySeq:0,interactSeq:0,
 bag:[],value:0,weight:0,secured:0,stolen:0,extracted:false,extractAt:null,gateProgress:0,
 ability:"",dashUntil:0,shieldUntil:0,magnetUntil:0,shoveUntil:0,immuneUntil:0,stunUntil:0,pickupUntil:0,trapUntil:0,botPlan:null,think:0};
}
class Room{
 constructor(code,options={}){
  this.code=code;this.options={...CONFIG,...options};this.players=[];this.host="";this.state="lobby";this.matchId=0;this.clock=0;this.remaining=0;this.seed=0;this.rng=Math.random;this.loot=[];this.powers=[];this.events=[];this.nextId=1;this.barrierUntil=0;this.arena=ARENAS.vault;this.map=this.arena.name;this.rush=null;this.mode="classic";this.created=Date.now();this.lastActivity=Date.now();this.results=[];this.nextLoot=0;this.nextPower=0;this.endReason="";
 }
 configureArena(id){
  if(typeof id!=="string"||!Object.prototype.hasOwnProperty.call(ARENAS,id))throw new Error("Unknown arena.");
  this.arena=ARENAS[id];this.map=this.arena.name;
 }
 selectArena(p,id){
  if(this.state!=="lobby"||p.id!==this.host)throw new Error("Only the host can change arena in the lobby.");
  if(id===this.arena.id)return;
  this.configureArena(id);for(const q of this.players)q.ready=q.bot;
  this.event("map",p.id,"Arena changed to "+this.map);
 }
 add(name,skin,bot=false){
  if(this.state!=="lobby")throw new Error("Match in progress. Join after it ends.");
  if(this.players.length>=6)throw new Error("Room is full.");
  const p=makePlayer(name,skin,bot);p.lastSeen=Date.now();this.players.push(p);
  if(!this.host&&!bot)this.host=p.id;return p;
 }
 remove(p){
  p.connected=false;p.dx=p.dy=0;if(this.state==="lobby"||this.state==="results"){this.players=this.players.filter(x=>x!==p);if(this.host===p.id)this.host=this.players.find(x=>!x.bot&&x.connected)?.id||"";return;}
  if(this.host===p.id)this.host=this.players.find(x=>!x.bot&&x.connected)?.id||"";
  if(!p.extracted){p.bag.forEach((t,i)=>this.drop(t,p, i, null));p.bag=[];this.recalc(p);}
  this.event("leave",p.id,p.name+" left");
 }
 lobby(p){if(this.state!=="results")throw new Error("Match is not finished.");
  if(p.id!==this.host)throw new Error("Only the host opens the next lobby.");
  this.state="lobby";this.players=this.players.filter(x=>x.connected);for(const q of this.players)q.ready=q.bot;
  this.results=[];this.rush=null;this.event("lobby",p.id,"Ready for another heist");
 }
 start(p){
  if(this.state!=="lobby")throw new Error("Not in lobby.");
  if(p.id!==this.host)throw new Error("Only the host can start.");
  const real=this.players.filter(x=>!x.bot&&x.connected);
  if(this.mode==="classic"&&real.length<2)throw new Error("Invite at least one real friend.");
  if(real.length<1||real.some(x=>!x.ready))throw new Error("All real players must be ready.");
  this.matchId++;this.state="countdown";this.clock=-this.options.countdown;this.remaining=this.options.round;
  this.seed=crypto.randomInt(1,2147483647);this.rng=seedRng(this.seed);this.loot=[];this.powers=[];this.events=[];this.nextId=1;this.barrierUntil=0;this.results=[];this.endReason="";this.rush=this.options.round>=50?{id:null,at:Math.min(38,this.options.round*.42)}:null;
  this.players.forEach((q,i)=>{
   q.x=this.arena.spawns[i][0];q.y=this.arena.spawns[i][1];q.dx=q.dy=0;q.dir=0;q.inputUntil=0;q.bag=[];q.value=q.weight=q.secured=q.stolen=0;
   q.extracted=false;q.extractAt=null;q.gateProgress=0;q.ability="";q.dashUntil=q.shieldUntil=q.magnetUntil=q.shoveUntil=q.immuneUntil=q.stunUntil=q.pickupUntil=q.trapUntil=0;
   q.botPlan=null;q.think=0;q.actionFeedback={};q.lootCollected=0;q.shoveHits=0;q.abilitiesUsed=0;
  });
  // Spawn deterministic starter loot near each hunter, then weighted random loot.
  this.players.forEach(q=>{this.loot.push(this.item("gold",q.x+(q.x<14?.85:-.85),q.y));});
  for(let i=0;i<47;i++)this.spawnLoot(i%12===0?"relic":i%4===0?"gem":i%3===0?"gold":"coin");
  for(let i=0;i<5;i++)this.spawnPower();
  this.nextLoot=9;this.nextPower=12;
  this.event("start",p.id,"The vault is open");
 }
 item(kind,x,y){return{id:this.nextId++,kind,value:KINDS[kind].value,weight:KINDS[kind].weight,x,y,available:0,blockedId:"",blockedUntil:0}}
 obstacles(){return this.barrierUntil>Math.max(0,this.clock)?[...this.arena.walls,this.arena.barrier]:this.arena.walls}
 blocked(x,y,pad=.36){return x<.55||y<.55||x>CONFIG.width-.55||y>CONFIG.height-.55||this.obstacles().some(r=>inside(x,y,r,pad))}
 clearLine(a,b){let d=dist(a,b),steps=Math.max(1,Math.ceil(d/.25));for(let i=1;i<steps;i++)if(this.blocked(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps,.1))return false;return true}
 randomPoint(){for(let i=0;i<200;i++){let x=1.2+this.rng()*25.6,y=1.1+this.rng()*15.8;if(!this.blocked(x,y,.6)&&this.arena.gates.every(g=>dist({x,y},g)>2.1)&&this.loot.every(t=>dist(t,{x,y})>.5))return{x,y};}return{x:14,y:2};}
 spawnLoot(kind){const {x,y}=this.randomPoint();this.loot.push(this.item(kind,x,y));}
 spawnPower(){let {x,y}=this.randomPoint();this.powers.push({id:this.nextId++,kind:POWERS[Math.floor(this.rng()*POWERS.length)],x,y});}
 drop(t,p,i,attacker){
  let angle=this.rng()*Math.PI*2, d=.8+this.rng()*.45,x=p.x+Math.cos(angle)*d,y=p.y+Math.sin(angle)*d;
  if(this.blocked(x,y,.1)){x=p.x;y=p.y;}
  this.loot.push({...t,x,y,available:this.clock+.23,blockedId:p.id,blockedUntil:this.clock+1.15,stolenFrom:p.id,stolenBy:attacker?.id||""});
 }
 recalc(p){p.value=p.bag.reduce((n,t)=>n+t.value,0);p.weight=p.bag.reduce((n,t)=>n+t.weight,0)}
 event(kind,id,text,x=0,y=0){this.events.push({id:this.nextId++,kind,actor:id,text,x,y,at:this.clock});if(this.events.length>12)this.events.shift();}
 applyInput(p,data){
  p.lastSeen=Date.now();this.lastActivity=p.lastSeen;
  if(!p.connected)throw new Error("Disconnected.");
  const seq=Number(data.seq);
  if(Number.isSafeInteger(seq)&&seq>p.seq&&seq-p.seq<100000){
   p.seq=seq;
   let x=Number(data.dx),y=Number(data.dy);if(!Number.isFinite(x)||!Number.isFinite(y)){x=y=0}
   const n=Math.max(1,hypot(x,y));p.dx=clamp(x/n,-1,1);p.dy=clamp(y/n,-1,1);p.inputUntil=this.clock+.28;
  }
  if(this.state!=="playing"||p.extracted)return;
  for(const [field,fn] of [["shoveSeq",()=>this.shove(p)],["abilitySeq",()=>this.useAbility(p)],["interactSeq",()=>this.interact(p)]]){
   let n=Number(data[field]);if(Number.isSafeInteger(n)&&n>p[field]&&n-p[field]<100000){
    p[field]=n;
    const key=field==="shoveSeq"?"shove":field==="abilitySeq"?"ability":"interact";
    const ability=p.ability, cooling=p.shoveUntil>this.clock, stunned=p.stunUntil>this.clock;
    const ok=fn();
    const message=key==="shove"?(ok?"Shove hit!":stunned?"Stunned · try again":cooling?"Shove cooling down":"Shove used · no vulnerable opponent in reach"):
     key==="ability"?(ok?ability.toUpperCase()+" activated!":stunned?"Stunned · try again":"Collect a power-up first"):
     ok?"Shortcut switched":stunned?"Stunned · try again":"Switch unavailable · move closer";
    p.actionFeedback??={};p.actionFeedback[key]={seq:n,ok,message};
   }
  }
 }
 shove(p){
  if(p.shoveUntil>this.clock||p.stunUntil>this.clock)return false;p.shoveUntil=this.clock+CONFIG.shoveCooldown;
  const targets=this.players.filter(q=>q!==p&&q.connected&&!q.extracted&&q.immuneUntil<=this.clock&&dist(p,q)<=CONFIG.shoveRadius&&this.clearLine(p,q)).sort((a,b)=>dist(p,a)-dist(p,b));
  this.event("shove",p.id,"",p.x,p.y);
  const q=targets[0];if(!q)return false;
  if(q.shieldUntil>Math.max(0,this.clock)){q.shieldUntil=0;q.immuneUntil=this.clock+CONFIG.immunity;this.event("block",q.id,q.name+" blocked a shove",q.x,q.y);return false}
  q.immuneUntil=this.clock+CONFIG.immunity;q.stunUntil=this.clock+.32;
  const items=[...q.bag].sort((a,b)=>a.value-b.value);let lost=0,target=Math.ceil(q.value*.28);
  for(const t of items){if(lost>=target)break;lost+=t.value;q.bag=q.bag.filter(v=>v.id!==t.id);this.drop(t,q,lost,p);}
  this.recalc(q);p.shoveHits=(p.shoveHits||0)+1;
  const d=Math.max(.01,dist(p,q)),nx=q.x+(q.x-p.x)/d*.46,ny=q.y+(q.y-p.y)/d*.46;if(!this.blocked(nx,ny)){q.x=nx;q.y=ny;}
  if(lost)this.event("spill",p.id,p.name+" spilled "+lost+" from "+q.name,q.x,q.y);
  return true;
 }
 useAbility(p){
  if(!p.ability||p.stunUntil>this.clock)return false;
  const a=p.ability;p.ability="";p.abilitiesUsed=(p.abilitiesUsed||0)+1;
  if(a==="dash")p.dashUntil=this.clock+1.2;if(a==="shield")p.shieldUntil=this.clock+6;if(a==="magnet")p.magnetUntil=this.clock+5;
  this.event("ability",p.id,p.name+" used "+a,p.x,p.y);return true;
 }
 interact(p){
  const s=this.arena.switches.find(q=>dist(p,q)<1.2);if(!s||p.stunUntil>this.clock)return false;
  if(this.barrierUntil>this.clock){this.barrierUntil=0;this.event("switch",p.id,"Shortcut reopened",s.x,s.y)}
  else {if(this.players.some(q=>q.connected&&!q.extracted&&inside(q.x,q.y,this.arena.barrier,.45)))return false;
  this.barrierUntil=this.clock+5;this.event("switch",p.id,"Shortcut locked for 5s",s.x,s.y)}
  return true;
 }
 laserState(l){const t=((this.clock+l.offset)%7+7)%7;return t<3.6?"off":t<4.8?"warn":"on"}
 gateOpen(g){return this.remaining>0&&this.remaining>g.closes}
 move(p,dt){
  if(p.stunUntil<=this.clock&&(p.inputUntil>=this.clock||p.bot)){
   let speed=CONFIG.baseSpeed*(1-CONFIG.slowdown*clamp(p.weight/CONFIG.capacity,0,1))*(p.dashUntil>this.clock?1.75:1);
   let vx=p.dx*speed*dt,vy=p.dy*speed*dt;
   if(!this.blocked(p.x+vx,p.y))p.x+=vx;if(!this.blocked(p.x,p.y+vy))p.y+=vy;if(hypot(vx,vy)>.00001)p.dir=Math.atan2(vy,vx);
  }
  let laser=this.arena.lasers.find(l=>this.laserState(l)==="on"&&inside(p.x,p.y,l,.12));
  if(laser&&p.trapUntil<=this.clock){p.trapUntil=this.clock+1.5;if(p.shieldUntil>this.clock)p.shieldUntil=0;else p.stunUntil=this.clock+.55;this.event("zap",p.id,p.name+" hit a scanner",p.x,p.y)}
  if(p.pickupUntil<=this.clock){
   const radius=p.magnetUntil>this.clock?2.3:CONFIG.pickupRadius;
   const list=this.loot.filter(t=>t.available<=this.clock&&(t.blockedId!==p.id||t.blockedUntil<=this.clock)&&p.weight+t.weight<=CONFIG.capacity&&dist(p,t)<=radius&&this.clearLine(p,t)).sort((a,b)=>dist(p,a)-dist(p,b));
   if(list.length){const t=list[0];this.loot=this.loot.filter(q=>q.id!==t.id);p.bag.push(t);p.lootCollected=(p.lootCollected||0)+t.value;this.recalc(p);p.pickupUntil=this.clock+.10;if(t.stolenBy===p.id&&t.stolenFrom!==p.id)p.stolen+=t.value;this.event("pickup",p.id,"+"+t.value,t.x,t.y);if(t.kind==="sunstone")this.event("rushClaim",p.id,p.name+" grabbed the Sunstone!",t.x,t.y);}
  }
  if(!p.ability){const t=this.powers.find(t=>dist(p,t)<.74&&this.clearLine(p,t));if(t){p.ability=t.kind;this.powers=this.powers.filter(q=>q!==t);this.event("power",p.id,p.name+" found "+t.kind,t.x,t.y)}}
  const g=this.arena.gates.find(g=>this.gateOpen(g)&&dist(p,g)<g.r);
  if(g&&p.value>0){p.gateProgress+=dt;if(p.gateProgress>=CONFIG.extractHold){p.secured=p.value;p.extracted=true;p.extractAt=this.clock;p.gateProgress=CONFIG.extractHold;p.dx=p.dy=0;this.event("extract",p.id,p.name+" escaped with "+p.secured,p.x,p.y);}}
  else p.gateProgress=0;
 }
 // A compact grid search keeps practice bots out of walls and follows changing obstacles.
 path(a,b){
  const point=(x,y)=>[Math.round(x),Math.round(y)],s=point(a.x,a.y),goal=point(b.x,b.y),k=(x,y)=>x+","+y;
  let q=[s],seen=new Map([[k(...s),null]]),idx=0,reached=null;
  while(idx<q.length&&idx<1100){let c=q[idx++];if(hypot(c[0]-goal[0],c[1]-goal[1])<=1){reached=c;break}
   for(const d of [[1,0],[-1,0],[0,1],[0,-1]]){let x=c[0]+d[0],y=c[1]+d[1],key=k(x,y);if(seen.has(key)||this.blocked(x,y,.42))continue;seen.set(key,c);q.push([x,y]);}}
  if(!reached)return b;let route=[];for(let c=reached;c;c=seen.get(k(...c)))route.unshift(c);
  let next=route.length>1?route[1]:goal;return{x:next[0],y:next[1]};
 }
 bot(p){
  if(this.clock>=p.think||!p.botPlan){p.think=this.clock+.40+this.rng()*.30;let wantExit=(this.remaining<25&&p.value>0)||p.weight>25;
   let goal=wantExit?this.arena.gates.filter(g=>this.gateOpen(g)).sort((a,b)=>dist(a,p)-dist(b,p))[0]:this.loot.filter(x=>x.weight+p.weight<=CONFIG.capacity).sort((a,b)=>dist(a,p)-dist(b,p))[0];
   if(!goal)goal=this.arena.gates.find(g=>this.gateOpen(g));if(!goal)return;
   p.botPlan=this.clearLine(p,goal)?goal:this.path(p,goal);
   const close=this.players.find(q=>q!==p&&q.connected&&!q.extracted&&q.value>0&&dist(p,q)<1.2);if(close&&this.rng()>.35)this.shove(p);
   if(p.ability&&(p.weight>12||this.remaining<20||this.rng()>.78))this.useAbility(p);
  }
  let v=p.botPlan;if(v){let dx=v.x-p.x,dy=v.y-p.y,n=Math.max(.1,hypot(dx,dy));p.dx=dx/n;p.dy=dy/n;if(n<.25)p.think=0;}
 }
 tick(dt,now=Date.now()){
  const stale=this.options.disconnectMs||18000;
  for(const p of [...this.players])if(!p.bot&&p.connected&&now-p.lastSeen>stale)this.remove(p);
  if(this.state==="lobby"||this.state==="results")return;
  const active=this.players.filter(p=>p.connected);
  if(active.filter(p=>!p.bot).length===0){this.finish("All real players left");return}
  if(this.state==="countdown"){this.clock+=dt;if(this.clock>=0){this.clock=0;this.state="playing";}return}
  this.clock+=dt;this.remaining=Math.max(0,this.options.round-this.clock);
  if(this.rush&&this.rush.id===null&&this.clock>=this.rush.at){
   const pos=this.arena.relic,spot=this.blocked(pos.x,pos.y,.6)?this.randomPoint():pos;
   const stone=this.item("sunstone",spot.x,spot.y);this.rush.id=stone.id;this.loot.push(stone);
   this.event("rush","", "SUNSTONE RUSH · 160 loot, 10 weight",stone.x,stone.y);
  }
  if(this.clock>=this.nextLoot&&this.loot.length<65){this.spawnLoot(this.rng()<.4?"gem":"gold");this.nextLoot=this.clock+5;}
  if(this.clock>=this.nextPower&&this.powers.length<5){this.spawnPower();this.nextPower=this.clock+6;}
  // Alternate processing order to avoid one fixed player always winning contested pickups.
  const offset=Math.floor(this.clock*30)%Math.max(1,active.length);
  for(let i=0;i<active.length;i++){let p=active[(i+offset)%active.length];if(p.extracted)continue;if(p.bot)this.bot(p);this.move(p,dt)}
  if(this.remaining<=0||active.every(p=>p.extracted))this.finish(this.remaining<=0?"Lockdown complete":"Everyone evacuated");
 }
 finish(reason){
  this.state="results";this.remaining=Math.max(0,this.remaining);this.endReason=reason;
  this.results=this.players.map(p=>({id:p.id,name:p.name,skin:p.skin,bot:p.bot,secured:p.secured,stolen:p.stolen,extracted:p.extracted,extractAt:p.extractAt??9999,reward:p.extracted?10+Math.floor(p.secured/10):3,completed:p.connected&&!p.bot,lootCollected:p.lootCollected||0,shoveHits:p.shoveHits||0,abilitiesUsed:p.abilitiesUsed||0,sunstoneSecured:p.extracted&&p.bag.some(t=>t.kind==="sunstone")})).sort((a,b)=>b.secured-a.secured||a.extractAt-b.extractAt||a.id.localeCompare(b.id)).map((p,i)=>({...p,rank:p.secured>0?i+1:0,won:i===0&&p.secured>0}));
  if(this.results[0]?.won)this.results[0].reward+=25;
  // Only server-observed match actions count. CPU and disconnected players earn no career XP.
  for(const r of this.results){
   const base=15+(r.extracted?10:0)+Math.min(60,Math.floor(r.secured/8))+Math.min(10,2*r.shoveHits)+Math.min(5,2*r.abilitiesUsed)+(r.won?20:0)+(r.sunstoneSecured?10:0);
   r.xp=r.completed?(this.mode==="practice"?Math.floor(base*.5):base):0;
  }
  this.event("finish","",reason);
 }
 rushSnapshot(){
  if(!this.rush)return null;
  if(this.rush.id===null)return {state:"waiting",seconds:Math.max(0,this.rush.at-Math.max(0,this.clock))};
  const item=this.loot.find(t=>t.id===this.rush.id);
  if(item)return {state:"loose",x:item.x,y:item.y,value:item.value};
  const holder=this.players.find(p=>p.bag.some(t=>t.id===this.rush.id));
  if(holder)return {state:holder.extracted?"secured":"carried",holder:holder.id,name:holder.name,value:160};
  return {state:"secured",value:160};
 }
 snapshot(p){
  return {code:this.code,you:p.id,host:this.host,state:this.state,mode:this.mode,map:this.map,mapId:this.arena.id,rush:this.rushSnapshot(),actionFeedback:p.actionFeedback||{},matchId:this.matchId,remaining:this.remaining,countdown:Math.max(0,-this.clock),clock:this.clock,seed:this.seed,reason:this.endReason,width:CONFIG.width,height:CONFIG.height,
   walls:this.arena.walls,barrier:{...this.arena.barrier,active:this.barrierUntil>Math.max(0,this.clock)},switches:this.arena.switches,
   gates:this.arena.gates.map(g=>({...g,open:this.gateOpen(g),warning:this.remaining<20&&this.remaining>g.closes})),
   lasers:this.arena.lasers.map(l=>({...l,state:this.laserState(l)})),loot:this.loot.map(({id,kind,value,weight,x,y,available})=>({id,kind,value,weight,x,y,available})),powers:this.powers,
   players:this.players.map(q=>({id:q.id,name:q.name,skin:q.skin,bot:q.bot,ready:q.ready,connected:q.connected,x:q.x,y:q.y,dir:q.dir,value:q.value,weight:q.weight,secured:q.secured,stolen:q.stolen,extracted:q.extracted,gateProgress:q.gateProgress,ability:q.ability,shield:q.shieldUntil>Math.max(0,this.clock),dash:q.dashUntil>Math.max(0,this.clock),magnet:q.magnetUntil>Math.max(0,this.clock),stunned:q.stunUntil>Math.max(0,this.clock),shove:Math.max(0,q.shoveUntil-Math.max(0,this.clock))})),
   events:this.events,results:this.results};
 }
}
globalThis.LootOfflineRoom=Room;

})();
