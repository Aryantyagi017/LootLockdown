"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),http=require("node:http");
const {createServer}=require("../server/index");
const wait=ms=>new Promise(r=>setTimeout(r,ms));
class Client{
 constructor(port){this.port=port;this.agent=new http.Agent({keepAlive:true,maxSockets:1});this.token="";this.seq=0;this.snap=null;this.shove=0;}
 req(route,data={}){return new Promise((resolve,reject)=>{const b=JSON.stringify(data);const req=http.request({hostname:"127.0.0.1",port:this.port,path:"/api/"+route,method:"POST",agent:this.agent,headers:{"Content-Type":"application/json","Content-Length":Buffer.byteLength(b)}},res=>{let s="";res.on("data",c=>s+=c);res.on("end",()=>{try{resolve({status:res.statusCode,...JSON.parse(s)})}catch(e){reject(e)}})});req.on("error",reject);req.end(b)})}
 async enter(route,data){let j=await this.req(route,data);assert.equal(j.status,200,j.error);this.token=j.token;this.snap=j.snapshot;return this.snap}
 async sync(command,dx=0,dy=0,extra={}){let j=await this.req("sync",{token:this.token,seq:++this.seq,dx,dy,shoveSeq:this.shove,abilitySeq:0,interactSeq:0,...(command?{command}:{}),...extra});if(j.snapshot)this.snap=j.snapshot;return j}
 self(){return this.snap.players.find(p=>p.id===this.snap.you)}
 close(){this.agent.destroy()}
}
test("two independent HTTP clients share a real room, move, pick up, extract, agree results, rematch",async t=>{
 const {server}=createServer({game:{round:22,countdown:.15}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const port=server.address().port,a=new Client(port),b=new Client(port);
 t.after(()=>{a.close();b.close();server.close()});
 let s=await a.enter("create",{name:"Alpha"});await b.enter("join",{name:"Beta",code:s.code});assert.notEqual(a.token,b.token);assert.notEqual(a.snap.you,b.snap.you);
 await a.sync("ready");await b.sync("ready");await wait(40);let started=await a.sync("start");assert.equal(started.status,200);assert.equal(a.snap.state,"countdown");await wait(220);
 // Distinct connections drive both characters using only movement requests.
 const initialA=a.self();let picked=false,remoteMoved=false;
 for(let i=0;i<25;i++){
  const replies=await Promise.all([a.sync("",1,0),b.sync("",-1,0)]);
  assert(replies.every(r=>r.status===200),"both clients must successfully sync");
  picked=a.self().value>0&&b.self().value>0;
  remoteMoved=b.snap.players.find(p=>p.id===a.snap.you).x>initialA.x;
  if(picked&&remoteMoved)break;
  await wait(80);
 }
 assert(picked,"both clients should actually collect loot");
 assert(remoteMoved,"remote motion must propagate");
 let targetA=[2,9],targetB=[26,9];
 for(let i=0;i<115;i++){
  if(a.snap.state==="results"&&b.snap.state==="results")break;
  const drive=(c,target)=>{let p=c.self(),dx=target[0]-p.x,dy=target[1]-p.y,n=Math.hypot(dx,dy);return n>.28&&!p.extracted?[dx/n,dy/n]:[0,0]};
  let va=drive(a,targetA),vb=drive(b,targetB);
  await Promise.all([a.sync("",...va),b.sync("",...vb)]);await wait(85);
 }
 assert.equal(a.snap.state,"results");assert.equal(b.snap.state,"results");
 assert(a.self().extracted&&b.self().extracted,"both must genuinely extract through gates");
 assert.deepEqual(a.snap.results,b.snap.results);assert(a.snap.results.every(r=>r.secured>0&&r.xp>0&&r.completed===true&&r.lootCollected>0));
 await wait(35);let j=await a.sync("lobby");assert.equal(j.status,200);await wait(35);await b.sync("");assert.equal(a.snap.state,"lobby");assert.equal(b.snap.state,"lobby");
 let invalid=await a.req("sync",{token:"invalid",seq:1});assert.equal(invalid.status,401);
 console.log("NETWORK PROOF",JSON.stringify({room:s.code,clients:[a.snap.you,b.snap.you],remoteMovement:true,extraction:true,sameResults:true,rematchLobby:true}));
});
test("six independent sessions, seventh rejected and host transfer after leave",async t=>{
 const {server}=createServer();await new Promise(r=>server.listen(0,"127.0.0.1",r));const port=server.address().port,clients=Array.from({length:7},()=>new Client(port));t.after(()=>{clients.forEach(c=>c.close());server.close()});
 let a=await clients[0].enter("create",{name:"Host"});for(let i=1;i<6;i++)await clients[i].enter("join",{name:"Friend "+i,code:a.code});let bad=await clients[6].req("join",{code:a.code,name:"Seven"});assert.equal(bad.status,400);assert.match(bad.error,/full/);
 await clients[0].req("leave",{token:clients[0].token});await clients[1].sync("");assert.equal(clients[1].snap.host,clients[1].snap.you);assert.equal(clients[1].snap.players.length,5);
});
test("network shove and dropped treasure synchronize; repeated action sequence does not duplicate spill",async t=>{
 const {server,rooms}=createServer({game:{round:30,countdown:.05}});await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const port=server.address().port,a=new Client(port),b=new Client(port);t.after(()=>{a.close();b.close();server.close()});
 let s=await a.enter("create",{name:"Shove"});await b.enter("join",{name:"Carrier",code:s.code});
 await a.sync("ready");await b.sync("ready");await wait(35);await a.sync("start");await wait(100);
 // Arrange a controlled server-side encounter fixture; real network action and snapshots follow.
 let room=rooms.get(s.code),pa=room.players.find(p=>p.id===a.snap.you),pb=room.players.find(p=>p.id===b.snap.you);pa.x=6;pa.y=6;pb.x=6.8;pb.y=6;pb.bag=[room.item("gold",0,0),room.item("gem",0,0)];room.recalc(pb);room.loot=[];pa.ability="dash";
 a.shove=1;await a.sync("",0,0,{abilitySeq:1});await b.sync("");assert.equal(a.snap.actionFeedback.shove.ok,true);assert.equal(a.snap.actionFeedback.ability.message,"DASH activated!");assert.equal(a.self().dash,true);assert.equal(b.snap.players.find(p=>p.id===pa.id).dash,true);assert.deepEqual(b.snap.actionFeedback,{});let va=a.snap.players.find(p=>p.id===pb.id).value,vb=b.self().value;
 assert.equal(va,vb);assert(va<75);assert(a.snap.loot.length>0);const ids=a.snap.loot.map(x=>x.id).sort();await wait(35);await a.sync("");assert.deepEqual(a.snap.loot.map(x=>x.id).sort(),ids);
 console.log("NETWORK SHOVE PASS",JSON.stringify({carrierValueBefore:75,carrierValueAfter:va,sharedDropIds:ids}));
});
test("two independent network clients agree on arena and Sunstone state",async t=>{
 const {server,rooms}=createServer({game:{round:120,countdown:.05}});await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const a=new Client(server.address().port),b=new Client(server.address().port);t.after(()=>{a.close();b.close();server.close()});
 const s=await a.enter("create",{name:"Host"});await b.enter("join",{name:"Guest",code:s.code});
 await a.sync("ready");await b.sync("ready");await wait(40);
 assert.equal((await b.sync("arena",0,0,{arena:"temple"})).status,400);
 assert.equal((await a.sync("arena",0,0,{arena:"temple"})).status,200);
 await wait(40);await b.sync("");assert.equal(a.snap.mapId,"temple");assert.equal(b.snap.mapId,"temple");
 assert.deepEqual(a.snap.walls,b.snap.walls);assert(a.snap.players.every(p=>!p.ready));
 await a.sync("ready");await wait(40);await b.sync("ready");await wait(40);await a.sync("start");await wait(150);
 const room=rooms.get(s.code);room.clock=room.rush.at-.01;await wait(70);
 await a.sync("");await b.sync("");
 assert.equal(a.snap.state,"playing");assert.deepEqual(a.snap.rush,b.snap.rush);assert.equal(a.snap.rush.state,"loose");
 assert.deepEqual(a.snap.loot.filter(t=>t.kind==="sunstone"),b.snap.loot.filter(t=>t.kind==="sunstone"));
 console.log("TEMPLE NETWORK PASS",JSON.stringify({map:a.snap.mapId,rareLoot:a.snap.rush.value,shared:true}));
});
