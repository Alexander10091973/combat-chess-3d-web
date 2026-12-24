/* Combat Chess 3D – App installieren: welcher Weg passt zu diesem Gerät? */
(function (root) {
'use strict';
const APK='downloads/combat-chess-3d.apk'; let ev=null, changed=()=>{};
// 'app' = Android-App, 'preview' = Vorschau in Claude (Downloads und Online-Listen gesperrt), 'web' = eigene Adresse
function where(host,claude){ return host==='combatchess.local'?'app':claude||/(^|\.)(claude\.(ai|com)|claudeusercontent\.com|claudemcpcontent\.com)$/.test(host)?'preview':'web'; }
function kind({ua='',touch=0,standalone=false,place='web'}){ if (place!=='web'||standalone) return null; if (/iPhone|iPad|iPod/.test(ua)||/Macintosh/.test(ua)&&touch>1) return 'ios'; if (/Android/.test(ua)||/Linux/.test(ua)&&touch>0) return 'android'; return 'desktop'; }
const api={APK,where,kind,place:'web',
  now:()=>kind({ua:navigator.userAgent,touch:navigator.maxTouchPoints||0,standalone:matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,place:api.place}),
  direct:()=>!!ev, show:()=>!!api.now(),
  async prompt(){ const e=ev; ev=null; if (!e) return false; try{ await e.prompt(); return (await e.userChoice).outcome==='accepted'; }catch(x){ return false; } },
  watch(f){ changed=f; }};
if (typeof document!=='undefined'){
  api.place=where(location.hostname,!!root.claude||root.origin==='null');
  addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); ev=e; changed(); }); addEventListener('appinstalled',()=>{ ev=null; changed(); });
  if (api.place==='web'&&'serviceWorker' in navigator) addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
}
root.Install=api; if (typeof module!=='undefined') module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
