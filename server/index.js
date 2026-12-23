"use strict";
const http=require("node:http"),crypto=require("node:crypto"),fs=require("node:fs"),path=require("node:path");
const {Room}=require("./game");
const WEB=path.resolve(__dirname,"../web");
const files={"/":"index.html","/index.html":"index.html","/styles.css":"styles.css","/client.js":"client.js","/progression.js":"progression.js","/icon.png":"icon.png"};
const apiPaths=new Set(["/api/create","/api/join","/api/sync","/api/leave","/api/health"]);
function approvedClientOrigin(origin){
 if(origin==="https://localhost")return true; // Capacitor Android local application origin; no cookie credentials.
 if(typeof origin!=="string")return false;
 try{const u=new URL(origin);return u.protocol==="https:"&&u.origin===origin&&(!u.port||u.port==="443")&&(u.hostname==="crazygames.com"||u.hostname.endsWith(".crazygames.com"));}catch{return false}
}
const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".png":"image/png"};
function createServer(options={}){
 const rooms=new Map(),sessions=new Map(),rate=new Map();
 const maxRooms=options.maxRooms||80;
 function code(){const a="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";let s;do{s="";for(let i=0;i<5;i++)s+=a[crypto.randomInt(a.length)]}while(rooms.has(s));return s;}
 function respond(res,status,obj){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});res.end(JSON.stringify(obj));}
 async function body(req){let chunks=[],len=0;for await(const c of req){len+=c.length;if(len>8192)throw new Error("Request too large.");chunks.push(c)}const value=JSON.parse(Buffer.concat(chunks).toString("utf8")||"{}");if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Invalid request.");return value}
 const server=http.createServer(async(req,res)=>{
  try{
   const pathname=new URL(req.url,"http://localhost").pathname;
   if(apiPaths.has(pathname)){
    const allowed=approvedClientOrigin(req.headers.origin);
    res.setHeader("Vary","Origin");
    if(allowed){
     res.setHeader("Access-Control-Allow-Origin",req.headers.origin);
     res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");
     res.setHeader("Access-Control-Allow-Headers","Content-Type");
     res.setHeader("Access-Control-Max-Age","600");
    }
    if(req.method==="OPTIONS"){res.writeHead(allowed?204:403);res.end();return}
   }
   if(req.method==="GET"&&pathname==="/api/health"){respond(res,200,{ok:true,rooms:rooms.size,protocol:2,version:"0.3.2"});return}
   if(req.method==="GET"&&files[pathname]){
    let f=path.join(WEB,files[pathname]);res.writeHead(200,{"Content-Type":types[path.extname(f)],"Cache-Control":"no-cache","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'","Referrer-Policy":"no-referrer"});
    fs.createReadStream(f).on("error",()=>res.destroy()).pipe(res);return;
   }
   if(req.method!=="POST"||!["/api/create","/api/join","/api/sync","/api/leave"].includes(pathname)){respond(res,404,{error:"Not found"});return}
   const now=Date.now(),ip=req.socket.remoteAddress||"unknown";
   let r=rate.get(ip);if(!r||now-r.start>1000){r={start:now,n:0,creates:0};rate.set(ip,r)}
   if(++r.n>150){respond(res,429,{error:"Request limit reached."});return}
   const data=await body(req);
   if(pathname==="/api/create"){
    if(++r.creates>5||rooms.size>=maxRooms){respond(res,429,{error:"Server lobby capacity reached."});return}
    const room=new Room(code(),options.game);room.configureArena(data.arena||"vault");rooms.set(room.code,room);room.mode=data.practice===true?"practice":"classic";
    const p=room.add(data.name,data.skin);sessions.set(p.token,{room,p});
    if(room.mode==="practice"){for(let i=0;i<4;i++)room.add(["CPU Pip","CPU Bolt","CPU Moss","CPU Jinx"][i],i+1,true);p.ready=true;room.start(p)}
    respond(res,200,{token:p.token,snapshot:room.snapshot(p)});return;
   }
   if(pathname==="/api/join"){
    let room=rooms.get(String(data.code||"").trim().toUpperCase());
    if(!room||room.mode!=="classic")throw new Error("Private room not found.");
    let p=room.add(data.name,data.skin);sessions.set(p.token,{room,p});room.lastActivity=now;
    respond(res,200,{token:p.token,snapshot:room.snapshot(p)});return;
   }
   let s=sessions.get(typeof data.token==="string"?data.token:"");if(!s||!s.p.connected){respond(res,401,{error:"Room session expired. Rejoin from the menu."});return}
   const {room,p}=s;
   if(pathname==="/api/leave"){room.remove(p);sessions.delete(p.token);respond(res,200,{ok:true});return}
   // Per-player rate cap independent of IP. Input sequence is monotonic; no client trust for values.
   if(p.lastRequest&&now-p.lastRequest<25){respond(res,429,{error:"Input rate too high."});return}p.lastRequest=now;
   room.applyInput(p,data);
   if(typeof data.command==="string"){
    if(data.command==="ready"&&room.state==="lobby")p.ready=!p.ready;
    else if(data.command==="start")room.start(p);
    else if(data.command==="lobby")room.lobby(p);
    else if(data.command==="arena")room.selectArena(p,data.arena);
    else if(data.command==="skin"&&room.state==="lobby"&&Number.isInteger(data.skin))p.skin=Math.max(0,Math.min(5,data.skin));
   }
   respond(res,200,{snapshot:room.snapshot(p)});
  }catch(e){if(!res.headersSent)respond(res,400,{error:e.message==="Unexpected end of JSON input"?"Invalid request.":String(e.message||"Request failed.").slice(0,180)});else res.end()}
 });
 server.requestTimeout=6000;server.headersTimeout=6000;server.keepAliveTimeout=5000;server.maxHeadersCount=40;
 let last=Date.now(),lastSweep=0;
 const interval=setInterval(()=>{
  const n=Date.now(),dt=Math.min(.10,(n-last)/1000);last=n;
  for(const room of rooms.values())room.tick(dt,n);
  if(n-lastSweep>2000){lastSweep=n;for(const [key,room] of rooms)if(!room.players.some(p=>!p.bot&&p.connected)&&n-room.lastActivity>20000){rooms.delete(key);for(const [t,s] of sessions)if(s.room===room)sessions.delete(t)}for(const [t,s] of sessions)if(!s.p.connected)sessions.delete(t);for(const [ip,v] of rate)if(n-v.start>30000)rate.delete(ip);}
 },1000/30);
 server.on("close",()=>clearInterval(interval));
 return{server,rooms,sessions};
}
if(require.main===module){const port=Number(process.env.PORT||8080),host=process.env.HOST||"0.0.0.0";const {server}=createServer();server.listen(port,host,()=>console.log("Loot Lockdown running on http://localhost:"+port+" (LAN: use this computer’s private IPv4 address)"));}
module.exports={createServer};
