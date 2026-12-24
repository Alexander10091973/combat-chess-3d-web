/* Combat Chess 3D – Ergebnisse: lokal auf dem Gerät und, mit Token, als results/JJJJ-MM.json im GitHub-Repo (gleiches Verfahren wie Farbenfieber).
   Ohne Oberfläche, in Node testbar. Meldungen kommen als Schlüssel für lang/*.js (res.err.<code>). */
(function (root) {
'use strict';
const API='https://api.github.com', DEFAULT_REPO='Alexander10091973/combat-chess-3d-ergebnisse', MAX=500;
const K={set:'combat-chess-3d-konto', list:'combat-chess-3d-ergebnisse', wait:'combat-chess-3d-wartend'}, mem={};
const read=(k,d)=>{ try{ const s=root.localStorage.getItem(k); return s==null?d:JSON.parse(s)??d; }catch(e){ return k in mem?mem[k]:d; } };
const write=(k,v)=>{ mem[k]=v; try{ root.localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
const arr=k=>{ const a=read(k,[]); return Array.isArray(a)?a.filter(r=>r&&r.id):[]; };
const settings=()=>({name:'',name2:'',token:'',repo:DEFAULT_REPO,...read(K.set,{})});
const saveSettings=o=>{ const s={...settings(),...o}; for (const k in s) if (typeof s[k]==='string') s[k]=s[k].trim(); if (!s.repo) s.repo=DEFAULT_REPO; write(K.set,s); return s; };
const makeId=()=>{ const b=new Uint8Array(16); root.crypto.getRandomValues(b); return [...b].map(x=>x.toString(16).padStart(2,'0')).join(''); };
const enc=s=>{ let b=''; for (const x of new TextEncoder().encode(s)) b+=String.fromCharCode(x); return btoa(b); };
const dec=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
const fail=(code,status)=>Object.assign(new Error(code),{code,status});

const repoOf=s=>{ const r=String(s.repo||DEFAULT_REPO).trim().replace(/^https?:\/\/github\.com\//,'').replace(/\.git$/,'').replace(/\/+$/,''); if (!/^[\w.-]+\/[\w.-]+$/.test(r)) throw fail('repoInvalid',0); return r; };
async function gh(s,path,o={},raw){
  let r; try{ r=await root.fetch(`${API}/repos/${repoOf(s)}${path}`,{cache:'no-store',...o,headers:{Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:'Bearer '+s.token}}); }catch(e){ throw e.code?e:fail('offline',0); }
  return r;
}
async function bad(r){ let m=''; try{ m=(await r.json()).message||''; }catch(e){} return fail(r.status===401?'tokenInvalid':r.status===403?(/rate limit/i.test(m)?'rateLimit':'noPermission'):r.status===404?'repoNotFound':'other',r.status); }
const parse=t=>{ const a=JSON.parse(t||'[]'); if (!Array.isArray(a)) throw fail('fileBroken',0); return a; };
async function month(s,path){
  const r=await gh(s,'/contents/'+path); if (r.status===404) return {sha:null,list:[]}; if (!r.ok) throw await bad(r);
  const d=await r.json(); let t; if (d.content&&d.encoding!=='none') t=dec(d.content); else { const q=await gh(s,'/contents/'+path,{},true); if (!q.ok) throw await bad(q); t=await q.text(); }
  try{ return {sha:d.sha,list:parse(t)}; }catch(e){ throw fail('fileBroken',0); }       // nie eine unlesbare Datei überschreiben
}
async function put(s,mon,list){
  const path=`results/${mon}.json`;
  for (let n=0;;n++){
    const f=await month(s,path), known=new Set(f.list.map(r=>r&&r.id)), add=list.filter(r=>!known.has(r.id)); if (!add.length) return;
    const r=await gh(s,'/contents/'+path,{method:'PUT',body:JSON.stringify({message:add.length===1?`Ergebnis: ${add[0].winner||'Unentschieden'} (${add[0].date.slice(0,10)})`:`Ergebnisse: ${add.length} Partien nachgetragen`,content:enc(JSON.stringify(f.list.concat(add),null,1)+'\n'),...(f.sha?{sha:f.sha}:{})})});
    if (r.ok) return; if ((r.status===409||r.status===422)&&n<3) continue; throw await bad(r);
  }
}
let running=null;
// Wartende Ergebnisse hochladen. Wirft nie: {ok, sent, left, code}
function flush(){ return running||(running=(async()=>{
  const s=settings(); let sent=0, code; if (!s.token) return {ok:false,sent,left:arr(K.wait).length,code:'noToken'};
  const by={}; for (const r of arr(K.wait)) (by[r.date.slice(0,7)]=by[r.date.slice(0,7)]||[]).push(r);
  for (const m in by){ try{ await put(s,m,by[m]); const ids=new Set(by[m].map(r=>r.id)); write(K.wait,arr(K.wait).filter(r=>!ids.has(r.id))); sent+=by[m].length; }catch(e){ code=e.code||'other'; break; } }
  return {ok:!code,sent,left:arr(K.wait).length,code};
})().finally(()=>{ running=null; })); }
function add(r){ if (!r.id) r.id=makeId(); if (arr(K.list).some(x=>x.id===r.id)) return r; write(K.list,arr(K.list).concat(r).slice(-MAX)); write(K.wait,arr(K.wait).concat(r).slice(-MAX)); return r; }
const queueAll=()=>write(K.wait,arr(K.list));     // nach neuem Token oder Repo alles nachreichen; Doppelte erkennt put() an der id
async function remote(){
  const s=settings(); if (!s.token) throw fail('noToken',0);
  const r=await gh(s,'/contents/results'); if (r.status===404){ const q=await gh(s,''); if (q.ok) return []; throw await bad(q); } if (!r.ok) throw await bad(r);
  const files=(await r.json()).filter(f=>f.type==='file'&&/^\d{4}-\d\d\.json$/.test(f.name)), seen={};
  for (const l of await Promise.all(files.map(async f=>{ const q=await gh(s,'/contents/results/'+f.name,{},true); if (!q.ok) throw await bad(q); try{ return parse(await q.text()); }catch(e){ return []; } }))) for (const x of l) if (x&&x.id) seen[x.id]=x;
  return Object.values(seen);
}
async function test(o){ const s={...settings(),...o}; s.token=String(s.token||'').trim(); if (!s.token) return {ok:false,code:'noToken'}; try{ const r=await gh(s,''); if (!r.ok) throw await bad(r); const d=await r.json(); return d.permissions&&d.permissions.push===false?{ok:false,code:'noPermission'}:{ok:true,repo:d.full_name}; }catch(e){ return {ok:false,code:e.code||'other'}; } }
// Bestenliste: je Name (Computer je Stärke) Partien, Siege, Quote
function stats(list){ const m={}; for (const r of list) for (const p of Array.isArray(r.players)?r.players:[]){ if (!p||!p.name) continue; const k=(p.isBot?'bot:'+p.level:'p:'+String(p.name).trim().toLowerCase()), e=m[k]=m[k]||{name:String(p.name),isBot:!!p.isBot,level:p.level,games:0,wins:0,draws:0}; e.games++; if (r.winnerSide===p.side) e.wins++; else if (r.winnerSide===-1) e.draws++; }
  return Object.values(m).sort((a,b)=>b.wins-a.wins||b.wins/b.games-a.wins/a.games||a.name.localeCompare(b.name)); }
const api={DEFAULT_REPO,settings,saveSettings,add,flush,queueAll,remote,test,stats,makeId,local:()=>arr(K.list),waiting:()=>arr(K.wait).length};
root.Results=api; if (typeof module!=='undefined') module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
