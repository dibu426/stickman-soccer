'use strict';
// 1v1: the menus, the online link, and the match data sent between two browsers.
// The host runs the whole match. The guest sends inputs, gets about 30 snapshots a second,
// and sees the pitch mirrored, so both players attack to the right.
function StickmanVersus(h){
const {$}=h,{W}=h.size,VERSION=2,PREFIX='stickman-soccer-1v1-',LETTERS='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LIB='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',HASH='sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
const dialog=$('versus'),body=$('versusBody');
let peer=null,conn=null,role=null,code='',view='menu',note='',session=0;
let round=0,lastHeard=0,mineAgain=false,theirsAgain=false,ended=false,teams=[0,1];
// host
let sounds=[],lastShare=0,lastAct=0,lastSeq=0;
// guest
let buffer=[],clock=0,acts=[],actId=0,seq=0,sentAt=0,sentKey='',shownScore='';

/* ---------- menus ---------- */
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const link=()=>location.origin+location.pathname+'?join='+code;
const tidy=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
const teamPicker=()=>'<label class="vTeam">Your team<select id="vTeam">'+h.nations.map((n,i)=>'<option value="'+i+'"'+(i===h.team()?' selected':'')+'>'+n[1]+'</option>').join('')+'</select></label>';
function draw(){
 const error=note?'<p class="vNote" role="alert">'+esc(note)+'</p>':'';
 $('versusTitle').textContent={menu:'1v1',join:'Join game',host:'Invite a friend',wait:'Connecting'}[view];
 body.innerHTML=error+({
  menu:()=>teamPicker()+'<button class="primary" data-v="host"><span>Create game</span></button><p class="vSmall">Get a link to send to a friend. Play on any two phones or computers.</p>'+
   '<form class="vJoin"><input id="vCode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code" aria-label="Game code" value="'+esc(code)+'"><button class="secondary" type="submit">Join game</button></form>'+
   '<div class="vLocal"><button class="secondary" data-v="local">Play on one keyboard</button><div class="vKeys"><div><b>Player 1</b><kbd>WASD</kbd> move<br><kbd>F</kbd> shoot <kbd>G</kbd> pass<br><kbd>R</kbd> through <kbd>T</kbd> cross<br><kbd>E</kbd> skill <kbd>Left Shift</kbd> sprint</div><div><b>Player 2</b><kbd>Arrows</kbd> move<br><kbd>L</kbd> shoot <kbd>K</kbd> pass<br><kbd>O</kbd> through <kbd>I</kbd> cross<br><kbd>U</kbd> skill <kbd>J</kbd> sprint</div></div></div>',
  join:()=>'<p class="vSmall">A friend invited you to a 1v1.</p>'+teamPicker()+'<div class="vCode">'+esc(code)+'</div><button class="primary" data-v="join"><span>Join game</span></button>',
  host:()=>'<p class="vSmall">Send this link, or tell them the code.</p><div class="vCode">'+esc(code)+'</div><button class="primary" data-v="share"><span>'+(navigator.share?'Share link':'Copy link')+'</span></button><input class="vLink" readonly aria-label="Invite link" value="'+esc(link())+'"><p class="vWait">Waiting for your friend. Keep this page open.</p>',
  wait:()=>'<p class="vWait">Hang on a second.</p>'
 })[view]()
}
function show(v,message=''){view=v;note=message;draw();if(!dialog.open)dialog.showModal()}
body.addEventListener('change',e=>{if(e.target.id==='vTeam')h.setTeam(+e.target.value)});
body.addEventListener('input',e=>{if(e.target.id==='vCode')code=e.target.value=tidy(e.target.value)});
body.addEventListener('submit',e=>{e.preventDefault();join()});
body.addEventListener('click',async e=>{
 const act=e.target.closest('[data-v]')?.dataset.v;if(!act)return;
 h.unlockAudio();h.sound('select');
 if(act==='host')host();
 else if(act==='join')join();
 else if(act==='local')h.play({kind:'local',teams:[...h.teams()]});
 else if(act==='share'){
  const label=body.querySelector('[data-v=share] span');
  try{
   if(navigator.share)await navigator.share({title:'Stickman Soccer 1v1',text:'1v1 me in Stickman Soccer',url:link()});
   else{await navigator.clipboard.writeText(link());label.textContent='Copied!'}
  }catch(error){if(error.name!=='AbortError')body.querySelector('.vLink')?.select()}
 }
});
// Closing the window cancels an invite. Once a match is on, the window closing means nothing.
dialog.addEventListener('close',()=>{if(!h.match()&&!dialog.open)leave()});

/* ---------- connection ---------- */
function library(){
 if(window.Peer)return Promise.resolve();
 return new Promise((ok,fail)=>{
  const s=document.createElement('script');s.src=LIB;s.integrity=HASH;s.crossOrigin='anonymous';
  s.onload=ok;s.onerror=()=>{s.remove();fail(new Error('library'))};document.head.append(s)
 })
}
const send=data=>{if(conn?.open)try{conn.send(data)}catch{}};
function leave(){
 session++;send({k:'bye'});
 const p=peer;peer=conn=role=null;buffer=[];
 // Give the goodbye a moment to go out.
 if(p)setTimeout(()=>p.destroy(),250)
}
function failed(message,back='menu'){
 const playing=!!h.match();leave();
 if(playing)h.home();
 show(back,message)
}
function reason(error){
 return {'peer-unavailable':'That game was not found. Check the code, and that your friend still has the game open.',
  'browser-incompatible':'This browser cannot play online.',
  network:'Could not reach the matchmaking service. Check your internet.'}[error.type]||'Could not connect. Please try again.'
}
async function connect(id){
 const s=++session;
 try{await library()}catch{if(s===session)failed('Could not load online play. Check your internet.');return null}
 if(s!==session)return null;
 const p=peer=id?new Peer(id):new Peer();
 p.on('error',error=>{
  if(s!==session)return;
  if(error.type==='unavailable-id'){host();return}
  // Losing the matchmaking service does not matter once the two players are linked.
  if(conn?.open)return;
  failed(reason(error))
 });
 p.on('disconnected',()=>{if(s===session&&!conn?.open&&!p.destroyed)p.reconnect()});
 return new Promise(ok=>p.on('open',()=>ok(s===session?p:null)))
}
async function host(){
 code=Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>LETTERS[n%LETTERS.length]).join('');
 show('wait');role='host';
 const p=await connect(PREFIX+code);if(!p)return;
 p.on('connection',c=>{
  if(conn){c.on('open',()=>{c.send({k:'full'});setTimeout(()=>c.close(),300)});return}
  conn=c;wire(c)
 });
 show('host')
}
async function join(){
 code=tidy(code);if(code.length!==5){show('menu','Enter the 5-character code from your friend.');return}
 show('wait');role='guest';
 const p=await connect();if(!p)return;
 const s=session;conn=p.connect(PREFIX+code,{reliable:false,serialization:'json'});wire(conn);
 const c=conn;c.on('open',()=>send({k:'hi',v:VERSION,team:h.team()}));
 setTimeout(()=>{if(s===session&&!c.open)failed('Could not connect to your friend. Some school, work and mobile networks block direct play. Try another network.')},20000)
}
function wire(c){
 const s=session;lastHeard=performance.now();
 c.on('data',data=>{if(s===session&&c===conn&&data&&typeof data==='object'){lastHeard=performance.now();receive(data)}});
 c.on('close',()=>{if(s===session&&c===conn)gone()});
 c.on('error',()=>{if(s===session&&c===conn&&!c.open)gone()})
}
function gone(){
 if(role==='host'&&!h.match()){conn=null;return}
 failed('Your friend left the game.')
}
setInterval(()=>{
 if(!conn?.open)return;
 send({k:'ping'});
 if(h.match()&&!h.isPaused()&&performance.now()-lastHeard>9000)failed('Lost the connection to your friend.')
},1000);
window.addEventListener('pagehide',()=>send({k:'bye'}));

function begin(){
 round++;mineAgain=theirsAgain=ended=false;sounds=[];buffer=[];clock=0;lastShare=lastSeq=lastAct=0;acts=[];actId=seq=sentAt=0;sentKey='';shownScore='';
 lastHeard=performance.now();h.play({kind:role,teams})
}
const teamId=n=>Number.isInteger(n)&&n>=0&&n<h.nations.length?n:1;
function receive(d){
 switch(d.k){
  case 'hi':
   if(role!=='host'||h.match())return;
   if(d.v!==VERSION){send({k:'old'});return}
   teams=[h.team(),teamId(d.team)];round=0;begin();send({k:'go',teams,r:round});break;
  case 'go':
   if(role!=='guest')return;
   teams=[teamId(d.teams?.[0]),teamId(d.teams?.[1])];round=Number(d.r)-1||0;begin();break;
  case 'full':failed('That game already has two players.');break;
  case 'old':failed('You two have different versions. Both refresh the page and try again.');break;
  case 'bye':gone();break;
  case 's':if(role==='guest'&&d.r===round)queue(d);break;
  case 'i':if(role==='host'&&d.r===round)input(d);break;
  case 'pause':
   if(!h.match())return;
   if(d.on)h.pause(true);
   else if(document.hidden)send({k:'pause',on:true});
   else h.resume(true);
   break;
  case 'end':if(role==='guest'&&d.r===round)finish(d);break;
  case 'again':if(d.r===round){theirsAgain=true;rematch()}break
 }
}
function rematch(){
 if(!mineAgain||!theirsAgain||role!=='host')return;
 begin();send({k:'go',teams,r:round})
}

/* ---------- host: share the match ---------- */
const FIELDS=['x','y','vx','vy','fx','fy','phase','stamina','slide','rest','kick','tackle','dive','diveDir','heading','strike','sway','twist','bodyV','bodyW','stun','cool'];
const MIRROR=['vx','fx','sway','bodyV'].map(f=>FIELDS.indexOf(f));
const BALL=['x','y','z','vx','vy','vz','spin','age'];
const short=n=>Math.round(n*1000)/1000,tens=n=>Math.round(n*10)/10;
const slim=(n,i)=>i<4?tens(n):short(n);
function share(m){
 if(!conn?.open)return;
 const over=m.mode==='over'&&m.phase>1.42;
 if(m.elapsed-lastShare<.031&&!over)return;
 lastShare=m.elapsed;
 const id=p=>p?p.t*7+p.i:-1,e=m.event,c=m.c[1];
 send({k:'s',r:round,T:short(m.elapsed),t:short(m.time),md:m.mode,ph:short(m.phase),fr:short(Math.max(0,m.freeze)),sc:m.scorer??-1,pos:m.pos,sh:tens(m.shake),
  pl:m.players.map(p=>FIELDS.map((f,i)=>slim(p[f],i))),b:BALL.map(f=>short(m.b[f])),bo:id(m.b.owner),bl:id(m.b.last),bt:id(m.b.target),bk:m.b.kind,
  a:id(c.active),ch:c.charge?short(c.charge.value):-1,g:m.sides.map(s=>s.goals),
  e:e&&{text:e.text,accent:e.accent,age:short(e.age),life:e.life,sub:e.sub,side:e.side},net:m.net&&{t:m.net.t,y:m.net.y,z:m.net.z,age:short(m.net.age)},snd:sounds});
 sounds=[];
 if(over&&!ended){ended=true;send({k:'end',r:round,sides:m.sides})}
}
const unit=n=>Math.max(-1,Math.min(1,Number(n)||0));
function input(d){
 const m=h.match();if(!m)return;
 if(d.n>lastSeq){lastSeq=d.n;h.rival.x=-unit(d.x);h.rival.y=unit(d.y);h.rival.sprint=!!d.s;h.rival.jockey=!!d.j}
 // Each message repeats the latest button presses, so one arriving late cannot lose a kick.
 if(Array.isArray(d.acts))for(const [id,key] of d.acts){
  if(!(id>lastAct))continue;
  lastAct=id;if(h.isPaused())continue;
  if(key===-1)h.release(m,1);else if([0,1,2,3,4].includes(key))h.command(m,key,1)
 }
}

/* ---------- guest: inputs out, snapshots in ---------- */
function sendInput(force){
 const k=h.movement(),d={x:short(k.x),y:short(k.y),s:+h.sprinting(0),j:+h.jockeying(0)},key=d.x+','+d.y+','+d.s+','+d.j,now=performance.now();
 if(!force&&key===sentKey&&now-sentAt<80)return;
 if(!force&&now-sentAt<14)return;
 sentKey=key;sentAt=now;send({k:'i',r:round,n:++seq,...d,acts})
}
function act(key){acts.push([++actId,key]);if(acts.length>10)acts.shift();sendInput(true)}
function queue(d){
 if(!Array.isArray(d.pl)||d.pl.length!==14||!Array.isArray(d.b))return;
 if(d.T<clock-.5)return;
 let i=buffer.length;while(i&&buffer[i-1].T>d.T)i--;
 buffer.splice(i,0,d);if(buffer.length>40)buffer.shift();
 if(Array.isArray(d.snd))for(const s of d.snd.slice(0,6)){h.sound(String(s));if(s==='goal')confetti(d)}
}
function confetti(d){
 const m=h.match();if(!m)return;
 const r=(a,b)=>a+(b-a)*Math.random(),kit=m.kits[1-d.sc]||m.kits[0];
 for(let i=0;i<118;i++)m.confetti.push({x:i%2?.1:.9,y:.59,vx:(i%2?1:-1)*r(.03,.69),vy:r(-1.31,-.35),spin:r(0,6),s:r(4,10),c:['#ffe138',kit[1],'#fff',kit[3]][i%4]})
}
const mix=(a,b,f)=>a+(b-a)*f;
function follow(m,dt){
 sendInput();
 if(!buffer.length)return;
 // Play slightly behind the newest snapshot, so uneven arrival does not show as stutter.
 const goal=buffer[buffer.length-1].T-.065;
 clock+=dt;if(Math.abs(goal-clock)>.35)clock=goal;else clock+=(goal-clock)*Math.min(1,dt*3);
 while(buffer.length>2&&buffer[1].T<=clock)buffer.shift();
 const a=buffer[0],b=buffer[1]||a,f=b===a?1:Math.max(0,Math.min(1,(clock-a.T)/(b.T-a.T||1))),d=f>.5?b:a;
 apply(m,a,b,f,d);h.effects(m,dt);m.shake=Number(d.sh)||0;h.camera(m,dt)
}
function apply(m,a,b,f,d){
 const who=n=>n>=0&&n<14?m.players[(n+7)%14]:null;
 m.players.forEach((p,n)=>{
  const u=a.pl[(n+7)%14],v=b.pl[(n+7)%14];if(!u||!v)return;
  const jump=Math.hypot(v[0]-u[0],v[1]-u[1])>90;
  FIELDS.forEach((name,i)=>{
   let x=jump||i===4||i===5||i===13?(f>.5?v[i]:u[i]):mix(u[i],v[i],f);
   if(i===0)x=W-x;else if(MIRROR.includes(i))x=-x;
   p[name]=x
  })
 });
 const ball=m.b,leap=Math.hypot(b.b[0]-a.b[0],b.b[1]-a.b[1])>150;
 BALL.forEach((name,i)=>{let x=leap?d.b[i]:mix(a.b[i],b.b[i],f);if(i===0)x=W-x;else if(i===3)x=-x;ball[name]=x});
 ball.owner=who(d.bo);ball.last=who(d.bl);ball.target=who(d.bt);ball.kind=d.bk;
 if(ball.kind==='shot'&&!ball.owner&&Math.hypot(ball.vx,ball.vy)>775){ball.tail.unshift({x:ball.x,y:ball.y,z:ball.z});if(ball.tail.length>8)ball.tail.pop()}
 else if(ball.tail.length)ball.tail.pop();
 m.time=Number(d.t)||0;m.mode=String(d.md);m.phase=d.ph;m.freeze=d.fr;m.elapsed=mix(a.T,b.T,f);m.pos=1-d.pos;
 if(d.sc>=0)m.scorer=1-d.sc;
 const c=m.c[0];c.active=who(d.a)||c.active;c.charge=d.ch>=0?{p:c.active,value:d.ch}:null;
 m.event=d.e?{...d.e,side:d.e.side===undefined||d.e.side===null?undefined:1-d.e.side}:null;
 m.net=d.net?{...d.net,t:1-d.net.t}:null;
 m.sides[0].goals=Number(d.g[1])||0;m.sides[1].goals=Number(d.g[0])||0;
 const score=m.sides[0].goals+'-'+m.sides[1].goals;if(score!==shownScore){shownScore=score;h.scoreboard(m)}
}
function finish(d){
 const m=h.match();if(!m||ended||!Array.isArray(d.sides))return;
 ended=true;
 [1,0].forEach((from,to)=>{for(const k of ['goals','shots','possession','saves'])m.sides[to][k]=Number(d.sides[from]?.[k])||0});
 m.time=0;h.scoreboard(m);h.summary(m)
}

return {
 open(){code='';show('menu')},
 // Opening an invite link goes straight to the join screen.
 invited(){
  const c=tidy(new URLSearchParams(location.search).get('join')||'');if(c.length!==5)return;
  history.replaceState(null,'',location.pathname);code=c;h.toMode();show('join')
 },
 leave,share,act,follow,
 heard(type){if(sounds.length<6)sounds.push(type)},
 pause(on){lastHeard=performance.now();send({k:'pause',on})},
 again(){mineAgain=true;send({k:'again',r:round});rematch()}
}
}
