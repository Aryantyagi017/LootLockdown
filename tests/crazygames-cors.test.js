"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createServer}=require("../server/index");
test("CrazyGames hosted clients can preflight and join the existing API; lookalike origins cannot",async t=>{
 const {server}=createServer();await new Promise(r=>server.listen(0,"127.0.0.1",r));
 t.after(()=>{server.closeAllConnections();server.close()});
 const base="http://127.0.0.1:"+server.address().port;
 const a="https://game-files.crazygames.com",b="https://crazygames.com";
 const preflight=origin=>fetch(base+"/api/create",{method:"OPTIONS",headers:{Origin:origin,"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"}});
 for(const origin of [a,b]){
  const r=await preflight(origin);assert.equal(r.status,204);assert.equal(r.headers.get("access-control-allow-origin"),origin);assert.equal(r.headers.get("vary"),"Origin");assert.match(r.headers.get("access-control-allow-methods"),/POST/);assert.match(r.headers.get("access-control-allow-headers"),/Content-Type/i);
 }
 for(const origin of ["https://crazygames.com.evil.test","http://crazygames.com","https://crazygames.com:1234","null","https://evilcrazygames.com"]){
  const r=await preflight(origin);assert.equal(r.status,403);assert.equal(r.headers.get("access-control-allow-origin"),null);
 }
 async function post(route,data,origin){
  const r=await fetch(base+"/api/"+route,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(data)});assert.equal(r.status,200);assert.equal(r.headers.get("access-control-allow-origin"),origin);return r.json();
 }
 const p=await post("create",{name:"Crazy Alpha"},a);
 const q=await post("join",{name:"Crazy Beta",code:p.snapshot.code},b);
 const sync=await post("sync",{token:p.token,seq:1},a);
 assert.notEqual(p.token,q.token);assert.equal(q.snapshot.code,sync.snapshot.code);assert.deepEqual(q.snapshot.players.map(x=>x.id),sync.snapshot.players.map(x=>x.id));
 const health=await fetch(base+"/api/health");assert.equal((await health.json()).version,"0.3.2");
});
