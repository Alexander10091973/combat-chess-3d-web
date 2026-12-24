/* Combat Chess 3D – Ergebnisse: lokal auf dem Gerät und online in einer Firebase Realtime Database (REST, ohne SDK und ohne Anmeldung, Verfahren wie Farbenfieber).
   lists/<Code>/<Partie>  gemeinsame Liste. Der Code ist geheim und zufällig (128 Bit); nur wer ihn hat, kann sie lesen.
   public/<Partie>        veröffentlichte Ergebnisse, für alle lesbar.
   proof/<Partie>         "<Code>:1|0", für niemanden lesbar: belegt, dass die Freigabe aus der Liste kommt.
   Die Zugriffsregeln stehen in database.rules.json. Ohne Oberfläche, in Node testbar. Meldungen kommen als Schlüssel für lang/*.js (res.err.<code>). */
(function (root) {
'use strict';
const DB_URL='https://combatchess3d-default-rtdb.europe-west1.firebasedatabase.app';      // Adresse der Datenbank. Leer = nur die Liste auf diesem Gerät
const MAX=500, PUBLIC_LIMIT=1000, TIMEOUT=15000;      // PUBLIC_LIMIT muss zu database.rules.json passen
const K={set:'combat-chess-3d-konto', list:'combat-chess-3d-ergebnisse', wait:'combat-chess-3d-wartend', pub:'combat-chess-3d-freigaben'}, mem={};
let base=DB_URL;
const read=(k,d)=>{ try{ const s=root.localStorage.getItem(k); return s==null?d:JSON.parse(s)??d; }catch(e){ return k in mem?mem[k]:d; } };
const write=(k,v)=>{ mem[k]=v; try{ root.localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
const arr=k=>{ const a=read(k,[]); return Array.isArray(a)?a.filter(r=>r&&r.id):[]; };
const makeId=()=>{ const b=new Uint8Array(16); root.crypto.getRandomValues(b); return [...b].map(x=>x.toString(16).padStart(2,'0')).join(''); };
const cleanCode=c=>String(c||'').toLowerCase().replace(/[\s-]/g,''), isCode=c=>/^[0-9a-f]{32}$/.test(c);
const fail=(code,status=0)=>Object.assign(new Error(code),{code,status});
const queueAll=()=>write(K.wait,arr(K.list));     // Partien dieses Geräts (erneut) vormerken; Doppelte erkennt flush() an der id

function settings(){
  const s=read(K.set,{}); if (isCode(s.code)&&!('token' in s)) return {name:s.name||'',name2:s.name2||'',code:s.code};
  const n={name:s.name||'',name2:s.name2||'',code:isCode(s.code)?s.code:makeId()}; write(K.set,n); queueAll(); return n;    // erster Start; entfernt auch den früheren GitHub-Token
}
// Wirft codeInvalid, ohne etwas zu ändern
function saveSettings(o){
  const old=settings(), s={...old}; for (const k of ['name','name2']) if (typeof o[k]==='string') s[k]=o[k].trim().slice(0,24);
  if (typeof o.code==='string'){ s.code=cleanCode(o.code); if (!isCode(s.code)) throw fail('codeInvalid'); }
  write(K.set,s); if (s.code!==old.code) queueAll(); return s;
}

async function request(path,{method='GET',body,query=''}={}){
  let r; try{ r=await root.fetch(`${base}/${path}.json${query?'?'+query:''}`,{method,cache:'no-store',signal:AbortSignal.timeout?AbortSignal.timeout(TIMEOUT):undefined,...(body===undefined?{}:{body:JSON.stringify(body)})}); }catch(e){ throw fail('offline'); }
  if (!r.ok) throw fail(r.status===401||r.status===403?'denied':'other',r.status); try{ return await r.json(); }catch(e){ throw fail('other',r.status); }
}
// Nur was in die Liste gehört, passend zu den Regeln. Platz im Feld players = Seite (0 Licht, 1 Dunkel)
function toRecord(r){
  const ps=[0,1].map(i=>{ const p=(r.players||[]).find((p,j)=>p&&(p.side??j)===i)||{}; return {name:(String(p.name||'').trim()||'?').slice(0,24),isBot:!!p.isBot,...(p.isBot?{level:[0,1,2].includes(p.level)?p.level:1}:{})}; });
  return {date:r.date,winnerSide:[0,1].includes(r.winnerSide)?r.winnerSide:-1,turns:Number(r.turns)||0,durationSec:Number(r.durationSec)||0,players:ps};
}
// Daten aus dem Netz nie ungeprüft weitergeben; neueste zuerst
function toResults(d){
  return Object.entries(d&&typeof d==='object'?d:{}).filter(([,g])=>g&&typeof g==='object'&&g.players&&g.players[0]&&g.players[1]).map(([id,g])=>({id,...toRecord({...g,date:String(g.date||''),players:[0,1].map(i=>({...g.players[i],isBot:g.players[i].isBot===true,side:i}))}),pub:g.pub===true}))
    .map(r=>({...r,players:r.players.map((p,side)=>({...p,side}))})).sort((a,b)=>b.date.localeCompare(a.date));
}

let running=null;
// Wartende Ergebnisse in die gemeinsame Liste hochladen. Wirft nie: {ok, sent, left, code}
function flush(){ return running||(running=(async()=>{
  let sent=0, code; if (!base) return {ok:false,sent,left:arr(K.wait).length,code:'off'};
  const list=settings().code, pubs=read(K.pub,{});
  for (const r of arr(K.wait)){
    const path=`lists/${list}/${r.id}`;
    try{
      try{ await request(path,{method:'PUT',body:{...toRecord(r),pub:/:1$/.test(pubs[r.id])}}); sent++; }
      catch(e){ if (e.code!=='denied'||!(await request(`lists/${list}`))?.[r.id]) throw e; }      // abgelehnt, weil es schon da ist?
      if (settings().code!==list) return {ok:false,sent,left:arr(K.wait).length,code:'other'};      // Code inzwischen gewechselt: alles bleibt vorgemerkt
      write(K.wait,arr(K.wait).filter(x=>x.id!==r.id));
    }catch(e){ code=e.code||'other'; if (code==='offline') break; }                                 // ein abgelehntes Ergebnis hält andere nicht auf
  }
  return {ok:!code,sent,left:arr(K.wait).length,code};
})().finally(()=>{ running=null; })); }
function add(r){ if (!r.id) r.id=makeId(); if (arr(K.list).some(x=>x.id===r.id)) return r; write(K.list,arr(K.list).concat(r).slice(-MAX)); write(K.wait,arr(K.wait).concat(r).slice(-MAX)); return r; }

const shared=async()=>toResults(await request('lists/'+settings().code));
const everyone=async()=>toResults(await request('public',{query:`orderBy="date"&limitToLast=${PUBLIC_LIMIT}`}));
// Veröffentlichen oder zurückziehen. Wirft bei Fehlern. Zurückziehen geht nur mit dem Code, mit dem veröffentlicht wurde.
async function setPublished(r,on){
  await flush(); const list=settings().code, pubs=read(K.pub,{}), by=String(pubs[r.id]||list).slice(0,32), proof=`${by}:${on?1:0}`;
  await request('',{method:'PATCH',body:{[`public/${r.id}`]:on?toRecord(r):null,[`proof/${r.id}`]:proof,[`lists/${list}/${r.id}/pub`]:!!on}});
  write(K.pub,{...pubs,[r.id]:proof});
}
// Bestenliste: je Name (Computer je Stärke) Partien, Siege, Quote
function stats(list){ const m={}; for (const r of list) for (const p of Array.isArray(r.players)?r.players:[]){ if (!p||!p.name) continue; const k=(p.isBot?'bot:'+p.level:'p:'+String(p.name).trim().toLowerCase()), e=m[k]=m[k]||{name:String(p.name),isBot:!!p.isBot,level:p.level,games:0,wins:0,draws:0}; e.games++; if (r.winnerSide===p.side) e.wins++; else if (r.winnerSide===-1) e.draws++; }
  return Object.values(m).sort((a,b)=>b.wins-a.wins||b.wins/b.games-a.wins/a.games||a.name.localeCompare(b.name)); }
const api={settings,saveSettings,add,flush,shared,everyone,setPublished,stats,makeId,configure:u=>{ base=String(u||'').replace(/\/+$/,''); },enabled:()=>!!base,local:()=>arr(K.list),waiting:()=>arr(K.wait).length};
root.Results=api; if (typeof module!=='undefined') module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
