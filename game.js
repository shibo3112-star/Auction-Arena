'use strict';
const root=document.querySelector('#app'), clone=x=>JSON.parse(JSON.stringify(x)), read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}, save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
let cats=clone(DEFAULT_CATEGORIES), g=read('aa-game-v55',null), screen=g?'play':'home', count=2,ci=0,poolMode="all",timer=0,excluded=new Map(),excludeOpen=false,query="",names=['Spieler 1','Spieler 2','Spieler 3','Spieler 4'],sound=read('aa-sound',false),audio;
const START_BUDGET=20, RESHUFFLE_COST=4;
let gameMode="standard";
if(g){g.gameMode??="standard";g.hardcoreCursor??=0;}
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function beep(){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();let o=audio.createOscillator(),v=audio.createGain();o.connect(v);v.connect(audio.destination);o.frequency.value=660;v.gain.setValueAtTime(.05,audio.currentTime);v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.15);o.start();o.stop(audio.currentTime+.15)}catch{}}
function persist(){save('aa-game-v55',g)}
let entitlementKnown=false;
let premium=false, premiumOpen=false, storeAvailable=false, storePrice='', storeBusy=false, storeMessage='';
const store=()=>window.Capacitor?.isNativePlatform?.()&&window.Capacitor?.Plugins?.ArenaStore;
function applyEntitlement(active){entitlementKnown=true;premium=active===true;enforcePlan();if(screen!=='play')render()}
async function refreshStore(){const api=store();if(!api)return;try{const r=await api.status();storeAvailable=r.available===true;storePrice=r.price||'';applyEntitlement(r.premium)}catch{storeAvailable=false;if(screen!=='play')render()}}
async function storeAction(action){const api=store();if(!api||storeBusy)return;storeBusy=true;storeMessage='';render();try{const r=await api[action]();applyEntitlement(r.premium);storeMessage=r.premium?'Premium ist aktiv.':r.state==='pending'?'Kauf wartet auf Bestätigung.':r.state==='cancelled'?'Kauf abgebrochen.':'Kein aktiver Premium-Kauf gefunden.'}catch{storeMessage='Vorgang fehlgeschlagen. Bitte erneut versuchen.'}finally{storeBusy=false;render()}}

// AdMob: production IDs configured; test ad unit remains mandatory until release.
const ADMOB_TEST_MODE=true;
const ADMOB_IOS_UNIT='ca-app-pub-5349667828633930/9607359170';
const ADMOB_TEST_UNIT='ca-app-pub-3940256099942544/4411468910';
const ads=()=>window.Capacitor?.isNativePlatform?.()&&window.Capacitor?.Plugins?.AdMob;
let adReady=false, adBusy=false, consentTask=null, privacyRequired=false;
async function prepareAds(){
  if(!ads()||premium||!entitlementKnown)return false;
  if(consentTask)return consentTask;
  consentTask=(async()=>{try{
    const api=ads();
    let info=await api.requestConsentInfo();
    if(info.isConsentFormAvailable && !info.canRequestAds) info=await api.showConsentForm();
    privacyRequired=info.privacyOptionsRequirementStatus==='REQUIRED';
    if(!info.canRequestAds)return false;
    await api.initialize({initializeForTesting:ADMOB_TEST_MODE});
    adReady=true;return true;
  }catch{return false}})();
  const ready=await consentTask;
  if(!ready)consentTask=null;
  return ready;
}
async function privacyOptions(){
  try{await ads()?.showPrivacyOptionsForm();}catch{alert('Datenschutzoptionen derzeit nicht verfügbar.');}
  adReady=false;consentTask=null;await prepareAds();render();
}
async function leaveResults(){
  if(adBusy)return;
  adBusy=true;
  const completed=g&&['results','discussion'].includes(g.stage);
  try{
    if(completed&&!g.adAttempted){
      g.adAttempted=true;persist();
      if(!premium&&entitlementKnown&&ads()&&navigator.onLine!==false&&adReady){
        await ads().prepareInterstitial({adId:ADMOB_TEST_MODE?ADMOB_TEST_UNIT:ADMOB_IOS_UNIT,isTesting:ADMOB_TEST_MODE});
        if(!premium&&entitlementKnown)await ads().showInterstitial();
      }
    }
  }catch{}finally{g=null;persist();screen='home';adBusy=false;render();}
}

let teamSize=3,ai=true,balance=true;
function showPremium(){premiumOpen=true;render()}
function enforcePlan(){count=premium?Math.max(2,Math.min(4,count)):2;teamSize=premium?Math.max(3,Math.min(maxTeam(),teamSize)):3}
const maxTeam=()=>cats[ci].name==='Pokémon'?6:5;
const objectMystery=()=>['Apps','Videospiele','Superkräfte','Sandwich','Burger'].includes(g.c.name);
try{localStorage.removeItem('aa-history')}catch{}
const selectedGroups=new Map();
const groups=()=>{if(!selectedGroups.has(ci))selectedGroups.set(ci,new Set(cats[ci].groups||[]));return selectedGroups.get(ci)};
const poolKey=()=>ci+":"+(ci===0?poolMode:JSON.stringify([...groups()].sort()));
const pool=()=>cats[ci].pool.filter(x=>(ci!==0||poolMode!=="current"||x.current)&&(!cats[ci].groups||(!x.group||groups().has(x.group))));
const blocked=()=>{if(!excluded.has(poolKey()))excluded.set(poolKey(),new Set());return excluded.get(poolKey())};
function start(){enforcePlan();let c=clone(cats[ci]);if(ci>1)c.size=Math.max(3,Math.min(maxTeam(),teamSize));c.ai=ai;c.balance=ci<2||balance;if(ci===0&&poolMode==="current"){c.pool=c.pool.filter(x=>x.current);c.mode="current"}c.pool=pool().filter(x=>!blocked().has(x.name));if(c.groups)c.selectedGroups=[...groups()];if(c.pool.length<count*c.size){alert('Zu wenige Kandidaten. Bitte mehr Kandidaten zulassen.');return}let deck=clone(c.pool);for(let i=deck.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}if(c.pool.some(x=>x.positions))deck=mixPositions(deck);g={c,deck,timer,initialBudget:START_BUDGET,gameMode,hardcoreCursor:0,players:names.slice(0,count).map((n,i)=>({name:n.trim()||'Spieler '+(i+1),cash:START_BUDGET,team:[]})),round:0,stage:'auction'};screen='play';g.stage='intro';persist();render();intro()}
const cap=i=>g.players[i].cash, eligible=i=>i!==g.leader&&!g.passed.includes(i)&&g.players[i].team.length<g.c.size&&cap(i)>g.bid;
const remaining=()=>g.players.map((p,i)=>p.team.length<g.c.size?i:-1).filter(i=>i>=0);
function mixPositions(deck){let groups={};for(const x of deck)(groups[x.role]??=[]).push(x);let out=[];while(Object.values(groups).some(a=>a.length)){let keys=Object.keys(groups).filter(k=>groups[k].length);for(let i=keys.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[keys[i],keys[j]]=[keys[j],keys[i]]}if(keys.length>1&&keys[0]===out.at(-1)?.role)keys.push(keys.shift());for(const k of keys)out.push(groups[k].shift())}return out}
function finish(){if(!g.c.ai){g.stage='discussion';persist();render();return}g.stage='loading';persist();render();reveal()}
function reveal(){let current=g;setTimeout(()=>{if(g===current&&g.stage==='loading'){g.stage='results';persist();render()}},2000)}
const slots=()=>g.c.name==='NBA All-Time'?['PG','SG','SF','PF','C']:g.c.name==='Fußball All-Time'?['TW','LV','IV','IV','RV','ZM','ZDM','ZM','LW','ST','RW']:null;
function freeRoles(p){let a=slots()||[];for(const x of p.team){let i=a.indexOf(x.role);if(i>=0)a.splice(i,1)}return [...new Set(a)]}
function natural(x,r){return (x.positions||[x.role]).includes(r)}
function effective(x){return x.score*(x.misplaced?.75:1)}
function choices(p,x){let free=freeRoles(p),good=free.filter(r=>natural(x,r));return good.length?good:free}
function assign(p,x,price,role){p.team.push({...x,role,misplaced:!natural(x,role),price});p.cash-=price}
function award(i,x,price,auto=false){let p=g.players[i];if(!slots()){assign(p,x,price,x.role);return false}let options=choices(p,x);g.pending={i,x,price,auto,options,selected:options.includes(x.role)?x.role:options.find(r=>natural(x,r))||''};g.stage='position';persist();render();return true}
function confirmPosition(){let q=g.pending;if(!q||!q.options.includes(q.selected))return;assign(g.players[q.i],q.x,q.price,q.selected);g.pending=null;if(q.auto){g.auto.push(q.x.name);next()}else{g.stage='sold';persist();render()}}
function intro(){let current=g;setTimeout(()=>{if(g===current&&g.stage==='intro')next()},1300)}
function next(){let left=remaining();if(left.length===1){let p=g.players[left[0]];g.auto??=[];if(g.deck.length){g.mystery={i:left[0],x:g.deck.shift()};g.stage='mystery';persist();render();return}finish();return}if(!left.length||!g.deck.length){finish();return}let funded=left.filter(i=>g.players[i].cash>0);if(funded.length===0||(funded.length===1&&g.gameMode!=='hardcore')){g.lot=g.deck.shift();g.round++;g.bid=0;g.leader=-1;g.passed=[];g.endOwner=funded[0]??-1;g.stage='endgame';persist();if(!funded.length){gift();return}render();return}g.lot=g.deck.shift();g.round++;g.bid=0;g.leader=-1;g.passed=[];g.stage='auction';g.deadline=g.timer?Date.now()+g.timer*1000:0;
 if(g.gameMode==='hardcore'){
   const n=g.players.length, cursor=g.hardcoreCursor??0;
   for(let offset=0;offset<n;offset++){
     const i=(cursor+offset)%n;
     if(!funded.includes(i))continue;
     g.bid=1;g.leader=i;g.hardcoreCursor=(i+1)%n;break;
   }
   check();
 }else{persist();render()}
}
function endTake(){if(g?.stage!=='endgame'||g.endOwner<0)return;let i=g.endOwner;g.bid=1;g.leader=i;g.message=g.players[i].name+' erhält '+g.lot.name+' für $1';if(award(i,g.lot,1))return;g.stage='sold';persist();render()}
function gift(){if(g?.stage!=='endgame')return;let options=remaining().filter(i=>i!==g.endOwner&&g.players[i].cash===0);if(!options.length){next();return}g.giftTo=options[Math.floor(Math.random()*options.length)];g.stage='gift-spin';persist();render();giftReveal()}
function giftReveal(){let current=g;setTimeout(()=>{if(g!==current||g.stage!=='gift-spin')return;g.stage='gift-reveal';persist();render()},900)}
function acceptGift(){if(g?.stage!=='gift-reveal')return;let i=g.giftTo;g.leader=i;g.bid=0;g.message=g.players[i].name+' erhält '+g.lot.name+' kostenlos';if(award(i,g.lot,0))return;g.stage='sold';persist();render()}
function openMystery(){if(g.stage!=='mystery')return;g.stage='mystery-revealed';persist();beep();render()}
const reshuffleCost=()=>RESHUFFLE_COST;
function canReshuffle(){return g.stage==='mystery-revealed'&&g.deck.length>0&&g.players[g.mystery.i].cash>=reshuffleCost()}
function reshuffle(){if(!canReshuffle())return;let q=g.mystery,p=g.players[q.i];p.cash-=reshuffleCost();let old=q.x;q.x=g.deck.shift();g.deck.push(old);g.stage='mystery';persist();render()}
function acceptMystery(){if(g.stage!=='mystery-revealed')return;let {i,x}=g.mystery;g.mystery=null;g.lot=x;g.bid=0;g.leader=i;if(award(i,x,g.bid,true))return;g.auto.push(x.name);next()}
function settle(){if(!g||g.stage!=='auction')return;if(g.leader>=0){let p=g.players[g.leader];g.message=p.name+' erhält '+g.lot.name+' für $'+g.bid;beep();if(award(g.leader,g.lot,g.bid))return}else g.message=g.lot.name+' bleibt unverkauft';g.stage='sold';if(g.gameMode!=='hardcore'&&remaining().length<=1){next();return}persist();render()}
function check(){if(!g.players.some((p,i)=>eligible(i)))settle();else{persist();render()}}
function validBid(i,x){return g?.stage==='auction'&&Number.isInteger(i)&&i>=0&&i<g.players.length&&Number.isInteger(x)&&x>g.bid&&eligible(i)&&x<=cap(i)}
function offerAmount(i,x){if(!validBid(i,x)||expired())return false;g.bid=x;g.leader=i;g.deadline=g.timer?Date.now()+g.timer*1000:0;beep();check();return true}
function offer(i,increment){if(!Number.isInteger(increment)||increment<=0)return false;return offerAmount(i,g.bid+increment)}
function expired(){if(g?.stage==='auction'&&g.timer&&g.deadline&&Date.now()>=g.deadline){settle();return true}return false}
function tick(){if(expired())return;let e=document.getElementById("clock");if(e&&g?.deadline)e.textContent=Math.max(0,Math.ceil((g.deadline-Date.now())/1000))+"s"}
function pass(i){if(expired())return;if(!g||g.stage!=='auction'||!eligible(i))return;g.passed.push(i);check()}
function score(p){let c=g.c, strength=p.team.reduce((s,x)=>s+effective(x),0)/c.size*.9,roles={};p.team.forEach(x=>roles[x.role]=(roles[x.role]||0)+1);let balance=c.name==='Fußball All-Time'&&c.size===11?10*(Math.min(1,roles.TW||0)+Math.min(4,Math.min(1,roles.LV||0)+Math.min(2,roles.IV||0)+Math.min(1,roles.RV||0))+Math.min(3,(roles.ZDM||0)+(roles.ZM||0)+(roles.ZOM||0))+Math.min(3,Math.min(1,roles.LW||0)+Math.min(1,roles.ST||0)+Math.min(1,roles.RW||0)))/11:10*Math.min(1,Object.keys(roles).length/Math.min(c.size,c.roles.length));return {...p,strength:g.c.balance?strength:strength/.9,balance:g.c.balance?balance:0,total:g.c.balance?strength+balance:strength/.9}}
const displayed=p=>Math.round(p.total*10);
const ranks=()=>g.players.map(score).sort((a,b)=>displayed(b)-displayed(a));
const winners=r=>r.filter(p=>displayed(p)===displayed(r[0]));
const rankOf=(r,p)=>r.findIndex(x=>displayed(x)===displayed(p))+1;
function explain(r){
 const w=winners(r), others=r.filter(p=>!w.includes(p));
 if(w.length>1)return 'Die Teams von '+w.map(p=>p.name).join(' und ')+' erreichen dieselbe angezeigte Gesamtwertung. Deshalb teilen sie sich den Sieg.';
 const a=w[0], b=others[0]; if(!b)return 'Das Team erreicht die höchste Gesamtwertung.';
 const parts=[], ds=a.strength-b.strength, db=a.balance-b.balance;
 if(ds>0.00001)parts.push('eine höhere effektive individuelle Stärke');
 if(db>0.00001)parts.push('eine ausgewogenere Rollenverteilung');
 let msg=a.name+' gewinnt gegenüber '+b.name+' durch '+(parts.join(' und ')||'die höhere Gesamtwertung')+'.';
 if(ds< -0.00001)msg+=' Der Vorteil in der Rollenbalance gleicht die geringere Stärke aus.';
 if(db< -0.00001)msg+=' Die höhere Stärke gleicht die schwächere Rollenbalance aus.';
 const am=a.team.filter(x=>x.misplaced).length,bm=b.team.filter(x=>x.misplaced).length;
 if(am||bm)msg+=' Fehlpositionen reduzieren die individuelle Stärke: '+a.name+' hat '+am+', '+b.name+' hat '+bm+'.';
 if(a.team.length!==b.team.length)msg+=' Unbesetzte Plätze zählen als null.';
 return msg;
}
const worlds=['nba','football','anime','pokemon','heroes','rap','deutsch','celebrity','apps','games','powers','sandwich','burger'];
// Cash is intentionally excluded from score(), ranks() and winners().
function portrait(x){let initials=x.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase();return `<div class="portrait"><span>${esc(initials)}</span>${x.image?`<img src="${esc(x.image)}" alt="" onerror="this.remove()">`:''}</div>`}
function roster(p,reveal=false){
 const nba=g.c.name==='NBA All-Time', football=g.c.name==='Fußball All-Time';
 const used=new Set();
 const card=(role,x)=>`<div class="roster-slot ${x?'filled':'empty'}"><span class="roster-role">${esc(role)}</span><span class="roster-name">${x?esc(x.name)+(x.misplaced?' <span class="misplaced">Fehlposition</span>':''):'Freier Platz'}</span><span class="roster-price">${x?'$'+x.price:'—'}</span></div>`;
 const take=role=>{let i=p.team.findIndex((x,i)=>!used.has(i)&&x.role===role);if(i<0)return null;used.add(i);return p.team[i]};
 let html='';
 if(nba)html='<div class="roster-label">STARTING FIVE</div>'+['PG','SG','SF','PF','C'].map(r=>card(r,take(r))).join('');
 else if(football){let lines=[['LW','ST','RW'],['ZM','ZDM','ZM'],['LV','IV','IV','RV'],['TW']];html='<div class="roster-label">4-3-3 · AUFSTELLUNG</div><div class="pitch">'+lines.map(line=>'<div class="pitch-line">'+line.map(r=>card(r,take(r))).join('')+'</div>').join('')+'</div>';}
 else {html='<div class="roster-label">KADER</div>'+p.team.map((x,i)=>{used.add(i);return card(x.role,x)}).join('')+Array.from({length:Math.max(0,g.c.size-p.team.length)},()=>card('—',null)).join('');}
 let extra=p.team.filter((x,i)=>!used.has(i));if(extra.length)html+='<div class="roster-label">WEITERE / ÜBERSCHNEIDENDE POSITIONEN</div>'+extra.map(x=>card(x.role,x)).join('');return '<div class="roster">'+html+'</div>';
}
function render(){let current=screen==='play'&&g?cats.findIndex(c=>c.name===g.c.name):ci;let world=worlds[current]||'nba';document.body.dataset.world=world;let h='<div class="tag">LOCAL MULTIPLAYER · VERSION 6.1</div><h1>AUCTION ARENA</h1><small>The 20 Dollar Draft Game.</small>';
if(screen==='home'){h+=`<div class="menu-banner"><span>⚡ LOCAL PARTY GAME</span><strong>Dein Team. Dein Gebot.</strong><small>13 Arenen · ${premium?"2–4 Spieler":"2 Spieler"} · Ein Sieger oder Gleichstand</small></div><div class="setup-layout"><section class="category-section"><h2>Wähle deine Arena</h2><div class="grid">${cats.map((c,i)=>`<button data-cat="${i}" class="${ci===i?'selected':''}"><span class="category-icon" aria-hidden="true">${esc(c.icon)}</span><span>${esc(i===0?'Basketball':c.name)}</span><small>${i<2?c.size:!premium?3:c.name==='Pokémon'?"3–6":"3–5"} Plätze</small></button>`).join('')}</div></section></div><div class="segments"><button id="sound">Sound: ${sound?'An':'Aus'}</button></div>`}
else if(screen==='setup'){h+=`<button id="home" class="wide">← Arenen</button><section class="settings-section"><h2>${esc(cats[ci].icon)} ${esc(ci===0?'Basketball':cats[ci].name)}</h2><p class="competition-goal">${esc(cats[ci].goal)}</p>${ci===0?`<small>PLAYER POOL</small><div class="segments"><button data-pool="current" class="${poolMode==='current'?'selected':''}">Current Players</button><button data-pool="all" class="${poolMode==='all'?'selected':''}">All-Time</button></div><p class="muted">Starting Five · PG / SG / SF / PF / C</p>`:''}${cats[ci].groups?`<small>UNTERKATEGORIEN · MEHRFACHAUSWAHL</small><div class="group-grid">${cats[ci].groups.map((v,i)=>`<button data-group="${i}" class="${groups().has(v)?'selected':''}" aria-pressed="${groups().has(v)}">${esc(v)}</button>`).join('')}</div><div class="segments"><button id="groups-all">Alle auswählen</button><button id="groups-none">Auswahl leeren</button></div><p class="muted">${pool().length} Kandidaten ausgewählt</p>`:''}<small>WER SPIELT?</small><div class="segments">${[2,3,4].map(n=>`<button data-count="${n}" class="${n===count?'selected':''}">${n} Spieler${!premium&&n>2?" 🔒":""}</button>`).join('')}</div><div class="namegrid">${names.slice(0,count).map((n,i)=>`<label class="p${i}">SPIELER ${i+1}<input aria-label="Spieler ${i+1}" data-name="${i}" maxlength="30" value="${esc(n)}"></label>`).join('')}</div>${ci>1?`<label>Teamgröße</label><div class="segments">${Array.from({length:maxTeam()-2},(_,i)=>i+3).map(n=>`<button data-team="${n}" class="${n===teamSize?'selected':''}">${n}${!premium&&n>3?" 🔒":""}</button>`).join('')}</div>`:''}<div class="panel"><label><input id="ai" type="checkbox" ${ai?'checked':''}> KI-Bewertung</label><small>Automatische regelbasierte Bewertung; aus: Teams selbst diskutieren, kein Sieger durch die App.</small>${ai?`<label><input id="balance" type="checkbox" ${ci<2||balance?'checked':''} ${ci<2?'disabled':''}> Balance-Einfluss</label><small>Mit Balance: 90 % Stärke, 10 % Rollenvielfalt. Ohne: 100 % Stärke. Sport: Positionsbalance fest aktiv.</small>`:''}</div><label>Startbudget pro Spieler</label><div class="money">$20</div><small>SPIELMODUS</small><div class="segments mode-switch">${[['standard','Standard'],['hardcore','Hardcore']].map(([value,label])=>`<button data-mode="${value}" class="${gameMode===value?'selected':''}" aria-pressed="${gameMode===value}">${label}</button>`).join('')}</div><p class="mode-help">${gameMode==='hardcore'?'Pflichtgebot: $1 startet reihum ab Spieler 1. Andere können überbieten. Ohne höheres Gebot geht das Los an den Startbieter.':'Wie gewohnt: Ohne Gebot bleibt das Los unverkauft.'}</p><small>BID TIMER</small><div class="segments">${[0,15,20,30].map(t=>`<button data-timer="${t}" class="${timer===t?'selected':''}">${t?t+'s':'Aus'}</button>`).join('')}</div><button id="exclude" class="wide">🚫 Charaktere ausschließen · ${blocked().size} ausgeschlossen · ${pool().length-blocked().size} im Pool</button>${excludeOpen?`<div class="exclude-panel"><input id="search-exclude" placeholder="Kandidaten suchen" value="${esc(query)}"><div class="segments"><button id="clear-exclude">Alle zulassen</button><button id="close-exclude">Fertig</button></div><div id="exclude-list"></div></div>`:''}<button id="start" class="primary wide">AUKTION STARTEN</button><div class="segments"><button id="sound">Sound: ${sound?'An':'Aus'}</button></div><details><summary>Regeln</summary>Alle bieten gleichzeitig. Timer optional. 90 % Stärke, 10 % Rollenbalance. Restgeld zählt nicht zur Bewertung. Der letzte Spieler erhält kostenlose Mystery Picks; Reshuffle kostet $4. Im Standard kann der letzte zahlungsfähige Spieler bei mehreren offenen Teams für $1 nehmen oder zufällig verschenken. Im Hardcore bleibt das Pflichtgebot aktiv, solange ein Spieler bieten kann. Sind alle Budgets leer, werden freie Plätze zufällig kostenlos gefüllt, solange Kandidaten verfügbar sind.</details></section>`}
else if(g.stage==='mystery'||g.stage==='mystery-revealed'){let q=g.mystery,p=g.players[q.i],shown=g.stage==='mystery-revealed';h+=`<div class="panel hero mystery"><div class="tag">MYSTERY PICK · ${esc(p.name)}</div><small>Noch ${g.c.size-p.team.length} freie Plätze</small><div class="mystery-budget"><span>RESTBUDGET</span><strong>$${p.cash}</strong></div>${shown?portrait(q.x):'<div class="mystery-card">?</div>'}<h2>${shown?esc(q.x.name):objectMystery()?'Was wird es?':'Wer wird es?'}</h2>${shown?`<span class="chip">${esc((q.x.positions||[q.x.role]).join(' / '))}</span>`:(objectMystery()?'<small>Ein zufälliger Pick wartet auf dich.</small>':'<small>Ein zufälliger Charakter wartet auf dich.</small>')}<div class="money">$0</div><button id="${shown?'accept-mystery':'open-mystery'}" class="primary wide">${shown?'Ins Team aufnehmen':(objectMystery()?'Pick enthüllen':'Charakter enthüllen')}</button>${shown?`<button id="reshuffle" class="wide" ${canReshuffle()?'':'disabled'}>↻ Reshuffle · $${reshuffleCost()}</button><small>${p.cash<RESHUFFLE_COST?'Nicht genug Budget für Reshuffle.':'Neuer Pick kostenlos · Reshuffle kostet fest $4.'}</small>`:''}</div><div class="panel">${roster(p)}</div><button id="reset" class="wide">Spiel abbrechen</button>`}
else if(['endgame','gift-spin','gift-reveal'].includes(g.stage)){let st=g.stage;h+=`<div class="panel hero"><div class="tag">ENDGAME · ${st==='gift-spin'?'ZUFALLSAUSWAHL':'DRAFT'}</div>${portrait(g.lot)}<h2>${esc(g.lot.name)}</h2><span class="chip">${esc((g.lot.positions||[g.lot.role]).join(' / '))}</span>${st==='endgame'?`<p>${esc(g.players[g.endOwner].name)} entscheidet</p><button id="end-take" class="primary wide">Nehmen · $1</button><button id="gift" class="wide">Passen · zufällig verschenken</button>`:st==='gift-spin'?'<div class="spinner"></div><p>Wer bekommt den Charakter?</p>':`<h2>${esc(g.players[g.giftTo].name)}</h2><p>Erhält den Charakter kostenlos!</p><button id="accept-gift" class="primary wide">Weiter</button>`}</div><div class="livegrid">${g.players.map(p=>`<div class="panel"><strong>${esc(p.name)} · $${p.cash}</strong>${roster(p)}</div>`).join('')}</div><button id="reset" class="wide">Spiel abbrechen</button>`}
else if(g.stage==='intro'){h+='<div class="panel hero intro"><div class="tag">GET READY</div><h2>'+esc(g.c.name)+'</h2><p class="competition-goal">'+esc(g.c.goal)+'</p><div class="money">LET’S DRAFT!</div></div>'}
else if(g.stage==='discussion'){h+='<div class="panel hero"><h2>DISKUSSIONSRUNDE</h2><p>'+esc(g.c.goal)+' Ihr entscheidet selbst.</p></div>'+g.players.map(p=>`<div class="panel"><h2>${esc(p.name)}</h2>${roster(p)}</div>`).join('')+'<button id="back" class="primary wide">Neues Spiel</button>'}
else if(g.stage==='loading'){h+='<div class="panel hero" role="status"><div class="spinner"></div><h2>Teams werden analysiert …</h2><small>Die Bewertung wird vorbereitet.</small></div>'}
else if(g.stage==='results'){let r=ranks(),w=winners(r);h+=(g.auto?.length?'<div class="panel">Automatisch zugeteilt: '+g.auto.map(esc).join(', ')+'</div>':'')+(g.players.some(p=>p.team.length<g.c.size)?'<p>Kandidatenpool erschöpft: freie Plätze zählen als 0.</p>':'')+`<div class="panel hero"><div style="font-size:48px">🏆</div><div class="tag">${w.length>1?'GLEICHSTAND · GETEILTER SIEG':'CHAMPION'}</div><h2>${w.map(p=>esc(p.name)).join(' & ')}</h2><div class="money">${r[0].total.toFixed(1)}</div><small>von 100 Punkten</small><p class="competition-goal">${esc(g.c.goal)}</p></div>`+`<div class="panel result-explanation"><div class="tag">WARUM DIESES ERGEBNIS?</div><p>${esc(explain(r))}</p></div>`+r.map((p,i)=>`<div class="panel"><div class="row"><strong><span class="rank">#${rankOf(r,p)}</span>${esc(p.name)}${r.filter(x=>displayed(x)===displayed(p)).length>1?" · Gleichstand":""}</strong><strong>${p.total.toFixed(1)}</strong></div><div class="bar"><div style="width:${p.total}%"></div></div><small>Stärke ${p.strength.toFixed(1)}/${g.c.balance?90:100}${g.c.balance?` · Balance ${p.balance.toFixed(1)}/10`:""}</small><div class="muted">Restbudget: $${p.cash} · ohne Wertung</div>${roster(p)}</div>`).join('')+'<button id="back" class="primary wide">Neues Spiel</button>'}
else{let filled=g.players.reduce((s,p)=>s+p.team.length,0);h+=`<div class="row"><span>${esc(g.c.icon)} ${esc(g.c.mode==='current'?'NBA Current Players':g.c.name)}</span><small>${g.gameMode==='hardcore'?'HARDCORE · ':'STANDARD · '}Los ${g.round} · ${filled}/${g.c.size*g.players.length}</small></div><div class="bar"><div style="width:${filled/(g.c.size*g.players.length)*100}%"></div></div><div class="panel hero"><div class="lot-layout">${portrait(g.stage==='position'?g.pending.x:g.lot)}<div class="lot-info"><div class="tag">AKTUELLES LOS</div>${g.stage==='auction'&&g.timer?`<div class="auction-clock" id="clock">${Math.max(0,Math.ceil((g.deadline-Date.now())/1000))}s</div>`:''}<h2>${esc((g.stage==='position'?g.pending.x:g.lot).name)}</h2><span class="chip">${esc(((g.stage==='position'?g.pending.x:g.lot).positions||[(g.stage==='position'?g.pending.x:g.lot).role]).join(" / "))}</span><div class="money">$${g.bid}</div><small>${g.leader<0?'Noch kein Gebot':(g.gameMode==='hardcore'&&g.bid===1?'Pflichtgebot: ':'Höchstgebot: ')+esc(g.players[g.leader].name)}</small></div></div></div>`;if(g.stage==='auction')h+=`<div class="livegrid">${g.players.map((p,i)=>`<section class="panel bidpanel p${i}"><strong>${esc(p.name)}</strong><small> $${p.cash} · ${p.team.length}/${g.c.size}</small><div class="status">${g.leader===i?'Höchstgebot':p.team.length===g.c.size?'Komplett':g.passed.includes(i)?'Gepasst':eligible(i)?'Bereit':'Budgetlimit'}</div><div class="bidgrid">${[1,2,5].map(x=>`<button class="primary" data-player="${i}" data-inc="${x}" ${!eligible(i)||g.bid+x>cap(i)?'disabled':''}>+$${x}</button>`).join('')}</div><form class="custom-bid" data-bid-form="${i}"><label for="bid-input-${i}">Eigenes Gebot ($)</label><div class="custom-bid-row"><input id="bid-input-${i}" name="amount" inputmode="numeric" type="number" min="${g.bid+1}" max="${cap(i)}" step="1" placeholder="${g.bid+1}" required ${!eligible(i)?'disabled':''} aria-label="Eigenes Gebot in Dollar für ${esc(p.name)}"><button type="submit" class="primary" disabled>Bieten</button></div></form><button class="wide" data-pass="${i}" ${!eligible(i)?'disabled':''}>Passen</button>${roster(p)}</section>`).join('')}</div>`;else if(g.stage==='position'){let q=g.pending;h+=`<div class="panel"><h2>${esc(g.players[q.i].name)} · ${esc(q.x.name)}</h2><p>${q.auto?'Automatisch zugeteilt · $'+q.price+'':'Position auswählen'}</p>${q.options.some(r=>natural(q.x,r))?'':'<p class="misplaced">Alle natürlichen Positionen belegt. Fehlposition: −25 % Stärke.</p>'}<select id="position"><option value="" ${q.selected?'':'selected'} disabled>Position auswählen</option>${q.options.map(r=>`<option value="${esc(r)}" ${r===q.selected?'selected':''}>${esc(r)}${natural(q.x,r)?'':' · Fehlposition'}</option>`).join('')}</select><button id="confirm-position" class="primary wide" ${q.selected?'':'disabled'}>Weiter</button></div>`}else h+=`<div class="panel"><strong>${esc(g.message)}</strong><button id="next" class="primary wide">Weiter</button></div>`;if(g.stage!=='auction')h+='<div class="livegrid">'+g.players.map((p,i)=>`<div class="panel"><div class="row"><strong>${esc(p.name)}</strong><strong>$${p.cash}</strong></div><small>${p.team.length}/${g.c.size} Plätze · ${p.team.length===g.c.size?'Komplett':g.passed.includes(i)?'Gepasst':g.leader===i?'Höchstbietender':'Im Spiel'}</small>${roster(p)}</div>`).join('')+'</div>';h+='<button id="reset" class="wide">Spiel abbrechen</button>'}
if(screen!=='play'&&ads()&&privacyRequired)h+='<button id="ad-privacy" class="wide">Werbe-Datenschutzoptionen</button>';
if(screen!=='play')h+=`<button id="premium-info" class="wide premium-link">♛ ${premium?'Premium aktiv':'Auction Arena Premium · '+(storePrice||'2,99 €')}</button><small class="muted">TY-Media</small>`;
if(premiumOpen)h+=`<div class="premium-overlay" role="dialog" aria-modal="true" aria-label="Auction Arena Premium"><section class="panel premium-dialog"><h2>♛ Auction Arena Premium</h2><p>2–4 Spieler · größere Teams · werbefrei</p><p class="money">${esc(storePrice||'2,99 €')}</p><small>Einmaliger Kauf</small><button id="premium-buy" class="primary wide" ${!storeAvailable||storeBusy||premium?'disabled':''}>${premium?'Premium aktiv':storeAvailable?'Premium kaufen':'Kauf noch nicht verfügbar'}</button><button id="premium-restore" class="wide" ${!store()||storeBusy?'disabled':''}>Käufe wiederherstellen</button><small role="status">${esc(storeMessage)}</small><button id="premium-close" class="wide">Schließen</button></section></div>`;
document.body.dataset.stage=g?.stage||'';document.body.dataset.screen=screen;root.innerHTML=h;const el=id=>document.getElementById(id),on=(id,f)=>{if(el(id))el(id).onclick=f},each=(s,f)=>root.querySelectorAll(s).forEach(f),update=()=>{save('aa-cats',cats);render()};
function listExcluded(){let list=el('exclude-list');if(!list)return;list.innerHTML=pool().filter(x=>x.name.toLowerCase().includes(query.toLowerCase())).map(x=>`<label class="exclude-row"><input type="checkbox" data-exclude="${esc(x.name)}" ${blocked().has(x.name)?'checked':''}> ${esc(x.name)} <small>${esc(x.role)}</small></label>`).join('');each('[data-exclude]',e=>e.onchange=()=>{if(e.checked)blocked().add(e.dataset.exclude);else blocked().delete(e.dataset.exclude);el('exclude').textContent=`🚫 Charaktere ausschließen · ${blocked().size} ausgeschlossen · ${pool().length-blocked().size} im Pool`})}listExcluded();if(el('search-exclude'))el('search-exclude').oninput=e=>{query=e.target.value;listExcluded()};on('exclude',()=>{excludeOpen=!excludeOpen;query='';render()});on('close-exclude',()=>{excludeOpen=false;render()});on('clear-exclude',()=>{blocked().clear();render()});each('[data-timer]',e=>e.onclick=()=>{timer=+e.dataset.timer;render()});each('[data-mode]',e=>e.onclick=()=>{gameMode=e.dataset.mode==='hardcore'?'hardcore':'standard';render()});
 each('[data-group]',e=>e.onclick=()=>{let v=cats[ci].groups[+e.dataset.group];if(groups().has(v))groups().delete(v);else groups().add(v);render()});on('groups-all',()=>{selectedGroups.set(ci,new Set(cats[ci].groups));render()});on('groups-none',()=>{groups().clear();render()});each('[data-pool]'  ,e=>e.onclick=()=>{poolMode=e.dataset.pool;render()});on('premium-info',showPremium);on('premium-buy',()=>storeAction('purchase'));on('premium-restore',()=>storeAction('restore'));on('premium-close',()=>{premiumOpen=false;render()});each('[data-count]',e=>e.onclick=()=>{let n=+e.dataset.count;if(!premium&&n>2)return showPremium();count=n;render()});each('[data-team]',e=>e.onclick=()=>{let n=+e.dataset.team;if(!premium&&n>3)return showPremium();teamSize=n;render()});each('[data-cat]',e=>e.onclick=()=>{ci=+e.dataset.cat;teamSize=Math.min(teamSize,maxTeam());screen='setup';excludeOpen=false;render()});each('[data-name]',e=>e.oninput=()=>names[+e.dataset.name]=e.value);
if(el("team-size"))el("team-size").onchange=()=>{teamSize=+el("team-size").value};if(el("ai"))el("ai").onchange=()=>{ai=el("ai").checked;render()};if(el("balance"))el("balance").onchange=()=>{balance=el("balance").checked};on('start',start);on('home',()=>{screen='home';render()});on('sound',()=>{sound=!sound;save('aa-sound',sound);beep();render()});on('back',leaveResults);on('ad-privacy',privacyOptions);on('reset',()=>{if(confirm('Spiel wirklich abbrechen?')){g=null;persist();screen='home';render()}});if(el('position'))el('position').onchange=()=>{g.pending.selected=el('position').value;persist();el('confirm-position').disabled=false};on('confirm-position',confirmPosition);on('next',next);on('end-take',endTake);on('gift',gift);on('accept-gift',acceptGift);on('open-mystery',openMystery);on('accept-mystery',acceptMystery);on('reshuffle',reshuffle);each('[data-inc]',e=>e.onclick=()=>offer(+e.dataset.player,+e.dataset.inc));each('[data-pass]',e=>e.onclick=()=>pass(+e.dataset.pass));
 each('[data-bid-form]',form=>{
   const i=+form.dataset.bidForm,input=form.querySelector('input'),button=form.querySelector('button');
   input.oninput=()=>{button.disabled=!validBid(i,input.valueAsNumber)};
   form.onsubmit=event=>{event.preventDefault();offerAmount(i,input.valueAsNumber)};
 });

}
render();setInterval(tick,200);if(g?.stage==='loading')reveal();if(g?.stage==='intro')intro();if(g?.stage==='gift-spin')giftReveal();if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});

if(store()){store().addListener('entitlementChanged',()=>refreshStore()).catch(()=>{});refreshStore().then(()=>prepareAds()).then(()=>{if(screen!=='play')render()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshStore().then(()=>prepareAds()).then(()=>{if(screen!=='play')render()})});}
