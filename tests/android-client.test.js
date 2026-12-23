"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const {webcrypto}=require("node:crypto");
const script=fs.readFileSync(path.join(__dirname,"../mobile/www/client.js"),"utf8");
function client(){
 const els=new Map(),data=new Map();let time=1000,tick=null,calls=[],events=[];
 class Element{
  constructor(id){this.id=id;this.style={};this.dataset={};this.attrs={};this.listeners={};this.textContent="";this.value="";this.hidden=false;this.classList={toggle(){}};this.firstElementChild={style:{}}}
  set innerHTML(s){this.html=s;for(const m of s.matchAll(/id="([^"]+)"/g))if(!els.has(m[1]))els.set(m[1],new Element(m[1]))}get innerHTML(){return this.html}
  setAttribute(k,v){this.attrs[k]=v}addEventListener(k,fn){this.listeners[k]=fn}focus(){}setPointerCapture(){}getContext(){return{setTransform(){}}}getBoundingClientRect(){return{width:844,height:390,left:0,top:0}}
 }
 const get=id=>{if(!els.has(id))els.set(id,new Element(id));return els.get(id)};
 const context=vm.createContext({console,crypto:webcrypto,setInterval:fn=>{tick=fn;return 100},clearInterval:()=>{tick=null},performance:{now:()=>time},Math,URLSearchParams,AbortController,setTimeout:()=>1,clearTimeout:()=>{},requestAnimationFrame:()=>{},localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},document:{getElementById:get,addEventListener(){}},window:{addEventListener(){}},location:{search:"",pathname:"/",origin:"http://localhost:8080"},history:{replaceState(){}},devicePixelRatio:1,ResizeObserver:class{observe(){}},navigator:{},confirm:()=>true,prompt:()=>{},fetch:async(url)=>{calls.push(url);return{ok:true,json:async()=>({ok:true})}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,"../mobile/www/progression.js"),"utf8"),context);vm.runInContext(fs.readFileSync(path.join(__dirname,"../mobile/www/offline-room.js"),"utf8"),context);vm.runInContext(script,context);return{get,run:s=>vm.runInContext(s,context),accept:s=>{context.snap=s;vm.runInContext("accept(snap)",context)},advance:n=>{time+=n;tick?.()},calls,events};
}

test("Android local CPU heist starts without network; simulation, movement, progression, replay and cleanup",async()=>{
 const c=client();await c.run('begin("create",{practice:true})');
 assert.equal(c.run("screen"),"game");assert.equal(c.run("snapshot.players.length"),5);assert.equal(c.run("snapshot.state"),"countdown");assert.match(c.run("token"),/^offline:/);assert.deepEqual(c.calls,[]);
 for(let i=0;i<110;i++)c.advance(33);
 await c.run("sync(generation)");assert.equal(c.run("snapshot.state"),"playing");
 let x=c.run("localPlayer.x");c.run('keys.add("d")');for(let i=0;i<10;i++){await c.run("sync(generation)");c.advance(33)}
 assert(c.run("localPlayer.x")>x);assert(c.run("localPlayer.value")>0);
 c.run('localRoom.finish("QA finish")');await c.run("sync(generation)");assert.equal(c.run("screen"),"results");assert(c.run("save.career.xp")>0);
 const xp=c.run("save.career.xp");await c.run("sync(generation)");assert.equal(c.run("save.career.xp"),xp);
 await c.run("leave()");assert.equal(c.run("localRoom"),null);assert.equal(c.run("token"),"");assert.deepEqual(c.calls,[]);
 await c.run('begin("create",{practice:true})');assert.equal(c.run("snapshot.state"),"countdown");await c.run("leave()");
 await c.run('remotePost("create",{name:"Online"})');assert.deepEqual(c.calls,["https://lootlockdown.onrender.com/api/create"]);
});
