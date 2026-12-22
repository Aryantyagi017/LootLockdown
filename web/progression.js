/* Shared deterministic career model; no network, money, random rewards or account identity. */
(function(root){
 "use strict";
 const XP_PER_LEVEL=100;
 const GOALS=Object.freeze([
  {id:"heists",title:"Heist crew",description:"Finish 2 online heists",target:2,reward:20},
  {id:"secured",title:"Treasure keeper",description:"Secure 300 loot online",target:300,reward:35},
  {id:"powers",title:"Power specialist",description:"Activate 3 abilities online",target:3,reward:25}
 ]);
 const num=(x,max=1e9)=>Number.isFinite(x)?Math.max(0,Math.min(max,Math.floor(x))):0;
 const day=now=>new Date(now).toISOString().slice(0,10);
 function normalize(profile,now=Date.now()){
  const prev=profile.career||{},date=day(now);
  const old=prev.daily?.date===date?prev.daily:{};
  const daily={date,progress:{},claimed:{}};
  for(const m of GOALS){daily.progress[m.id]=num(old.progress?.[m.id],m.target);daily.claimed[m.id]=old.claimed?.[m.id]===true}
  profile.career={xp:num(prev.xp),secured:num(prev.secured),extractions:num(prev.extractions),shoves:num(prev.shoves),powers:num(prev.powers),sunstones:num(prev.sunstones),receipts:Array.isArray(prev.receipts)?prev.receipts.filter(k=>typeof k==="string").slice(-100):[],daily};
  return profile.career;
 }
 function level(xp){
  const total=num(xp),n=Math.floor(total/XP_PER_LEVEL)+1,progress=total%XP_PER_LEVEL;
  return {number:n,progress,target:XP_PER_LEVEL,title:n>=20?"Vault legend":n>=12?"Master raider":n>=7?"Elite hunter":n>=3?"Vault scout":"Rookie raider"};
 }
 function apply(profile,snapshot,now=Date.now()){
  const c=normalize(profile,now),own=snapshot.results?.find(r=>r.id===snapshot.you);
  const empty={xp:0,coins:0,missionCoins:0,levelCoins:0,goals:[],levelUp:0,duplicate:false};
  if(!own||own.bot||own.completed===false)return empty;
  const id=snapshot.code+":"+snapshot.matchId+":"+snapshot.you;
  if(c.receipts.includes(id))return {...empty,duplicate:true};
  c.receipts.push(id);c.receipts=c.receipts.slice(-100);
  const oldLevel=level(c.xp).number, earned=num(own.xp,150),coins=num(own.reward,10000);
  c.xp+=earned;c.secured+=num(own.secured);c.extractions+=own.extracted?1:0;c.shoves+=num(own.shoveHits);c.powers+=num(own.abilitiesUsed);c.sunstones+=own.sunstoneSecured?1:0;
  profile.coins=num(profile.coins)+coins;
  profile.matches=num(profile.matches)+1;profile.wins=num(profile.wins)+(own.won?1:0);profile.best=Math.max(num(profile.best),num(own.secured));
  let missionCoins=0,goals=[];
  if(snapshot.mode==="classic"&&own.completed===true){
   const increments={heists:1,secured:num(own.secured),powers:num(own.abilitiesUsed)};
   for(const m of GOALS){c.daily.progress[m.id]=Math.min(m.target,c.daily.progress[m.id]+increments[m.id]);if(c.daily.progress[m.id]>=m.target&&!c.daily.claimed[m.id]){c.daily.claimed[m.id]=true;missionCoins+=m.reward;goals.push(m.title)}}
  }
  const levelUp=level(c.xp).number-oldLevel,levelCoins=levelUp*20;
  profile.coins+=missionCoins+levelCoins;
  return {xp:earned,coins,missionCoins,levelCoins,goals,levelUp,duplicate:false};
 }
 const api={normalize,level,apply,GOALS};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.LootCareer=api;
})(typeof globalThis!=="undefined"?globalThis:this);
