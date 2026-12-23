"use strict";
const $=id=>document.getElementById(id),app=$("app"),canvas=$("arena"),ui=$("ui"),toast=$("toast"),joy=$("joy"),ctx=canvas.getContext("2d");
const palette=["#60eab1","#ff9d65","#9892fa","#efca60","#f18ac4","#75cff4"],names=["Mint Raider","Amber Scout","Violet Rogue","Solar Runner","Rose Trickster","Glacier Bot"],prices=[0,90,150,220,300,380];
const career=LootCareer;
const defaults={name:"Raider",coins:0,skin:0,unlocked:1,sound:true,motion:true,matches:0,wins:0,best:0,arena:"vault"};
let save={...defaults};try{save={...defaults,...JSON.parse(localStorage.getItem("lootlockdown-v1")||"{}")}}catch{}
if(!["vault","temple"].includes(save.arena))save.arena="vault";
career.normalize(save);
const arenaNames={vault:"Golden Vault",temple:"Sunstone Temple"};
function persist(){try{localStorage.setItem("lootlockdown-v1",JSON.stringify(save))}catch{}}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),colors={coin:"#ffc955",gold:"#faaa44",gem:"#56e5e9",relic:"#e2a4fc",sunstone:"#ffdf73"};
let screen="home",token="",snapshot=null,generation=0,queued="",skinQueued=null,arenaQueued=null,busy=false,seq=0,shoveSeq=0,abilitySeq=0,interactSeq=0,vector=[0,0],keys=new Set,held=null,interval=0,failures=0,lastLobby="",lastMatch=-1,lastResult="",seenEvents=new Set,eventFeed=[],particles=[],positions=new Map,noticeTimer=0,soundCtx=null,netPending=false,receivedAt=0;
let templeTheme=false,matchAward=null;
let lastPointerAction=-Infinity,actionStatusUntil=0,actionAck={};
let width=0,height=0,scale=1,offsetX=0,offsetY=0,camX=14,camY=9;
function notify(s){toast.textContent=s;toast.style.display="block";clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>toast.style.display="none",3600)}
function audio(){if(!save.sound)return;try{soundCtx??=new (window.AudioContext||window.webkitAudioContext)();if(soundCtx.state==="suspended")soundCtx.resume()}catch{}}
function tone(kind){if(!save.sound||!soundCtx)return;try{const o=soundCtx.createOscillator(),g=soundCtx.createGain(),now=soundCtx.currentTime;let f=kind==="pickup"?650:kind==="extract"?880:kind==="spill"?210:kind==="shove"?130:kind==="zap"?170:480;o.type=kind==="shove"?"triangle":"sine";o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(kind==="pickup"?f*1.35:f*.68,now+.105);g.gain.setValueAtTime(.07,now);g.gain.exponentialRampToValueAtTime(.001,now+.14);o.connect(g);g.connect(soundCtx.destination);o.start();o.stop(now+.15)}catch{}}
const button=(label,act,cls="",disabled=false)=>'<button class="'+cls+'" data-action="'+act+'" '+(disabled?"disabled":"")+'>'+label+"</button>";
function home(){screen="home";snapshot=null;positions.clear();held=null;keys.clear();vector=[0,0];joy.style.display="none";let query=new URLSearchParams(location.search).get("room")||"";ui.innerHTML='<div class="navbar"><div class="brand">LOOT<span>LOCKDOWN</span></div><div class="row"><span class="pill"><b>'+save.coins+'</b> COINS</span>'+button("Lv "+career.level(career.normalize(save).xp).number+" · Career","career","small career-nav")+'</div></div><div class="home"><section class="home-panel interactive"><span class="tag"><span class="dot"></span> ANDROID BETA · V0.3.2</span><h1 class="title">LOOT<span>LOCKDOWN</span></h1><p class="subtitle">Collect treasure, shove rivals, then hold inside a green exit to bank your loot. Escape before lockdown.</p><label class="field"><span class="label">RAIDER NAME</span><input id="playerName" maxlength="18" value="'+esc(save.name)+'" autocomplete="nickname" /></label><div class="arena-select"><span class="label">ARENA</span>'+button(arenaNames[save.arena]+"  ▸","arenaHome","arena-toggle")+'</div>'+button("PLAY NOW · VS CPU","practice","primary wide")+'<div class="buttonrow">'+button("Create friend room","create","ghost")+button("Join room","join","ghost")+'</div><div class="row"><span class="sub grow">Offline solo · 2–6 online friends</span>'+button("Settings","settings","small")+'</div></section><div class="hero-copy"><strong>'+arenaNames[save.arena]+'</strong><p>Grab the Sunstone. Get out before lockdown.</p></div></div>';if(/^[A-Z2-9]{5}$/.test(query.toUpperCase())){joinView(query.toUpperCase());history.replaceState(null,"",location.pathname)}}
function saveName(){let el=$("playerName");if(el){save.name=el.value.trim().slice(0,18)||"Raider";persist()}}
function joinView(prefill=""){saveName();screen="join";ui.innerHTML='<div class="modal-wrap"><section class="modal" style="max-width:410px"><div class="row"><h2 class="grow">Join a heist</h2>'+button("Back","home","small")+'</div><p class="sub">Enter the five-character room code from your friend. Both devices must connect to the same game server.</p><label class="field"><span class="label">ROOM CODE</span><input id="roomCode" value="'+esc(prefill)+'" maxlength="5" placeholder="ABCDE" style="font-size:24px;font-weight:900;letter-spacing:.14em;text-transform:uppercase" autocomplete="off" autocapitalize="characters"></label>'+button("JOIN ROOM","joinSubmit","primary")+'</section></div>';$("roomCode").focus()}
function skins(){saveName();screen="skins";ui.innerHTML='<div class="modal-wrap"><section class="modal"><div class="row"><h2 class="grow">Your raiders</h2><span class="pill"><b>'+save.coins+'</b> COINS</span>'+button("Back","career","small")+'</div><div class="settings-grid">'+names.map((n,i)=>'<div class="skin-card"><span class="avatar" style="background:'+palette[i]+'"></span><b>'+n+'</b>'+button(save.skin===i?"Equipped":save.unlocked&(1<<i)?"Equip":prices[i]+" coins","skin:"+i,save.skin===i?"ghost":"light",save.skin===i||(!(save.unlocked&(1<<i))&&save.coins<prices[i]))+'</div>').join("")+'</div><p class="sub">Cosmetics only. No speed or shove advantages. Cosmetic coins are stored in this app.</p></section></div>'}
function careerView(){
 saveName();screen="career";
 const c=career.normalize(save),l=career.level(c.xp);
 ui.innerHTML='<div class="modal-wrap"><section class="modal career-modal"><div class="row"><div class="grow"><div class="label">RAIDER CAREER</div><h2>'+esc(l.title)+'</h2></div>'+button("Back","home","small")+'</div><div class="career-banner"><span class="level-crest"><small>LEVEL</small><b>'+l.number+'</b></span><div class="grow"><div class="row"><b class="grow">'+l.progress+' / '+l.target+' XP</b><span class="coin-text">'+save.coins+' coins</span></div><div class="career-meter"><i style="width:'+l.progress/l.target*100+'%"></i></div><span class="sub">Earn XP from heists. Every level awards 20 cosmetic coins.</span></div></div><div class="career-stats"><div><b>'+save.matches+'</b><small>HEISTS</small></div><div><b>'+save.wins+'</b><small>WINS</small></div><div><b>'+save.best+'</b><small>BEST LOOT</small></div><div><b>'+c.sunstones+'</b><small>SUNSTONES</small></div></div><div class="row"><h3 class="grow">Daily missions</h3><span class="sub">Resets 00:00 UTC</span></div><div class="mission-list">'+career.GOALS.map(m=>'<div class="mission-card"><div class="row"><div class="grow"><b>'+esc(m.title)+'</b><p>'+esc(m.description)+'</p></div><span class="mission-reward '+(c.daily.claimed[m.id]?"complete":"")+'">'+(c.daily.claimed[m.id]?"✓ Earned":"+"+m.reward+" coins")+'</span></div><div class="row"><div class="career-meter grow"><i style="width:'+c.daily.progress[m.id]/m.target*100+'%"></i></div><small>'+c.daily.progress[m.id]+'/'+m.target+'</small></div></div>').join("")+'</div><div class="career-footer">'+button("Browse raider skins","skins","primary")+button("Back to heists","home","ghost")+'</div><p class="sub">Missions count online/private multiplayer only; practice earns half XP. Progress and cosmetic coins stay in this app. No purchases or gameplay advantages.</p></section></div>';
 persist();
}
function settings(){saveName();screen="settings";ui.innerHTML='<div class="modal-wrap"><section class="modal" style="max-width:460px"><div class="row"><h2 class="grow">Settings</h2>'+button("Back","home","small")+'</div><div class="row action-note"><b class="grow">Sound effects</b>'+button(save.sound?"ON":"OFF","sound",save.sound?"light":"ghost")+'</div><div class="row action-note"><b class="grow">Motion effects</b>'+button(save.motion?"ON":"OFF","motion",save.motion?"light":"ghost")+'</div><div class="action-note">Touch: drag the left side to move. Shove and ability buttons are on the right. PC: WASD or arrow keys, Space to shove, E to use an ability, F to activate a nearby switch.</div><p class="sub">This Android beta has no ads, purchases, analytics or account login.</p></section></div>'}
function me(){return snapshot?.players.find(p=>p.id===snapshot.you)}
const ONLINE="https://lootlockdown.onrender.com";
let localRoom=null,localPlayer=null,localTick=null,localPrev=0;
function stopLocal(){if(localTick!==null)clearInterval(localTick);localTick=null;localRoom=null;localPlayer=null}
function localPost(route,data){
 if(route==="create"&&data.practice===true){
  stopLocal();localRoom=new LootOfflineRoom("CPU"+Math.random().toString(36).slice(2,7).toUpperCase(),{disconnectMs:1e9});localRoom.mode="practice";localRoom.configureArena(data.arena||"vault");
  localPlayer=localRoom.add(data.name,data.skin);for(let i=0;i<4;i++)localRoom.add(["CPU Pip","CPU Bolt","CPU Moss","CPU Jinx"][i],i+1,true);
  localPlayer.ready=true;localRoom.start(localPlayer);localPrev=performance.now();
  localTick=setInterval(()=>{if(!localRoom)return;const now=performance.now();const dt=Math.max(0,Math.min(.10,(now-localPrev)/1000));localPrev=now;if(!document.hidden)localRoom.tick(dt)},33);
  return {token:"offline:"+localPlayer.token,snapshot:localRoom.snapshot(localPlayer)};
 }
 if(!localRoom||!localPlayer||data.token!=="offline:"+localPlayer.token)throw Error("Local practice ended. Start a new match.");
 if(route==="leave"){stopLocal();return{ok:true}}
 if(route!=="sync")throw Error("Invalid local practice action.");
 localRoom.applyInput(localPlayer,data);return{snapshot:localRoom.snapshot(localPlayer)};
}
async function post(route,data){
 if((route==="create"&&data.practice===true)||String(data.token||"").startsWith("offline:"))return localPost(route,data);
 return remotePost(route,data);
}
async function remotePost(route,data){const controller=new AbortController(),tm=setTimeout(()=>controller.abort(),route==="create"||route==="join"?65000:5000);try{let r=await fetch(ONLINE+"/api/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),signal:controller.signal,cache:"no-store"}),j=await r.json();if(!r.ok){let e=new Error(j.error||"Server rejected request");e.status=r.status;throw e}return j}finally{clearTimeout(tm)}}
async function begin(route,extra={}){
 if(busy)return;saveName();audio();busy=true;let old=screen;notify(extra.practice?"Starting solo heist…":"Connecting to online server… first connection may take a minute.");
 try{const j=await post(route,{name:save.name,skin:save.skin,arena:save.arena,...extra});token=j.token;seq=shoveSeq=abilitySeq=interactSeq=0;queued="";skinQueued=null;arenaQueued=null;failures=0;lastLobby="";lastResult="";lastMatch=-1;matchAward=null;actionAck={};actionStatusUntil=0;lastPointerAction=-Infinity;positions.clear();snapshot=null;generation++;accept(j.snapshot);schedule(generation,0);notify("Connected.")}
 catch(e){notify(e.message==="This operation was aborted"?"Server did not respond.":e.message);screen=old}finally{busy=false}
}
function schedule(gen,ms=90){clearTimeout(interval);interval=setTimeout(()=>sync(gen),ms)}
async function sync(gen){
 if(gen!==generation||!token)return;
 let [dx,dy]=movement();
 const command=queued,skin=skinQueued,arena=arenaQueued;queued="";skinQueued=null;arenaQueued=null;netPending=true;
 try{const j=await post("sync",{token,seq:++seq,dx,dy,shoveSeq,abilitySeq,interactSeq,...(command?{command}:{}),...(skin!==null?{skin}:{}),...(arena!==null?{arena}:{})});if(gen!==generation)return;failures=0;accept(j.snapshot)}
 catch(e){if(gen!==generation)return;if(e.status===401){notify(e.message);localLeave();return}if(e.status===400){notify(e.message)}else if(e.status!==429){failures++;if(failures===2)notify("Connection interrupted — retrying…");if(failures>=5){notify("Connection lost. Please rejoin.");localLeave();return}}}
 finally{if(gen===generation){netPending=false;schedule(gen,failures?400:90)}}
}
function localLeave(){stopLocal();generation++;clearTimeout(interval);token="";snapshot=null;queued="";arenaQueued=null;netPending=false;vector=[0,0];held=null;home()}
async function leave(){const old=token;localLeave();if(old&&!old.startsWith("offline:"))post("leave",{token:old}).catch(()=>{})}
function command(c){if(!token)return;if(queued){notify("Please wait for the current action.");return}queued=c}
function accept(s){
 const prior=snapshot;snapshot=s;receivedAt=performance.now();
 if(s.matchId!==lastMatch){lastMatch=s.matchId;seenEvents.clear();positions.clear();particles=[];eventFeed=[];actionAck={};actionStatusUntil=0}
 for(const p of s.players){if(!positions.has(p.id))positions.set(p.id,{x:p.x,y:p.y})}
 for(const e of s.events||[]){if(seenEvents.has(e.id))continue;seenEvents.add(e.id);if(e.kind==="pickup"&&e.actor===s.you){tone("pickup");particles.push({x:e.x,y:e.y,t:.72,kind:"pickup",text:e.text||"+"})}if(["shove","spill","zap","extract","block","ability","rush","rushClaim"].includes(e.kind)){if(e.actor===s.you)tone(e.kind);particles.push({x:e.x,y:e.y,t:.5,kind:e.kind})}if(e.text&&["spill","extract","switch","leave","block","rush","rushClaim"].includes(e.kind)){eventFeed.unshift({text:e.text,t:4.5});eventFeed=eventFeed.slice(0,3)}if(e.kind==="rush")tone("extract")}
 particles=particles.slice(-32);
 if(s.state==="lobby"){
  const signature=JSON.stringify([s.host,s.players.map(p=>[p.id,p.ready,p.connected,p.skin]),s.code,s.mapId]);if(screen!=="lobby"||lastLobby!==signature){lastLobby=signature;lobby()}
 }else if(s.state==="countdown"||s.state==="playing"){
  if(screen!=="game"){screen="game";gameUI()}updateHUD();
  for(const [kind,ack] of Object.entries(s.actionFeedback||{})){if((actionAck[kind]||0)<ack.seq){actionAck[kind]=ack.seq;actionNotice(ack.message,ack.ok?"good":"warn",2200)}}
 }else if(s.state==="results"){
  const id=s.code+":"+s.matchId+":"+s.you;if(lastResult!==id){lastResult=id;const own=s.results.find(r=>r.id===s.you);if(own){matchAward=career.apply(save,s);persist()}result()}else if(prior?.host!==s.host)result()
 }
}
function lobby(){
 screen="lobby";const self=me(),host=snapshot.host===snapshot.you,real=snapshot.players.filter(p=>!p.bot&&p.connected),canStart=host&&real.length>=2&&real.every(p=>p.ready);
 ui.innerHTML='<div class="modal-wrap"><section class="modal room-body"><div class="row"><div class="brand grow">LOOT<span>LOCKDOWN</span></div><span class="tag"><span class="dot"></span> LIVE ROOM</span>'+button("Leave","leave","small danger")+'</div><div class="room"><div class="stack"><div class="room-code"><span class="label">SHARE WITH FRIENDS</span><div class="code">'+esc(snapshot.code)+'</div><div class="row">'+button("Copy code","copyCode","small")+'</div></div><div class="action-note"><b>'+esc(snapshot.map)+'</b><br>120s · Free-for-all · 2–6 hunters<br>Sunstone appears mid-match.</div>'+(host?button("Change arena  ▸","arenaLobby","arena-toggle"):"<span class=\"sub\">Host selects arena</span>")+'<p class="sub">Share the five-character code with friends playing this game.</p></div><div class="stack"><div class="row"><span class="label grow">HUNTERS</span><span class="tag">'+real.length+' / 6</span></div><div class="players">'+snapshot.players.map(p=>'<div class="playercard"><span class="avatar" style="background:'+palette[p.skin]+'"></span><span class="grow">'+esc(p.name)+(p.id===snapshot.you?" (you)":"")+(p.id===snapshot.host?" ★":"")+'</span><span class="status '+(p.ready?"ready":"")+'">'+(p.bot?"CPU":p.ready?"READY":"NOT READY")+'</span></div>').join("")+Array.from({length:Math.max(0,2-real.length)},()=>'<div class="empty">Waiting for a friend…</div>').join("")+'</div></div></div><div class="lobby-footer">'+button(self?.ready?"Unready":"Ready","ready",self?.ready?"ghost":"light")+(host?button("START HEIST","start","primary",!canStart):'<span class="sub" style="flex:1;align-self:center;text-align:center">Waiting for host to start</span>')+'</div></section></div>';
}
function gameUI(){ui.innerHTML='<div class="hud"><div class="hud-card"><div class="loothead"><div><span>CARRIED LOOT</span><br><strong id="lootValue">0</strong></div><span id="weightName">LIGHT</span></div><div class="weightbar"><i id="weightFill"></i></div><div class="weighttext"><span id="weightNum">0 / 32</span><span id="speedText">100% SPEED</span></div></div><div class="hud-card timer" id="timerCard"><small id="phase">VAULT OPEN</small><strong id="time">2:00</strong><small id="alive">PLAYERS INSIDE</small></div><div class="hud-card"><div class="hudexit"><span class="label grow">LOOT LEADERS</span>'+button("Exit","exitAsk","small danger")+'</div><div class="ranklist" id="ranking"></div></div></div><div class="maphint" id="hint">Collect loot · Stay in green exit to secure it</div><div id="rushInfo" class="rushinfo" hidden></div><div class="feed" id="feed"></div><div class="countdown" id="countdown"></div><div class="extract-bar" id="extraction" hidden>SECURING YOUR BAG<div class="weightbar"><i id="extractFill" style="background:#80edb5"></i></div></div><div class="spectate" id="spectate" hidden></div><div class="controls"><div class="control-hint">DRAG LEFT TO MOVE<br>WASD / Arrow keys on PC</div><div class="action-deck"><div class="action-status" id="actionStatus" role="status" aria-live="polite"></div><div class="action-buttons"><button class="gamebtn secondary" data-action="interact" id="switchBtn"><strong>F</strong>Switch</button><button class="gamebtn" data-action="ability" id="powerBtn"><strong class="mint" id="powerLabel">FIND POWER</strong><span id="powerHint">Collect S / D / M</span></button><button class="gamebtn actions-last" data-action="shove" id="shoveBtn"><strong id="shoveLabel">SHOVE</strong><span id="shoveHint">Close range · Space</span></button></div></div></div>'}
function updateHUD(){
 const p=me();if(!p||screen!=="game")return;
 $("lootValue").textContent=p.extracted?p.secured:p.value;
 $("weightName").textContent=p.weight>=23?"HEAVY":p.weight>=12?"LOADED":"LIGHT";
 $("weightFill").style.width=clamp(p.weight/32*100,0,100)+"%";$("weightNum").textContent=p.weight+" / 32";
 $("speedText").textContent=Math.round((1-.37*Math.min(1,p.weight/32))*100)+"% SPEED";
 let t=Math.ceil(snapshot.remaining);$("time").textContent=Math.floor(t/60)+":"+String(t%60).padStart(2,"0");
 $("phase").textContent=snapshot.state==="countdown"?"GET READY":t<=20?"LOCKDOWN":(snapshot.mapId==="temple"?"TEMPLE OPEN":"VAULT OPEN");$("timerCard").classList.toggle("lockdown",t<=20);
 $("alive").textContent=snapshot.players.filter(p=>p.connected&&!p.extracted).length+" INSIDE";
 $("ranking").innerHTML=[...snapshot.players].filter(p=>p.connected).sort((a,b)=>(b.extracted?b.secured:b.value)-(a.extracted?a.secured:a.value)).slice(0,6).map(q=>'<div class="rankline"><span class="'+(q.id===snapshot.you?"me":"dim")+'">'+esc(q.name)+(q.extracted?" ✓":"")+'</span><span class="value">'+(q.extracted?q.secured:q.value)+'</span></div>').join("");
 $("hint").textContent=t<=20?"LOCKDOWN! Gate A closes at 0:10 · Gate B remains open":p.extracted?"Escaped safely · Watching remaining hunters":"Collect treasure · Space / SHOVE near rivals · Stay in green exit to bank";
 const rush=snapshot.rush,ri=$("rushInfo");ri.hidden=!rush||p.extracted;
 if(rush){ri.classList.toggle("rush-live",rush.state==="loose"||rush.state==="carried");ri.textContent=rush.state==="waiting"?"Sunstone unlocks in "+Math.ceil(rush.seconds)+"s":rush.state==="loose"?"SUNSTONE RUSH · 160 loot · Find the gold marker":rush.state==="carried"?(rush.holder===snapshot.you?"You have the Sunstone · Escape!":rush.name+" holds the Sunstone"):"Sunstone extracted";}
 $("countdown").innerHTML=snapshot.state==="countdown"?Math.max(1,Math.ceil(snapshot.countdown))+"<small>GET TO THE LOOT</small>":"";
 $("extraction").hidden=!(p.gateProgress>0&&!p.extracted);$("extractFill").style.width=clamp(p.gateProgress/1.35*100,0,100)+"%";
 $("spectate").hidden=!p.extracted;$("spectate").textContent="EXTRACTED · "+p.secured+" secured";
 const active=snapshot.state==="playing"&&!p.extracted&&!p.stunned;
 const powerReady=active&&!!p.ability,shoveReady=active&&p.shove<=.05;
 $("powerLabel").textContent=p.ability?p.ability.toUpperCase():"FIND POWER";
 $("powerHint").textContent=p.ability?"Tap to use · E":"Collect S / D / M";
 $("shoveLabel").textContent=p.shove>.05?p.shove.toFixed(1)+"s":"SHOVE";
 $("shoveHint").textContent=p.shove>.05?"Recharging":"Close range · Space";
 setActionReady("powerBtn",powerReady);setActionReady("shoveBtn",shoveReady);
 setActionReady("switchBtn",active&&snapshot.switches.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<1.2));
 if(performance.now()>actionStatusUntil)actionNotice("Move + tap with two thumbs","",0);
}
function careerResult(own){
 const a=matchAward||{xp:0,coins:0,missionCoins:0,levelCoins:0,goals:[],levelUp:0},l=career.level(career.normalize(save).xp);
 return '<div class="match-career"><div class="row"><strong class="grow">+'+a.xp+' XP · Level '+l.number+'</strong><span class="coin-text">'+(a.missionCoins+a.levelCoins>0?"+"+(a.missionCoins+a.levelCoins)+" bonus coins":"Career progress")+'</span></div><div class="career-meter"><i style="width:'+l.progress/l.target*100+'%"></i></div><div class="match-stats"><span><b>'+(own?.shoveHits||0)+'</b> shoves hit</span><span><b>'+(own?.abilitiesUsed||0)+'</b> powers used</span><span><b>'+(own?.lootCollected||0)+'</b> collected</span></div>'+(a.levelUp?'<p class="earned-note">Level up! +'+a.levelCoins+' cosmetic coins</p>':"")+(a.goals.length?'<p class="earned-note">Missions completed: '+esc(a.goals.join(" · "))+' · +'+a.missionCoins+' coins</p>':"")+(own?.sunstoneSecured?'<p class="earned-note">Sunstone secured!</p>':"")+'</div>';
}
function result(){
 screen="results";held=null;vector=[0,0];joy.style.display="none";
 let own=snapshot.results.find(r=>r.id===snapshot.you),winner=snapshot.results.find(r=>r.won),host=snapshot.host===snapshot.you;
 ui.innerHTML='<div class="modal-wrap"><section class="modal"><div class="result-title"><div><div class="label">HEIST COMPLETE</div><h1 style="color:'+(own?.won?"#ffda79":"#eef6e8")+'">'+(own?.won?"VAULT VICTOR":own?.extracted?"ESCAPED!":"LOCKED OUT")+'</h1><p class="sub">'+(winner?esc(winner.name)+" secured the most loot.":"No successful extraction this round.")+'</p></div><div class="reward"><b>+'+(matchAward?.coins||0)+'</b> MATCH COINS</div></div>'+careerResult(own)+'<div class="ranktable"><div class="rankrow header"><span>RANK</span><span>HUNTER</span><span>SECURED</span><span>STOLEN</span><span>ESCAPE</span></div>'+snapshot.results.map(p=>'<div class="rankrow '+(p.won?"winner ":"")+(p.id===snapshot.you?"you":"")+'"><strong>'+(p.rank||"—")+'</strong><span>'+esc(p.name)+(p.id===snapshot.you?" (you)":"")+'</span><strong>'+p.secured+'</strong><span>'+p.stolen+'</span><span>'+(p.extracted?Math.floor(p.extractAt)+"s":"—")+'</span></div>').join("")+'</div><div class="lobby-footer">'+(snapshot.mode==="practice"?button("Play again","practiceAgain","primary"):host?button("REMATCH LOBBY","lobby","primary"):'<span class="sub grow">Waiting for host to open the next lobby.</span>')+button("Main menu","leave","ghost")+'</div></section></div>';
}
const gameActions=new Set(["shove","ability","interact"]);
function setActionReady(id,ready){const el=$(id);el.classList.toggle("not-ready",!ready);el.setAttribute("aria-disabled",String(!ready))}
function actionNotice(message,kind="",duration=1600){const el=$("actionStatus");if(!el||screen!=="game")return;el.textContent=message;el.dataset.kind=kind;actionStatusUntil=performance.now()+duration}
function triggerGameAction(action){
 const p=me();if(screen!=="game"||!p)return false;
 if(snapshot.state!=="playing"||p.extracted){actionNotice(p.extracted?"Already extracted":"Wait for the countdown","warn");return false}
 if(p.stunned){actionNotice("Stunned · try again","warn");return false}
 if(action==="shove"){if(p.shove>.05){actionNotice("Shove recharging","warn");return false}shoveSeq++;actionNotice("Shove sent…","",1000)}
 else if(action==="ability"){if(!p.ability){actionNotice("Collect a coloured S, D or M power-up first","warn");return false}abilitySeq++;actionNotice(p.ability.toUpperCase()+" sent…","",1000)}
 else if(action==="interact"){if(!snapshot.switches.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<1.2)){actionNotice("Move closer to a green switch","warn");return false}interactSeq++;actionNotice("Switch sent…","",1000)}
 else return false;
 audio();tone("tap");return true
}
// Touch pointerdown fires for BOTH thumbs, including a non-primary touch.
// Do not wait for Safari's synthetic click while the movement finger is held.
ui.addEventListener("pointerdown",e=>{
 const a=e.target.closest("button")?.dataset.action;
 if(screen!=="game"||!gameActions.has(a)||(e.pointerType==="mouse"&&e.button!==0))return;
 e.preventDefault();e.stopPropagation();lastPointerAction=performance.now();triggerGameAction(a);
});
ui.addEventListener("click",async e=>{
 let a=e.target.closest("button")?.dataset.action;if(!a)return;
 if(screen==="game"&&gameActions.has(a)){if(e.detail===0&&performance.now()-lastPointerAction>600)triggerGameAction(a);return}audio();tone("tap");
 if(a==="home")home();else if(a==="arenaHome"){saveName();save.arena=save.arena==="temple"?"vault":"temple";persist();home()}else if(a==="arenaLobby"&&screen==="lobby"){if(queued){notify("Please wait.");return}arenaQueued=snapshot.mapId==="temple"?"vault":"temple";command("arena")}else if(a==="create")begin("create");else if(a==="join")joinView();else if(a==="joinSubmit"){let c=$("roomCode").value.trim().toUpperCase();if(!/^[A-Z2-9]{5}$/.test(c)){notify("Enter a valid five-character room code.");return}begin("join",{code:c})}
 else if(a==="practice")begin("create",{practice:true});else if(a==="practiceAgain"){await leave();begin("create",{practice:true})}
 else if(a==="leave")leave();else if(a==="exitAsk"){if(confirm("Leave the current match? Unsecured loot will be lost."))leave()}
 else if(a==="career")careerView();else if(a==="skins")skins();else if(a==="settings")settings();else if(a==="ready"||a==="start"||a==="lobby")command(a);
 else if(a==="copyCode"){const t=snapshot.code;try{await navigator.clipboard.writeText(t);notify("Copied: "+t)}catch{prompt("Copy this room code",t)}}

 else if(a==="sound"){save.sound=!save.sound;persist();settings()}else if(a==="motion"){save.motion=!save.motion;persist();settings()}
 else if(a.startsWith("skin:")){let i=Number(a.split(":")[1]);if(!(save.unlocked&(1<<i))){if(save.coins<prices[i])return;save.coins-=prices[i];save.unlocked|=1<<i}save.skin=i;persist();skins()}
});
function movement(){let x=+(keys.has("d")||keys.has("arrowright"))-+(keys.has("a")||keys.has("arrowleft")),y=+(keys.has("s")||keys.has("arrowdown"))-+(keys.has("w")||keys.has("arrowup"));if(x||y){let n=Math.hypot(x,y);return[x/n,y/n]}return vector}
window.addEventListener("keydown",e=>{let k=e.key.toLowerCase();if(screen!=="game")return;if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"," ","e","f"].includes(k)){e.preventDefault();if(!e.repeat){if(k===" ")triggerGameAction("shove");if(k==="e")triggerGameAction("ability");if(k==="f")triggerGameAction("interact");}keys.add(k)}});
window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));function releaseControls(){keys.clear();vector=[0,0];held=null;joy.style.display="none"}window.addEventListener("blur",releaseControls);document.addEventListener("visibilitychange",()=>{if(document.hidden)releaseControls()});
canvas.addEventListener("pointerdown",e=>{if(screen!=="game"||held||me()?.extracted)return;audio();held={id:e.pointerId,x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId)}catch{};let b=app.getBoundingClientRect();joy.style.left=e.clientX-b.left+"px";joy.style.top=e.clientY-b.top+"px";joy.style.display="block";joy.firstElementChild.style.transform="translate(0,0)"});
canvas.addEventListener("pointermove",e=>{if(held?.id!==e.pointerId)return;let x=(e.clientX-held.x)/45,y=(e.clientY-held.y)/45,n=Math.max(1,Math.hypot(x,y));vector=[x/n,y/n];joy.firstElementChild.style.transform="translate("+vector[0]*24+"px,"+vector[1]*24+"px)"});
function endPointer(e){if(held?.id!==e.pointerId)return;held=null;vector=[0,0];joy.style.display="none"}
canvas.addEventListener("pointercancel",endPointer);canvas.addEventListener("pointerup",endPointer);canvas.addEventListener("lostpointercapture",endPointer);
function resize(){let b=app.getBoundingClientRect();width=b.width;height=b.height;let d=Math.min(2,devicePixelRatio||1);canvas.width=Math.floor(width*d);canvas.height=Math.floor(height*d);ctx.setTransform(d,0,0,d,0,0)}
new ResizeObserver(resize).observe(app);resize();
const drawRect=(x,y,w,h,fill,r=0)=>{ctx.beginPath();if(r&&ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);ctx.fillStyle=fill;ctx.fill()};
function poly(points,fill,stroke){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
function ellipse(x,y,rx,ry,fill){ctx.beginPath();ctx.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
const P=(x,y,z=0)=>[offsetX+x*scale,offsetY+y*scale*.78-z*scale];
function floorRect(x,y,w,h,c){let [px,py]=P(x,y);drawRect(px,py,w*scale,h*scale*.78,c)}
function wall(w,barrier=false){let p=P(w.x,w.y),q=P(w.x+w.w,w.y+w.h),z=scale*.50;drawRect(p[0]+3,p[1]+3,q[0]-p[0],q[1]-p[1],"#101e2580");poly([[p[0],p[1]-z],[q[0],p[1]-z],[q[0],q[1]-z],[p[0],q[1]-z]],barrier?"#d49b48":templeTheme?"#a38c61":"#617c77");poly([[p[0],q[1]-z],[q[0],q[1]-z],[q[0],q[1]],[p[0],q[1]]],barrier?"#80603b":templeTheme?"#6d6047":"#354e52");poly([[q[0],p[1]-z],[q[0],q[1]-z],[q[0],q[1]],[q[0],p[1]]],barrier?"#9b713d":templeTheme?"#847451":"#405e5d");let wpx=q[0]-p[0];if(wpx>scale*1.4){ctx.fillStyle=barrier?"#ffe294":templeTheme?"#c2b57a":"#88a298";ctx.fillRect(p[0]+scale*.12,p[1]-z+scale*.05,wpx-scale*.24,Math.max(1,scale*.055));for(let i=1;i<Math.ceil(w.w);i++)ellipse(p[0]+i*scale,p[1]-z+scale*.15,scale*.04,scale*.035,"#d4c48b")}if(w.x===13&&w.y===7.7){let cx=(p[0]+q[0])/2,cy=(p[1]+q[1])/2-z;ellipse(cx,cy,scale*.69,scale*.53,"#234644");ellipse(cx,cy,scale*.57,scale*.43,"#d2b36e");ellipse(cx,cy,scale*.43,scale*.32,"#476763");for(let j=0;j<5;j++){let a=j*Math.PI*2/5;ellipse(cx+Math.cos(a)*scale*.46,cy+Math.sin(a)*scale*.34,scale*.045,scale*.04,"#f7d99c")}ellipse(cx,cy,scale*.18,scale*.14,"#d5ae58")}}
function textAt(s,x,y,font,color,align="center"){ctx.font=font;ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(s,x,y)}
function gate(g,now){const [x,y]=P(g.x,g.y);let c=g.open?"#68dba5":"#f58b62";ellipse(x,y,g.r*scale,g.r*scale*.78,g.open?"#305e4e90":"#8a473a66");ctx.beginPath();ctx.ellipse(x,y,g.r*scale,g.r*scale*.78,0,0,Math.PI*2);ctx.strokeStyle=c;ctx.lineWidth=Math.max(1,scale*.06);ctx.setLineDash(g.warning?[5,4]:[]);ctx.stroke();ctx.setLineDash([]);drawRect(x-scale*.725,y-scale*.95,scale*1.45,scale*.35,g.open?"#a2f0c3":"#eea186",4);textAt(g.id+(g.open?" EXIT":" CLOSED"),x,y-scale*.70,"900 "+Math.max(9,scale*.28)+"px system-ui","#142e30")}
function treasure(t,now){let [x,y]=P(t.x,t.y),u=scale*.37,hover=save.motion?Math.sin(now*3+t.id)*scale*.035:0,c=colors[t.kind]||"#ffd267";ellipse(x,y,u*.8,u*.34,"#0e272b95");y-=u*.4+hover;if(t.kind==="sunstone"){ctx.save();ctx.shadowColor="#ffcf5e";ctx.shadowBlur=scale*.28;poly([[x,y-u*1.42],[x+u*.91,y],[x,y+u*.81],[x-u*.91,y]],"#ffd976","#fff2b5");poly([[x,y-u*1.42],[x+u*.91,y],[x,y+u*.13]],"#fff1af");ctx.restore();ctx.beginPath();ctx.ellipse(x,y+u*.4,u*(1.15+.13*Math.sin(now*3)),u*.74,0,0,Math.PI*2);ctx.strokeStyle="#ffce68";ctx.lineWidth=2;ctx.stroke();textAt("160",x,y-u*1.65,"900 "+Math.max(10,scale*.32)+"px system-ui","#ffedb5")}else if(t.kind==="coin"){ellipse(x,y,u*.68,u*.47,"#b67b28");ellipse(x,y-u*.13,u*.65,u*.45,c);ellipse(x,y-u*.13,u*.3,u*.24,"#f8df8f")}else if(t.kind==="gold"){poly([[x-u*.76,y+u*.16],[x-u*.48,y-u*.45],[x+u*.46,y-u*.45],[x+u*.75,y+u*.16]],c);poly([[x-u*.76,y+u*.16],[x+u*.75,y+u*.16],[x+u*.63,y+u*.52],[x-u*.63,y+u*.52]],"#a96d2e")}else{poly([[x,y-u*.75],[x+u*.73,y-u*.12],[x,y+u*.62],[x-u*.73,y-u*.12]],c);poly([[x,y-u*.75],[x+u*.73,y-u*.12],[x,y+u*.17]],"#fff2c795");poly([[x,y+u*.17],[x+u*.73,y-u*.12],[x,y+u*.62]],t.kind==="gem"?"#31a7b4":"#ac72cc")}}
function power(p,now){let [x,y]=P(p.x,p.y,.2+Math.sin(now*3+p.id)*.07);ellipse(x,y+scale*.19,scale*.36,scale*.14,"#0e2c31a0");ctx.beginPath();ctx.arc(x,y,scale*.32,0,2*Math.PI);ctx.fillStyle=p.kind==="shield"?"#75e3dd":p.kind==="magnet"?"#e5a5e7":"#b4f199";ctx.fill();textAt(p.kind==="shield"?"S":p.kind==="magnet"?"M":"D",x,y+scale*.12,"900 "+Math.max(9,scale*.31)+"px system-ui","#183e43")}
function player(p,now,preview=false){
 if(!p.connected||p.extracted)return;
 let v=preview?p:positions.get(p.id)||p,x=v.x,y=v.y,[sx,sy]=P(x,y),u=scale*(preview?1.64:1),c=palette[p.skin]||palette[0],b=save.motion?Math.sin(now*10+p.skin)*u*.025:0;
 ellipse(sx,sy+u*.05,u*.47,u*.23,"#0e2028a0");
 if(p.id===snapshot?.you){ctx.beginPath();ctx.ellipse(sx,sy,u*.5,u*.28,0,0,Math.PI*2);ctx.strokeStyle="#b6ffda";ctx.lineWidth=2;ctx.stroke()}
 // Raised treasure sack, straps, chunky feet and stylized expressive mask.
 if(p.weight>0||preview){let bag=u*(.24+.24*Math.min(1,p.weight/32));ellipse(sx+u*.31,sy-u*.27-b,bag,bag*1.22,"#956138");ellipse(sx+u*.29,sy-u*.30-b,bag*.9,bag*1.05,"#d1a064");ellipse(sx+u*.3,sy-u*.30-b,bag*.10,bag*.75,"#b27746")}
 ellipse(sx-u*.18,sy-u*.01,u*.12,u*.12,"#152c36");ellipse(sx+u*.18,sy-u*.01,u*.12,u*.12,"#152c36");
 ellipse(sx,sy-u*.28-b,u*.31,u*.38,"#2a575c");ellipse(sx,sy-u*.38-b,u*.29,u*.34,c);
 ellipse(sx-u*.31,sy-u*.24-b,u*.11,u*.17,c);ellipse(sx+u*.31,sy-u*.24-b,u*.11,u*.17,c);
 ellipse(sx,sy-u*.64-b,u*.28,u*.24,c);ellipse(sx,sy-u*.64-b,u*.25,u*.13,"#193940");
 ellipse(sx-u*.10,sy-u*.64-b,u*.045,u*.052,"#eaffde");ellipse(sx+u*.10,sy-u*.64-b,u*.045,u*.052,"#eaffde");
 if(p.dash){ellipse(sx-u*.22*Math.cos(p.dir),sy-u*.12*Math.sin(p.dir),u*.78,u*.36,"#8ce8bf45");}
 if(p.magnet){ctx.beginPath();ctx.ellipse(sx,sy-u*.22,u*.67,u*.46,0,0,Math.PI*2);ctx.strokeStyle="#e5a5e7aa";ctx.setLineDash([5,5]);ctx.stroke();ctx.setLineDash([]);}
 if(snapshot?.rush?.holder===p.id){ellipse(sx,sy-u*1.16,u*.13,u*.12,"#ffce68");}
 if(p.shield){ctx.beginPath();ctx.ellipse(sx,sy-u*.36,u*.55,u*.58,0,0,Math.PI*2);ctx.strokeStyle="#8ef8e6";ctx.lineWidth=2;ctx.stroke()}
 if(!preview){let name=p.id===snapshot?.you?"YOU":p.name;let font=Math.max(8,Math.min(12,scale*.28));ctx.font="800 "+font+"px system-ui";let tw=ctx.measureText(name).width;drawRect(sx-tw/2-5,sy-u*.98-font,tw+10,font+7,p.id===snapshot?.you?"#316b5e":"#15272cdd",5);textAt(name,sx,sy-u*.98+1,"800 "+font+"px system-ui","#eaf8ed")}
}
const previewWalls=[{x:4,y:2,w:.55,h:5},{x:4,y:10.4,w:.55,h:5.6},{x:11,y:0,w:.6,h:4.6},{x:11,y:7.3,w:.6,h:3.3},{x:11,y:13.6,w:.6,h:4.4},{x:17,y:0,w:.6,h:4.6},{x:17,y:7.3,w:.6,h:3.3},{x:17,y:13.6,w:.6,h:4.4},{x:23.4,y:2,w:.55,h:5},{x:23.4,y:10.4,w:.55,h:5.6},{x:7.1,y:4.5,w:3.9,h:.6},{x:17.6,y:4.5,w:3.8,h:.6},{x:7.1,y:12.9,w:3.9,h:.6},{x:17.6,y:12.9,w:3.8,h:.6},{x:13,y:7.7,w:2,h:2.6}];
const templeWalls=[{x:5.3,y:1.9,w:1,h:4.3},{x:5.3,y:11.8,w:1,h:4.3},{x:21.7,y:1.9,w:1,h:4.3},{x:21.7,y:11.8,w:1,h:4.3},{x:8.5,y:4,w:4,h:.8},{x:15.5,y:13.2,w:4,h:.8},{x:8.5,y:13.2,w:2.8,h:.8},{x:16.7,y:4,w:2.8,h:.8},{x:12.2,y:6.5,w:1.1,h:5},{x:15,y:6.5,w:1.1,h:5},{x:10.1,y:8.2,w:1.2,h:1.2},{x:16.8,y:8.2,w:1.2,h:1.2}];
let previewLoot=Array.from({length:26},(_,i)=>({id:i,kind:["coin","gold","gem","relic"][i%4],x:5.5+(i*7.13)%17,y:1.4+(i*3.89)%15}));
function render(now,dt){
 templeTheme=(snapshot&&(screen==="game"||screen==="results"||screen==="lobby")?snapshot.mapId:save.arena)==="temple";ctx.clearRect(0,0,width,height);let bg=ctx.createRadialGradient(width*.65,height*.5,10,width*.5,height*.5,Math.max(width,height)*.75);bg.addColorStop(0,templeTheme?"#5b5d3d":"#2a4647");bg.addColorStop(1,templeTheme?"#172b27":"#102128");ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
 let live=snapshot&&(screen==="game"||screen==="results"),p=live?me():null;
 if(live){let aim=p&&!p.extracted?p: snapshot.players.find(q=>q.connected&&!q.extracted)||p;let narrow=width<height;scale=Math.min(width/(narrow?19:24),height/13.2);let targetX=aim?aim.x:14,targetY=aim?aim.y:9;if(width/scale>28){targetX=14}else targetX=clamp(targetX,width/(2*scale),28-width/(2*scale));const halfH=height/(scale*.78*2);targetY=halfH>=9?9:clamp(targetY,halfH,18-halfH);camX+=(targetX-camX)*Math.min(1,dt*5);camY+=(targetY-camY)*Math.min(1,dt*5);offsetX=width/2-camX*scale;offsetY=height*.51-camY*scale*.78}
 else{scale=Math.min(width/25,height/14);offsetX=width*.70-14*scale;offsetY=height*.48-9*scale*.78;camX=14;camY=9}
 let [x0,y0]=P(0,0),[x1,y1]=P(28,18);drawRect(x0-9,y0-7,x1-x0+18,y1-y0+17,templeTheme?"#26392e":"#0d2328",12);drawRect(x0,y0,x1-x0,y1-y0,templeTheme?"#75694a":"#344e4d",6);
 for(let y=0;y<18;y+=1)for(let x=0;x<28;x+=1)floorRect(x+.016,y+.02,.966,.96,templeTheme?((x+y)%2?"#756b4e":"#827858"):((x+y)%2?"#344f4e":"#3a5551"));
 // Vault's inlaid central floor, boundary track and colored route markings.
 floorRect(11.7,5.3,5.1,7.4,templeTheme?"#7c8054":"#3c6259");for(let j=0;j<8;j++){floorRect(11.82,5.45+j*.87,.08,.45,"#b4a46d");floorRect(16.61,5.45+j*.87,.08,.45,"#b4a46d")}floorRect(5.0,1.05,5.0,.09,"#7c9c81");floorRect(18.1,16.7,4.3,.09,"#7c9c81");for(let i=0;i<9;i++){floorRect(.25+i*3.08,.25,1.5,.12,"#a39162");floorRect(.25+i*3.08,17.62,1.5,.12,"#a39162")}
 for(let i=0;i<8;i++){floorRect(.2,1+i*2.1,.10,1.0,"#a39162");floorRect(27.7,1+i*2.1,.10,1.0,"#a39162")}
 let gates=live?snapshot.gates:[{id:"A",x:2,y:9,r:1.5,open:true},{id:"B",x:26,y:9,r:1.5,open:true}];gates.forEach(g=>gate(g,now));
 for(const s of live?snapshot.switches:[{x:9.5,y:6.3},{x:19,y:11.5}]){let [x,y]=P(s.x,s.y);drawRect(x-scale*.24,y-scale*.20,scale*.48,scale*.40,"#26393d",3);drawRect(x-scale*.18,y-scale*.15,scale*.36,scale*.22,"#9bd7b2",2)}
 for(const l of live?snapshot.lasers:[{x:6.2,y:8.2,w:3.7,h:.55,state:"warn"},{x:18.1,y:9.25,w:3.8,h:.55,state:"on"}]){floorRect(l.x,l.y,l.w,l.h,l.state==="on"?"#eb6a5d99":l.state==="warn"?"#d8b85e90":"#223c3b");if(l.state==="on"||l.state==="warn"){let [x,y]=P(l.x,l.y+l.h/2,.1);ctx.strokeStyle=l.state==="on"?"#fb956f":"#e4cc7b";ctx.lineWidth=l.state==="on"?3:1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l.w*scale,y);ctx.stroke()}}
 if(templeTheme){for(let i=0;i<13;i++){let x=1.1+i*2.15;for(const y of [-.42,18.42]){let [px,py]=P(x,y);ellipse(px,py,scale*.46,scale*.25,"#183e34");ellipse(px-scale*.14,py-scale*.09,scale*.23,scale*.2,"#48613b");ellipse(px+scale*.17,py-scale*.16,scale*.25,scale*.23,"#728749")}}for(const t of [[14.1,5.3],[14.1,12.5]]){let [x,y]=P(...t);ctx.beginPath();ctx.ellipse(x,y,scale*.65,scale*.50,0,0,Math.PI*2);ctx.strokeStyle="#c5b578";ctx.lineWidth=2;ctx.stroke();}}
 const items=[];
 for(const w of live?snapshot.walls:templeTheme?templeWalls:previewWalls)items.push({y:w.y+w.h,f:()=>wall(w)});
 if(live&&snapshot.barrier?.active)items.push({y:snapshot.barrier.y+snapshot.barrier.h,f:()=>wall(snapshot.barrier,true)});
 for(const t of live?snapshot.loot:previewLoot)items.push({y:t.y,f:()=>treasure(t,now)});
 if(live){for(const t of snapshot.powers)items.push({y:t.y,f:()=>power(t,now)});for(const q of snapshot.players){let v=positions.get(q.id);if(v){v.x+=(q.x-v.x)*Math.min(1,dt*19);v.y+=(q.y-v.y)*Math.min(1,dt*19)}items.push({y:v?.y??q.y,f:()=>player(q,now)})}}
 else {let q={id:"preview",x:15.9,y:11.1,skin:save.skin,weight:23,connected:true,name:"Raiders"};items.push({y:q.y,f:()=>player(q,now,true)});let r={...q,x:20.6,y:5.8,skin:1,weight:16};items.push({y:r.y,f:()=>player(r,now,true)})}
 items.sort((a,b)=>a.y-b.y).forEach(i=>i.f());
 if(live){for(const item of particles){item.t-=dt;let [x,y]=P(item.x,item.y,(.6-item.t)*.8);if(save.motion){ctx.globalAlpha=clamp(item.t*2.1,0,1);if(item.kind==="pickup")textAt(item.text||"+",x,y,"900 "+Math.max(12,scale*.55)+"px system-ui","#ffe287");else{ctx.beginPath();ctx.ellipse(x,y,scale*(.3+(.6-item.t)),scale*(.2+(.6-item.t)*.6),0,0,Math.PI*2);ctx.strokeStyle=item.kind==="spill"?"#ffb56e":"#a6f4d1";ctx.lineWidth=2;ctx.stroke()}ctx.globalAlpha=1}}particles=particles.filter(e=>e.t>0)}
 if(screen==="game"){miniMap(snapshot);$("feed").innerHTML=eventFeed.filter(e=>e.t>0).map(e=>"<div>"+esc(e.text)+"</div>").join("");eventFeed.forEach(e=>e.t-=dt);eventFeed=eventFeed.filter(e=>e.t>0)}
}
function miniMap(s){
 if(!s||width<230||height<260)return;
 let mw=Math.min(196,width*.27),mh=mw*18/28,x=18,y=height-mh-75;
 if(height<520){mw=Math.min(124,width*.22);mh=mw*18/28;x=12;y=height-mh-55;}
 let dx=mw/28,dy=mh/18;
 drawRect(x-7,y-21,mw+14,mh+28,"#10282de9",9);
 textAt(s.map||"Arena",x,y-7,"800 11px system-ui","#c6d9cf","left");
 drawRect(x,y,mw,mh,templeTheme?"#777154":"#3b5753",4);
 for(const w of s.walls||[])drawRect(x+w.x*dx,y+w.y*dy,w.w*dx,w.h*dy,"#172d30");
 if(s.barrier?.active)drawRect(x+s.barrier.x*dx,y+s.barrier.y*dy,s.barrier.w*dx,s.barrier.h*dy,"#ffbd61");
 for(const g of s.gates||[]){ellipse(x+g.x*dx,y+g.y*dy,4,4,g.open?"#93efb6":"#ed8769");textAt(g.id,x+g.x*dx,y+g.y*dy-6,"bold 8px system-ui","#e6f1df")}
 if(s.rush?.state==="loose"){let a=x+s.rush.x*dx,b=y+s.rush.y*dy;poly([[a,b-5],[a+5,b],[a,b+5],[a-5,b]],"#ffda72","#fff2a9")}
 for(const p of s.players||[])if(p.connected&&!p.extracted){let a=x+p.x*dx,b=y+p.y*dy;ellipse(a,b,p.id===s.you?4.2:2.8,p.id===s.you?4.2:2.8,p.id===s.you?"#ffffff":s.rush?.holder===p.id?"#ffdb71":palette[p.skin]||"#c6cfc1")}
}
let lastTime=performance.now();function loop(ts){let dt=Math.min(.08,(ts-lastTime)/1000);lastTime=ts;render(ts/1000,dt);requestAnimationFrame(loop)}
home();requestAnimationFrame(loop);
