'use strict';
// Career mode: league, squad, transfers, training and saving.
// The match engine lives in index.html and talks to this file through the `host` object.
// Money is stored in thousands.
function StickmanCareer(host){
const KEY='stickman-soccer-career-v1',ROUNDS=10,MAX_SQUAD=16,MIN_SQUAD=9;
const DIV=['Division 1','Division 2'];
const PRIZE=[[12000,9000,7000,5000,4000,3000],[6000,4500,3000,2000,1500,1000]];
const PAY=[{w:1000,d:500,l:250},{w:600,d:300,l:150}];
const STRENGTH=[80,80,80,81,77,78,73,74,68,66,72,67];
const SHAPE_KEYS=Object.keys(host.shapes);
const SLOT={G:'GK',D:'DEF',W:'MID',M:'MID',S:'FWD'};
const WEIGHT={GK:{gk:.85,pas:.1,pac:.05},DEF:{def:.6,pac:.2,pas:.2},MID:{pas:.45,pac:.2,sho:.2,def:.15},FWD:{sho:.55,pac:.3,pas:.15}};
const PROFILE={GK:{pac:-14,sho:-35,pas:-8,def:-30,gk:1},DEF:{pac:-1,sho:-20,pas:-4,def:3,gk:-55},MID:{pac:1,sho:-3,pas:3,def:-8,gk:-55},FWD:{pac:3,sho:2,pas:-7,def:-28,gk:-55}};
const STATS=['pac','sho','pas','def'];
const STAT_NAME={pac:'Pace',sho:'Shooting',pas:'Passing',def:'Defending',gk:'Keeping'};
const FOCUS={
 balanced:['Balanced','Everyone works on what their position needs.'],
 pac:['Pace','Faster players in matches.'],sho:['Shooting','Harder, straighter shots.'],
 pas:['Passing','Passes land where you aim.'],def:['Defending','Longer tackle reach.'],
 gk:['Keeping','Quicker saves. Keepers only.'],rest:['Recovery','No growth, +16 fitness for everyone.']};
const FACILITY={
 training:['Training ground','Players improve faster.',1500],
 stadium:['Stadium','Bigger crowds, more home income.',1500],
 medical:['Medical centre','Players recover faster between matches.',1200],
 academy:['Youth academy','Better youngsters join each season.',1200]};
const SHIRTS=[['Blue','#185dff','blue'],['Red','#f13037','red'],['Yellow','#ffdc14','yellow'],['Orange','#ff7b1f','orange'],['Green','#059861','green'],['Purple','#7a35e0','purple'],['Pink','#ff4fa0','pink'],['Teal','#00a9b5','teal'],['White','#f7fbff','light'],['Black','#252b3d','dark']];
const SHORTS=[['White','#ffffff'],['Navy','#172344'],['Black','#101218'],['Red','#c41f33'],['Gold','#ffcb20'],['Blue','#2257ba']];
const SURNAMES=[
 'Moreau Lacroix Dubray Fontenel Garnier Vasseur Perrault Delmas Roussin Marchetti Colbert',
 'Aranda Cifuentes Robledo Salcedo Montoro Villalba Quirós Bermejo Olmedo Pardo Zamorra',
 'Tavares Batista Nogueira Camargo Peixoto Siqueira Barreto Falcão Moura Pacheco Caldas',
 'Acuña Bertoni Ledesma Quiroga Peralta Villagra Sosa Ibarra Funes Godoy Cabral',
 'Almeida Pinheiro Seixas Teixeira Vilar Bragança Furtado Lobato Marçal Queirós Serrão',
 'Ashworth Barlow Cartwright Hartley Pembrook Whitlock Thorne Redfern Langley Oakes Draycott',
 'Van Houten|De Groot|Vermeulen|Dijkstra|Kuiper|Hoekstra|Van Leer|Bosman|Postma|Schouten|Brandsma',
 'Brandt Keller Vogel Lindner Reinhardt Hauser Falk Ziegler Albrecht Krüger Steinbach',
 'Arakawa Fujimoto Hoshino Ishida Kuroda Matsuda Nishio Okabe Shimura Tachibana Uchida',
 'Brooks Callahan Dawson Ellison Granger Holloway Maddox Pierce Ramsey Sutton Whitaker',
 'Bellini Carbone Ferrante Galli Lombardo Marino Orsini Pellegri Ricci Santoro Valenti',
 'Aguilar Barragán Cervantes Escobedo Fierro Galindo Luján Montes Navarro Orozco Treviño'
].map(s=>s.split(s.includes('|')?'|':' '));
const INITIALS='ABCDEFGHIJKLMNOPRSTVY';

let S=null,tab='home',sel=null,toast='',arm=null,draft=null,view=null,storageOk=true,toastTimer;

/* ---------- helpers ---------- */
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const money=k=>{const a=Math.abs(k),s=k<0?'-$':'$';return a>=1000?s+(a/1000).toFixed(a>=10000?1:2).replace(/\.?0+$/,'')+'M':s+Math.round(a)+'K'};
const ord=n=>n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th');
const pick=(list,rng=Math.random)=>list[Math.floor(rng()*list.length)];
function seeded(a){return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rate=(p,pos)=>Math.round(Object.entries(WEIGHT[pos]).reduce((s,[k,w])=>s+p[k]*w,0));
const ovr=p=>rate(p,p.pos);
const mine=()=>S.clubs[S.club];
const myDiv=()=>S.divs[0].includes(S.club)?0:1;
const byId=id=>S.squad.find(p=>p.id===id);
const slots=(shape=S.shape)=>[...host.shapes[shape].roles].map(r=>SLOT[r]);

function save(){
 try{localStorage.setItem(KEY,JSON.stringify(S));storageOk=true}catch{storageOk=false}
}
function load(){
 try{
  const d=JSON.parse(localStorage.getItem(KEY));
  if(d&&d.v===1&&Array.isArray(d.squad)&&d.squad.length>=7&&d.clubs?.length===12&&d.divs?.length===2&&Array.isArray(d.lineup)&&host.shapes[d.shape])return d
 }catch{}
 return null
}
function say(text){toast=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast='';const el=host.root.querySelector('.cToast');if(el)el.hidden=true},3200)}
function news(text){S.news.unshift({s:S.season,r:Math.min(S.round+1,ROUNDS),text});S.news.length=Math.min(S.news.length,24)}

/* ---------- players ---------- */
function makePlayer(nat,pos,target,age,rng=Math.random){
 const p={name:pick([...INITIALS],rng)+'. '+pick(SURNAMES[nat],rng),nat,pos,age,fit:100,apps:0,goals:0};
 for(const k in PROFILE[pos])p[k]=target+PROFILE[pos][k]+Math.round((rng()-.5)*9);
 const shift=Math.round(target-ovr(p));
 for(const k in PROFILE[pos])p[k]=clamp(p[k]+shift,8,96);
 p.pot=clamp(ovr(p)+Math.round(Math.max(0,27-age)*(.6+rng()*1.3)),ovr(p),95);
 return p
}
function value(p){
 const o=ovr(p),age=p.age<=21?1.35:p.age<=25?1.2:p.age<=29?1:p.age<=32?.8:.45;
 return Math.max(100,Math.round(900*Math.pow(1.118,o-60)*age*(1+Math.max(0,p.pot-o)*.025)/50)*50)
}
const sellPrice=p=>Math.round(value(p)*.8/10)*10;
function enlist(p){
 p.id=S.nextId++;
 const used=new Set(S.squad.map(q=>q.num));
 let n=p.pos==='GK'?1:p.num||2;while(used.has(n))n=n===1?13:n+1;
 p.num=n;S.squad.push(p);return p
}
function newSquad(nat,str){
 const any=()=>nat===null?Math.floor(Math.random()*12):nat;
 const plan=[['GK',0,1],['DEF',1,4],['MID',1,7],['MID',0,11],['FWD',2,10],['DEF',-1,5],['MID',-1,8],['GK',-7,13],['DEF',-5,3],['MID',-5,6],['FWD',-4,9]];
 for(const [pos,d,num] of plan){const p=makePlayer(any(),pos,str+d,18+Math.floor(Math.random()*15));p.num=num;enlist(p)}
}
function bestSeven(){
 const left=[...S.squad],out=Array(7).fill(null),need=slots();
 // Fill the scarcest jobs first; tired players are marked down.
 for(const pos of ['GK','DEF','FWD','MID'])need.forEach((want,i)=>{
  if(want!==pos)return;
  left.sort((a,b)=>score(b,pos)-score(a,pos));out[i]=left.shift().id
 });
 S.lineup=out
}
const score=(p,pos)=>rate(p,pos)-Math.max(0,80-p.fit)*.45;
function fixLineup(){
 const need=slots();
 S.lineup=S.lineup.map((id,i)=>{
  if(byId(id))return id;
  const spare=S.squad.filter(p=>!S.lineup.includes(p.id)).sort((a,b)=>score(b,need[i])-score(a,need[i]));
  return spare[0]?.id
 })
}
const teamRating=()=>{const need=slots();return S.lineup.reduce((s,id,i)=>s+rate(byId(id),need[i]),0)/7};
const simRating=()=>{const need=slots();return S.lineup.reduce((s,id,i)=>s+score(byId(id),need[i]),0)/7};
const strength=id=>id===S.club?simRating():S.clubs[id].str;
const asMatch=(p,pos)=>({id:p.id,name:p.name,num:p.num,pac:p.pac,sho:p.sho,pas:p.pas,def:p.def,gk:p.gk,fit:p.fit,ovr:rate(p,pos)});
function rivalSeven(id){
 const c=S.clubs[id],rng=seeded(id*7919+S.season*104729+5),nums=[1,4,7,11,10,5,8];
 return slots(c.shape).map((pos,i)=>{
  const p=makePlayer(c.flag??0,pos,Math.round(c.str+(rng()-.5)*6),25,rng);p.num=nums[i];p.fit=96;return asMatch(p,pos)
 })
}

/* ---------- league ---------- */
function schedule(ids){
 const a=[...ids].sort(()=>Math.random()-.5),out=[];
 for(let r=0;r<5;r++){
  out.push([0,1,2].map(i=>{const x=a[i],y=a[5-i];return (i===0?r%2:(r+i)%2)?[y,x]:[x,y]}));
  a.splice(1,0,a.pop())
 }
 return [...out,...out.map(round=>round.map(([h,v])=>[v,h]))]
}
function table(d){
 return S.divs[d].map(id=>({id,...S.table[id]})).sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||S.clubs[a.id].t[1].localeCompare(S.clubs[b.id].t[1]))
}
const place=()=>table(myDiv()).findIndex(r=>r.id===S.club)+1;
function nextMatch(){
 const g=S.sched[myDiv()][S.round]?.find(m=>m.includes(S.club));
 return g&&{home:g[0]===S.club,opp:g[0]===S.club?g[1]:g[0]}
}
function record(h,a,x,y){
 for(const [id,f,g] of [[h,x,y],[a,y,x]]){
  const r=S.table[id];r.p++;r.gf+=f;r.ga+=g;
  const k=f>g?'w':f<g?'l':'d';r[k]++;r.pts+=f>g?3:f===g?1:0;r.form=(r.form+k).slice(-5)
 }
}
function poisson(mean){let k=0,p=Math.exp(-mean),s=p;const u=Math.random();while(u>s&&k<9){k++;p*=mean/k;s+=p}return k}
function simScore(h,a){
 const gap=(strength(h)-strength(a))*.052;
 return [poisson(clamp(1.65*Math.exp(gap),.15,6)),poisson(clamp(1.4*Math.exp(-gap),.15,6))]
}
function target(){
 const d=myDiv(),me=teamRating();
 const rank=1+S.divs[d].filter(id=>id!==S.club&&S.clubs[id].str>me+1).length;
 return clamp(rank,1,d?4:5)
}
function newSeason(){
 S.round=0;S.phase='season';S.last=null;S.summary=null;
 S.table=Object.fromEntries(S.clubs.map((c,i)=>[i,{p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0,form:''}]));
 S.sched=S.divs.map(schedule);S.mine=[];
 for(const p of S.squad){p.apps=0;p.goals=0;p.fit=100}
 fixLineup();S.market=[];refreshMarket(10);S.target=target()
}
function refreshMarket(n){
 const avg=S.divs[myDiv()].reduce((s,id)=>s+(id===S.club?teamRating():S.clubs[id].str),0)/6;
 S.market.splice(0,Math.max(0,S.market.length-(10-n)));
 while(S.market.length<10){
  const keeper=!S.market.some(p=>p.pos==='GK');
  const p=makePlayer(Math.floor(Math.random()*12),keeper?'GK':pick(['DEF','MID','MID','FWD','DEF','FWD']),Math.round(clamp(avg-2.5+(Math.random()+Math.random()-1)*11+(Math.random()<.15?7:0),48,90)),17+Math.floor(Math.random()*17));
  p.id=S.nextId++;S.market.push(p)
 }
}

/* ---------- creating a career ---------- */
function begin(choice){
 const clubs=host.nations.map((t,i)=>({t:t.slice(0,5),flag:i,str:STRENGTH[i],base:STRENGTH[i],shape:SHAPE_KEYS[[0,2,3,0,1,0,2,0,1,0,1,3][i]]}));
 let club=choice.nation,nat=club;
 if(choice.custom){
  club=choice.replace;nat=null;
  clubs[club]={t:[choice.ab,choice.name,SHIRTS[choice.shirt][1],SHORTS[choice.shorts][1],SHIRTS[choice.shirt][2]],flag:null,str:66,base:66,shape:'2-3-1'}
 }
 S={v:1,season:1,club,clubs,divs:[[0,1,2,3,4,5],[6,7,8,9,10,11]],level:host.getLevel(),shape:'2-3-1',squad:[],lineup:[],nextId:1,
  money:club<6?9000:4500,focus:'balanced',fac:{training:1,stadium:1,medical:1,academy:1},news:[],history:[],market:[],totals:{p:0,w:0,d:0,l:0},round:0};
 newSquad(nat,clubs[club].str);bestSeven();newSeason();
 news('Welcome to '+mine().t[1]+'! The board wants '+(S.target===1?'the title':ord(S.target)+' place or better')+' in '+DIV[myDiv()]+'.');
 tab='home';view='hub';draft=null;sel=null;save()
}

/* ---------- playing a round ---------- */
function launch(){
 const g=nextMatch();if(!g||S.phase!=='season')return;
 fixLineup();save();
 const need=slots(),opp=S.clubs[g.opp];
 host.play({season:S.season,round:S.round,label:'Div '+(myDiv()+1)+' · Match '+(S.round+1),
  teams:[mine().t,opp.t],shapes:[S.shape,opp.shape],lineups:[S.lineup.map((id,i)=>asMatch(byId(id),need[i])),rivalSeven(g.opp)]})
}
function simulateMine(){
 const g=nextMatch();if(!g||S.phase!=='season')return;
 fixLineup();
 const [h,a]=g.home?simScore(S.club,g.opp):simScore(g.opp,S.club),gf=g.home?h:a,ga=g.home?a:h;
 const roles=[...host.shapes[S.shape].roles],chance={G:0,D:.5,W:2.2,M:1.2,S:4},pool=[];
 S.lineup.forEach((id,i)=>pool.push({id,w:chance[roles[i]]*byId(id).sho}));
 const sum=pool.reduce((s,x)=>s+x.w,0),scorers=[];
 for(let i=0;i<gf;i++){let r=Math.random()*sum;scorers.push({t:0,pid:(pool.find(x=>(r-=x.w)<0)||pool[4]).id})}
 finishRound(gf,ga,scorers);host.sound('end')
}
function report(f,gf,ga,scorers){
 // Ignore anything that is not the fixture we are waiting for, so a result can never count twice.
 if(!S||S.phase!=='season'||f.season!==S.season||f.round!==S.round)return;
 finishRound(gf,ga,scorers)
}
function finishRound(gf,ga,scorers){
 const g=nextMatch(),d=myDiv(),opp=S.clubs[g.opp],res=gf>ga?'w':gf<ga?'l':'d',results=[[],[]];
 const others=[0,1].map(v=>S.sched[v][S.round].map(([h,a])=>h===S.club||a===S.club?(g.home?[h,a,gf,ga]:[h,a,ga,gf]):[h,a,...simScore(h,a)]));
 others.forEach((list,v)=>list.forEach(m=>{record(...m);results[v].push(m)}));
 const names={};
 for(const s of scorers){if(s.t)continue;const p=byId(s.pid);if(p){p.goals++;names[p.name]=(names[p.name]||0)+1}}
 const gate=g.home?Math.round((d?160:320)*(1+.45*(S.fac.stadium-1))):0,income=PAY[d][res]+gate;
 S.money+=income;S.totals.p++;S.totals[res]++;
 const who=Object.entries(names).map(([n,c])=>n+(c>1?' ×'+c:'')).join(', ');
 S.mine.push({r:S.round,opp:g.opp,home:g.home,gf,ga,who});
 S.last={results,income,gate};
 const grown=train();
 news((res==='w'?'Won ':res==='l'?'Lost ':'Drew ')+gf+'–'+ga+(g.home?' at home to ':' away at ')+opp.t[1]+'. '+(who?'Scored by '+who+'. ':'')+'Earned '+money(income)+'.');
 if(grown.length)news('Training: '+grown.slice(0,5).join(', ')+(grown.length>5?' and '+(grown.length-5)+' more':'')+'.');
 S.round++;refreshMarket(4);
 if(S.round>=ROUNDS)endSeason();
 tab='home';sel=null;save()
}
function train(){
 const grown=[],started=new Set(S.lineup),boost=1+.3*(S.fac.training-1);
 for(const p of S.squad){
  const on=started.has(p.id);if(on)p.apps++;
  p.fit=clamp(p.fit-(on?(p.pos==='GK'?8:24):0)+14+3*(S.fac.medical-1)+(S.focus==='rest'?16:0),35,100);
  if(S.focus==='rest'||(S.focus==='gk'&&p.pos!=='GK'))continue;
  const age=p.age<=21?1.7:p.age<=25?1.15:p.age<=29?.65:p.age<=32?.3:.1;
  if(Math.random()>.24*boost*age*(on?1.35:1)*(ovr(p)<p.pot?1:.15))continue;
  const useful=Object.keys(WEIGHT[p.pos]),k=S.focus==='balanced'?pick(useful):S.focus;
  if(p[k]>=96)continue;
  p[k]++;grown.push(p.name+' +1 '+STAT_NAME[k].toLowerCase())
 }
 return grown
}
function endSeason(){
 const d=myDiv(),pos=place(),prize=PRIZE[d][pos-1],met=pos<=S.target,bonus=met?(d?1500:3000):0;
 const tables=[table(0).map(r=>r.id),table(1).map(r=>r.id)],me=S.table[S.club];
 const top=[...S.squad].sort((a,b)=>b.goals-a.goals)[0];
 const move=d===1&&pos<=2?'up':d===0&&pos>=5?'down':'';
 S.money+=prize+bonus;S.phase='end';
 S.summary={pos,d,prize,bonus,met,move,tables,top:top.goals?top.name+' ('+top.goals+')':'',champ:S.clubs[tables[0][0]].t[1]};
 S.history.unshift({season:S.season,d,pos,pts:me.pts,w:me.w,dr:me.d,l:me.l,move,top:S.summary.top});
 news('Season '+S.season+' is over. You finished '+ord(pos)+' in '+DIV[d]+' and earned '+money(prize+bonus)+'.')
}
function nextSeason(){
 if(S.phase!=='end')return;
 const [a,b]=S.summary.tables;
 S.divs=[[...a.slice(0,4),...b.slice(0,2)],[...b.slice(2),...a.slice(4)]];
 S.season++;S.round=0;
 S.clubs.forEach((c,i)=>{if(i!==S.club){
  const up=b.slice(0,2).includes(i)?1.5:a.slice(4).includes(i)?-1:0;
  c.str=Math.round(clamp(c.str+(Math.random()-.5)*5+(c.base-c.str)*.2+up+.4,60,90)*10)/10;
  if(Math.random()<.25)c.shape=pick(SHAPE_KEYS)
 }});
 const gone=[],faded=[];
 for(const p of S.squad){
  p.age++;
  if(p.age>=32){const before=ovr(p);p.pac=clamp(p.pac-2-Math.floor(Math.random()*2),20,96);const k=p.pos==='GK'?'gk':pick(['sho','pas','def']);p[k]=clamp(p[k]-1,8,96);if(ovr(p)<before)faded.push(p.name)}
  if(p.age>=37||(p.age>=35&&Math.random()<.45))gone.push(p)
 }
 S.squad=S.squad.filter(p=>!gone.includes(p));
 if(gone.length)news('Retired: '+gone.map(p=>p.name).join(', ')+'.');
 if(faded.length)news('Slowing down with age: '+faded.join(', ')+'.');
 const youth=[],nat=mine().flag;
 const join=pos=>{const p=makePlayer(nat??Math.floor(Math.random()*12),pos,Math.round(teamRatingSafe()-14+S.fac.academy*2+Math.random()*4),16+Math.floor(Math.random()*3));p.pot=clamp(p.pot+S.fac.academy*2,ovr(p),95);youth.push(enlist(p).name+' ('+pos+', '+ovr(p)+')')};
 while(S.squad.filter(p=>p.pos==='GK').length<1)join('GK');
 const intake=S.fac.academy>=3?2:1;
 for(let i=0;i<intake&&S.squad.length<MAX_SQUAD;i++)join(pick(['DEF','MID','FWD']));
 while(S.squad.length<MIN_SQUAD)join(pick(['DEF','MID','FWD']));
 if(youth.length)news('From the academy: '+youth.join(', ')+'.');
 newSeason();
 news('Season '+S.season+' begins in '+DIV[myDiv()]+'. Board target: '+(S.target===1?'win it':ord(S.target)+' or better')+'.');
 tab='home';save()
}
const teamRatingSafe=()=>{const best=S.squad.map(ovr).sort((a,b)=>b-a).slice(0,7);return best.reduce((s,n)=>s+n,0)/(best.length||1)};

/* ---------- views ---------- */
const btn=(act,text,cls='',extra='')=>'<button class="'+cls+'" data-act="'+act+'" '+extra+'>'+text+'</button>';
const crest=(c,big='')=>c.flag!==null?'<span class="cCrest '+big+'">'+host.flag(c.flag)+'</span>':
 '<span class="cCrest '+big+'"><svg class="flag shield" viewBox="0 0 30 34" aria-hidden="true"><path d="M2 2h26v16q0 10-13 14Q2 28 2 18z" fill="'+c.t[2]+'" stroke="#fff" stroke-width="2"/><path d="M15 3v28Q27 27 27 18V3z" fill="'+c.t[3]+'"/></svg></span>';
const band=n=>n>=78?'hi':n>=68?'mid':n>=58?'ok':'lo';
const num=n=>'<b class="cNum '+band(n)+'">'+n+'</b>';
const fitBar=p=>'<span class="cFit" title="Fitness '+p.fit+'%"><i style="width:'+p.fit+'%;background:'+(p.fit>75?'#40edb4':p.fit>55?'#ffd224':'#ff5467')+'"></i></span>';
const formDots=s=>[...s].map(k=>'<i class="cDot '+k+'">'+k.toUpperCase()+'</i>').join('');

function tableHtml(d,full){
 return '<table class="cTable"><thead><tr><th>#</th><th class="l">Club</th><th>P</th>'+(full?'<th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th>':'')+'<th>GD</th><th>Pts</th>'+(full?'<th class="cForm">Form</th>':'')+'</tr></thead><tbody>'+
 table(d).map((r,i)=>'<tr class="'+(r.id===S.club?'me ':'')+(d&&i<2?'up':!d&&i>3?'down':!d&&!i?'up':'')+'"><td>'+(i+1)+'</td><td class="l">'+crest(S.clubs[r.id])+esc(S.clubs[r.id].t[1])+'</td><td>'+r.p+'</td>'+(full?'<td>'+r.w+'</td><td>'+r.d+'</td><td>'+r.l+'</td><td>'+r.gf+'</td><td>'+r.ga+'</td>':'')+'<td>'+(r.gf-r.ga>0?'+':'')+(r.gf-r.ga)+'</td><td><b>'+r.pts+'</b></td>'+(full?'<td class="cForm">'+formDots(r.form)+'</td>':'')+'</tr>').join('')+'</tbody></table>'
}
function homeView(){
 if(S.phase==='end')return endView();
 const g=nextMatch(),opp=S.clubs[g.opp],d=myDiv(),rank=table(d).findIndex(r=>r.id===g.opp)+1,tired=S.lineup.map(byId).filter(p=>p.fit<60);
 const side=(c,r,sub)=>'<div class="cSide">'+crest(c,'big')+'<strong>'+esc(c.t[1])+'</strong><span>'+sub+'</span>'+num(Math.round(r))+'</div>';
 return '<div class="cCols"><div class="cCard cNext"><h4>'+DIV[d]+' · Match '+(S.round+1)+' of '+ROUNDS+' · '+(g.home?'Home':'Away')+'</h4><div class="cVs">'+
  side(mine(),teamRating(),ord(place())+' · '+S.shape)+'<em>VS</em>'+side(opp,opp.str,ord(rank)+' · '+opp.shape)+'</div>'+
  (tired.length?'<p class="cWarn">Tired: '+tired.map(p=>esc(p.name)).join(', ')+'. Rest them in Squad or train Recovery.</p>':'')+
  btn('play','<span>Play Match</span>','primary')+
  '<div class="cRow">'+btn('sim','Simulate instead','secondary')+btn('tab','Edit lineup','secondary','data-v="squad"')+'</div>'+
  '<p class="cNote">Board target: '+(S.target===1?'win '+DIV[d]:ord(S.target)+' or better')+'. '+(d?'Top 2 go up.':'Bottom 2 go down.')+'</p></div>'+
  '<div><div class="cCard"><h4>'+DIV[d]+'</h4>'+tableHtml(d,false)+'</div><div class="cCard"><h4>Inbox</h4>'+newsHtml(6)+'</div></div></div>'
}
const newsHtml=n=>'<ul class="cNews">'+S.news.slice(0,n).map(x=>'<li><small>S'+x.s+' · M'+x.r+'</small>'+esc(x.text)+'</li>').join('')+'</ul>';
function endView(){
 const s=S.summary,title=s.pos===1?'Champions!':s.move==='up'?'Promoted!':s.move==='down'?'Relegated':'Season over';
 return '<div class="cCols"><div class="cCard cNext"><h4>Season '+S.season+' · '+DIV[s.d]+'</h4><h3>'+title+'</h3><p class="cBig">You finished <b>'+ord(s.pos)+'</b></p>'+
 '<dl class="cList"><dt>Prize money</dt><dd>'+money(s.prize)+'</dd><dt>Board target '+(s.met?'met':'missed')+'</dt><dd>'+(s.bonus?'+'+money(s.bonus):'No bonus')+'</dd>'+(s.top?'<dt>Top scorer</dt><dd>'+esc(s.top)+'</dd>':'')+'<dt>Division 1 champions</dt><dd>'+esc(s.champ)+'</dd>'+(s.move?'<dt>Next season</dt><dd>'+DIV[s.move==='up'?0:1]+'</dd>':'')+'</dl>'+
 btn('next','<span>Start Season '+(S.season+1)+'</span>','primary')+'<p class="cNote">Players get a year older, and the academy sends someone new.</p></div><div><div class="cCard"><h4>Final table</h4>'+tableHtml(s.d,false)+'</div><div class="cCard"><h4>Inbox</h4>'+newsHtml(4)+'</div></div></div>'
}
const SPOT={'2-3-1':[[50,91],[29,70],[17,36],[83,36],[50,14],[71,70],[50,49]],'3-2-1':[[50,91],[20,69],[25,38],[75,38],[50,14],[80,69],[50,72]],'2-2-2':[[50,91],[29,70],[21,44],[79,44],[34,16],[71,70],[66,16]],'3-1-2':[[50,91],[20,69],[50,45],[67,17],[33,17],[80,69],[50,72]]};
function squadView(){
 const need=slots();
 const tokens=S.lineup.map((id,i)=>{const p=byId(id),r=rate(p,need[i]);
  return '<button class="cToken'+(sel===id?' sel':'')+(p.pos!==need[i]?' off':'')+'" data-act="pick" data-id="'+id+'" style="left:'+SPOT[S.shape][i][0]+'%;top:'+SPOT[S.shape][i][1]+'%" aria-label="'+need[i]+': '+esc(p.name)+', rated '+r+'"><i style="background:'+mine().t[2]+';color:'+(['light','yellow'].includes(mine().t[4])?'#061331':'#fff')+'">'+p.num+'</i><span>'+esc(p.name)+'</span><small>'+need[i]+' '+r+'</small>'+fitBar(p)+'</button>'}).join('');
 const order=['GK','DEF','MID','FWD'],list=[...S.squad].sort((a,b)=>order.indexOf(a.pos)-order.indexOf(b.pos)||ovr(b)-ovr(a));
 return '<div class="cCols cSquad"><div class="cCard"><h4>Lineup · rated '+Math.round(teamRating())+'</h4><div class="cSeg">'+SHAPE_KEYS.map(k=>btn('shape',k,'','data-v="'+k+'" aria-pressed="'+(k===S.shape)+'"')).join('')+btn('auto','Best 7')+'</div><div class="cPitch">'+tokens+'</div><p class="cNote">'+(sel?'Now pick who swaps with '+esc(byId(sel).name)+'.':'Tap a player, then tap another to swap them.')+'</p></div>'+
 '<div class="cCard cScroll"><h4>Squad · '+S.squad.length+' / '+MAX_SQUAD+'</h4><table class="cTable cPlayers"><thead><tr><th class="l">Player</th><th>Pos</th><th>Age</th><th>Ovr</th><th>Pac</th><th>Sho</th><th>Pas</th><th>Def</th><th>GK</th><th>Fit</th><th>Apps</th><th>Goals</th></tr></thead><tbody>'+
 list.map(p=>'<tr class="'+(S.lineup.includes(p.id)?'on ':'')+(sel===p.id?'me':'')+'"><td class="l">'+btn('pick',host.flag(p.nat)+'<b>'+p.num+'</b> '+esc(p.name),'cName','data-id="'+p.id+'"')+'</td><td>'+p.pos+'</td><td>'+p.age+'</td><td>'+num(ovr(p))+'</td><td>'+p.pac+'</td><td>'+p.sho+'</td><td>'+p.pas+'</td><td>'+p.def+'</td><td>'+(p.pos==='GK'?p.gk:'–')+'</td><td>'+fitBar(p)+'</td><td>'+p.apps+'</td><td>'+p.goals+'</td></tr>').join('')+'</tbody></table><p class="cNote">Bright rows are starting. Pace, shooting, passing, defending and keeping all change how players behave in matches.</p></div></div>'
}
function marketTable(list,sell){
 return '<table class="cTable cPlayers"><thead><tr><th class="l">Player</th><th>Pos</th><th>Age</th><th>Ovr</th><th>Pac</th><th>Sho</th><th>Pas</th><th>Def</th><th>GK</th><th></th></tr></thead><tbody>'+list.map(p=>{
  const price=sell?sellPrice(p):value(p),off=sell?!canSell(p):price>S.money||S.squad.length>=MAX_SQUAD;
  return '<tr><td class="l">'+host.flag(p.nat)+' '+esc(p.name)+'</td><td>'+p.pos+'</td><td>'+p.age+'</td><td>'+num(ovr(p))+'</td><td>'+p.pac+'</td><td>'+p.sho+'</td><td>'+p.pas+'</td><td>'+p.def+'</td><td>'+(p.pos==='GK'?p.gk:'–')+'</td><td>'+btn(sell?'sell':'buy',(arm==='sell'+p.id?'Sure? ':sell?'Sell ':'Buy ')+money(price),'cBuy'+(sell?' sell':''),'data-id="'+p.id+'"'+(off?' disabled':''))+'</td></tr>'}).join('')+'</tbody></table>'
}
const canSell=p=>S.squad.length>MIN_SQUAD&&(p.pos!=='GK'||S.squad.filter(q=>q.pos==='GK').length>1);
function transferView(){
 return '<div class="cCols even"><div class="cCard cScroll"><h4>For sale · budget '+money(S.money)+'</h4>'+marketTable([...S.market].sort((a,b)=>ovr(b)-ovr(a)),false)+'<p class="cNote">Four new names arrive after every match.'+(S.squad.length>=MAX_SQUAD?' Your squad is full, so sell someone first.':'')+'</p></div><div class="cCard cScroll"><h4>Your players · '+S.squad.length+' / '+MAX_SQUAD+'</h4>'+marketTable([...S.squad].sort((a,b)=>ovr(b)-ovr(a)),true)+'<p class="cNote">Clubs pay 80% of value. Keep at least '+MIN_SQUAD+' players and one keeper.</p></div></div>'
}
const upgradeCost=k=>FACILITY[k][2]*Math.pow(2,S.fac[k]-1);
function trainView(){
 return '<div class="cCard"><h4>Training focus</h4><div class="cGrid">'+Object.entries(FOCUS).map(([k,[n,t]])=>btn('focus','<b>'+n+'</b><span>'+t+'</span>','cTile','data-v="'+k+'" aria-pressed="'+(S.focus===k)+'"')).join('')+'</div><p class="cNote">Training happens after each match. Young players and starters improve fastest.</p></div>'+
 '<div class="cCard"><h4>Facilities · budget '+money(S.money)+'</h4><div class="cGrid">'+Object.entries(FACILITY).map(([k,[n,t]])=>{const l=S.fac[k],cost=upgradeCost(k);
  return '<div class="cTile"><b>'+n+'</b><span>'+t+'</span><span class="cPips" aria-label="Level '+l+' of 5">'+[1,2,3,4,5].map(i=>'<i class="'+(i<=l?'on':'')+'"></i>').join('')+'</span>'+(l<5?btn('upgrade','Upgrade '+money(cost),'cBuy','data-v="'+k+'"'+(cost>S.money?' disabled':'')):'<b class="cMax">Maxed out</b>')+'</div>'}).join('')+'</div></div>'
}
function leagueView(){
 const d=myDiv(),score=m=>'<li><span>'+esc(S.clubs[m[0]].t[1])+'</span><b>'+m[2]+' – '+m[3]+'</b><span>'+esc(S.clubs[m[1]].t[1])+'</span></li>';
 const fixtures=S.sched[d].map((list,r)=>{const m=list.find(x=>x.includes(S.club)),home=m[0]===S.club,opp=S.clubs[home?m[1]:m[0]],done=S.mine.find(x=>x.r===r);
  return '<li class="'+(r===S.round&&S.phase==='season'?'now':'')+'"><small>'+(r+1)+'</small>'+crest(opp)+'<span>'+esc(opp.t[1])+' <em>'+(home?'H':'A')+'</em></span>'+(done?'<b class="cDot '+(done.gf>done.ga?'w':done.gf<done.ga?'l':'d')+'">'+done.gf+'–'+done.ga+'</b>':'<b>'+(r===S.round?'Next':'')+'</b>')+'</li>'}).join('');
 return '<div class="cCols even"><div>'+[d,1-d].map(v=>'<div class="cCard"><h4>'+DIV[v]+'</h4>'+tableHtml(v,true)+'</div>').join('')+'</div><div><div class="cCard"><h4>Your fixtures</h4><ol class="cFix">'+fixtures+'</ol></div>'+(S.last?'<div class="cCard"><h4>Latest results</h4><ul class="cScores">'+S.last.results[d].map(score).join('')+'</ul></div>':'')+'</div></div>'
}
function clubView(){
 const t=S.totals,titles=S.history.filter(h=>h.pos===1);
 return '<div class="cCols even"><div><div class="cCard"><h4>Record</h4><dl class="cList"><dt>Matches</dt><dd>'+t.p+'</dd><dt>Won / drawn / lost</dt><dd>'+t.w+' / '+t.d+' / '+t.l+'</dd><dt>Titles</dt><dd>'+(titles.length?titles.map(h=>'Div '+(h.d+1)+' (S'+h.season+')').join(', '):'None yet')+'</dd></dl></div><div class="cCard"><h4>Past seasons</h4>'+
 (S.history.length?'<table class="cTable"><thead><tr><th>Season</th><th class="l">League</th><th>Place</th><th>Pts</th><th class="l">Top scorer</th></tr></thead><tbody>'+S.history.map(h=>'<tr><td>'+h.season+'</td><td class="l">'+DIV[h.d]+'</td><td>'+ord(h.pos)+'</td><td>'+h.pts+'</td><td class="l">'+esc(h.top||'–')+'</td></tr>').join('')+'</tbody></table>':'<p class="cNote">Finish a season to start your history.</p>')+'</div></div>'+
 '<div><div class="cCard"><h4>Match difficulty</h4><div class="cSeg">'+['Easy','Medium','Hard'].map((n,i)=>btn('level',n,'','data-v="'+i+'" aria-pressed="'+(S.level===i)+'"')).join('')+'</div><p class="cNote">Changes matches you play yourself, not simulated ones.</p></div><div class="cCard"><h4>Save</h4><p class="cNote">'+(storageOk?'Saved automatically in this browser on this device.':'This browser is blocking storage, so progress will be lost when you close the page.')+'</p>'+btn('wipe',arm==='wipe'?'Tap again to delete this career':'Delete career','secondary danger')+'</div></div></div>'
}
function setupView(){
 const c=draft,custom=c.custom,ready=!custom||valid()==='';
 return '<div class="cHead"><h2>New career</h2>'+btn('exit','Main menu','cBack')+'</div><div class="cBody"><div class="cCols even"><div class="cCard"><h4>Take over a team</h4><div class="cClubs">'+host.nations.map((t,i)=>btn('nation',host.flag(i)+'<span>'+t[1]+'<small>Div '+(i<6?1:2)+'</small></span>'+num(STRENGTH[i]),'','data-v="'+i+'" aria-pressed="'+(!custom&&c.nation===i)+'"')).join('')+'</div></div>'+
 '<div><div class="cCard'+(custom?' picked':'')+'"><h4>Or create your own</h4><div class="cMake">'+crest({flag:null,t:['','',SHIRTS[c.shirt][1],SHORTS[c.shorts][1]]},'huge')+'<div><label>Club name<input id="cName" maxlength="18" autocomplete="off" spellcheck="false" placeholder="e.g. Inkline United" value="'+esc(c.name)+'"></label><label>Short name<input id="cAb" maxlength="3" autocomplete="off" spellcheck="false" placeholder="INK" value="'+esc(c.ab)+'"></label></div></div><div class="cSw"><span>Shirt</span>'+SHIRTS.map((s,i)=>btn('shirt','','',' data-v="'+i+'" style="background:'+s[1]+'" aria-label="'+s[0]+' shirt" aria-pressed="'+(c.shirt===i)+'"')).join('')+'</div><div class="cSw"><span>Shorts</span>'+SHORTS.map((s,i)=>btn('shorts','','',' data-v="'+i+'" style="background:'+s[1]+'" aria-label="'+s[0]+' shorts" aria-pressed="'+(c.shorts===i)+'"')).join('')+'</div><p class="cNote">Starts in Division 2 with a squad rated 66, taking the place of '+host.nations[c.replace][1]+'.</p></div>'+
 '<div class="cCard"><h4>Match difficulty</h4><div class="cSeg">'+['Easy','Medium','Hard'].map((n,i)=>btn('level',n,'','data-v="'+i+'" aria-pressed="'+(host.getLevel()===i)+'"')).join('')+'</div>'+btn('begin','<span>'+(custom?'Create club':'Start with '+host.nations[c.nation][1])+'</span>','primary',ready?'':'disabled')+'<p class="cNote" id="cHint">'+(custom?valid():'')+'</p></div></div></div></div>'
}
function valid(){
 const n=draft.name.trim(),a=draft.ab.trim();
 if(n.length<2)return 'Give your club a name.';
 if(!/^[A-Z0-9]{3}$/.test(a))return 'The short name needs 3 letters or numbers.';
 if(host.nations.some((t,i)=>i!==draft.replace&&(t[0]===a||t[1].toUpperCase()===n.toUpperCase())))return 'Another team already uses that name.';
 return ''
}
const TABS={home:['Home',homeView],squad:['Squad',squadView],transfers:['Transfers',transferView],training:['Training',trainView],league:['League',leagueView],club:['Club',clubView]};
function draw(){
 const root=host.root,active=document.activeElement,key=root.contains(active)?[active.dataset.act,active.dataset.v,active.dataset.id,active.id]:null;
 const scroll=root.dataset.at===view+tab?[...root.querySelectorAll('.cBody,.cScroll')].map(e=>[e.scrollTop,e.scrollLeft]):[];
 if(view==='setup')root.innerHTML=setupView();
 else{
  const c=mine();
  root.innerHTML='<div class="cHead">'+crest(c,'big')+'<div class="cWho"><h2>'+esc(c.t[1])+'</h2><span>Season '+S.season+' · '+DIV[myDiv()]+' · '+ord(place())+'</span></div><div class="cMoney"><small>Budget</small><b>'+money(S.money)+'</b></div>'+btn('exit','Main menu','cBack')+'</div><nav class="cTabs">'+Object.entries(TABS).map(([k,[n]])=>btn('tab',n,'','data-v="'+k+'"'+(k===tab?' aria-current="page"':''))).join('')+'</nav><div class="cBody">'+TABS[tab][1]()+'</div>'
 }
 root.insertAdjacentHTML('beforeend','<div class="cToast" role="status"'+(toast?'':' hidden')+'>'+esc(toast)+'</div>');
 root.dataset.at=view+tab;
 root.querySelectorAll('.cBody,.cScroll').forEach((e,i)=>{if(scroll[i])[e.scrollTop,e.scrollLeft]=scroll[i]});
 if(key){const el=[...root.querySelectorAll('button,input')].find(e=>key[3]?e.id===key[3]:e.dataset.act===key[0]&&e.dataset.v===key[1]&&e.dataset.id===key[2]);el?.focus({preventScroll:true})}
}

/* ---------- actions ---------- */
const ACT={
 tab(v){tab=v;sel=null},
 exit(){host.home();return false},
 play(){launch();return false},
 sim(){simulateMine();const m=S.mine[S.mine.length-1];say((m.gf>m.ga?'Won ':m.gf<m.ga?'Lost ':'Drew ')+m.gf+'–'+m.ga)},
 next(){nextSeason()},
 shape(v){S.shape=v;sel=null;bestSeven();save()},
 auto(){bestSeven();sel=null;say('Picked the best fit seven');save()},
 pick(v,id){
  if(sel===null||sel===id){sel=sel===id?null:id;return}
  const a=S.lineup.indexOf(sel),b=S.lineup.indexOf(id);
  if(a<0&&b<0){sel=id;return}
  if(a>=0)S.lineup[a]=id;if(b>=0)S.lineup[b]=sel;
  sel=null;save()
 },
 buy(v,id){
  const p=S.market.find(q=>q.id===id);if(!p||value(p)>S.money||S.squad.length>=MAX_SQUAD)return;
  S.money-=value(p);S.market=S.market.filter(q=>q!==p);enlist(p);news('Signed '+p.name+' ('+p.pos+', '+ovr(p)+').');say('Signed '+p.name);save()
 },
 sell(v,id){
  const p=byId(id);if(!p||!canSell(p))return;
  if(arm!=='sell'+id){arm='sell'+id;return 'armed'}
  S.money+=sellPrice(p);S.squad=S.squad.filter(q=>q!==p);fixLineup();news('Sold '+p.name+' for '+money(sellPrice(p))+'.');say('Sold '+p.name);save()
 },
 focus(v){S.focus=v;save()},
 upgrade(v){const c=upgradeCost(v);if(S.fac[v]>=5||c>S.money)return;S.money-=c;S.fac[v]++;news(FACILITY[v][0]+' upgraded to level '+S.fac[v]+'.');say(FACILITY[v][0]+' is now level '+S.fac[v]);save()},
 level(v){host.setLevel(+v)},
 wipe(){
  if(arm!=='wipe'){arm='wipe';return 'armed'}
  try{localStorage.removeItem(KEY)}catch{}
  S=null;startSetup()
 },
 nation(v){draft.nation=+v;draft.custom=false},
 shirt(v){draft.shirt=+v;draft.custom=true},
 shorts(v){draft.shorts=+v;draft.custom=true},
 begin(){
  if(draft.custom&&valid())return;
  begin({...draft,name:draft.name.trim(),ab:draft.ab.trim()})
 }
};
host.root.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b||b.disabled)return;
 const quiet=['play','begin','sim'].includes(b.dataset.act);
 const out=ACT[b.dataset.act](b.dataset.v,b.dataset.id===undefined?undefined:+b.dataset.id);
 if(out===false)return;
 if(out!=='armed')arm=null;
 if(!quiet)host.sound('select');
 draw()
});
host.root.addEventListener('input',e=>{
 if(e.target.id==='cName')draft.name=e.target.value;
 else if(e.target.id==='cAb'){draft.ab=e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'')}
 else return;
 draft.custom=true;
 // Update in place, so typing never loses the caret.
 const msg=valid(),go=host.root.querySelector('[data-act=begin]');
 host.root.querySelector('#cHint').textContent=msg;go.disabled=!!msg;go.querySelector('span').textContent='Create club';
 host.root.querySelectorAll('[data-act=nation]').forEach(b=>b.setAttribute('aria-pressed','false'))
});
function startSetup(){view='setup';tab='home';draft={nation:8,custom:false,name:'',ab:'',shirt:5,shorts:1,replace:8+Math.floor(Math.random()*4)}}

S=load();
return {
 exists:()=>!!S,
 level:()=>S?S.level:null,
 levelChanged(n){if(S&&S.level!==n){S.level=n;save()}},
 card(){
  if(!S)return '<p>Run a club, climb two divisions and win the league.</p>';
  return '<p>'+crest(mine())+'<b>'+esc(mine().t[1])+'</b> · Season '+S.season+' · '+DIV[myDiv()]+' · '+ord(place())+'</p>'
 },
 open(){if(S)view='hub';else startSetup();arm=null;sel=null;draw()},
 report
}
}
