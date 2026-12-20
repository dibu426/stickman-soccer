'use strict';
// Everything around the match: the crowd, officials, coaches, celebrations, weather, crowd noise and commentator.
// Apart from where players run after a goal, nothing here changes play. It only watches the match state,
// so in an online 1v1 each browser makes its own.
function StickmanLife(h){
const {W,H,PROJ,line,oval,polygon,project,tint}=h,X=W/2,Y=H/2,HT=H*PROJ,TAU=Math.PI*2;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n)),mix=(a,b,f)=>a+(b-a)*f,rand=(a,b)=>mix(a,b,Math.random()),pick=a=>a[Math.floor(Math.random()*a.length)];
const at=(t,x)=>t?W-x:x,dir=t=>t?-1:1;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let time=0,low=false,slow=0;
let mood=[.1,.1],party=[0,0],chant=null,nextChant=9,wave=null,nextWave=26;
let seen={text:'',age:9},shotAge=9,kicks=0,lateCall=false,flash=0,smoke=[];
let ref,lines,coaches,subs,staff=[],kits=null,atlas=null;

/* ---------- crowd ---------- */
const NEUTRAL=['#e8e7ca','#6183a9','#2b5596','#416ca9','#ffbb46','#8faacb','#d1e9ff','#8b5fc0'];
const CELL=[30,38],ORIGIN=[15,25],ZOOM=2;
// Each seat: where it is, whose fan sits there (2 is neutral), and a few fixed random numbers.
function fill(){
 const list=[];let seed=917;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let i=0;i<4;i++)for(let row=0;row<19;row++)for(let col=-28;col<(i%2?HT:W)/15+28;col++){
  if(col%19===0||col%19===1||rnd()<.05)continue;
  const a=col*15+row%2*7.5+rnd()*2,up=-106-row*17+rnd()*5;
  let x,y;
  if(i===0){x=a;y=up}else if(i===2){x=W-a;y=HT-up}else if(i===1){x=W+62-up;y=a}else{x=up-62;y=HT-a}
  if(x<-450||x>W+450||y<-440||y>HT+440||(i%2&&(y<-92||y>HT+92)))continue;
  // Home fans sit behind the goal on the right, the one the home team attacks.
  const end=i===1?0:i===3?1:x>W*.3?0:1,team=rnd()<.62?end:2;
  list.push({x,y,team,color:team===2?2+Math.floor(rnd()*NEUTRAL.length):team,a:rnd(),b:rnd()*TAU,c:rnd(),flash:0})
 }
 return list.sort((a,b)=>a.y-b.y)
}
const people=fill();
const banners=[[.12,4],[.22,7],[.36,5],[.47,9],[.58,4],[.69,8],[.81,5],[.92,7]].map(([f,row],i)=>({x:f*W,y:-106-row*17,team:f>.3?0:1,s:1+i%3*.18,b:i*1.7}))
 .concat([.2,.5,.8].flatMap((f,i)=>[{x:W+190+i%2*50,y:f*HT,team:0,s:1.1,b:i*2.1},{x:-190-i%2*50,y:f*HT,team:1,s:1.1,b:i*2.6}])).sort((a,b)=>a.y-b.y);

// Small pictures of a fan: sitting, clapping, arms up, and holding a scarf.
function makeAtlas(){
 const c=document.createElement('canvas'),colors=[kits[0][1],kits[1][1],...NEUTRAL];
 c.width=CELL[0]*4*ZOOM;c.height=CELL[1]*colors.length*ZOOM;
 const g=c.getContext('2d');g.scale(ZOOM,ZOOM);g.lineCap='round';
 colors.forEach((col,row)=>{
  for(let pose=0;pose<4;pose++){
   g.save();g.translate(pose*CELL[0]+ORIGIN[0],row*CELL[1]+ORIGIN[1]);
   const ink='#0b1228';
   if(pose===1){line(g,-6,0,-2,-5,2.6,ink);line(g,6,0,2,-5,2.6,ink)}
   if(pose>1)for(const s of [-1,1])line(g,s*6,-1,s*9.5,-14,2.8,ink);
   oval(g,0,1,7.2,6.8,col);oval(g,0,-6,5,4.9,ink);oval(g,-1.6,-7.6,1.5,1.2,'#44557c');
   if(pose===1)oval(g,0,-1,2.6,2.4,ink);
   if(pose===3){const other=row<2?kits[row][3]:'#fff';g.fillStyle=col;g.fillRect(-12,-18,24,5.6);g.fillStyle=other;for(const x of [-8,-1.5,5])g.fillRect(x,-18,3,5.6)}
   g.restore()
  }
 });
 // Keep the stands a little darker than the pitch.
 g.globalCompositeOperation='source-atop';g.fillStyle='#00123248';g.fillRect(0,0,c.width,c.height);
 return c
}
// What one fan is doing now: [picture, height off the seat].
function act(p){
 const e=p.team===2?(mood[0]+mood[1])*.5:mood[p.team];
 if(wave){const d=Math.abs(p.x-wave.x);if(d<110)return [2,Math.cos(d/110*Math.PI/2)*9]}
 if(p.a<e*1.12-.12){
  const up=Math.abs(Math.sin(time*(4.6+p.c*2.4)+p.b))*(2+e*7.5);
  return [e>.5?p.c<.18&&p.team<2?3:2:Math.sin(time*13+p.b)>0?1:0,up]
 }
 if(chant&&chant.team===p.team&&p.a<.85)return [chant.kind?p.c<.45?3:0:Math.sin(chant.age*TAU*2)>0?1:0,Math.abs(Math.sin(chant.age*Math.PI*2))*4.5];
 return [0,Math.sin(time*.33+p.b*7)>.97?3:0]
}
function put(c,p,x,y,k,[pose,up]){
 c.drawImage(atlas,pose*CELL[0]*ZOOM,p.color*CELL[1]*ZOOM,CELL[0]*ZOOM,CELL[1]*ZOOM,x-ORIGIN[0]*k,y-(ORIGIN[1]+up)*k,CELL[0]*k,CELL[1]*k)
}
function star(c,x,y,r){
 c.globalAlpha=.9;polygon(c,'#fff',[x-r,y,x-r*.2,y-r*.2,x,y-r,x+r*.2,y-r*.2,x+r,y,x+r*.2,y+r*.2,x,y+r,x-r*.2,y+r*.2]);c.globalAlpha=.3;oval(c,x,y,r*.9,r*.9,'#dff3ff');c.globalAlpha=1
}
function stands(m,c,view,hw,hh){
 if(!atlas)return;
 const rate=calm?0:.00003+flash*.0011,near=hh+30;
 if(!low)for(const p of people){
  const dy=p.y-view.y,k=1/Math.max(.39,1-dy*.00077),y=dy*k;
  if(y<-near)continue;if(y>near)break;
  const x=(p.x-view.x)*k;if(x<-hw-20||x>hw+20)continue;
  const sway=Math.sin(time*.9+p.b)*.7;
  put(c,p,x+sway,y,k,act(p));
  if(Math.random()<rate)p.flash=time+.09;
  if(p.flash>time)star(c,x+4,y-8*k,11*k)
 }
 for(const f of banners){const a=project(f.x,f.y);if(Math.abs(a.x)<hw+90&&Math.abs(a.y)<hh+90)bigFlag(c,f,a)}
 for(const s of smoke){
  const a=project(s.x,s.y,s.z);c.globalAlpha=Math.min(.34,s.life*.3);oval(c,a.x,a.y,s.r*a.k,s.r*.8*a.k,s.color)
 }
 c.globalAlpha=1;boards(m,c,hw,hh)
}
function bigFlag(c,f,a){
 const e=mood[f.team],kit=kits[f.team],w=58*f.s,tall=34*f.s,speed=2.6+e*4,lift=e*16;
 c.save();c.translate(a.x,a.y);c.scale(a.k,a.k);c.rotate(Math.sin(time*(1.1+e*2)+f.b)*(.07+e*.2));
 line(c,0,4,0,-40-lift-tall,2.6,'#c9d6e6');c.translate(0,-40-lift-tall);
 const edge=(x,v)=>v+Math.sin(x*.085-time*speed+f.b)*x*.085;
 for(const [from,to,col] of [[0,1,kit[1]],[.34,.67,kit[3]]]){
  const p=[];for(let x=0;x<=w;x+=w/6)p.push(x,edge(x,tall*from));for(let x=w;x>=-.1;x-=w/6)p.push(x,edge(x,tall*to));polygon(c,tint(col,-.12),p)
 }
 c.restore()
}
// Advertising boards are screens: they show the score, and flash when somebody scores.
const screens=[];
for(let i=0;i<4;i++)for(let j=-1;j<(i%2?HT:W)/204+1;j++){
 const a=j*204+104;if(a<-20||a>(i%2?HT:W)+20)continue;
 screens.push({x:[a,W+128,W-a,-128][i],y:[-66,a,HT+66,HT-a][i],turn:[0,Math.PI/2,0,-Math.PI/2][i],n:j+i+8})
}
function boards(m,c,hw,hh){
 const goal=m.mode==='goal',t=m.scorer||0,names=m.countries,[a,b]=m.sides;
 for(const s of screens){
  const q=project(s.x,s.y);if(Math.abs(q.x)>hw+130||Math.abs(q.y)>hh+130)continue;
  // Lean each panel the way the painted board leans.
  const cs=Math.cos(s.turn),sn=Math.sin(s.turn),p1=project(s.x-cs*101,s.y-sn*101),p2=project(s.x+cs*101,s.y+sn*101),p3=project(s.x+sn*14,s.y-cs*14),p4=project(s.x-sn*14,s.y+cs*14);
  {
   c.save();c.transform((p2.x-p1.x)/202,(p2.y-p1.y)/202,(p4.x-p3.x)/28,(p4.y-p3.y)/28,(p1.x+p2.x)/2,(p1.y+p2.y)/2);c.textAlign='center';c.textBaseline='middle';
   const show=goal?9:(s.n+Math.floor(time/7))%4;
   if(goal){
    const on=calm||(Math.floor(time*4)+s.n)%2,kit=kits[t];
    c.fillStyle=on?kit[1]:'#061534';c.fillRect(-101,-14,202,28);c.fillStyle=on?kit[5]||'#fff':kit[1]==='#27364d'?'#fff':kit[1];c.font='italic 1000 22px Arial';c.fillText('GOAL!   GOAL!',0,1)
   }else if(show===0){
    c.fillStyle='#1339ac';c.fillRect(-101,-14,202,28);c.fillStyle='#ffdf2e';c.font='italic 1000 16px Arial';c.fillText('STICKMAN SOCCER',0,1)
   }else if(show===1){
    c.fillStyle='#05183c';c.fillRect(-101,-14,202,28);c.font='1000 17px Arial';c.fillStyle='#fff';c.fillText(names[0][0]+'  '+a.goals+' - '+b.goals+'  '+names[1][0],0,1);
    c.fillStyle=kits[0][1];c.fillRect(-97,-10,9,20);c.fillStyle=kits[1][1];c.fillRect(88,-10,9,20)
   }else if(show===2){
    c.fillStyle='#0c264c';c.fillRect(-101,-14,202,28);c.save();c.beginPath();c.rect(-101,-14,202,28);c.clip();
    const shift=time*34%24;for(let x=-120+shift;x<110;x+=24)polygon(c,'#ffde23',[x,-8,x+8,-8,x+15,0,x+8,8,x,8,x+7,0]);c.restore()
   }else{
    const u=s.n%2;c.fillStyle=tint(kits[u][1],-.45);c.fillRect(-101,-14,202,28);c.fillStyle='#fff';c.font='1000 15px Arial';c.fillText('COME ON '+names[u][1].toUpperCase()+'!',0,1,190)
   }
   c.restore()
  }
 }
}
// Slow devices get a still crowd, painted once into the stadium picture.
function paint(c){if(low&&atlas)for(const p of people)put(c,p,p.x,p.y,1,[p.a<.12?2:0,0])}
// The shootout has its own view of one stand.
const penFans=[];
for(let row=0;row<14;row++)for(let col=-64;col<65;col++){
 if(col%20===0||Math.abs(col%20)===1)continue;
 const x=col*17+row%2*8,y=-76+row*22,r=Math.abs(Math.sin(col*12.9898+row*78.233)*43758.5453)%1;
 if(r>.5||(y>-12&&y<46)||y>208||(Math.abs(Math.abs(x)-450)<98&&y>20&&y<96))continue;
 const team=r<.36?x<0?0:1:2;penFans.push({x,y,team,color:team===2?2+col*col%8:team,a:r*2,b:r*40,c:r*9%1,flash:0})
}
function penStand(c){
 if(!atlas)return;
 const rate=calm?0:.00004+flash*.0012;
 for(const p of penFans){
  if(low&&p.a>.35)continue;
  put(c,p,p.x,p.y,1.28,act(p));
  if(Math.random()<rate)p.flash=time+.09;if(p.flash>time)star(c,p.x+4,p.y-8,15)
 }
}

/* ---------- people beside the pitch ---------- */
const person=(x,y,kit,more)=>({t:-1,i:9,num:0,label:'',x,y,vx:0,vy:0,fx:0,fy:1,phase:rand(0,6),stamina:1,slide:0,rest:0,kick:0,tackle:0,dive:0,diveDir:1,heading:0,strike:0,sway:0,twist:0,bodyV:0,bodyW:0,stun:0,cool:0,raise:0,kit,...more});
function crew(m){
 const groups=m.countries.map(c=>c[4]);
 const top=!groups.includes('yellow')?['#f7ff7a','#e4f21c','#a9b800','#10131f','#fff','#10131f']:['#ff8af0','#ea38cf','#9a1486','#10131f','#fff','#fff'];
 const suit=['#4a5370','#262d45','#12172a','#161b2f','#e8eefc','#fff'];
 ref=person(X-130,Y-120,top);
 lines=[person(X+200,-13,top,{flag:true,side:1}),person(X-200,H+14,top,{flag:true,side:0})];
 coaches=[0,1].map(t=>person(X+(t?250:-250),-44,suit,{t,home:X+(t?250:-250),next:rand(1,4),goal:X+(t?250:-250)}));
 subs=[0,1].flatMap(t=>[0,1].map(n=>{const k=m.kits[t],bib=t?'#ff9b3d':'#6dff8f';return person(X+dir(1-t)*(430+n*90),-36-n*8,[bib,bib,tint(bib,-.3),k[3],k[4],'#10131f'],{t,label:'',lane:n,way:n?1:-1})}));
 staff=[ref,...lines,...coaches,...subs]
}
function walk(p,x,y,max,dt,face){
 const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy),v=d<5?0:Math.min(max,d*3.2),k=1-Math.exp(-7*dt);
 p.vx=mix(p.vx,d?dx/d*v:0,k);p.vy=mix(p.vy,d?dy/d*v:0,k);p.x+=p.vx*dt;p.y+=p.vy*dt;
 const s=Math.hypot(p.vx,p.vy);p.phase+=s*dt*.065;
 if(s>24){p.fx=p.vx/s;p.fy=p.vy/s}else if(face){const l=Math.hypot(face.x-p.x,face.y-p.y)||1;p.fx=(face.x-p.x)/l;p.fy=(face.y-p.y)/l}
}
function moveStaff(m,dt){
 const b=m.b;
 for(const p of staff)p.raise=Math.max(0,p.raise-dt);
 // The referee keeps up with play, but stays out of the way.
 const gx=m.mode==='goal'?X+dir(m.scorer)*260:b.x-dir(m.pos)*190,gy=m.mode==='goal'?Y:b.y+(b.y<Y?165:-165);
 walk(ref,clamp(gx,70,W-70),clamp(gy,70,H-70),m.phase<.1&&m.mode==='play'?520:228,dt,b);
 const away=Math.hypot(ref.x-b.x,ref.y-b.y);if(away<90){ref.x+=(ref.x-b.x)/(away||1)*130*dt;ref.y+=(ref.y-b.y)/(away||1)*130*dt}
 for(const l of lines){
  const own=m.teams[l.side].slice(1).map(p=>at(l.side,p.x)).sort((a,c)=>a-c)[0],x=at(l.side,Math.min(own,at(l.side,b.x)));
  walk(l,l.side?clamp(x,X,W-20):clamp(x,20,X),l.side?-13:H+14,235,dt,b)
 }
 for(const c of coaches){
  c.next-=dt;if(c.next<0){c.next=rand(1.5,5);c.goal=c.home+rand(-85,85);if(Math.random()<.4)c.raise=1.1}
  walk(c,c.goal,-44,62,dt,b)
 }
 for(const s of subs){
  const lo=s.t?X+360:X-640,hi=s.t?X+640:X-360;if(s.x<lo+10)s.way=1;if(s.x>hi-10)s.way=-1;
  if(m.mode==='goal'&&s.t===m.scorer){s.vx*=.9;s.vy=0;s.fx=0}else walk(s,s.way>0?hi+40:lo-40,-36-s.lane*8,96,dt)
 }
}
function extra(c,p){
 if(!p.flag)return;
 const up=p.raise>0,x=p.x+(up?14:13),y=p.y*PROJ-(up?76:30),w=Math.sin(time*9)*2;
 line(c,x,y+(up?4:0),x+(up?1:3),y+(up?-20:20),2,'#f2f6ff');
 if(up)polygon(c,'#ffdf24',[x+1,y-20,x+18,y-16+w,x+1,y-6],'#c32b1e',1.4);else polygon(c,'#ffdf24',[x+3,y+20,x+14,y+17+w*.4,x+2,y+8],'#c32b1e',1.2)
}

/* ---------- after a goal ---------- */
// The scorer runs to the corner flag and celebrates, teammates pile in, the other side trudges back.
function celebrate(m,dt){
 const t=m.scorer,s=m.star,ph=m.phase;if(!s)return;
 if(!m.spot)m.spot={x:at(t,W-118),y:s.y>H*.62&&Math.random()<.5?H-92:92};
 const q=m.spot,inward=q.y<Y?1:-1;
 m.players.forEach(p=>{
  p.sway*=.95;p.twist*=.95;p.bodyV*=.9;p.bodyW*=.9;p.slide=p.tackle=p.stun=0;p.rest=0;
  if(p===s){
   if(ph<.3)return;
   const d=Math.hypot(q.x-p.x,q.y-p.y),v=ph<1.7?Math.min(470,d/Math.max(.12,1.72-ph)):0;
   if(v>14){p.fx=(q.x-p.x)/d;p.fy=(q.y-p.y)/d;p.vx=p.fx*v;p.vy=p.fy*v;p.x+=p.vx*dt;p.y+=p.vy*dt;p.phase+=Math.min(v,330)*dt*.065}
   else{p.vx=p.vy=0;p.fx=-dir(t);p.fy=.3}
  }else if(p.t===t&&p.i){
   if(ph<.45+p.i*.05)return;
   const a=(p.i-1)/5*Math.PI*.95+.1,r=100+p.i%2*28;
   walk(p,clamp(q.x-dir(t)*Math.sin(a)*r,24,W-24),clamp(q.y+inward*(8+(1-Math.cos(a))*r*.62),24,H-24),345,dt,s)
  }else if(p.i){if(ph>.5)walk(p,mix(p.x,X,.5),p.y,44,dt);else{p.vx*=.96;p.vy*=.96}}
  else{p.vx=p.vy=0}
 })
}

/* ---------- weather ---------- */
// 0 clear night, 1 rain, 2 snow, 3 sunset
function overlay(m,c,vw,vh){
 const w=m.weather||0,hash=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)};
 if(w===3){const g=c.createLinearGradient(0,0,0,vh);g.addColorStop(0,'#ff7a2a3d');g.addColorStop(.55,'#ffb04a1c');g.addColorStop(1,'#7a2a6a2b');c.fillStyle=g;c.fillRect(0,0,vw,vh)}
 if(w===1){
  c.fillStyle='#0a214030';c.fillRect(0,0,vw,vh);c.beginPath();
  const n=Math.min(low?70:170,vw*vh/5200);
  for(let i=0;i<n;i++){const s=1+hash(i)*.7,y=(hash(i+.3)*1.2+time*1.5*s)%1.2*vh-vh*.1,x=(hash(i+.7)*1.2-y/vh*.1)*vw,l=13+s*11;c.moveTo(x,y);c.lineTo(x-l*.14,y+l)}
  c.strokeStyle='#cfe6ff66';c.lineWidth=1.2;c.stroke();c.lineWidth=1;c.strokeStyle='#e6f4ff70';
  for(let i=0;i<(low?8:24);i++){const cycle=time*2.6+hash(i),k=cycle%1,s=Math.floor(cycle)+i*31;c.globalAlpha=1-k;c.beginPath();c.ellipse(hash(s)*vw,(.3+hash(s+.5)*.7)*vh,1+k*7,.5+k*2.8,0,0,TAU);c.stroke()}
  c.globalAlpha=1
 }else if(w===2){
  c.fillStyle='#dcecff1c';c.fillRect(0,0,vw,vh);c.fillStyle='#fff';
  const n=Math.min(low?50:130,vw*vh/6800);
  c.beginPath();
  for(let i=0;i<n;i++){const s=.4+hash(i)*.6,y=(hash(i+.3)*1.1+time*.13*s)%1.1*vh-vh*.05,x=((hash(i+.7)+Math.sin(time*s+i)*.02+time*.012)%1.04-.02)*vw,r=1+s*2;c.moveTo(x+r,y);c.arc(x,y,r,0,TAU)}
  c.globalAlpha=.8;c.fill();c.globalAlpha=1
 }else if(!w){
  // Floodlight beams
  for(const side of [0,1]){
   const x=side?vw:0,d=side?-1:1,g=c.createLinearGradient(x,0,x+d*vw*.42,vh*.8);g.addColorStop(0,'#d8f2ff26');g.addColorStop(1,'#d8f2ff00');
   polygon(c,g,[x-d*20,-20,x+d*vw*.16,-20,x+d*vw*.62,vh*.95,x+d*vw*.2,vh*.95])
  }
 }
}

/* ---------- sound ---------- */
let bed=null,bedOn=false,bedAt=0;
function audio(){const a=h.audio();return a.out&&!a.muted?a:null}
function ambience(on,m){
 const a=h.audio();if(!a.out||(!on&&!bedOn)||(on&&bedOn&&time-bedAt<.1))return;
 bedOn=on;bedAt=time;
 if(!bed){
  bed=[[430,.5],[1050,.7],[5200,.5]].map(([hz,q],i)=>{
   const n=a.ac.createBufferSource(),f=a.ac.createBiquadFilter(),g=a.ac.createGain();
   n.buffer=a.noise;n.loop=true;n.playbackRate.value=1-i*.07;f.type='bandpass';f.frequency.value=hz;f.Q.value=q;g.gain.value=0;n.connect(f);f.connect(g);g.connect(a.out);n.start(0,i*.8);return g.gain
  })
 }
 const e=on?Math.max(mood[0],mood[1]):0,swell=1+Math.sin(time*.7)*.12+Math.sin(time*1.9)*.07;
 const level=on?[(.06+e*.3)*swell,(.022+e*.2)*swell,m.weather===1?.03:0]:[0,0,0];
 bed.forEach((g,i)=>g.setTargetAtTime(level[i],a.ac.currentTime,on?.25:.06))
}
function burst(hz,to,q,amp,len,delay=0,rise=.004){
 const a=audio();if(!a)return;
 const t=a.ac.currentTime+delay,n=a.ac.createBufferSource(),f=a.ac.createBiquadFilter(),g=a.ac.createGain();
 n.buffer=a.noise;f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(to,t+len);
 n.connect(f);f.connect(g);g.connect(a.out);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp,t+rise);g.gain.exponentialRampToValueAtTime(.0001,t+len);n.start(t,Math.random()*1.2);n.stop(t+len)
}
// Many slightly different voices on one vowel.
function voices(from,to,amp,len,delay=0,count=9){
 const a=audio();if(!a)return;
 const t=a.ac.currentTime+delay,f=a.ac.createBiquadFilter(),g=a.ac.createGain();
 f.type='bandpass';f.frequency.value=620;f.Q.value=.9;f.connect(g);g.connect(a.out);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp,t+Math.min(.12,len*.3));g.gain.setValueAtTime(amp,t+len*.55);g.gain.exponentialRampToValueAtTime(.0001,t+len);
 for(let i=0;i<count;i++){
  const o=a.ac.createOscillator(),d=rand(.965,1.035)*(i%3?1:.5);o.type='sawtooth';
  o.frequency.setValueAtTime(from*d,t);o.frequency.exponentialRampToValueAtTime(to*d,t+len);o.connect(f);o.start(t+rand(0,.04));o.stop(t+len)
 }
}
const ooh=(amp=1)=>{voices(330,215,.05*amp,1.15);burst(900,420,.8,.17*amp,1.3,0,.1)};
const aww=()=>{voices(250,150,.045,1.5,.15);burst(620,300,.9,.13,1.6,.1,.15)};
const boo=()=>{voices(152,138,.06,1.7);burst(340,280,1,.15,1.8,0,.2)};
const cheer=(amp=1)=>{voices(290,400,.035*amp,1.1);burst(800,1300,.7,.17*amp,1.5,0,.12)};
const clap=(amp=1,delay=0)=>{for(let i=0;i<4;i++)burst(rand(1100,2100),1100,1.6,.07*amp,.09,delay+rand(0,.035))};
const drum=(delay=0)=>{burst(120,60,1.2,.5,.2,delay)};
const CLAPS=[0,.5,1,1.25,1.5,2,2.25,2.5,2.75,3.25],SONG=[[0,220],[.5,262],[1,294],[1.75,262],[2.25,220],[2.75,196],[3.25,220]];
function beat(c,from,to){
 for(const n of c.kind?SONG.map(s=>s[0]):CLAPS){
  const bar=Math.floor(to/4),when=n+bar*4;if(when<from||when>=to)continue;
  if(c.kind){const f=SONG.find(s=>s[0]===n)[1];voices(f,f*.99,.034,.52,0,8)}else clap(.9)
 }
 if(Math.floor(to)>Math.floor(from))drum()
}

/* ---------- commentator ---------- */
let voiceOn=true,spoke=-9,primed=false;
try{voiceOn=localStorage.getItem('stickman-voice')!=='off'}catch{}
const synth=window.speechSynthesis;
// Only voices installed on this device are used, so nothing is sent anywhere.
function voice(){
 const all=(synth?.getVoices()||[]).filter(v=>v.localService&&/^en/i.test(v.lang));
 return all.find(v=>/GB/i.test(v.lang))||all[0]
}
function say(text,loud=false){
 if(!voiceOn||!audio()||!synth)return;
 if(!loud&&(synth.speaking||time-spoke<5))return;
 const v=voice();if(!v)return;
 spoke=time;synth.cancel();
 const u=new SpeechSynthesisUtterance(text);u.voice=v;u.lang=v.lang;u.rate=loud?1.12:1.18;u.pitch=loud?1.18:1.02;u.volume=.95;synth.speak(u)
}
// Phones only allow speech after a tap, so a silent word goes out with the first one.
function prime(){if(primed||!synth)return;primed=true;try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;synth.speak(u)}catch{}}
const hush=()=>{if(synth?.speaking)synth.cancel()};

/* ---------- watching the match ---------- */
function react(m){
 const e=m.event,names=m.countries.map(c=>c[1]);
 if(!e){seen={text:'',age:9};return}
 const fresh=e.text!==seen.text||e.age<seen.age-.05;seen={text:e.text,age:e.age};if(!fresh)return;
 const pos=m.pos,[a,b]=m.sides.map(s=>s.goals);
 switch(e.text){
  case 'KICKOFF!':
   if(m.elapsed<1){cheer();mood=[.75,.75];say(pick(['Welcome! '+names[0]+' against '+names[1]+'. Here we go!','We are under way! '+names[0]+' versus '+names[1]+'.','What an atmosphere! '+names[0]+' take on '+names[1]+'.'])+['',' It is pouring down out there.',' And look at that snow!',' A beautiful evening for it.'][m.weather||0],true)}
   break;
  case 'GOAL!':{
   const t=m.scorer,team=names[t],s=m.star,name=m.scorers.length&&m.scorers[m.scorers.length-1].pid!==undefined?s?.name:'';party=t?[0,5]:[5,0];mood=t?[0,1]:[1,0];chant=wave=null;flash=1;
   setTimeout(()=>{voices(300,370,.06,2.2,0,12);aww()},120);
   for(let i=0;i<3;i++){voices(262,262,.05,.45,1.9+i*.6);clap(1,2+i*.6)}
   for(let i=0;i<4;i++)smoke.push(...Array.from({length:low?3:8},(_,n)=>({x:i<2?at(t,W-rand(0,420)):at(t,W+190),y:i<2?-120-i*40:rand(.1,.9)*HT,z:0,r:rand(6,12),life:2.2+n*.18,delay:n*.16,color:m.kits[t][n%3?1:0],v:rand(18,38)})));
   const level=a===b?' It is all square, '+a+' each!':Math.abs(a-b)>2?' They are running away with it!':'';
   say(pick(['Goal! ','Goooal! ','It\'s in! ','What a finish! '])+(name?name+' scores for '+team+'!':team+' score!')+level,true);break}
  case 'SAVE!':ooh(1.1);mood=mood.map(v=>Math.max(v,.7));flash=Math.max(flash,.35);say(pick(['What a save!','Brilliant from the keeper!','Denied!','The keeper says no!']));break;
  case 'FOUL!':case 'PENALTY!':
   boo();ref.raise=1.6;mood[pos]=Math.max(mood[pos],.6);
   say(e.text==='FOUL!'?pick(['That\'s a foul.','Late challenge, free kick.','The referee blows for a foul.']):'Penalty! The referee points to the spot!',e.text!=='FOUL!');break;
  case 'SKILLED!':cheer(.8);mood[pos]=Math.max(mood[pos],.7);say(pick(['Oh, that is lovely!','Sent the wrong way!','Wonderful skill!']));break;
  case 'CORNER':clap(1);mood[pos]=Math.max(mood[pos],.5);say('Corner to '+names[1-(m.b.last?.t??1-pos)]+'.');lines[m.b.x>X?0:1].raise=1.2;break;
  case 'THROW-IN':case 'GOAL KICK':
   for(const l of lines)if(l.side===(m.b.x>X?1:0))l.raise=1.2;
   if(e.text==='GOAL KICK'&&shotAge<1.8){ooh();say(pick(['Just wide!','So close!','Off target.']))}
   break;
  case 'FULL TIME':{
   const w=a>b?0:b>a?1:-1;if(w>=0){party[w]=4;mood[w]=1}cheer(1.2);flash=.6;
   say(w<0?'Full time! It finishes level, '+a+' each.':'Full time! '+names[w]+' win it, '+Math.max(a,b)+' '+Math.min(a,b)+'!',true)}
 }
}
function reactPens(m){
 const s=m.pen,n=s.history[0].length+s.history[1].length;
 if(n===kicks)return;kicks=n;if(!n||s.stage!=='result')return;
 const goal=!s.save&&!s.miss,w=goal?s.turn:1-s.turn;party=[0,0];party[w]=1.3;mood[w]=1;mood[1-w]=0;flash=.7;
 if(goal)cheer(1.2);else ooh(1.2);
 const names=m.countries.map(c=>c[1]);
 if(s.done)say(names[s.score[0]>s.score[1]?0:1]+' win the shootout!',true);
 else say(goal?pick(['Scored!','No mistake!','In it goes!']):s.save?pick(['Saved!','The keeper guesses right!']):'Over the bar!',true)
}
function update(m,dt){
 time+=dt;flash=Math.max(0,flash-dt*.35);shotAge+=dt;
 const target=[.1,.1];
 if(m.pen){
  reactPens(m);const tense=m.pen.stage==='run'||m.pen.stage==='flight';target[0]=target[1]=tense?.02:.2
 }else{
  if(m.b.kind==='shot')shotAge=0;
  react(m);moveStaff(m,dt);
  for(const t of [0,1]){
   if(m.pos===t&&m.mode==='play')target[t]+=clamp((at(t,m.b.x)-W*.55)/(W*.38),0,1)*.5;
   if(m.time<20&&Math.abs(m.sides[0].goals-m.sides[1].goals)<2)target[t]+=.16
  }
  if(m.time<15&&!lateCall&&m.mode==='play'){lateCall=true;say(m.sides[0].goals===m.sides[1].goals?'Fifteen seconds left, and it is level!':'Fifteen seconds to go!',true)}
 }
 for(const t of [0,1]){
  if(party[t]>0){party[t]-=dt;target[t]=1}else if(party[1-t]>0)target[t]=0;
  mood[t]+=(target[t]-mood[t])*(1-Math.exp(-dt*(target[t]>mood[t]?2.6:.8)))
 }
 const quiet=Math.max(...mood)<.42&&!m.pen;
 if(chant){
  const was=chant.age;chant.age+=dt;beat(chant,was*2,chant.age*2);if(chant.age>8||mood[chant.team]>.75)chant=null
 }else if(quiet&&(nextChant-=dt)<0){nextChant=rand(9,18);chant={team:Math.random()<.65?0:1,kind:Math.random()<.5?1:0,age:0}}
 if(wave){wave.x+=dt*620*wave.way;if(wave.x<-600||wave.x>W+600)wave=null}
 else if(quiet&&(nextWave-=dt)<0){nextWave=rand(30,50);const way=Math.random()<.5?1:-1;wave={x:way>0?-560:W+560,way}}
 for(const s of smoke){if((s.delay-=dt)>0)continue;s.life-=dt;s.z+=s.v*dt;s.r+=dt*13;s.x+=dt*9}
 if(smoke.length)smoke=smoke.filter(s=>s.life>0);
 ambience(true,m)
}
// Below about 35 frames a second for a few seconds, switch to the still crowd.
function pace(ms){
 if(low||document.hidden||ms>400)return false;
 slow=clamp(slow+(ms>29?ms:-ms*1.5),0,4000);if(slow<3500)return false;low=true;return true
}
function begin(m,weather){
 kits=m.kits;atlas=makeAtlas();mood=[.4,.4];party=[0,0];chant=wave=null;smoke=[];nextChant=rand(6,11);nextWave=rand(20,34);flash=0;shotAge=9;kicks=0;lateCall=false;seen={text:'',age:9};
 m.weather=weather?pick([0,0,0,0,1,1,2,3,3]):0;crew(m);
 if(!m.pen&&!calm)for(let i=0;i<70;i++)m.confetti.push({x:Math.random(),y:rand(-.9,-.05),vx:rand(-.08,.08),vy:.05,spin:rand(0,6),s:rand(4,8),c:pick([m.kits[0][1],m.kits[1][1],'#fff'])});
 return low
}
return {
 begin,update,stands,penStand,paint,celebrate,overlay,extra,pace,prime,
 staff:()=>staff,
 rest(){ambience(false);hush()},
 heard(type){if(type==='post'&&staff.length){ooh(1.3);mood=mood.map(v=>Math.max(v,.75));flash=Math.max(flash,.3);say(pick(['Off the woodwork!','It hits the post!','So unlucky!']),true)}},
 voice(toggle){if(toggle){voiceOn=!voiceOn;if(!voiceOn)hush();try{localStorage.setItem('stickman-voice',voiceOn?'on':'off')}catch{}}return voiceOn},
 state:()=>({mood,party,chant,wave,low,smoke:smoke.length,seen,staff,voice:voice()?.name}),
 test:(k,v)=>{if(k==='low')low=v;if(k==='wave')wave=v;if(k==='chant')chant=v}
}
}
