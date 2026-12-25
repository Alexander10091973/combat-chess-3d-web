/* Combat Chess 3D – Regelwerk (ohne Grafik, läuft auch in Node) */
(function (root) {
'use strict';
const N = 9;
// Grundregel: Kein Treffer besiegt eine unverletzte Figur (größter Schaden < kleinstes Leben, prüft npm test).
// run = Lauftempo (1 = normal), Flächenangriff: rad = Umkreis, act = Dauer in s, wind = Ausholen ohne Schaden in s, drag = Lauftempo dabei
// hp, Schaden, cd = Pause in s, sp = Geschosstempo (1 = 100 %), kind: shot | melee | area, val = Wert für die KI
const T = {
  wizard:  {side:0, mv:'tele', r:3, hp:11.5, dmg:7, cd:1.33, sp:.65, kind:'shot', val:14},
  djinn:   {side:0, mv:'fly', r:4, hp:16, dmg:6, cd:1.5, sp:.6, kind:'shot', val:10},
  phoenix: {side:0, mv:'fly', r:5, hp:16, dmg:7, cd:2.3, sp:0, kind:'area', run:1.15, rad:2.7, act:1.3, val:10},
  unicorn: {side:0, mv:'walk', r:4, hp:11, dmg:5, cd:1.2, sp:.65, kind:'shot', run:1.1, val:8},
  golem:   {side:0, mv:'walk', r:3, hp:16, dmg:6.5, cd:1.85, sp:.5, kind:'shot', rock:1, run:.75, val:7},
  valkyrie:{side:0, mv:'fly', r:3, hp:10.5, dmg:6, cd:1.33, sp:.55, kind:'shot', val:5},
  archer:  {side:0, mv:'walk', r:3, hp:9.5, dmg:5, cd:1.2, sp:.6, kind:'shot', val:3},
  knight:  {side:0, mv:'walk', r:3, hp:8, dmg:2.5, cd:.67, sp:0, kind:'melee', run:1.2, val:2},
  sorceress:{side:1, mv:'tele', r:3, hp:11, dmg:6.5, cd:1.33, sp:.7, kind:'shot', val:14},
  dragon:  {side:1, mv:'fly', r:4, hp:18.5, dmg:7.5, cd:1.7, sp:.55, kind:'shot', val:12},
  shifter: {side:1, mv:'fly', r:5, hp:9.5, dmg:0, cd:1, sp:0, kind:'copy', val:10},
  basilisk:{side:1, mv:'walk', r:3, hp:12, dmg:5, cd:1.2, sp:.6, kind:'shot', val:8},
  troll:   {side:1, mv:'walk', r:3, hp:15.5, dmg:7, cd:1.85, sp:.5, kind:'shot', rock:1, run:.75, val:7},
  banshee: {side:1, mv:'fly', r:3, hp:18, dmg:7, cd:.8, sp:0, kind:'area', run:1.15, rad:3.4, act:1.5, wind:.375, drag:.7, val:7},
  manticore:{side:1, mv:'walk', r:3, hp:11, dmg:5, cd:1.2, sp:.55, kind:'shot', val:3},
  goblin:  {side:1, mv:'walk', r:3, hp:8, dmg:2.5, cd:.67, sp:0, kind:'melee', run:1.2, val:2},
  earth:   {el:1, hp:16.5, dmg:7, cd:1.67, sp:.5, kind:'shot', rock:1, run:.75, val:0},
  water:   {el:1, hp:13.5, dmg:5, cd:1.67, sp:.45, kind:'shot', val:0},
  air:     {el:1, hp:11.5, dmg:4.5, cd:1.17, sp:.55, kind:'shot', val:0},
  fire:    {el:1, hp:9.5, dmg:6, cd:1, sp:.6, kind:'shot', val:0}
};
// Volle Lebenspunkte früherer Fassungen, deren Spielstände sie noch nicht selbst enthalten (1 = bis 1.4, 2 = 1.5.0, 3 = 1.5.1, 4 = 1.5.2)
const HP_OLD = {
  1: {wizard:9.5, djinn:14.5, phoenix:11.5, unicorn:8.5, golem:14.5, valkyrie:7.5, archer:4.5, knight:4.5, sorceress:9.5, dragon:16.5, basilisk:5.5, troll:13.5, banshee:7.5, manticore:7.5, goblin:4.5},
  2: {wizard:10, djinn:14.5, phoenix:13, unicorn:9, golem:16, valkyrie:10.5, archer:8.5, knight:8, sorceress:10, dragon:18, basilisk:8, troll:15.5, banshee:13, manticore:11, goblin:8},
  3: {wizard:10, djinn:14.5, phoenix:13, unicorn:10.5, golem:16, valkyrie:10.5, archer:8.5, knight:8, sorceress:10, dragon:18, basilisk:9.5, troll:15.5, banshee:13, manticore:11, goblin:8},
  4: {wizard:10, djinn:14.5, phoenix:13, unicorn:10.5, golem:16, valkyrie:10.5, archer:8.5, knight:8, sorceress:10, dragon:17.5, basilisk:10.5, troll:15.5, banshee:16, manticore:11, goblin:8}
};
const fullHp = () => { const o={}; for (const k in T) if (!T[k].el) o[k]=T[k].hp; return o; };
// Rechnet einen Spielstand mit anderen Lebenspunkten auf die heutigen um. Wunden bleiben anteilig erhalten.
function upgrade(s){
  const old = s.full || HP_OLD[s.bal||1];
  for (const u of s.units) if (old[u.t]) u.hp = Math.min(T[u.t].hp, Math.max(.5, u.hp/old[u.t]*T[u.t].hp));
  s.full = fullHp(); delete s.bal; return s;
}
// Anzahl der Auswahlschritte je Zauber. Alle Texte stehen in lang/*.js
const SPELLS = {teleport:2, heal:1, shift:0, exchange:2, element:1, revive:2, imprison:1};
const LB = [7,6,4,3,1,0];                       // Bonus Licht je Stufe (0 = weiß … 5 = schwarz)
const POWER = [[0,4],[4,0],[4,4],[4,8],[8,4]];
const isPower = (x,y) => POWER.some(p => p[0]===x && p[1]===y);
const inB = (x,y) => x>=0 && y>=0 && x<N && y<N;
// -1 = Wechselfeld, 0 = dauerhaft hell, 5 = dauerhaft dunkel
const MAP=[            // Reihe 1–9: L = hell, D = dunkel, . = Wechselfeld (Verteilung wie im Original)
  'DLD...LDL',
  'LD.L.D.LD',
  'D.LD.LD.L',
  '.LDL.DLD.',
  'L.......D',
  '.LDL.DLD.',
  'D.LD.LD.L',
  'LD.L.D.LD',
  'DLD...LDL'];
const cell=(x,y)=>MAP[y][x]==='L'?0:MAP[y][x]==='D'?5:-1;
const stageAt = (s,x,y) => { const c = cell(x,y); return c<0 ? s.stage : c; };
const bonus = (side,st) => side===0 ? LB[st] : LB[5-st];

function create(first){
  const s = {v:1, full:fullHp(), turn:first||0, first:first||0, ply:0, stage:first?2:3, dir:first?-1:1, quiet:0, units:[],
    spells:[Object.keys(SPELLS), Object.keys(SPELLS)], casts:[0,0], elems:[], over:null, fight:null, last:null};
  const L = ['valkyrie','golem','unicorn','djinn','wizard','phoenix','unicorn','golem','valkyrie'];
  const D = ['banshee','troll','basilisk','shifter','sorceress','dragon','basilisk','troll','banshee'];
  let id = 0;
  const add = (t,x,y) => s.units.push({id:id++, t, side:T[t].side, x, y, hp:T[t].hp, dead:false, jail:false});
  for (let y=0;y<N;y++){
    add(L[y],0,y); add(D[y],8,y);
    const e = y===0||y===8;
    add(e?'archer':'knight',1,y); add(e?'manticore':'goblin',7,y);
  }
  return s;
}
const at = (s,x,y) => s.units.find(u => !u.dead && u.x===x && u.y===y) || null;
const unit = (s,id) => s.units.find(u => u.id===id);
const living = (s,side) => s.units.filter(u => !u.dead && u.side===side);
const mage = (s,side) => s.units.find(u => !u.dead && u.side===side && T[u.t].mv==='tele') || null;

function targets(s,u){
  const out = [], t = T[u.t];
  if (u.dead || u.jail) return out;
  if (t.mv !== 'walk'){
    for (let x=Math.max(0,u.x-t.r); x<=Math.min(8,u.x+t.r); x++) for (let y=Math.max(0,u.y-t.r); y<=Math.min(8,u.y+t.r); y++){
      const o = at(s,x,y);
      if (!o || o.side!==u.side) out.push({x,y,hit:!!o});
    }
    return out;
  }
  const seen = {[u.x+','+u.y]:1}; let q = [[u.x,u.y]];
  for (let k=0;k<t.r;k++){
    const nx = [];
    for (const [a,b] of q) for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=a+dx, y=b+dy, key=x+','+y;
      if (!inB(x,y) || seen[key]) continue;
      seen[key]=1;
      const o = at(s,x,y);
      if (o){ if (o.side!==u.side) out.push({x,y,hit:true}); continue; }
      out.push({x,y,hit:false}); nx.push([x,y]);
    }
    q = nx;
  }
  return out;
}
const sq = u => ({x:u.x, y:u.y, id:u.id});
const freeAll = (s) => { const a=[]; for (let x=0;x<N;x++) for (let y=0;y<N;y++) if (!isPower(x,y) && !at(s,x,y)) a.push({x,y}); return a; };
const jailable = (s,side) => s.stage !== (side===0 ? 0 : 5);
// Mögliche Ziele für den nächsten Auswahlschritt eines Zaubers
function spellTargets(s,sp,picked){
  const me = s.turn, m = mage(s,me), k = picked.length;
  if (!m || m.jail || !s.spells[me].includes(sp)) return [];
  const mine = living(s,me).filter(u => !isPower(u.x,u.y)), foe = living(s,1-me).filter(u => !isPower(u.x,u.y));
  switch (sp){
    case 'teleport':
      if (k===0) return mine.filter(u => !u.jail).map(sq);
      return freeAll(s).concat(foe.map(sq));
    case 'heal': return mine.filter(u => u.hp < T[u.t].hp).map(sq);
    case 'exchange': return mine.concat(foe).filter(u => !u.jail && (k===0 || u.id!==picked[0].id)).map(sq);
    case 'element': return foe.map(sq);
    case 'revive': {
      const near = freeAll(s).filter(c => Math.max(Math.abs(c.x-m.x),Math.abs(c.y-m.y))===1);
      if (!near.length) return [];
      return k===0 ? s.units.filter(u => u.dead && u.side===me).map(u => ({id:u.id, dead:true})) : near;
    }
    case 'imprison': return jailable(s,1-me) ? foe.filter(u => !u.jail).map(sq) : [];
    case 'shift': return [];
  }
  return [];
}
function canCast(s,sp){
  const m = mage(s,s.turn);
  if (!m || m.jail || !s.spells[s.turn].includes(sp)) return false;
  return sp==='shift' || spellTargets(s,sp,[]).length>0;
}
function apply(s,a){
  s.last = a;
  if (a.t==='pass'){ endTurn(s); return; }
  if (a.t==='move'){
    const u = unit(s,a.id), o = at(s,a.x,a.y);
    a.fx=u.x; a.fy=u.y;
    s.recent=[u.id].concat(s.recent||[]).slice(0,10);          // zuletzt gezogene Figuren beider Seiten, für die KI
    if (o){ s.fight = {att:u.id, def:o.id, x:a.x, y:a.y, fx:u.x, fy:u.y}; return; }
    u.x=a.x; u.y=a.y; s.quiet++; endTurn(s); return;
  }
  const me = s.turn, p = a.p;
  s.spells[me] = s.spells[me].filter(n => n!==a.s); s.casts[me]++; s.quiet=0;
  if (a.s==='teleport'){
    const u = unit(s,p[0].id), o = at(s,p[1].x,p[1].y);
    if (o){ s.fight = {att:u.id, def:o.id, x:o.x, y:o.y, fx:u.x, fy:u.y}; return; }
    u.x=p[1].x; u.y=p[1].y;
  } else if (a.s==='heal') unit(s,p[0].id).hp = T[unit(s,p[0].id).t].hp;
  else if (a.s==='shift'){
    if (s.stage===0) { s.stage=5; s.dir=-1; } else if (s.stage===5) { s.stage=0; s.dir=1; } else s.dir=-s.dir;
    release(s);
  } else if (a.s==='exchange'){
    const u=unit(s,p[0].id), o=unit(s,p[1].id), x=u.x, y=u.y; u.x=o.x; u.y=o.y; o.x=x; o.y=y;
  } else if (a.s==='element'){
    const pool = ['earth','water','air','fire'].filter(e => !s.elems.includes(e));
    const e = a.el || pool[Math.floor(Math.random()*pool.length)], o = unit(s,p[0].id);
    s.elems.push(e); s.fight = {el:e, side:me, def:o.id, x:o.x, y:o.y}; return;
  } else if (a.s==='revive'){
    const u = unit(s,p[0].id); u.dead=false; u.jail=false; u.hp=T[u.t].hp; u.x=p[1].x; u.y=p[1].y;
  } else if (a.s==='imprison') unit(s,p[0].id).jail = true;
  endTurn(s);
}
// Startwerte beider Kämpfer
function fighters(s){
  const f = s.fight, st = stageAt(s,f.x,f.y), d = unit(s,f.def), a = f.el ? {t:f.el, side:f.side, hp:T[f.el].hp} : unit(s,f.att);
  const mk = (u,o) => {
    let form = u.t, hp = u.hp;
    if (u.t==='shifter'){ form = o.t; hp = T[o.t].el ? 9.5 : T[o.t].hp; }
    let tot = hp + (T[u.t].el ? 0 : bonus(u.side,st));
    for (const k of [0,1]) if (f.x===(k?8:0) && f.y===4) tot -= s.casts[k];
    tot = Math.max(1, tot);
    return {t:u.t, form, side:u.side, hp:tot, max:Math.max(tot, T[form].hp + (T[u.t].el?0:bonus(u.side,st))), own:hp};
  };
  return {att:mk(a,d), def:mk(d,a), stage:st};
}
function resolve(s,ah,dh){
  const f = s.fight, d = unit(s,f.def), a = f.el ? null : unit(s,f.att), F = fighters(s);
  const wound = (u,left) => { u.hp = u.t==='shifter' ? T.shifter.hp : Math.max(.5, Math.min(u.hp, left)); };
  s.fight=null; s.quiet=0;
  if (dh<=0){ d.dead=true; d.jail=false; } else wound(d,dh);
  if (a){ if (ah<=0){ a.dead=true; a.jail=false; } else { wound(a,ah); if (dh<=0){ a.x=f.x; a.y=f.y; } } }
  endTurn(s); return F;
}
function release(s){
  for (const u of s.units) if (u.jail && s.stage===(u.side===0?0:5)) u.jail=false;
}
function check(s){
  const a = living(s,0), b = living(s,1);
  if (!a.length && !b.length) return {w:-1, why:'bothOut'};
  if (!b.length) return {w:0, why:'darkOut'};
  if (!a.length) return {w:1, why:'lightOut'};
  for (const k of [0,1]) if (POWER.every(p => { const u=at(s,p[0],p[1]); return u && u.side===k; })) return {w:k, why:'power'};
  if (b.length===1 && b[0].jail) return {w:0, why:'darkJail'};
  if (a.length===1 && a[0].jail) return {w:1, why:'lightJail'};
  if (s.quiet>=60) return {w:-1, why:'quiet'};
  return null;
}
function endTurn(s){
  for (const p of POWER){ const u=at(s,p[0],p[1]); if (u && u.side===s.turn) u.hp=Math.min(T[u.t].hp, u.hp+1); }
  s.over = check(s); if (s.over) return;
  s.turn = 1-s.turn; s.ply++;
  if (s.ply%2===0){
    s.stage += s.dir;
    if (s.stage<=0){ s.stage=0; s.dir=1; } else if (s.stage>=5){ s.stage=5; s.dir=-1; }
    if (s.stage===0 || s.stage===5) for (const u of s.units) if (!u.dead) u.hp=Math.min(T[u.t].hp, u.hp+1);
    release(s);
  }
}
const anyMove = s => living(s,s.turn).some(u => targets(s,u).length) || Object.keys(SPELLS).some(k => canCast(s,k));

/* ---------- Strategie-KI ---------- */
function killTime(a,hp){            // geschätzte Sekunden, bis Form a einen Gegner mit hp besiegt
  const t=T[a], acc = t.kind==='shot' ? .82*t.sp : t.kind==='melee' ? .57 : a==='phoenix' ? .53 : .19;   // an simulierte Duelle angepasst
  return Math.ceil(hp/t.dmg)*t.cd/acc;
}
function odds(s,att,def,x,y){
  const keep=s.fight; s.fight = att.el ? {el:att.el,side:1-def.side,def:def.id,x,y} : {att:att.id,def:def.id,x,y};
  const F = fighters(s); s.fight=keep;
  const ta=killTime(F.att.form,F.def.hp), td=killTime(F.def.form,F.att.hp);
  return Math.pow(td,2.4)/(Math.pow(td,2.4)+Math.pow(ta,2.4));
}
const worth = u => T[u.t].val*(.6+.4*u.hp/T[u.t].hp);
function position(s,me){
  let v=0, mine=0, foe=0;
  for (const p of POWER){ const u=at(s,p[0],p[1]); if (u) u.side===me?mine++:foe++; }
  v += [0,1,2.2,3.8,7,99][mine] - [0,1,2.2,4.5,12,99][foe];
  for (const u of s.units) if (!u.dead){ const st=stageAt(s,u.x,u.y); v += (u.side===me?1:-1)*(bonus(u.side,st)*.035); }
  return v;
}
function threat(s,me){              // größter erwarteter Verlust im nächsten Zug
  let m=0;
  for (const e of living(s,1-me)) for (const t of targets(s,e)) if (t.hit){
    const o=at(s,t.x,t.y), p=odds(s,e,o,t.x,t.y), g=p*worth(o)-(1-p)*worth(e);
    if (g>m) m=g;
  }
  return m;
}
function choose(s,level){
  const me=s.turn, noise=[4,1.1,.15][level], look=level>0, base=position(s,me);
  let best={t:'pass'}, bv=-1e9;
  // Abwechslung: Wer oder dessen Figurenart gerade erst gezogen hat, wird etwas unattraktiver
  const mineLately=(s.recent||[]).map(id=>unit(s,id)).filter(u=>u&&u.side===me).slice(0,4);
  const tired=u=>mineLately.reduce((v,o,i)=>v+(o.id===u.id?.9:o.t===u.t&&T[u.t].val>2?.6:0)*(1-i*.2),0);
  const put=(a,v)=>{ v+=(Math.random()-.5)*2*noise; if (v>bv){bv=v;best=a;} };
  const quiet=(fn,undo)=>{ fn(); const v=position(s,me)-base-(look?threat(s,me)*.75:0); undo(); return v; };
  const strike=(u,o,x,y)=>{
    const p=odds(s,u,o,x,y), ox=u.x, oy=u.y;
    const win=quiet(()=>{o.dead=true;u.x=x;u.y=y;},()=>{o.dead=false;u.x=ox;u.y=oy;});
    const lose=quiet(()=>{u.dead=true;},()=>{u.dead=false;});
    return p*(worth(o)+win)+(1-p)*(-worth(u)+lose);
  };
  for (const u of living(s,me)) for (const t of targets(s,u)){
    const ox=u.x, oy=u.y, a={t:'move',id:u.id,x:t.x,y:t.y};
    if (t.hit) put(a, strike(u,at(s,t.x,t.y),t.x,t.y)+.3+s.quiet*.04-tired(u));   // je länger es ruhig ist, desto angriffslustiger
    else {
      let v=quiet(()=>{u.x=t.x;u.y=t.y;},()=>{u.x=ox;u.y=oy;});
      const pv=T[u.t].val; v += (me===0?1:-1)*(t.x-ox)*(pv<9?.09:.03);
      if (T[u.t].mv==='tele') v -= 1.2;
      put(a,v-tired(u));
    }
  }
  const calm = look ? -threat(s,me)*.75 : 0;
  if (canCast(s,'heal')) for (const c of spellTargets(s,'heal',[])){ const u=unit(s,c.id), miss=1-u.hp/T[u.t].hp; put({t:'spell',s:'heal',p:[c]}, T[u.t].val*miss*.6-1.8+calm); }
  if (canCast(s,'revive')){
    const c=spellTargets(s,'revive',[]).sort((a,b)=>T[unit(s,b.id).t].val-T[unit(s,a.id).t].val)[0], v=T[unit(s,c.id).t].val;
    if (v>=7) put({t:'spell',s:'revive',p:[c,spellTargets(s,'revive',[c])[0]]}, v*.55-1.5+calm);
  }
  if (canCast(s,'imprison')){ const free=me===0?5:0, far=(s.dir>0)===(free===5)?Math.abs(free-s.stage):Math.abs(free-s.stage)+2*Math.abs((5-free)-s.stage);
    for (const c of spellTargets(s,'imprison',[])) put({t:'spell',s:'imprison',p:[c]}, T[unit(s,c.id).t].val*.045*far-1.5+calm); }
  if (canCast(s,'shift') && s.stage===(me===0?5:0)) put({t:'spell',s:'shift',p:[]}, 1.2+calm);
  if (canCast(s,'element')) for (const c of spellTargets(s,'element',[])){ const o=unit(s,c.id);
    const p=['earth','water','air','fire'].reduce((q,e)=>q+odds(s,{el:e},o,o.x,o.y)/4,0); put({t:'spell',s:'element',p:[c]}, p*worth(o)-3+calm); }
  if (canCast(s,'teleport')) for (const c of spellTargets(s,'teleport',[])){ const u=unit(s,c.id); if (T[u.t].val<5||T[u.t].mv==='tele') continue;
    for (const o of living(s,1-me)) if (!isPower(o.x,o.y)) put({t:'spell',s:'teleport',p:[c,sq(o)]}, strike(u,o,o.x,o.y)-2); }
  return best;
}
const api={N,T,upgrade,SPELLS,POWER,LB,isPower,cell,stageAt,bonus,create,at,unit,living,mage,targets,spellTargets,canCast,apply,fighters,resolve,anyMove,choose,odds,threat};
root.Rules=api; if (typeof module!=='undefined') module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
