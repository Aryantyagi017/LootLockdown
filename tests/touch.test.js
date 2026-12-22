"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const {Room}=require("../server/game");
const script=fs.readFileSync(path.join(__dirname,"../web/client.js"),"utf8");
function client(){
 const els=new Map(),data=new Map();let time=1000;
 class Element{
  constructor(id){this.id=id;this.style={};this.dataset={};this.attrs={};this.listeners={};this.textContent="";this.value="";this.hidden=false;this.classList={toggle(){}};this.firstElementChild={style:{}}}
  set innerHTML(s){this.html=s;for(const m of s.matchAll(/id="([^"]+)"/g))if(!els.has(m[1]))els.set(m[1],new Element(m[1]))}get innerHTML(){return this.html}
  setAttribute(k,v){this.attrs[k]=v}addEventListener(k,fn){this.listeners[k]=fn}focus(){}setPointerCapture(){}getContext(){return{setTransform(){}}}getBoundingClientRect(){return{width:844,height:390,left:0,top:0}}
 }
 const get=id=>{if(!els.has(id))els.set(id,new Element(id));return els.get(id)};
 const context=vm.createContext({console,performance:{now:()=>time},Math,URLSearchParams,AbortController,setTimeout:()=>1,clearTimeout:()=>{},requestAnimationFrame:()=>{},localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},document:{getElementById:get},window:{addEventListener(){}},location:{search:"",pathname:"/",origin:"http://localhost:8080"},history:{replaceState(){}},devicePixelRatio:1,ResizeObserver:class{observe(){}},navigator:{},confirm:()=>true,prompt:()=>{},fetch:()=>{throw Error("not used")}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,"../web/progression.js"),"utf8"),context);vm.runInContext(script,context);return{get,run:s=>vm.runInContext(s,context),accept:s=>{context.snap=s;vm.runInContext("accept(snap)",context)},advance:n=>{time+=n}};
}
function game(){const r=new Room("TOUCH",{countdown:0});const a=r.add("A"),b=r.add("B");a.ready=b.ready=true;r.start(a);r.tick(.01);r.clock=4;a.x=6;a.y=6;b.x=6.8;b.y=6;r.loot=[];b.bag=[r.item("gold",0,0),r.item("gem",0,0)];r.recalc(b);a.ability="dash";return{r,a,b}}
const action=(name,extra={})=>({target:{closest:()=>({dataset:{action:name}})},pointerType:"touch",pointerId:2,isPrimary:false,button:0,preventDefault(){this.prevented=true},stopPropagation(){},...extra});
test("second thumb activates shove and ability while joystick remains held; click does not duplicate action",async()=>{
 const {r,a,b}=game(),c=client();c.accept(r.snapshot(a));
 const canvas=c.get("arena"),ui=c.get("ui");
 canvas.listeners.pointerdown({pointerId:1,clientX:90,clientY:300});canvas.listeners.pointermove({pointerId:1,clientX:135,clientY:300});
 assert.equal(c.run("held.id"),1);assert.equal(c.run("movement()[0]"),1);
 const e=action("shove");ui.listeners.pointerdown(e);assert(e.prevented);assert.equal(c.run("shoveSeq"),1);
 await ui.listeners.click(action("shove",{detail:1}));await ui.listeners.click(action("shove",{detail:0}));
 assert.equal(c.run("shoveSeq"),1);
 ui.listeners.pointerdown(action("ability",{pointerId:3}));assert.equal(c.run("abilitySeq"),1);
 assert.equal(c.run("held.id"),1);assert.equal(c.run("movement()[0]"),1);
 r.applyInput(a,{seq:1,dx:1,dy:0,shoveSeq:1,abilitySeq:1});
 assert(b.value<75);assert(a.dashUntil>r.clock);assert.equal(a.ability,"");
 const s=r.snapshot(a);assert.equal(s.actionFeedback.shove.ok,true);assert.equal(s.actionFeedback.ability.message,"DASH activated!");assert.deepEqual(r.snapshot(b).actionFeedback,{});
 c.accept(s);assert.match(c.get("actionStatus").textContent,/activated/);
 ui.listeners.pointerdown(action("shove"));assert.equal(c.run("shoveSeq"),1);assert.match(c.get("actionStatus").textContent,/recharging/);
 ui.listeners.pointerdown(action("ability"));assert.equal(c.run("abilitySeq"),1);assert.match(c.get("actionStatus").textContent,/Collect/);
 canvas.listeners.pointerup({pointerId:1});assert.equal(c.run("held"),null);assert.equal(c.run("movement()[0]"),0);
});
test("shove miss is acknowledged and ability no-power hint is visible",()=>{
 const {r,a,b}=game(),c=client();b.x=24;b.y=15;a.ability="";c.accept(r.snapshot(a));
 assert.equal(c.get("powerBtn").attrs["aria-disabled"],"true");
 c.get("ui").listeners.pointerdown(action("ability"));assert.equal(c.run("abilitySeq"),0);assert.match(c.get("actionStatus").textContent,/Collect/);
 c.get("ui").listeners.pointerdown(action("shove"));r.applyInput(a,{seq:1,shoveSeq:1,dx:0,dy:0});c.accept(r.snapshot(a));
 assert.equal(r.snapshot(a).actionFeedback.shove.ok,false);assert.match(c.get("actionStatus").textContent,/no vulnerable opponent/);
});
test("career and results screens display real progression, duplicate snapshots do not award twice",()=>{
 const {r,a,b}=game(),c=client();c.accept(r.snapshot(a));
 a.bag=[r.item("gem",0,0)];r.recalc(a);a.x=2;a.y=9;r.move(a,1.4);r.finish("done");
 const snap=r.snapshot(a);c.accept(snap);
 assert.match(c.get("ui").innerHTML,/\+\d+ XP · Level 1/);let xp=c.run("save.career.xp");assert(xp>0);
 c.accept(snap);assert.equal(c.run("save.career.xp"),xp);
 c.run("careerView()");assert.match(c.get("ui").innerHTML,/Daily missions/);assert.match(c.get("ui").innerHTML,/Browse raider skins/);
 c.run("skins()");assert.match(c.get("ui").innerHTML,/Your raiders/);
});
