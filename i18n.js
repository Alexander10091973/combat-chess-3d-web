/* Combat Chess 3D – Sprachen. Jede Datei in lang/ meldet sich mit Lang.add('xx', {...}) an.
   Neue Sprache: lang/de.js kopieren, übersetzen, in index.html einbinden. Prüfen mit: npm test */
(function (root) {
'use strict';
const KEY='combat-chess-3d-lang', all={}, get=(o,p)=>p.split('.').reduce((q,k)=>q==null?q:q[k],o);
const L={
  all, cur:'de',
  add(code,texts){ all[code]=texts; },
  // Text holen und {platzhalter} füllen. Fehlt er, springt Englisch, dann Deutsch ein.
  t(path,vars){ let s=get(all[L.cur],path); if (s==null) s=get(all.en,path); if (s==null) s=get(all.de,path); if (s==null) return path; return typeof s==='string'&&vars?s.replace(/\{(\w+)\}/g,(m,k)=>k in vars?vars[k]:m):s; },
  num:n=>(Math.round(n*10)/10).toLocaleString(L.cur),
  set(code,keep){ if (!all[code]) return; L.cur=code; if (typeof document!=='undefined'){ document.documentElement.lang=code; for (const e of document.querySelectorAll('[data-t]')) e.textContent=L.t(e.dataset.t); for (const e of document.querySelectorAll('[data-aria]')) e.setAttribute('aria-label',L.t(e.dataset.aria)); } if (keep) try{ localStorage.setItem(KEY,code); }catch(e){} },
  // gespeicherte Wahl, sonst Gerätesprache, sonst Englisch
  init(){ let c=null; try{ c=localStorage.getItem(KEY); }catch(e){} if (!all[c]) c=(navigator.languages||[navigator.language||'en']).map(x=>x.toLowerCase().split('-')[0]).find(x=>all[x])||'en'; L.set(c); }
};
root.Lang=L; if (typeof module!=='undefined') module.exports=L;
})(typeof window!=='undefined'?window:globalThis);
