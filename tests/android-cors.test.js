"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {createServer}=require("../server/index");
test("bundled Android app origin can preflight and share a multiplayer room with existing browser game",async t=>{
 const config=JSON.parse(fs.readFileSync(path.join(__dirname,"../mobile/capacitor.config.json"),"utf8"));
 const origin=config.server.androidScheme+"://"+config.server.hostname;
 assert.equal(origin,"https://localhost");
 const {server}=createServer();
 await new Promise(r=>server.listen(0,"127.0.0.1",r));t.after(()=>{server.closeAllConnections();server.close()});
 const base="http://127.0.0.1:"+server.address().port;
 const options=origin=>fetch(base+"/api/create",{method:"OPTIONS",headers:{Origin:origin,"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"}});
 const pre=await options(origin);
 assert.equal(pre.status,204);assert.equal(pre.headers.get("access-control-allow-origin"),origin);assert.equal(pre.headers.get("access-control-allow-credentials"),null);
 for(const suspicious of ["http://localhost","https://localhost:1234","https://localhost.evil.test","https://127.0.0.1","null"]){
  const r=await options(suspicious);assert.equal(r.status,403);assert.equal(r.headers.get("access-control-allow-origin"),null);
 }
 async function post(route,data,from){
  const r=await fetch(base+"/api/"+route,{method:"POST",headers:{"Content-Type":"application/json",...(from?{Origin:from}:{})},body:JSON.stringify(data)});
  assert.equal(r.status,200);if(from)assert.equal(r.headers.get("access-control-allow-origin"),from);return r.json();
 }
 const a=await post("create",{name:"Android"},origin),b=await post("join",{name:"Web",code:a.snapshot.code});
 const sync=await post("sync",{token:a.token,seq:1},origin);
 assert.notEqual(a.token,b.token);assert.equal(sync.snapshot.code,b.snapshot.code);assert.deepEqual(sync.snapshot.players.map(p=>p.id),b.snapshot.players.map(p=>p.id));
});
