/* Combat Chess 3D – Service Worker: Netz zuerst (Updates kommen sofort an), Zwischenspeicher für offline. */
importScripts('version.js');
const CACHE='cc3d-'+self.VERSION, FILES=['./','index.html','style.css','manifest.json','lib/three.js','version.js','i18n.js','lang/de.js','lang/en.js','lang/it.js','rules.js','arena.js','figures.js','results.js','install.js','game.js',
  'fonts/alegreya-sans-latin-500-normal.woff2','fonts/alegreya-sans-latin-700-normal.woff2','fonts/grenze-gotisch-latin-700-normal.woff2','icons/icon-192.png','icons/icon-512.png','icons/icon-180.png'];
addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('cc3d-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{ const u=new URL(e.request.url); if (e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('.apk')) return;
  e.respondWith(caches.open(CACHE).then(async c=>{ try{ const r=await fetch(e.request,{cache:'no-cache'}); if (r.ok) c.put(e.request,r.clone()); return r; }catch(x){ return await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'&&await c.match('index.html'))||Response.error(); } })); });
