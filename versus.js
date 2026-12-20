'use strict';
// 1v1: the menus, the online link, and the match data sent between two browsers.
// The host runs the whole match. The guest sends inputs, gets about 30 snapshots a second,
// and sees the pitch mirrored, so both players attack to the right.
function StickmanVersus(h){
const {$}=h,{W}=h.size,VERSION=7,PREFIX='stickman-soccer-1v1-',LETTERS='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LIB='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',HASH='sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
const RELAYS=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'],TOPIC='stickman-soccer-1v1/';
const dialog=$('versus'),body=$('versusBody');
let peer=null,conn=null,role=null,code='',view='menu',note='',session=0;
let air=null,me='',rivalId='',peerTimer=0,joinedAt=0,hereAt=0,hereOn=[],greetAt=0,lostAt=0;
let game='match',playing='match',penStage='',penTime=0;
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
const gamePicker=()=>'<div class="vGames" role="group" aria-label="Game">'+[['match','Match'],['pens','Penalties']].map(([id,name])=>'<button type="button" data-game="'+id+'" aria-pressed="'+(game===id)+'">'+name+'</button>').join('')+'</div>';
const keyHelp=()=>game==='pens'?
 '<div class="vKeys"><div><b>Player 1</b><kbd>WASD</kbd> aim or dive<br><kbd>F</kbd> hold, release to shoot</div><div><b>Player 2</b><kbd>Arrows</kbd> aim or dive<br><kbd>L</kbd> hold, release to shoot</div></div>':
 '<div class="vKeys"><div><b>Player 1</b><kbd>WASD</kbd> move<br><kbd>F</kbd> shoot <kbd>G</kbd> pass<br><kbd>R</kbd> through <kbd>T</kbd> cross<br><kbd>C</kbd> finesse <kbd>V</kbd> power<br><kbd>E</kbd> skill <kbd>Left Shift</kbd> sprint</div><div><b>Player 2</b><kbd>Arrows</kbd> move<br><kbd>L</kbd> shoot <kbd>K</kbd> pass<br><kbd>O</kbd> through <kbd>I</kbd> cross<br><kbd>,</kbd> finesse <kbd>.</kbd> power<br><kbd>U</kbd> skill <kbd>J</kbd> sprint</div></div>';
function draw(){
 const error=note?'<p class="vNote" role="alert">'+esc(note)+'</p>':'';
 $('versusTitle').textContent={menu:'1v1',join:'Join game',host:'Invite a friend',wait:'Connecting'}[view];
 body.innerHTML=error+({
  menu:()=>gamePicker()+teamPicker()+'<button class="primary" data-v="host"><span>Create game</span></button><p class="vSmall">Get a link to send to a friend. Play on any two phones or computers.</p>'+
   '<form class="vJoin"><input id="vCode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code" aria-label="Game code" value="'+esc(code)+'"><button class="secondary" type="submit">Join game</button></form>'+
   '<div class="vLocal"><button class="secondary" data-v="local">Play on one keyboard</button>'+keyHelp()+'</div>',
  join:()=>'<p class="vSmall">A friend invited you to a 1v1.</p>'+teamPicker()+'<div class="vCode">'+esc(code)+'</div><button class="primary" data-v="join"><span>Join game</span></button>',
  host:()=>'<p class="vSmall">Send this link, or tell them the code.</p><div class="vCode">'+esc(code)+'</div><button class="primary" data-v="share"><span>'+(navigator.share?'Share link':'Copy link')+'</span></button><input class="vLink" readonly aria-label="Invite link" value="'+esc(link())+'"><p class="vWait">Waiting for your friend. You can switch apps to send the link, then come back here.</p>',
  wait:()=>'<p class="vWait">Connecting. This can take a few seconds.</p>'
 })[view]()
}
function show(v,message=''){view=v;note=message;draw();if(!dialog.open)dialog.showModal()}
body.addEventListener('change',e=>{if(e.target.id==='vTeam')h.setTeam(+e.target.value)});
body.addEventListener('input',e=>{if(e.target.id==='vCode')code=e.target.value=tidy(e.target.value)});
body.addEventListener('submit',e=>{e.preventDefault();join()});
body.addEventListener('click',async e=>{
 const pick=e.target.closest('[data-game]')?.dataset.game;
 if(pick){game=pick;h.unlockAudio();h.sound('select');draw();return}
 const act=e.target.closest('[data-v]')?.dataset.v;if(!act)return;
 h.unlockAudio();h.sound('select');
 if(act==='host')host();
 else if(act==='join')join();
 else if(act==='local')h.play({kind:'local',game,teams:[...h.teams()]});
 else if(act==='share'){
  const label=body.querySelector('[data-v=share] span');
  try{
   if(navigator.share)await navigator.share({title:'Stickman Soccer 1v1',text:game==='pens'?'Penalty shootout? 1v1 me in Stickman Soccer':'1v1 me in Stickman Soccer',url:link()});
   else{await navigator.clipboard.writeText(link());label.textContent='Copied!'}
  }catch(error){if(error.name!=='AbortError')body.querySelector('.vLink')?.select()}
 }
});
// Closing the window cancels an invite. Once a match is on, the window closing means nothing.
dialog.addEventListener('close',()=>{if(!h.match()&&!dialog.open)leave()});

/* ---------- connection ----------
   Two routes to the other player. The direct one (PeerJS) is fastest, but some networks block it.
   The relay passes the same messages through a public message service, and takes over when the
   direct route does not open or drops during a match. */
function library(){
 if(window.Peer)return Promise.resolve();
 return new Promise((ok,fail)=>{
  const s=document.createElement('script');s.src=LIB;s.integrity=HASH;s.crossOrigin='anonymous';
  s.onload=ok;s.onerror=()=>{s.remove();fail(new Error('library'))};document.head.append(s)
 })
}
const now=()=>performance.now();
const send=data=>{if(conn?.open)conn.send(data)};

// A very small MQTT client: connect, subscribe to one topic, publish.
const bytes=s=>new TextEncoder().encode(s);
const text=s=>{const b=bytes(s);return [b.length>>8,b.length&255,...b]};
function packet(type,head,body=[]){
 let n=head.length+body.length;const size=[];
 do{const d=n%128;n=Math.floor(n/128);size.push(n?d|128:d)}while(n);
 const out=new Uint8Array(1+size.length+head.length+body.length);
 out[0]=type;out.set(size,1);out.set(head,1+size.length);out.set(body,1+size.length+head.length);return out
}
function openRelay(topic,onData,onReady){
 let closed=false;
 const lines=RELAYS.map((url,i)=>{
  const line={ready:false,ws:null,wait:800,timer:0};
  line.start=()=>{
   clearTimeout(line.timer);if(closed)return;
   let ws,data=new Uint8Array(0);
   const retry=()=>{
    if(line.ws!==ws)return;
    line.ready=false;line.ws=null;clearTimeout(line.timer);
    if(!closed){line.timer=setTimeout(line.start,line.wait);line.wait=Math.min(8000,line.wait*1.7)}
   };
   try{ws=new WebSocket(url,'mqtt')}catch{return}
   line.ws=ws;ws.binaryType='arraybuffer';
   ws.onopen=()=>ws.send(packet(16,[...text('MQTT'),4,2,0,60,...text('sk'+randomId())]));
   ws.onclose=ws.onerror=retry;
   ws.onmessage=e=>{
    const add=new Uint8Array(e.data),all=new Uint8Array(data.length+add.length);
    all.set(data);all.set(add,data.length);data=all;
    for(;;){
     let size=0,shift=1,at=1,more=true;
     while(more&&at<data.length&&at<5){const d=data[at++];size+=(d&127)*shift;shift*=128;more=d>127}
     if(more||data.length<at+size)return;
     const type=data[0]>>4,body=data.subarray(at,at+size);data=data.slice(at+size);
     if(type===2){if(body[1]){ws.close();return}ws.send(packet(130,[0,1,...text(topic),0]))}
     else if(type===9){line.ready=true;line.wait=800;onReady(i)}
     else if(type===3){
      const skip=2+(body[0]<<8)+body[1];
      try{const m=JSON.parse(new TextDecoder().decode(body.subarray(skip)));if(m&&typeof m.f==='string'&&m.d&&typeof m.d==='object')onData(i,m.f.slice(0,20),m.d)}catch{}
     }
    }
   }
  };
  line.start();return line
 });
 const beat=setInterval(()=>{for(const l of lines)if(l.ready&&l.ws.readyState===1)l.ws.send(new Uint8Array([192,0]))},25000);
 return {
  ready:i=>lines[i].ready&&lines[i].ws?.readyState===1,
  send(i,to,d){
   if(!this.ready(i))return;
   const ws=lines[i].ws;
   // A slow line skips match snapshots, so it never falls further and further behind.
   if(d.k==='s'&&ws.bufferedAmount>12000)return;
   ws.send(packet(48,text(to),bytes(JSON.stringify({f:me,d}))))
  },
  wake(){for(const l of lines)if(!l.ws||l.ws.readyState>1){l.wait=800;l.start()}},
  close(){closed=true;clearInterval(beat);for(const l of lines){clearTimeout(l.timer);l.ws?.close()}}
 }
}
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>LETTERS[n%LETTERS.length]).join('');
const hostTopic=()=>TOPIC+code+'/host',guestTopic=id=>TOPIC+code+'/'+id;
const relayLink=(i,from)=>({key:'relay'+i+from,slow:true,get open(){return !!air?.ready(i)},send(d){air?.send(i,role==='host'?guestTopic(from):hostTopic(),d)}});
function directLink(c){
 return {key:'direct'+c.connectionId,slow:false,get open(){return !!c.open},
  send(d){if(d.k==='s'&&c.dataChannel?.bufferedAmount>60000)return;try{c.send(d)}catch{}}}
}

function leave(){
 send({k:'bye'});session++;
 const p=peer,a=air;peer=air=conn=role=null;buffer=[];lostAt=joinedAt=hereAt=0;rivalId='';
 clearTimeout(peerTimer);
 // Give the goodbye a moment to go out.
 setTimeout(()=>{p?.destroy();a?.close()},300)
}
function failed(message,back='menu'){
 const playing=!!h.match();leave();
 if(playing)h.home();
 show(back,message)
}
// Open the direct route, and keep trying. Problems here are not fatal, because the relay may still work.
async function openPeer(s,id,onOpen){
 const again=()=>{if(s===session&&!conn){clearTimeout(peerTimer);peerTimer=setTimeout(()=>openPeer(s,id,onOpen),3000)}};
 try{await library()}catch{again();return}
 if(s!==session)return;
 peer?.destroy();
 const p=peer=id?new Peer(id):new Peer();
 p.on('open',()=>{if(s===session&&p===peer)onOpen(p)});
 p.on('error',error=>{
  if(s!==session||p!==peer)return;
  if(error.type==='peer-unavailable'){if(!conn)peerTimer=setTimeout(()=>{if(s===session&&!conn&&!p.destroyed)onOpen(p)},3000);return}
  again()
 });
 p.on('disconnected',()=>{if(p===peer)again()});
 p.on('connection',c=>{if(s===session)wire(c)})
}
function wire(c,onOpen){
 const s=session,link=directLink(c);
 c.on('open',()=>{if(s===session)onOpen?.(link)});
 c.on('data',d=>{if(s===session&&d&&typeof d==='object')incoming(d,link)});
 c.on('close',()=>{if(s===session&&conn?.key===link.key)lastHeard=-1e9})
}
function host(){
 session++;code=Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>LETTERS[n%LETTERS.length]).join('');
 const s=session;me=randomId();role='host';show('wait');
 const ready=()=>{if(s===session&&view==='wait'&&!h.match())show('host')};
 air=openRelay(hostTopic(),(i,from,d)=>{if(s===session)incoming(d,relayLink(i,from))},ready);
 openPeer(s,PREFIX+code,ready);
 setTimeout(()=>{if(s===session&&view==='wait')failed('Could not reach the online service. Check your internet, or try another network.')},20000)
}
function join(){
 code=tidy(code);if(code.length!==5){show('menu','Enter the 5-character code from your friend.');return}
 session++;const s=session;me=randomId();role='guest';joinedAt=now();hereAt=0;hereOn=[];show('wait');
 air=openRelay(guestTopic(me),(i,from,d)=>{if(s===session)incoming(d,relayLink(i,from))},()=>{if(s===session)knock()});
 openPeer(s,null,p=>{if(!conn)wire(p.connect(PREFIX+code,{reliable:false,serialization:'json'}),link=>{if(!h.match()&&!(conn&&!conn.slow))greet(link)})})
}
const everyRelay=d=>RELAYS.forEach((_,i)=>air?.send(i,hostTopic(),d));
const knock=()=>{if(role==='guest'&&!conn)everyRelay({k:'knock'})};
function greet(link){conn=link;greetAt=now();hello()}
const hello=()=>send({k:'hi',v:VERSION,team:h.team(),id:me});

// Messages about the connection itself. The rest only count when they come from the current opponent.
function incoming(d,link){
 if(role==='host'){
  if(d.k==='knock'){link.send({k:'here'});return}
  if(d.k==='hi'){
   const id=String(d.id);
   if(d.v!==VERSION){link.send({k:'old'});return}
   if(h.match()){
    if(id!==rivalId)link.send({k:'full'});
    else{conn=link;send({k:'go',teams,r:round,game:playing})}
    return
   }
   conn=link;rivalId=id;teams=[h.team(),teamId(d.team)];round=0;playing=game;begin();send({k:'go',teams,r:round,game:playing});
   // The host may still be in another app, sending the invite.
   if(document.hidden)h.pause();
   return
  }
  if(d.k==='back'){
   if(!h.match()||String(d.id)!==rivalId){link.send({k:'bye'});return}
   conn=link;found();
   if(d.r!==round)send({k:'go',teams,r:round,game:playing});
   h.pause(true);send({k:'back'});return
  }
 }else if(role==='guest'){
  if(d.k==='here'){if(!hereAt)hereAt=now();if(!hereOn.some(l=>l.key===link.key))hereOn.push(link);return}
  if(d.k==='back'){if(h.match()&&lostAt){conn=link;found();h.pause(true)}return}
 }
 if(!conn||link.key!==conn.key)return;
 found();receive(d)
}
function found(){lastHeard=now();if(lostAt){lostAt=0;if(h.isPaused())$('pausedTitle').textContent='Reconnected'}}
// Best relay first: they are listed in order of preference.
const bestRelay=()=>hereOn.filter(l=>l.open).sort((a,b)=>a.key<b.key?-1:1)[0];
function tick(){
 if(!role)return;
 const t=now();
 if(!h.match()){
  if(role!=='guest')return;
  if(!conn){
   knock();
   // Give the direct route a few seconds, then use the relay.
   if(hereAt&&t-hereAt>4000&&bestRelay())greet(bestRelay());
   else if(!hereAt&&t-joinedAt>7000)waiting('No answer yet. Check the code, and ask your friend to open the game again. Still trying\u2026');
   if(t-joinedAt>180000)failed('That game was not found. Ask your friend for a new link.')
  }else if(t-greetAt>6000){conn=null;hereAt=hereAt||0;if(bestRelay())greet(bestRelay())}
  else hello();
  return
 }
 send({k:'ping'});
 if(ended&&role==='host')sendEnd();
 if(mineAgain&&role==='guest')send({k:'again',r:round});
 if(t-lastHeard<4500)return;
 if(!lostAt)lostAt=t;
 if(!h.isPaused())h.pause('Reconnecting');
 if(role==='guest')everyRelay({k:'back',r:round,id:me});
 if(t-lostAt>60000&&!document.hidden)failed('Lost the connection to your friend.')
}
function waiting(message){const el=body.querySelector('.vWait');if(view==='wait'&&el&&el.textContent!==message)el.textContent=message}
setInterval(tick,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&role){air?.wake();tick()}});
window.addEventListener('pagehide',()=>send({k:'bye'}));

function begin(){
 round++;mineAgain=theirsAgain=ended=false;sounds=[];buffer=[];clock=0;lastShare=lastSeq=lastAct=0;acts=[];actId=seq=sentAt=0;sentKey='';shownScore='';
 penStage='';penTime=0;found();h.play({kind:role,teams,game:playing})
}
const teamId=n=>Number.isInteger(n)&&n>=0&&n<h.nations.length?n:1;
function receive(d){
 switch(d.k){
  case 'go':
   if(role!=='guest'||(h.match()&&d.r===round))return;
   teams=[teamId(d.teams?.[0]),teamId(d.teams?.[1])];round=Number(d.r)-1||0;playing=d.game==='pens'?'pens':'match';begin();break;
  case 'full':failed('That game already has two players.');break;
  case 'old':failed('You two have different versions. Both refresh the page and try again.');break;
  case 'bye':if(h.match())failed('Your friend left the game.');break;
  case 's':if(role==='guest'&&d.r===round)queue(d);break;
  case 'i':if(role==='host'&&d.r===round)input(d);break;
  case 'pause':
   if(!h.match())return;
   if(d.on)h.pause(true);
   else if(document.hidden)send({k:'pause',on:true});
   else h.resume(true);
   break;
  case 'end':if(role==='guest'&&d.r===round)finish(d);break;
  case 'again':
   if(d.r===round){theirsAgain=true;rematch()}
   else if(role==='host'&&d.r===round-1)send({k:'go',teams,r:round,game:playing})
 }
}
function rematch(){
 if(!mineAgain||!theirsAgain||role!=='host')return;
 begin();send({k:'go',teams,r:round,game:playing})
}

/* ---------- host: share the match ---------- */
const FIELDS=['x','y','vx','vy','fx','fy','phase','stamina','slide','rest','kick','tackle','dive','diveDir','heading','strike','sway','twist','bodyV','bodyW','stun','cool'];
const MIRROR=['vx','fx','sway','bodyV'].map(f=>FIELDS.indexOf(f));
const BALL=['x','y','z','vx','vy','vz','spin','age'];
const short=n=>Math.round(n*1000)/1000,tens=n=>Math.round(n*10)/10;
const slim=(n,i)=>i<4?tens(n):short(n);
function share(m){
 if(!conn?.open)return;
 if(m.pen){sharePens(m);return}
 const over=m.mode==='over'&&m.phase>1.42;
 if(m.elapsed-lastShare<(conn.slow?.055:.031)&&!over)return;
 lastShare=m.elapsed;
 const id=p=>p?p.t*7+p.i:-1,e=m.event,c=m.c[1];
 send({k:'s',r:round,T:short(m.elapsed),t:short(m.time),md:m.mode,ph:short(m.phase),fr:short(Math.max(0,m.freeze)),sc:m.scorer??-1,st:id(m.star),dn:m.dance||0,we:m.weather||0,pos:m.pos,sh:tens(m.shake),
  pl:m.players.map(p=>FIELDS.map((f,i)=>slim(p[f],i))),b:BALL.map(f=>short(m.b[f])),bo:id(m.b.owner),bl:id(m.b.last),bt:id(m.b.target),bk:m.b.kind,bs:m.b.style||0,
  a:id(c.active),ch:c.charge?short(c.charge.value):-1,ck:c.charge?.key||0,g:m.sides.map(s=>s.goals),
  e:e&&{text:e.text,accent:e.accent,age:short(e.age),life:e.life,sub:e.sub,side:e.side},net:m.net&&{t:m.net.t,y:m.net.y,z:m.net.z,age:short(m.net.age)},fk:m.fk&&{t:m.fk.t,shot:m.fk.shot,pen:m.fk.pen,aim:short(m.fk.aim)},snd:sounds});
 sounds=[];
 if(over&&!ended){ended=true;sendEnd()}
}
// Penalties need little data: the stage, and what each kick did. The aim is never sent.
function sharePens(m){
 const s=m.pen,over=m.mode==='over',stage=stageOf(s);
 if(stage===penStage&&!sounds.length&&m.elapsed-lastShare<.12&&!over)return;
 penStage=stage;lastShare=m.elapsed;
 const seen=s.stage==='flight'||s.stage==='result';
 send({k:'s',r:round,T:short(m.elapsed),P:{turn:s.turn,stage:s.stage,age:short(s.age),score:s.score,history:s.history,saves:s.saves,done:s.done,
  ...(seen&&{x:tens(s.targetX),y:tens(s.targetY),miss:s.miss,save:s.save,dive:s.dive,height:s.height,flight:short(s.flight)})},snd:sounds});
 sounds=[];
 if(over&&!ended){ended=true;sendEnd()}
}
const stageOf=s=>s.turn+s.stage+(s.history[0].length+s.history[1].length);
function sendEnd(){const m=h.match();if(m)send({k:'end',r:round,sides:m.sides,...(m.pen&&{pen:{score:m.pen.score,history:m.pen.history,saves:m.pen.saves}})})}
const unit=n=>Math.max(-1,Math.min(1,Number(n)||0));
function input(d){
 const m=h.match();if(!m)return;
 if(d.n>lastSeq){lastSeq=d.n;h.rival.x=-unit(d.x);h.rival.y=unit(d.y);h.rival.sprint=!!d.s;h.rival.jockey=!!d.j;
  if(m.pen){m.pen.foeX=Math.round(unit(d.ax));m.pen.foeY=Math.round(unit(d.ay))}}
 // Each message repeats the latest button presses, so one arriving late cannot lose a kick.
 if(Array.isArray(d.acts))for(const [id,key,...shot] of d.acts){
  if(!(id>lastAct))continue;
  lastAct=id;if(h.isPaused())continue;
  if(m.pen){if(key===-2)h.duelShot(m,1,Math.max(0,unit(shot[0])),Math.round(unit(shot[1])),Math.round(unit(shot[2])));continue}
  // A negative number lets go of that shot button.
  if([-2,-5,-6].includes(key))h.release(m,1,-key);else if([0,1,2,3,4,5,6].includes(key))h.command(m,key,1)
 }
}

/* ---------- guest: inputs out, snapshots in ---------- */
function sendInput(force){
 const k=h.movement(),d={x:short(k.x),y:short(k.y),s:+h.sprinting(0),j:+h.jockeying(0)},pen=h.match()?.pen;
 if(pen){d.ax=pen.aimX;d.ay=pen.aimY}
 const key=[d.x,d.y,d.s,d.j,d.ax,d.ay].join(),t=now();
 if(!force&&key===sentKey&&t-sentAt<(conn?.slow?150:80))return;
 if(!force&&t-sentAt<(conn?.slow?45:14))return;
 sentKey=key;sentAt=t;send({k:'i',r:round,n:++seq,...d,acts})
}
function act(...what){acts.push([++actId,...what]);if(acts.length>10)acts.shift();sendInput(true)}
function queue(d){
 if(d.P&&typeof d.P==='object'){
  if(playing!=='pens'||d.T<penTime)return;
  penTime=d.T;if(Array.isArray(d.snd))for(const s of d.snd.slice(0,6))h.sound(String(s));
  buffer=[d];return
 }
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
// The host says which stage the shootout is in. The guest plays each stage out on its own clock.
const pair=(list,make)=>[make(list?.[1]),make(list?.[0])];
const penScore=(s,P)=>{
 s.score=pair(P.score,n=>Number(n)||0);s.saves=pair(P.saves,n=>Number(n)||0);
 s.history=pair(P.history,l=>Array.isArray(l)?l.slice(0,99).map(Boolean):[])
};
function followPens(m,dt){
 const s=m.pen,P=buffer[0]?.P;
 m.elapsed+=dt;m.shake*=Math.exp(-dt*14);s.age+=dt;
 if(P&&stageOf(P)!==penStage){
  const from=s.stage;penStage=stageOf(P);penScore(s,P);s.turn=P.turn?0:1;
  if(P.stage==='ready')h.penReady(m);
  else{
   s.stage=['run','flight'].includes(P.stage)?P.stage:'result';s.age=0;s.charging=false;
   if(s.stage!=='run'){
    const n=v=>Number(v)||0;
    Object.assign(s,{targetX:n(P.x),targetY:n(P.y),miss:!!P.miss,save:!!P.save,dive:Math.sign(n(P.dive)),height:Math.sign(n(P.height)),flight:Math.max(.2,n(P.flight)),done:!!P.done});
    if(from!=='flight'||s.stage==='flight')h.jolt(m,2)
   }
  }
  h.scoreboard(m)
 }
 if(s.stage==='flight')s.spin+=dt*30;
 h.stepDuel(m,dt);sendInput()
}
function follow(m,dt){
 if(m.pen){followPens(m,dt);return}
 sendInput();
 if(!buffer.length)return;
 // Play slightly behind the newest snapshot, so uneven arrival does not show as stutter.
 const goal=buffer[buffer.length-1].T-(conn?.slow?.1:.065);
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
 ball.owner=who(d.bo);ball.last=who(d.bl);ball.target=who(d.bt);ball.kind=d.bk;ball.style=Number(d.bs)||0;
 if(ball.kind==='shot'&&!ball.owner&&(ball.style===5||Math.hypot(ball.vx,ball.vy)>775)){ball.tail.unshift({x:ball.x,y:ball.y,z:ball.z});if(ball.tail.length>8)ball.tail.pop()}
 else if(ball.tail.length)ball.tail.pop();
 m.time=Number(d.t)||0;m.mode=String(d.md);m.phase=d.ph;m.freeze=d.fr;m.elapsed=mix(a.T,b.T,f);m.pos=1-d.pos;
 if(d.sc>=0)m.scorer=1-d.sc;
 m.star=who(d.st);m.dance=Number(d.dn)||0;m.weather=Number(d.we)||0;
 const c=m.c[0];c.active=who(d.a)||c.active;c.charge=d.ch>=0?{p:c.active,value:d.ch,key:Number(d.ck)||2}:null;
 m.event=d.e?{...d.e,side:d.e.side===undefined||d.e.side===null?undefined:1-d.e.side}:null;
 m.fk=d.fk?{t:1-d.fk.t,shot:!!d.fk.shot,pen:!!d.fk.pen,aim:Number(d.fk.aim)||0}:null;
 m.net=d.net?{...d.net,t:1-d.net.t}:null;
 m.sides[0].goals=Number(d.g[1])||0;m.sides[1].goals=Number(d.g[0])||0;
 const score=m.sides[0].goals+'-'+m.sides[1].goals;if(score!==shownScore){shownScore=score;h.scoreboard(m)}
}
function finish(d){
 const m=h.match();if(!m||ended||!Array.isArray(d.sides))return;
 ended=true;
 [1,0].forEach((from,to)=>{for(const k of ['goals','shots','possession','saves','fouls'])m.sides[to][k]=Number(d.sides[from]?.[k])||0});
 if(m.pen&&d.pen)penScore(m.pen,d.pen);
 m.time=0;h.scoreboard(m);h.summary(m)
}

return {
 open(kind='match'){code='';game=kind;show('menu')},
 penalty(charge,x,y){act(-2,short(charge),x,y)},
 // Opening an invite link goes straight to the join screen.
 invited(){
  const c=tidy(new URLSearchParams(location.search).get('join')||'');if(c.length!==5)return;
  history.replaceState(null,'',location.pathname);code=c;h.toMode();show('join')
 },
 leave,share,act,follow,
 heard(type){if(sounds.length<6)sounds.push(type)},
 pause(on){send({k:'pause',on})},
 again(){mineAgain=true;send({k:'again',r:round});rematch()}
}
}
