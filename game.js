/* Combat Chess 3D – Darstellung, Bedienung, Ablauf */
{
'use strict';
const V=THREE, R=Rules, A=Arena, T=R.T, $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches, coarse=matchMedia('(pointer:coarse)').matches;
const t_=Lang.t, U=(k,v)=>t_('ui.'+k,v), side=i=>U('side')[i], uname=t=>t_('units.'+t+'.n'), sp=k=>t_('spells.'+k), num=Lang.num; Lang.init();
const STC=['#f4ecff','#d9bdf0','#b98be0','#8650b0','#53307c','#1b1526'].map(c=>new V.Color(c));
const GOLD=new V.Color('#f2b52c'), CRIM=new V.Color('#ff3b52'), cl=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,k)=>a+(b-a)*k;
let cfg={mode:'ai', human:0, level:1, fights:'play', sound:true}, S=R.create(0);
let screen_='start', busy=false, sel=null, legal=[], spell=null, picked=[], cur={x:4,y:4}, showCur=false, touch=coarse, token=0;

/* ---------- Speichern ---------- */
const KEY='combat-chess-3d';
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify({S,cfg})); }catch(e){} };
const load=()=>{ try{ const d=JSON.parse(localStorage.getItem(KEY)); if (!d||!d.S||d.S.v!==1) return null; R.upgrade(d.S); return d; }catch(e){ return null; } };

/* ---------- Ton ---------- */
let ac=null, nb=null;
function audio(){ try{ ac=ac||new (window.AudioContext||window.webkitAudioContext)(); if (ac.state==='suspended') ac.resume(); }catch(e){} }
function tone(f,d,ty='sine',vol=.12,to=f,when=0){ if (!ac||!cfg.sound) return; const o=ac.createOscillator(), g=ac.createGain(), t=ac.currentTime+when; o.type=ty; o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+d); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.001,t+d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t+d); }
function noise(d,f,vol=.2){ if (!ac||!cfg.sound) return; if (!nb){ nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate); const a=nb.getChannelData(0); for (let i=0;i<a.length;i++) a[i]=Math.random()*2-1; } const s=ac.createBufferSource(), g=ac.createGain(), l=ac.createBiquadFilter(), t=ac.currentTime; s.buffer=nb; l.type='lowpass'; l.frequency.value=f; g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.001,t+d); s.connect(l).connect(g).connect(ac.destination); s.start(t); s.stop(t+d); }
const snd={pick:()=>tone(520,.07,'triangle'), step:()=>noise(.12,500,.25), magic:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.35,'sine',.09,f*1.01,i*.07)), fight:()=>{tone(110,.6,'sawtooth',.12,70);tone(165,.6,'sawtooth',.08,100);},
  win:()=>[392,494,587,784].forEach((f,i)=>tone(f,.5,'triangle',.13,f,i*.14)), lose:()=>[330,277,220].forEach((f,i)=>tone(f,.5,'triangle',.13,f,i*.18))};

/* ---------- Szene ---------- */
const cv=$('#c'); let gl;
try{ gl=new V.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'}); }catch(e){ $('#turnName').textContent=U('no3d'); $('#turnHint').textContent=U('no3dHint'); throw e; }
gl.shadowMap.enabled=true; gl.shadowMap.type=V.PCFShadowMap; gl.shadowMap.autoUpdate=false; gl.toneMapping=V.NeutralToneMapping;
const sc=new V.Scene(), BG=new V.Color('#2f353f'); sc.background=BG; sc.fog=new V.Fog(BG,62,100);
sc.environment=Figures.studio(gl); sc.environmentIntensity=.62;
const cam=new V.OrthographicCamera(-8,8,8,-8,1,140);
sc.add(new V.HemisphereLight('#dfe6ff','#4a4048',.55));
const sun=new V.DirectionalLight('#ffe9c8',1.9); sun.position.set(-9,17,7); sun.castShadow=true; sun.shadow.mapSize.set(coarse?1024:2048,coarse?1024:2048);
Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:1,far:42}); sun.shadow.bias=-.0008; sun.shadow.normalBias=.03; sc.add(sun);
const lam=(o={})=>new V.MeshLambertMaterial(o), flat=(o={})=>new V.MeshBasicMaterial(o);
const metal=Figures.metal, mat=metal(), matJail=metal({color:'#77738a'}), matShift=metal({color:'#cf9bff'}), matHurt=metal({emissive:'#ff3b2f',emissiveIntensity:.8}), matLand=lam({vertexColors:true});
const mesh=(g,m,p,s=true)=>{ const o=new V.Mesh(g,m); o.castShadow=s; o.receiveShadow=true; p.add(o); return o; };
const board=new V.Group(), arena=new V.Group(), env=new V.Group(); sc.add(board,arena,env); arena.visible=false;

{ // Landschaft: Basaltfelsen mit Laternen
  const gr=mesh(new V.CircleGeometry(95,48),lam({color:'#4a5462'}),env,false); gr.rotation.x=-Math.PI/2; gr.position.y=-1.9;
  const b=Figures.builder(), G=Figures.G; let r=7; const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
  const cols=['#59636f','#4b5460','#3f4752','#6e7885'];
  for (let i=0;i<120;i++){ const a=rnd()*6.283, d=9.5+Math.pow(rnd(),.8)*24, far=cl((d-13)/14,0,1), h=.35+rnd()*.7+far*(1+rnd()*3.4), w=.7+rnd()*1.3+far*2.4, x=Math.cos(a)*d*1.12, z=Math.sin(a)*d;
    const n=1+Math.floor(far*2.5); for (let k=0;k<n;k++) b.add(new V.CylinderGeometry(.36,.5,1,6+i%3),cols[(i+k)%4],x,-1.9+h*(k+.5)/n,z,w*(1-k*.22),h/n,w*(1-k*.22),0,rnd()*3,0); }
  for (let i=0;i<46;i++){ const a=rnd()*6.283, d=9+rnd()*16, x=Math.cos(a)*d*1.1, z=Math.sin(a)*d, h=.4+rnd()*.7; b.add(G.cyl(.9,7),'#8c6a2c',x,-1.9+h/2,z,.2,h,.2); b.add(G.ball(),'#ffc24a',x,-1.9+h,z,.24); if (i%2) b.add(G.cyl(.9,6),'#8c6a2c',x+.2,-1.9+h*.7,z,.13,h*.5,.13); }
  mesh(b.done(),matLand,env);
}
{ // Brettsockel
  const b=Figures.builder(), G=Figures.G;
  const BR=['#e9b23c',1,.25], DK=['#2a2140',.85,.32], ST=['#8288f5',1,.27];
  b.add(G.box(),['#120d1c',.6,.35],0,-.3,0,9.1,.5,9.1); for (const k of [-1,1]){ b.add(G.box(),BR,0,-.17,k*4.76,10,.36,.46); b.add(G.box(),BR,k*4.76,-.17,0,.46,.36,9.1); b.add(G.box(),DK,0,-.2,k*5.04,10.3,.2,.12); b.add(G.box(),DK,k*5.04,-.2,0,.12,.2,10.3); }
  b.add(G.box(),DK,0,-.65,0,9.7,.7,9.7); b.add(G.box(),BR,0,-1.03,0,10.1,.1,10.1); b.add(G.box(),DK,0,-1.35,0,10.6,.55,10.6); b.add(G.box(),['#4a4d63',.7,.45],0,-1.75,0,11.4,.3,11.4);
  for (const x of [-1,1]) for (const z of [-1,1]){ const c=x<0?BR:ST; b.lathe(c,[[.42,-1.1],[.42,-.95],[.3,-.85],[.27,-.3],[.4,-.12],[.42,.04],[.3,.1],[.12,.14]],[x*5.02,0,z*5.02],undefined,undefined,false,28); b.ball(x<0?['#ffcf3f',.3,.12]:['#d81f45',.5,.12],[x*5.02,.33,z*5.02],.24); }
  mesh(b.done(),mat,board);
}
function tileGeo(){ const a=.455,h=new V.Shape([[-a,-a],[a,-a],[a,a],[-a,a]].map(k=>new V.Vector2(...k))), g=new V.ExtrudeGeometry(h,{depth:.14,bevelEnabled:true,bevelSize:.035,bevelThickness:.03,bevelSegments:2}); g.rotateX(-Math.PI/2); g.translate(0,-.07,0); return g; }
const m4=new V.Matrix4(), tiles=new V.InstancedMesh(tileGeo(),new V.MeshStandardMaterial({metalness:.42,roughness:.3}),81); tiles.receiveShadow=true; board.add(tiles);
const cx=x=>x-4, cells=[]; for (let y=0;y<9;y++) for (let x=0;x<9;x++){ cells.push([x,y]); tiles.setMatrixAt(cells.length-1,m4.makeTranslation(cx(x),-.1,cx(y))); }
const FIX0=new V.Color('#fffaf0'), FIX5=new V.Color('#16121f'), shown=new V.Color(STC[3]); let stageShown=-1;
{ const lum=cells.filter(c=>R.cell(...c)<0), g=new V.RingGeometry(.53,.565,4,1,Math.PI/4), im=new V.InstancedMesh(g,new V.MeshStandardMaterial({color:'#e9b23c',metalness:1,roughness:.25}),lum.length); lum.forEach((c,i)=>im.setMatrixAt(i,new V.Matrix4().makeRotationX(-Math.PI/2).setPosition(cx(c[0]),.012,cx(c[1])))); board.add(im); }
function paintTiles(c){ cells.forEach((q,i)=>{ const k=R.cell(...q); tiles.setColorAt(i,k<0?c:k===0?FIX0:FIX5); }); tiles.instanceColor.needsUpdate=true; }
const power=R.POWER.map(p=>{ const g=new V.Group(); g.position.set(cx(p[0]),.02,cx(p[1])); const r=mesh(new V.TorusGeometry(.43,.035,6,28),flat({color:'#ff5a3c'}),g,false); r.rotation.x=Math.PI/2; const s=mesh(new V.RingGeometry(.12,.36,3),flat({color:'#ff5a3c',side:V.DoubleSide}),g,false); s.rotation.x=-Math.PI/2; board.add(g); return {g,s,r}; });
const marks=new V.InstancedMesh(new V.RingGeometry(.2,.37,24),flat({transparent:true,opacity:.95}),81); marks.count=0; marks.frustumCulled=false; board.add(marks);
const ringMesh=(c,a,b)=>{ const o=new V.Mesh(new V.RingGeometry(a,b,4,1,Math.PI/4),flat({color:c})); o.rotation.x=-Math.PI/2; o.position.y=.03; o.visible=false; board.add(o); return o; };
const cursor=ringMesh('#ffffff',.6,.68), selR=ringMesh('#f2b52c',.55,.69);

/* ---------- Figuren auf dem Brett ---------- */
const figs=new Map(), barG=new V.PlaneGeometry(1,1), matB0=flat({color:'#23101f'}), matB=[flat({color:'#f2b52c'}),flat({color:'#8288f5'})];
const cageG=(()=>{ const b=Figures.builder(); for (let i=0;i<8;i++) b.add(Figures.G.cyl(1,5),'#c8d3d6',Math.cos(i*.785)*.43,.6,Math.sin(i*.785)*.43,.05,1.2,.05); b.add(Figures.G.ring(.05),'#c8d3d6',0,1.2,0,.88,.88,.88,Math.PI/2); return b.done(); })();
function sync(){
  for (const u of S.units){
    let f=figs.get(u.id);
    if (u.dead){ if (f) f.g.visible=false; continue; }
    if (!f){ const g=new V.Group(), b=mesh(Figures.geo(u.t,u.side),mat,g); b.rotation.y=u.side?-Math.PI/2:Math.PI/2; board.add(g); const bar=new V.Group(), p=new V.Mesh(barG,matB0), q=new V.Mesh(barG,matB[u.side]); p.scale.set(.7,.12,1); q.position.z=.02; bar.add(p,q); g.add(bar); f={g,b,bar,q,cage:null}; figs.set(u.id,f); }
    f.g.visible=true; f.g.position.set(cx(u.x),0,cx(u.y)); f.g.scale.setScalar(1.02); f.b.material=u.jail?matJail:mat;
    if (u.jail&&!f.cage) f.cage=mesh(cageG,mat,f.g); if (f.cage) f.cage.visible=u.jail;
    const k=u.hp/T[u.t].hp; f.bar.visible=k<.999; f.bar.position.y=1.55; f.q.scale.set(.66*k,.08,1); f.q.position.x=-.33*(1-k);
  }
}
function wipe(){ for (const f of figs.values()) board.remove(f.g); figs.clear(); }

/* ---------- Kamera ---------- */
const view={yaw:-Math.PI/4,pitch:.62,zoom:1,px:0,pz:0}, now={yaw:-Math.PI/4,pitch:.62,scale:40,ox:0,oy:0,px:0,pz:0};
let W=1,H=1; const portrait=()=>H>W;
function homeView(){
  const h=cfg.mode==='ai'?cfg.human:0, inA=screen_==='arena', p=portrait();
  view.yaw=(p?(inA?-1.5:-1.47):(inA?-.34:-Math.PI/4))+(h?Math.PI:0); view.pitch=p?(inA?.98:1.0):(inA?.8:.68); view.zoom=1; view.px=view.pz=0;
}
function insets(){
  if (screen_==='arena') return touch? (portrait()?[84,8,cfg.mode==='duo'?230:178,8,cfg.mode==='duo'?230:84]:[70,150,14,150]) : [84,16,24,16];
  if (screen_==='start') return W>760?[30,20,30,Math.min(W*.5,560)]:[14,10,Math.min(H*.6,$('#box').offsetHeight+16),10];
  if (H<=480&&W>H) return [12,60,10,60];
  const i=$('#info'); return [84,W>760?30:8,W>760?78:(i.hidden?78:80+i.offsetHeight),W>760?30:8];
}
function camera(dt,snap){
  const e=portrait()?5.05:5.7, hx=screen_==='arena'?A.HW+.4:e, hz=screen_==='arena'?A.HH+.4:e; let [t,r,b,l,tt]=insets(); if (tt) t=tt;
  let d=((view.yaw-now.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI; const k=snap||calm?1:1-Math.exp(-dt*9);
  now.yaw+=d*k; now.pitch=lerp(now.pitch,view.pitch,k); now.px=lerp(now.px,view.px,k); now.pz=lerp(now.pz,view.pz,k);
  const s=Math.abs(Math.sin(now.yaw)), c=Math.abs(Math.cos(now.yaw)), wW=2*(c*hx+s*hz), wH=2*(s*hx+c*hz)*Math.sin(now.pitch)+1.6*Math.cos(now.pitch);
  now.scale=lerp(now.scale,Math.min((W-l-r)/wW,(H-t-b)/wH)*view.zoom,k); now.ox=lerp(now.ox,(l-r)/2,k); now.oy=lerp(now.oy,(t-b)/2,k);
  const u=1/now.scale; cam.left=(-W/2-now.ox)*u; cam.right=(W/2-now.ox)*u; cam.top=(H/2+now.oy)*u; cam.bottom=(-H/2+now.oy)*u; cam.updateProjectionMatrix();
  const cp=Math.cos(now.pitch), D=52; cam.position.set(now.px+Math.sin(now.yaw)*cp*D,Math.sin(now.pitch)*D+.35,now.pz+Math.cos(now.yaw)*cp*D); cam.lookAt(now.px,.35,now.pz); cam.updateMatrixWorld();
}
const world=(sx,sy)=>[sx*Math.cos(now.yaw)-sy*Math.sin(now.yaw), -sx*Math.sin(now.yaw)-sy*Math.cos(now.yaw)];   // Bildschirmrichtung (rechts, oben) → Boden
const turnView=d=>{ view.yaw=Math.round((view.yaw+d*Math.PI/4)/(Math.PI/36))*(Math.PI/36); };
function resize(){ const p=portrait(); W=innerWidth; H=innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio||1,2)); gl.setSize(W,H,false); if (p!==portrait()||!resize.on){ homeView(); resize.on=1; } camera(0,true); }
addEventListener('resize',resize);

/* ---------- Animation ---------- */
const tws=[]; const tween=(d,fn)=>new Promise(ok=>{ tws.push({t:0,d:calm?d*.4:d,fn,ok}); }), wait=d=>tween(d,()=>{});
const parts=[], PM=170, pm=new V.InstancedMesh(new V.IcosahedronGeometry(.11,0),flat(),PM); pm.frustumCulled=false; pm.count=0; sc.add(pm); pm.setColorAt(0,GOLD);
function burst(x,y,z,c,n,sp=3){ const col=new V.Color(c); for (let i=0;i<(calm?n/3:n)&&parts.length<PM;i++){ const a=Math.random()*6.28, v=sp*(.3+Math.random()); parts.push({x,y,z,vx:Math.cos(a)*v,vy:1+Math.random()*sp,vz:Math.sin(a)*v,l:.4+Math.random()*.5,c:col}); } }
const ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
async function glide(f,tx,ty,mv){
  const x0=f.g.position.x, z0=f.g.position.z, x1=cx(tx), z1=cx(ty), d=Math.hypot(x1-x0,z1-z0); f.g.visible=true;
  if (mv==='tele'){ burst(x0,.6,z0,'#8a4aa8',16); snd.magic(); await tween(.22,k=>f.g.scale.set(1.02*(1-k)+.01,1.02*(1+k),1.02*(1-k)+.01)); f.g.position.set(x1,0,z1); burst(x1,.6,z1,'#8a4aa8',16); await tween(.22,k=>f.g.scale.set(1.02*k+.01,1.02*(2-k),1.02*k+.01)); }
  else await tween(.25+d*.13,k=>{ const e=ease(k); f.g.position.set(lerp(x0,x1,e),mv==='fly'?Math.sin(k*Math.PI)*1.5:Math.abs(Math.sin(k*Math.PI*Math.max(1,Math.round(d))))*.22,lerp(z0,z1,e)); });
  if (mv!=='tele') snd.step();
}

/* ---------- Spielablauf ---------- */
const human=side=>cfg.mode==='duo'||cfg.human===side, myTurn=()=>screen_==='play'&&!busy&&!S.over&&human(S.turn);
function say(t,ms=2400){ const e=$('#toast'); e.textContent=t; e.classList.add('on'); clearTimeout(say.t); say.t=setTimeout(()=>e.classList.remove('on'),ms); }
const pos=(x,y)=>'ABCDEFGHI'[x]+(y+1);
let shadowN=3;
// Helligkeitszyklus: Sonne, sechs Stufen, Mond. Das Ziel des Wechsels leuchtet.
const SUN='<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>', MOON='<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
const sky=()=>(S.dir>0?SUN:SUN.replace('"sun"','"sun to"'))+STC.map((c,i)=>`<i class="${i===S.stage?'on':''}" style="background:#${c.getHexString()}"></i>`).join('')+(S.dir>0?MOON.replace('"moon"','"moon to"'):MOON), trend=()=>U(S.dir>0?'darker':'lighter');
function hud(){
  shadowN=3;
  const play=screen_==='play'; $('#top').hidden=$('#act').hidden=!play; $('#fight').hidden=screen_!=='arena'; if (!play) $('#info').hidden=true;
  $('#turnName').textContent=U('turn',{side:side(S.turn)}); $('#turnName').style.color=S.turn?'#a9aeff':'#f2b52c';
  $('#turnHint').textContent=!human(S.turn)?U('thinking'):spell?sp(spell).n+': '+sp(spell).ask[picked.length]:sel?U('chooseTarget'):U('chooseUnit');
  $('#dots').innerHTML=sky(); $('#cycText').textContent=trend(); $('#cycle').setAttribute('aria-label',`${U('cycle')}: ${U('stage')[S.stage]}. ${trend()}. ${U('explain')}`); if ($('#light')) $('#light').innerHTML=lightText();
  $('#bCancel').hidden=!(sel||spell); $('#bSpell').hidden=!$('#bCancel').hidden; const m=R.mage(S,S.turn); $('#bSpell').disabled=!myTurn()||!m||m.jail||!S.spells[S.turn].length;
  mark();
}
function mark(){
  const L=screen_==='play'?legal.filter(l=>l.x!==undefined):[]; marks.count=L.length;
  L.forEach((l,i)=>{ marks.setMatrixAt(i,new V.Matrix4().makeRotationX(-Math.PI/2).setPosition(cx(l.x),.04,cx(l.y))); marks.setColorAt(i,l.hit||(R.at(S,l.x,l.y)&&spell)?CRIM:GOLD); });
  marks.instanceMatrix.needsUpdate=true; if (marks.instanceColor) marks.instanceColor.needsUpdate=true;
  selR.visible=!!sel&&screen_==='play'; if (sel) selR.position.set(cx(sel.x),.03,cx(sel.y)); cursor.visible=showCur&&screen_==='play'; cursor.position.set(cx(cur.x),.05,cx(cur.y));
}
const dmg=t=>t.kind==='copy'?'':U(t.kind==='area'?'damageUpTo':'damage',{n:t.dmg});
function info(u){
  const e=$('#info'); if (!u||screen_!=='play'){ e.hidden=true; return; }
  const t=T[u.t], b=R.bonus(u.side,R.stageAt(S,u.x,u.y));
  e.innerHTML=`<h3>${uname(u.t)}</h3><div class="bar ${u.side?'d':''}"><i style="width:${u.hp/t.hp*100}%"></i></div><p>${U('lifeOf',{n:num(u.hp),max:num(t.hp)})}, ${U('bonus',{n:b})}<br>${cap([t_('units.'+u.t+'.w'),dmg(t)].filter(Boolean).join(', '))}<br>${[U('fields',{move:U('move.'+t.mv),n:t.r}),pos(u.x,u.y),u.jail&&U('jailed'),R.isPower(u.x,u.y)&&U('powerPoint')].filter(Boolean).join(' · ')}</p>`; e.hidden=false;
}
const cap=x=>x.charAt(0).toLocaleUpperCase(Lang.cur)+x.slice(1);
function clear(){ sel=null; spell=null; picked=[]; legal=[]; }
function pickUnit(u){ clear(); const t=R.targets(S,u); info(u); if (!t.length){ say(u.jail?U('isJailed',{unit:uname(u.t)}):U('cantMove',{unit:uname(u.t)})); hud(); return; } sel=u; legal=t; snd.pick(); hud(); }
function onCell(x,y){
  if (screen_!=='play') return; const u=R.at(S,x,y);
  if (!myTurn()){ info(u); return; }
  const l=legal.find(q=>q.x===x&&q.y===y);
  if (spell){ if (l) nextPick(l); else say(sp(spell).ask[picked.length]); return; }
  if (sel&&l){ act({t:'move',id:sel.id,x,y}); return; }
  if (u&&u.side===S.turn&&u!==sel) pickUnit(u); else { clear(); info(u); hud(); }
}
function startSpell(s){ clear(); info(null); if (s==='shift'){ act({t:'spell',s,p:[]}); return; } spell=s; legal=R.spellTargets(S,s,[]); if (s==='revive') reviveList(); hud(); }
function nextPick(l){ picked.push({id:l.id,x:l.x,y:l.y}); snd.pick(); if (picked.length>=R.SPELLS[spell]){ act({t:'spell',s:spell,p:picked}); return; } legal=R.spellTargets(S,spell,picked); hud(); }

async function act(a){
  const my=token; busy=true; const who=S.turn; clear(); info(null); hud();
  const before={}; S.units.forEach(u=>before[u.id]=[u.x,u.y]);
  if (a.t==='spell'){ say(U('casts',{side:side(who),spell:sp(a.s).n})); snd.magic(); const m=R.mage(S,who); burst(cx(m.x),1.2,cx(m.y),who?'#8288f5':'#f2b52c',26); await wait(.45); if (my!==token) return; }
  R.apply(S,a); save();
  if (S.fight){
    if (S.fight.att!==undefined){ const u=R.unit(S,S.fight.att), f=figs.get(u.id), dx=S.fight.x-u.x, dy=S.fight.y-u.y, d=Math.hypot(dx,dy); await glide(f,S.fight.x-dx/d*.55,S.fight.y-dy/d*.55,a.t==='spell'?'tele':T[u.t].mv); }
    if (my!==token) return; await fight(my); if (my!==token) return;
  } else {
    const mv=S.units.filter(u=>!u.dead&&figs.get(u.id)&&(before[u.id][0]!==u.x||before[u.id][1]!==u.y)&&figs.get(u.id).g.visible);
    await Promise.all(mv.map(u=>glide(figs.get(u.id),u.x,u.y,a.t==='spell'?'tele':T[u.t].mv))); if (my!==token) return;
    if (a.t==='spell'&&a.p[0]&&a.s!=='teleport'&&a.s!=='exchange'){ const u=R.unit(S,a.p[0].id); burst(cx(u.x),.8,cx(u.y),a.s==='imprison'?'#c8d3d6':'#ffe08a',30); }
  }
  sync(); save(); busy=false; next();
}
function next(){
  hud(); if (S.over){ over(); return; }
  if (!R.anyMove(S)){ say(U('skips',{side:side(S.turn)})); act({t:'pass'}); return; }
  if (!human(S.turn)){ busy=true; const my=token; setTimeout(()=>{ if (my!==token) return; const go=()=>{ if (my!==token) return; if (screen_==='play'&&$('#sheet').hidden) act(R.choose(S,cfg.level)); else setTimeout(go,250); }; go(); },calm?200:550); }
}
const RS=(k,v)=>t_('res.'+k,v), esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const online=()=>Install.place!=='preview'&&Results.enabled(), pubB=r=>`<button data-pub="${esc(r.id)}" aria-pressed="${!!r.pub}">${RS(r.pub?'withdraw':'publish')}</button>`;
function record(){                       // Partie einmalig festhalten; true = neu
  if (S.saved) return false; const o=S.over, c=Results.settings(), ai=cfg.mode==='ai';
  const who=i=>ai?(i===cfg.human?{name:c.name||RS('you')}:{name:'Computer',isBot:true,level:cfg.level}):{name:i?c.name2||RS('other'):c.name||RS('you')}, players=[0,1].map(i=>({...who(i),side:i,left:R.living(S,i).length}));
  Results.add({id:S.id=S.id||Results.makeId(),date:new Date().toISOString(),mode:cfg.mode,fights:cfg.fights,players,winnerSide:o.w,winner:o.w<0?null:players[o.w].name,why:o.why,turns:S.ply+1,durationSec:Math.round(S.sec||0),version:VERSION}); S.saved=true; save(); return true;
}
function over(){
  const o=S.over, fresh=record(), net=online();
  if (fresh) o.w<0||!human(o.w)?snd.lose():snd.win();
  sheet(`<h1>${o.w<0?U('draw'):U('victory',{side:side(o.w)})}</h1><p>${U('gameEnd',{why:t_('why.'+o.why),n:S.ply+1})}</p><p class="note" id="note" role="status">${net&&Results.waiting()?RS('uploading'):net?RS('uploaded'):RS('savedLocal')}</p><div class="row"><button class="main" data-do="new">${U('newGame')}</button><button data-do="board">${RS('title')}</button><button data-do="close">${U('viewBoard')}</button></div>${net?`<div class="row">${pubB(S)}</div>`:''}`);
  back=over; if (net&&Results.waiting()) Results.flush().then(r=>{ const e=$('#note'); if (e) e.textContent=r.ok?RS('uploaded'):RS('queued',{why:RS('err.'+r.code)}); });
}

/* ---------- Arena ---------- */
let ar=null, paused=false, count=0, acc=0, arDone=null; const AF=[]; let shotM=new Map(), wallM=[];
const floor=mesh(new V.BoxGeometry(A.HW*2,.3,A.HH*2),new V.MeshStandardMaterial({metalness:.3,roughness:.42}),arena,false); floor.position.y=-.15;
{ const b=Figures.builder(), G=Figures.G, x=A.HW+.35, z=A.HH+.35; for (const k of [-1,1]){ b.add(G.box(),['#2a2140',.85,.32],0,-.05,k*z,x*2+.7,.7,.7); b.add(G.box(),k<0?['#e9b23c',1,.25]:['#8288f5',1,.27],k*x,-.05,0,.7,.7,z*2+.7); }
  for (const i of [-1,1]) for (const k of [-1,1]){ b.lathe(i<0?['#e9b23c',1,.25]:['#8288f5',1,.27],[[.55,-.4],[.55,.35],[.36,.5],[.32,.95],[.48,1.08],[.4,1.16],[.1,1.2]],[i*x,0,k*z],undefined,undefined,false,28); b.ball(i<0?['#ffcf3f',.3,.12]:['#d81f45',.5,.12],[i*x,1.42,k*z],.3); } b.add(G.box(),['#2a2140',.85,.32],0,-.9,0,x*2+1.4,1.1,z*2+1.4); b.add(G.box(),['#4a4d63',.7,.45],0,-1.65,0,x*2+2.6,.5,z*2+2.6); mesh(b.done(),mat,arena); }
const wallG=new V.CylinderGeometry(.42,.6,1,20), blast=new V.IcosahedronGeometry(1,2), ringG=new V.RingGeometry(.5,.62,28), arrowG=new V.CircleGeometry(.22,3);
const q=(g,c,x,y,z)=>({g,m:flat({color:c}),s:[x,y,z]}), ball=new V.IcosahedronGeometry(.5,1), rock=new V.IcosahedronGeometry(.5,0), cone=new V.ConeGeometry(.5,1,6).rotateX(Math.PI/2);
const SM={wizard:q(ball,'#ff8a2a',.5,.5,.6),sorceress:q(rock,'#c66bff',.35,.35,1.1),djinn:q(ball,'#a8ecff',.6,.8,.6),dragon:q(cone,'#ff5a1f',.65,.65,-1.2),unicorn:q(cone,'#fff2a8',.25,.25,1.3),basilisk:q(cone,'#e6ff4a',.22,.22,1.3),valkyrie:q(cone,'#fff',.2,.2,1.6),archer:q(cone,'#fff',.14,.14,1),manticore:q(cone,'#f3dfa8',.18,.18,.8),
  water:q(ball,'#5fd0ff',.7,.6,.6),air:q(ball,'#fff',.6,.8,.4),fire:q(ball,'#ffb02a',.6,.6,.8)}; SM.golem=SM.troll=SM.earth={g:rock,m:new V.MeshStandardMaterial({color:'#a77c46',metalness:.8,roughness:.45}),s:[.8,.8,.8]};
function fight(my){
  const F=R.fighters(S), f=S.fight, name=u=>uname(u.t);
  if (cfg.fights==='auto'){ snd.fight(); const a=A.auto(F,[2,2]), r=A.result(a); return new Promise(ok=>{ say(outcome(F,r),2800); burst(cx(f.x),.7,cx(f.y),'#ffb02a',40,4); wait(.8).then(()=>{ if (my===token) R.resolve(S,...r); ok(); }); }); }
  ar=A.create(F); screen_='arena'; board.visible=false; arena.visible=true; $('#toast').classList.remove('on');
  floor.material.color.copy(STC[F.stage]);
  AF.forEach(o=>arena.remove(o.g)); AF.length=0; wallM.forEach(o=>arena.remove(o)); wallM=[]; shotM.forEach(o=>arena.remove(o)); shotM.clear();
  ar.f.forEach((p,i)=>{ const g=new V.Group(), el=T[p.t].el, b=mesh(Figures.geo(p.form,el?2:p.side),p.t==='shifter'?matShift:mat,g); g.scale.setScalar(1.6); const r=mesh(ringG,flat({color:i?'#8f95ff':'#ffb400'}),g,false); r.rotation.x=-Math.PI/2; r.position.y=.03; const h=new V.Group(), w=mesh(arrowG,r.material,h,false); w.rotation.x=-Math.PI/2; w.rotation.z=-Math.PI/2; w.position.set(0,.03,.76); g.add(h);
    const bl=mesh(blast,flat({color:p.form==='phoenix'?'#ff8a1f':'#cfeee4',transparent:true,opacity:.4}),g,false); bl.visible=false; bl.receiveShadow=false; arena.add(g); AF.push({g,b,h,bl,base:b.material}); });
  ar.walls.forEach(w=>{ const o=mesh(wallG,new V.MeshStandardMaterial({transparent:true,metalness:.35,roughness:.22}),arena); o.position.set(w.x,0,w.z); o.rotation.y=w.ph; wallM.push(o); });
  $$('.life').forEach((e,i)=>{ const p=ar.f[i]; e.children[0].textContent=name(p); });
  const duo=cfg.mode==='duo', me=cfg.human; $('#fight').classList.toggle('duo',duo); $$('.pad').forEach((e,i)=>{ e.classList.toggle('on',touch&&(duo||i===me)); e.classList.toggle('solo',!duo); });
  Object.assign(inp[0],{x:0,y:0,f:false}); Object.assign(inp[1],{x:0,y:0,f:false}); mouse.down=false;
  hud(); homeView(); camera(0,true); count=calm?1.2:2; acc=0; snd.fight(); $('#big').textContent=U('versus',{a:name(F.att),b:name(F.def)});
  return new Promise(ok=>{ arDone=()=>{ arDone=null; const r=A.result(ar); if (my===token) R.resolve(S,...r); ar=null; screen_='play'; board.visible=true; arena.visible=false; parts.length=0; homeView(); hud(); camera(0,true); if (my===token) say(outcome(F,r),2800); ok(); }; });
}
function outcome(F,r){ const v={a:uname(F.att.t),b:uname(F.def.t)}; return U(r[0]<=0&&r[1]<=0?'bothDead':r[1]<=0?'beats':'repels',v); }
const inp=[{x:0,y:0,f:false},{x:0,y:0,f:false}], mouse={x:0,y:0,down:false}, keys={}, tap=[0,0];
const ray=new V.Raycaster(), pl=new V.Plane(new V.Vector3(0,1,0),0), v2=new V.Vector2(), hitP=new V.Vector3();
const ground=(x,y,h=0)=>{ v2.set(x/W*2-1,1-y/H*2); ray.setFromCamera(v2,cam); pl.constant=-h; return ray.ray.intersectPlane(pl,hitP); };
function control(i){
  const duo=cfg.mode==='duo', k=(...a)=>a.some(c=>keys[c])?1:0; let x=inp[i].x, y=inp[i].y;
  const wasd=!duo||i===0, arr=!duo||i===1;
  x+=(wasd?k('KeyD')-k('KeyA'):0)+(arr?k('ArrowRight')-k('ArrowLeft'):0); y+=(wasd?k('KeyW')-k('KeyS'):0)+(arr?k('ArrowUp')-k('ArrowDown'):0);
  let fire=inp[i].f||tap[i]>0||(wasd&&k('Space'))||(arr&&k('Enter','NumpadEnter')||(!duo&&k('Space')));
  const f=ar.f[i], o=ar.f[1-i], ex=o.x-f.x, ez=o.z-f.z, w=world(x,y); let ax=w[0], az=w[1];
  if (mouse.down&&!duo){ fire=true; const p=ground(mouse.x,mouse.y,.6); if (p){ ax=p.x-f.x; az=p.z-f.z; } return {mx:w[0],mz:w[1],fire,ax,az}; }
  const l=Math.hypot(ax,az), d=Math.hypot(ex,ez)||1; if (l<.2||(ax*ex+az*ez)/(l*d)>.9){ ax=ex; az=ez; }       // Zielhilfe: ca. 25°
  return {mx:w[0],mz:w[1],fire:!!fire,ax,az};
}
function arenaTick(dt){
  if (count>0){ count-=dt; if (count<=0){ $('#big').textContent=U('fight'); tone(660,.25,'square',.06); setTimeout(()=>{ if ($('#big').textContent===U('fight')) $('#big').textContent=''; },600); } }
  else { acc=Math.min(acc+dt,.1); while (acc>=1/60&&!ar.done){ acc-=1/60; const c=[0,1].map(i=>human(i)?control(i):A.think(ar,i,cfg.level,1/60)); for (const i of [0,1]) if (tap[i]>0) tap[i]-=1/60; A.step(ar,1/60,c); events(); } }
  drawArena(dt); if (ar.done&&arDone) arDone();
}
function events(){
  for (const e of ar.ev){
    if (e.k==='fire'){ const t=T[e.form]; if (t.kind==='melee'){ noise(.12,3500,.18); const f=AF[e.side]; f.lunge=.18; } else if (e.form==='phoenix') noise(1.1,900,.35); else if (e.form==='banshee') tone(900,1.3,'sawtooth',.06,350); else if (t.rock) noise(.25,400,.35); else tone(700*t.sp,.2,'triangle',.12,200); tap[e.side]=0; }
    else if (e.k==='hit'){ burst(e.x,.8,e.z,'#ffd84a',e.d>1?18:3); tone(150,.18,'square',.1,60); if (navigator.vibrate&&touch&&human(e.side)&&e.d>1) try{navigator.vibrate(35);}catch(x){} }
    else if (e.k==='stop'){ burst(e.x,1,e.z,'#cfeee4',14,3); tone(260,.2,'square',.09,90); }
    else if (e.k==='block'){ burst(e.x,.7,e.z,'#f9efd9',6,2); noise(.08,1500,.12); }
    else if (e.k==='ready'){ if (human(e.side)) tone(e.side?330:880,.09,'sine',.07); $$('.fire')[e.side].classList.add('ok'); }
    else if (e.k==='dead'){ burst(e.x,.7,e.z,e.side?'#8288f5':'#f2b52c',46,5); noise(.6,700,.4); tone(200,.7,'sawtooth',.12,40); $('#big').textContent=ar.f[1-e.side].hp>0?U('wins',{unit:uname(ar.f[1-e.side].t)}):U('bothFell'); }
    if (e.k==='fire') $$('.fire')[e.side].classList.remove('ok');
  }
  ar.ev.length=0;
}
const tc=new V.Color();
function drawArena(dt){
  const t=ar.t;
  ar.f.forEach((f,i)=>{ const o=AF[i]; o.g.visible=f.hp>0; let lx=0; if (o.lunge>0){ o.lunge-=dt; lx=Math.sin(Math.max(0,o.lunge)/.18*Math.PI)*.5; }
    const mv=Math.hypot(f.vx,f.vz)>.1, a=Math.atan2(f.fx,f.fz); o.g.position.set(f.x+f.fx*lx,mv?Math.abs(Math.sin(t*11))*.14:0,f.z+f.fz*lx); o.b.rotation.y=o.h.rotation.y=a; o.b.rotation.x=0; o.b.material=f.hurt>0?matHurt:o.base;
    o.bl.visible=f.act>0; if (f.act>0){ const T0=T[f.form], wind=T0.wind?Math.min(1,.25+.75*(T0.act-f.act)/T0.wind):1, r=T0.rad/1.6*wind, _=T0.wind&&o.bl.material.color.set(wind<1?'#ffd84a':'#cfeee4'), k=.86+.14*Math.sin(t*22); o.bl.scale.set(r*k,r*k*.6,r*k); o.bl.rotation.y=t*4; }
    const e=$$('.life')[i]; e.querySelector('u').style.width=Math.max(0,f.hp/f.max*100)+'%'; e.children[2].textContent=U('life',{n:num(Math.max(0,f.hp))}); });
  ar.walls.forEach((w,i)=>{ const o=wallM[i], h=w.st===2?1.9:w.st===1?.9:.06; o.scale.y=lerp(o.scale.y,h,Math.min(1,dt*10)); o.position.y=o.scale.y/2; const k=Math.floor(w.lum); o.material.color.copy(STC[k]).lerp(STC[Math.min(5,k+1)],w.lum-k); o.material.opacity=w.st===2?1:w.st===1?.6:.3; o.castShadow=w.st>0; });
  const live=new Set(ar.shots); for (const [s,o] of shotM) if (!live.has(s)){ arena.remove(o); shotM.delete(s); }
  for (const s of ar.shots){ let o=shotM.get(s); if (!o){ const m=SM[s.form]; o=mesh(m.g,m.m,arena); o.scale.set(...m.s); shotM.set(s,o); } o.position.set(s.x,.8,s.z); o.rotation.set(0,Math.atan2(s.dx,s.dz),0); if (SM[s.form].g===rock) o.rotateX(s.age*7); }
  if (ar.t>A.TIRED&&!ar.over&&!$('#big').textContent) $('#big').textContent=U('tired');
}

/* ---------- Zeichenschleife ---------- */
let last=0, clock=0;
function frame(dt,draw=true){
  clock+=dt; if (screen_!=='start'&&$('#sheet').hidden&&!S.over) S.sec=(S.sec||0)+dt; const stop=!$('#sheet').hidden&&screen_==='arena';
  if (!stop){ for (const w of [...tws]){ w.t+=dt; const k=Math.min(1,w.t/w.d); w.fn(k); if (k===1){ tws.splice(tws.indexOf(w),1); w.ok(); } } if (screen_==='arena'&&ar&&!paused) arenaTick(dt); }
  camera(dt);
  env.scale.set(screen_==='arena'?1.5:1,1,screen_==='arena'?1.5:1);
  if (screen_!=='arena'){ shown.lerp(STC[S.stage],calm?1:Math.min(1,dt*4)); paintTiles(shown); const p=.5+.5*Math.sin(clock*3); power.forEach(o=>{ if (!calm) o.s.rotation.z=clock*.8; o.r.scale.setScalar(.94+p*.08); });
    for (const f of figs.values()) if (f.bar.visible) f.bar.quaternion.copy(cam.quaternion); if (!calm&&sel){ const f=figs.get(sel.id); if (f&&!busy) f.g.position.y=.08+Math.sin(clock*5)*.05; } if (!sel&&!busy) for (const f of figs.values()) f.g.position.y=0; }
  for (let i=parts.length-1;i>=0;i--){ const p=parts[i]; p.l-=dt; p.vy-=9*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.z+=p.vz*dt; if (p.l<=0) parts.splice(i,1); }
  pm.count=parts.length; parts.forEach((p,i)=>{ const s=Math.min(1,p.l*2.5); m4.makeScale(s,s,s).setPosition(p.x,Math.max(.05,p.y),p.z); pm.setMatrixAt(i,m4); pm.setColorAt(i,p.c); }); pm.instanceMatrix.needsUpdate=true; pm.instanceColor.needsUpdate=true;
  gl.shadowMap.needsUpdate=busy||!!sel||screen_==='arena'||shadowN-->0;
  if (draw) gl.render(sc,cam); else sc.updateMatrixWorld();
}
let running=true; function loop(t){ if (!running) return; requestAnimationFrame(loop); const dt=Math.min(.05,(t-last)/1000||0); last=t; if (!document.hidden) frame(dt); }

/* ---------- Eingabe ---------- */
const P=new Map(); let moved=0, pinch=null;
function cellAt(x,y){
  const p=ground(x,y), g=p&&{x:Math.round(p.x+4),y:Math.round(p.z+4)}, ok=g&&g.x>=0&&g.y>=0&&g.x<9&&g.y<9;
  if (ok&&legal.some(l=>l.x===g.x&&l.y===g.y)) return g;
  const L=[...figs].filter(([,f])=>f.g.visible).map(([id,f])=>(f.b.userData.id=id,f.b)), h=ray.intersectObjects(L,false)[0];
  if (h){ const u=R.unit(S,h.object.userData.id); return {x:u.x,y:u.y}; } return ok?g:null;
}
cv.addEventListener('pointerdown',e=>{ audio(); try{cv.setPointerCapture(e.pointerId);}catch(x){} touch=e.pointerType!=='mouse'; P.set(e.pointerId,{x:e.clientX,y:e.clientY}); if (P.size===1) moved=0; pinch=null; showCur=false; mouse.x=e.clientX; mouse.y=e.clientY; if (screen_==='arena'&&e.pointerType==='mouse'&&e.button===0) mouse.down=true; });
cv.addEventListener('pointermove',e=>{
  mouse.x=e.clientX; mouse.y=e.clientY; const p=P.get(e.pointerId);
  if (!p){ if (e.pointerType==='mouse'&&screen_==='play'){ const c=cellAt(e.clientX,e.clientY); cv.style.cursor=c?'pointer':'grab'; const k=c?c.x+','+c.y:''; if (k!==cv.dataset.h){ cv.dataset.h=k; showCur=!!c; if (c) cur=c; if (!sel) info(c&&R.at(S,c.x,c.y)); mark(); } } return; }
  const dx=e.clientX-p.x, dy=e.clientY-p.y; moved+=Math.abs(dx)+Math.abs(dy);
  if (P.size===1){
    if (mouse.down){ p.x=e.clientX; p.y=e.clientY; return; }
    if (moved<9) return;
    if (e.buttons&2&&screen_==='play'&&e.pointerType==='mouse') pan(dx,dy); else { view.yaw-=dx*.0085; view.pitch=cl(view.pitch+dy*.005,.42,1.4); }
  }
  p.x=e.clientX; p.y=e.clientY;
  if (P.size===2){ moved=99; const [a,b]=[...P.values()], c={d:Math.hypot(a.x-b.x,a.y-b.y),r:Math.atan2(b.y-a.y,b.x-a.x),x:(a.x+b.x)/2,y:(a.y+b.y)/2}; if (pinch){ zoom(c.d/pinch.d); let r=c.r-pinch.r; if (r>Math.PI) r-=2*Math.PI; if (r<-Math.PI) r+=2*Math.PI; view.yaw+=r; if (screen_==='play') pan(c.x-pinch.x,c.y-pinch.y); } pinch=c; }
});
const zoom=k=>{ view.zoom=cl(view.zoom*k,.7,3); if (view.zoom<=1.02) view.px=view.pz=0; };
function pan(dx,dy){ if (view.zoom<=1.02) return; const w=world(-dx/now.scale,dy/now.scale/Math.sin(now.pitch)); view.px=cl(view.px+w[0],-4.5,4.5); view.pz=cl(view.pz+w[1],-4.5,4.5); }
const up=e=>{ const had=P.delete(e.pointerId); pinch=null; if (e.button===0) mouse.down=false; if (had&&e.type==='pointerup'&&moved<9&&P.size===0&&screen_==='play'&&e.button===0){ const c=cellAt(e.clientX,e.clientY); if (c) onCell(c.x,c.y); else { clear(); info(null); hud(); } } };
cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up); cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{ e.preventDefault(); zoom(Math.exp(-e.deltaY*.0012)); },{passive:false});
$$('.pad').forEach((pad,i)=>{
  const st=pad.querySelector('.stick'), em=st.firstElementChild, fi=pad.querySelector('.fire'); let id=null;
  const mv=e=>{ const r=st.getBoundingClientRect(), m=r.width/2; let x=(e.clientX-r.left-m)/(m*.72), y=(e.clientY-r.top-m)/(m*.72); const l=Math.hypot(x,y); if (l>1){x/=l;y/=l;} if (l<.14) x=y=0; inp[i].x=x; inp[i].y=-y; const s=pad.classList.contains('p1')&&cfg.mode==='duo'&&portrait()?-1:1; em.style.transform=`translate(${x*m*.55*s}px,${y*m*.55*s}px)`; };
  const end=e=>{ if (e.pointerId!==id) return; id=null; inp[i].x=inp[i].y=0; em.style.transform=''; };
  st.addEventListener('pointerdown',e=>{ audio(); id=e.pointerId; try{st.setPointerCapture(id);}catch(x){} mv(e); e.preventDefault(); }); st.addEventListener('pointermove',e=>{ if (e.pointerId===id) mv(e); }); st.addEventListener('pointerup',end); st.addEventListener('pointercancel',end);
  fi.addEventListener('pointerdown',e=>{ audio(); inp[i].f=true; tap[i]=.3; try{fi.setPointerCapture(e.pointerId);}catch(x){} e.preventDefault(); }); const fe=()=>{inp[i].f=false;}; fi.addEventListener('pointerup',fe); fi.addEventListener('pointercancel',fe); fi.addEventListener('contextmenu',e=>e.preventDefault());
});
addEventListener('keydown',e=>{
  if (e.ctrlKey||e.metaKey||e.altKey) return; audio(); const c=e.code;
  if (!$('#sheet').hidden){ if (c==='Escape'&&screen_!=='start') closeSheet(); return; }
  if (c==='KeyQ'){ turnView(-1); return; } if (c==='KeyE'){ turnView(1); return; }
  if (c==='Escape'||c==='KeyP'){ if (screen_==='play'&&(sel||spell)){ clear(); info(null); hud(); } else menu(); return; }
  if (/^(Arrow|Space|Enter|NumpadEnter|Key[WASD]$)/.test(c)&&(screen_==='arena'||document.activeElement===cv||document.activeElement===document.body||c.startsWith('Arrow')||c.startsWith('Key'))) e.preventDefault(); else if (c==='Enter'||c==='Space') return;
  if (screen_==='arena'){ keys[c]=true; if (touch){ touch=false; $$('.pad').forEach(p=>p.classList.remove('on')); } if (c==='Space'&&!e.repeat) tap[cfg.mode==='duo'?0:cfg.human]=.2; if (c==='Enter'&&!e.repeat) tap[cfg.mode==='duo'?1:cfg.human]=.2; return; }
  const d={ArrowUp:[0,1],KeyW:[0,1],ArrowDown:[0,-1],KeyS:[0,-1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]}[c];
  if (d){ const y0=now.yaw; now.yaw=view.yaw+.02; const w=world(...d); now.yaw=y0; if (showCur){ if (Math.abs(w[0])>Math.abs(w[1])) cur.x=cl(cur.x+Math.sign(w[0]),0,8); else cur.y=cl(cur.y+Math.sign(w[1]),0,8); } cur={...cur}; showCur=true; if (!sel) info(R.at(S,cur.x,cur.y)); mark(); }
  else if (c==='Enter'||c==='Space'||c==='NumpadEnter'){ if (showCur) onCell(cur.x,cur.y); }
  else if (c==='KeyZ'||c==='KeyY'){ if (!$('#bSpell').disabled) spells(); } else if (e.key==='+') zoom(1.15); else if (e.key==='-') zoom(1/1.15);
});
addEventListener('keyup',e=>{ keys[e.code]=false; }); addEventListener('blur',()=>{ for (const k in keys) keys[k]=false; });
document.addEventListener('visibilitychange',()=>{ if (document.hidden&&screen_==='arena'&&$('#sheet').hidden) menu(); });

/* ---------- Fenster ---------- */
let back=null;
function sheet(h,cls=''){ const s=$('#sheet'); s.className=cls; $('#box').innerHTML=h; s.hidden=false; s.scrollTop=0; if (screen_!=='start'){ const b=$('#box button'); if (b) b.focus({preventScroll:true}); } }
function closeSheet(){ $('#sheet').hidden=true; back=null; for (const k in keys) keys[k]=false; cv.focus({preventScroll:true}); if (spell==='revive'&&!picked.length){ clear(); hud(); } }
const seg=(k,l,o)=>`<div class="opt"><span>${l}</span><div class="seg">${o.map(([v,t])=>`<button data-set="${k}" data-v="${v}" aria-pressed="${String(cfg[k])===String(v)}">${t}</button>`).join('')}</div></div>`;
const B=(k,d,c='')=>`<button ${c?`class="${c}"`:''} data-do="${d}">${U(k)}</button>`;
const langs=()=>Object.keys(Lang.all).map(c=>`<option value="${c}" lang="${c}" ${c===Lang.cur?'selected':''}>${Lang.all[c].name}</option>`).join('');
const fightSeg=()=>seg('fights',U('fights'),[['play',U('fightSelf')],['auto',U('fightAuto')]]);
const ver=()=>`<p class="ver">${U('version',{n:VERSION})}</p>`;
function start(){
  screen_='start'; const d=load(), can=d&&!d.S.over&&(d.S.ply>0||d.S.fight);
  sheet(`<label class="lang"><span aria-hidden="true">${Lang.cur.toUpperCase()}</span><select id="lang" aria-label="${U('language')}">${langs()}</select></label><h1>Combat Chess 3D</h1><p>${U('intro')}</p>${seg('mode',U('opponent'),[['ai',U('computer')],['duo',U('twoPlayers')]])}${cfg.mode==='ai'?seg('human',U('youPlay'),[[0,side(0)],[1,side(1)]])+seg('level',U('level'),[[0,U('easy')],[1,U('medium')],[2,U('hard')]]):''}${fightSeg()}
  <div class="row">${can?B('resume','resume','main')+B('newGame','new2'):B('start','new2','main')}${B('help','help')}<button data-do="board">${RS('title')}</button><button data-do="install" id="bInst" ${Install.show()?'':'hidden'}>${t_('inst.button')}</button></div>${ver()}`,'start'); hud(); homeView();
}
function menu(){ sheet(`<h2>${U(screen_==='arena'?'pause':'menu')}</h2><div class="row">${B('keepPlaying','close','main')}</div><div class="row">${B('help','help')}${B(cfg.sound?'soundOn':'soundOff','sound')}</div><div class="row">${B('resetView','home')}${B('toStart','start')}</div><div class="row"><button data-do="board">${RS('title')}</button></div>${screen_==='play'?fightSeg():''}<div class="opt"><span>${U('language')}</span><select id="lang" aria-label="${U('language')}">${langs()}</select></div>${ver()}`); back=menu; }
function spells(){ if (!myTurn()) return; clear(); info(null); hud(); sheet(`<h2>${U('spells')}</h2><p>${U('spellsOnce')}</p>${S.spells[S.turn].map(k=>`<button class="sp" data-spell="${k}" ${R.canCast(S,k)?'':'disabled'}>${sp(k).n}<small>${sp(k).d}</small></button>`).join('')}<div class="row">${B('cancel','close')}</div>`); }
const lightText=()=>`<div class="sky" aria-hidden="true">${sky()}</div><p><b>${U('lightNow',{stage:U('stage')[S.stage]})} ${trend()}.</b></p><p>${U('lightHow')}</p>${[0,1].map(i=>`<div class="pow">${i?MOON:SUN}<p>${U(i?'lightDark':'lightLight')}<br><b>${U('lightBonus',{side:side(i),n:R.bonus(i,S.stage)})}</b></p></div>`).join('')}<p class="hint">${U('lightFixed')}</p>`;
function light(){ sheet(`<h2>${U('lightTitle')}</h2><div id="light">${lightText()}</div><div class="row">${B('keepPlaying','close','main')}</div>`); }
function reviveList(){ sheet(`<h2>${U('whoRevive')}</h2>${R.spellTargets(S,'revive',[]).map(t=>`<button class="sp" data-dead="${t.id}">${uname(R.unit(S,t.id).t)}</button>`).join('')}<div class="row">${B('cancel','close')}</div>`); }

/* ---------- Anleitung ---------- */
const COUNT={}; R.create(0).units.forEach(u=>COUNT[u.t]=(COUNT[u.t]||0)+1);
function figCard(k){ const t=T[k]; return `<article class="fig"><canvas width="184" height="184" data-fig="${k}" aria-hidden="true"></canvas><div><h4>${uname(k)}${COUNT[k]>1?` <small>× ${COUNT[k]}</small>`:''}</h4><p class="st">${[t.mv&&U('fields',{move:U('move.'+t.mv),n:t.r}),t_('units.'+k+'.w'),t.kind!=='copy'&&U('life',{n:num(t.hp)}),dmg(t)].filter(Boolean).map(x=>cap(x).replace(/ /g,'\u00a0')).join(' · ')}</p></div><p>${t_('units.'+k+'.d')}</p></article>`; }
function help(tab){
  tab=typeof tab==='string'?tab:'rules'; const H=k=>t_('help.'+k), list=k=>H(k).map(([h,x])=>`<h3>${h}</h3>${Array.isArray(x)?`<ul>${x.map(l=>`<li>${l}</li>`).join('')}</ul>`:`<p>${x}</p>`}`).join(''), of=f=>Object.keys(T).filter(f).map(figCard).join('');
  sheet(`<h2>${U('help')}</h2><div class="seg tabs">${['rules','units','controls'].map(k=>`<button data-help="${k}" aria-pressed="${k===tab}">${H('tabs.'+k)}</button>`).join('')}</div>${tab==='units'?`<h3>${side(0)}</h3>${of(k=>T[k].side===0)}<h3>${side(1)}</h3>${of(k=>T[k].side===1)}<h3>${H('elementals')}</h3><p>${H('elementalsNote')}</p>${of(k=>T[k].el)}`:list(tab)}<div class="row stick-b">${B('back',screen_==='start'?'start':'back','main')}</div>`,'help');
  if (tab==='units') portraits();
}
/* ---------- Bestenliste, Speichern, Installation ---------- */
const backB=()=>`<div class="row stick-b">${B('back',screen_==='start'?'start':'back','main')}</div>`, lvl=l=>U(['easy','medium','hard'][l]||'medium'), pname=p=>esc(p.isBot?`${U('computer')} (${lvl(p.level)})`:p.name);
function listHtml(list,empty,own){
  if (!list.length) return `<p>${empty}</p>`; const pct=e=>Math.round(e.wins/e.games*100)+' %', day=d=>{ const x=new Date(d); return isNaN(x)?'':x.toLocaleDateString(Lang.cur,{day:'numeric',month:'short'}); };
  return `<table><thead><tr><th>${RS('name')}</th><th>${RS('games')}</th><th>${RS('wins')}</th><th>${RS('rate')}</th></tr></thead><tbody>${Results.stats(list).slice(0,30).map(e=>`<tr><td>${pname(e)}</td><td>${e.games}</td><td>${e.wins}</td><td>${pct(e)}</td></tr>`).join('')}</tbody></table><h3>${RS('recent')}</h3>${[...list].filter(r=>Array.isArray(r.players)&&r.players.length===2).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,12).map(r=>`<p class="game"><b>${RS('beat',{a:pname(r.players[0]),b:pname(r.players[1])})}</b><br>${r.winnerSide===-1?U('draw'):RS('won',{name:pname(r.players[r.winnerSide===1?1:0])})} · ${day(r.date)}${own?`<br>${pubB(r)}`:''}</p>`).join('')}`;
}
let boardN=0, boardTab='local', ownList=[];
function scores(tab){
  const on=online(), tabs=[['local','device'],['shared','shared'],['public','everyone']].slice(0,Results.enabled()?3:1); tab=boardTab=tabs.some(t=>t[0]===tab)?tab:'local'; const n=++boardN, own=tab==='shared';
  const body=tab==='local'?listHtml(Results.local(),RS('emptyLocal')):`<p>${RS(on?'loading':'preview')}</p>`;
  sheet(`<h2>${RS('title')}</h2>${tabs.length>1?`<div class="seg tabs">${tabs.map(([k,l])=>`<button data-tab="${k}" aria-pressed="${k===tab}">${RS(l)}</button>`).join('')}</div>`:''}${tab==='local'?'':`<p class="hint">${RS(tab+'Help')}</p>`}<p class="note" id="note" role="status"></p><div id="list" aria-live="polite">${body}</div><div class="row"><button data-do="account">${RS('settings')}</button></div>${backB()}`,'help');
  if (tab!=='local'&&on) Results.flush().then(()=>own?Results.shared():Results.everyone()).then(l=>{ if (n===boardN&&own) ownList=l; return listHtml(l,RS(own?'emptyShared':'emptyPublic'),own); },e=>`<p>${RS('err.'+(e.code||'other'))}</p>`).then(h=>{ if (n===boardN&&$('#list')) $('#list').innerHTML=h; });
}
// Knopf „Veröffentlichen“ / „Zurückziehen“, auf dem Siegbild und in der gemeinsamen Liste
async function publish(b){
  const id=b.dataset.pub, e=$('#note'), end=S&&S.id===id&&!$('#list'), r=end?Results.local().find(x=>x.id===id):ownList.find(x=>x.id===id), on=b.getAttribute('aria-pressed')!=='true'; if (!r) return; b.disabled=true;
  try{ await Results.setPublished(r,on); r.pub=on; if (S&&S.id===id){ S.pub=on; save(); } b.setAttribute('aria-pressed',on); b.textContent=RS(on?'withdraw':'publish'); acNote(e,RS(on?'published':'withdrawn')); }catch(x){ acNote(e,RS('err.'+(x.code||'other'))); }
  b.disabled=false;
}
function account(){
  const c=Results.settings(), f=(id,l,v,x='')=>`<label class="field"><span>${RS(l)}</span><input id="${id}" value="${esc(v)}" autocomplete="off" spellcheck="false" ${x}></label>`; boardN++;
  sheet(`<h2>${RS('settings')}</h2>${f('aName','yourName',c.name,'maxlength="24"')}${f('aName2','secondName',c.name2,'maxlength="24"')}<p class="hint">${RS('secondHint')}</p>${online()?`${f('aCode','code',c.code,'autocapitalize="off" maxlength="48"')}<p class="hint">${RS('codeHelp')}</p><div class="row"><button data-do="acCopy">${RS('copy')}</button></div>`:Results.enabled()?`<p>${RS('preview')}</p>`:''}<p class="note" id="note" role="status"></p><div class="row"><button class="main" data-do="acSave">${RS('save')}</button></div><div class="row"><button data-do="scoresBack">${U('back')}</button></div>`,'help');
}
const acNote=(e,x)=>{ if (e&&e.isConnected) e.textContent=x; };
async function acCopy(){ const e=$('#note'), i=$('#aCode'); let ok=false; try{ await navigator.clipboard.writeText(i.value); ok=true; }catch(x){ i.focus(); i.select(); try{ ok=document.execCommand('copy'); }catch(y){} } acNote(e,RS(ok?'copied':'copyFailed')); }
async function acSave(){
  const e=$('#note'), v=i=>$(i)?$(i).value:undefined; try{ const c=Results.saveSettings({name:v('#aName'),name2:v('#aName2'),code:v('#aCode')}); if ($('#aCode')) $('#aCode').value=c.code; }catch(x){ acNote(e,RS('err.'+(x.code||'other'))); return; }
  acNote(e,RS('saved')); if (online()&&Results.waiting()){ const q=await Results.flush(); if (q.code) acNote(e,RS('queued',{why:RS('err.'+q.code)})); }
}
function install(){
  const I=k=>t_('inst.'+k), k=Install.now(), ol=a=>`<ol>${a.map(x=>`<li>${I(x)}</li>`).join('')}</ol>`, dir=Install.direct()?`<div class="row"><button class="main" data-do="instNow">${I('direct')}</button></div><p class="hint">${I('directHint')}</p>`:`<p>${I('menuHint')}</p>`;
  sheet(`<h2>${I('button')}</h2>${k==='ios'?ol(['ios1','ios2','ios3']):k==='android'?`<h3>${I('direct')}</h3>${dir}<h3>${I('apk')}</h3><p>${I('apkIntro')}</p>${ol(['apk1','apk2','apk3'])}<div class="row"><a class="btn" href="${Install.APK}" download="combat-chess-3d.apk">${I('apk')}</a></div><p class="hint">${I('apkNote')}</p>`:dir+`<h3>Android</h3><div class="row"><a class="btn" href="${Install.APK}" download="combat-chess-3d.apk">${I('apk')}</a></div>`}${backB()}`,'help');
}
Install.watch(()=>{ const b=$('#bInst'); if (b) b.hidden=!Install.show(); });
Results.settings(); if (online()&&Results.waiting()) Results.flush();
addEventListener('online',()=>{ if (online()&&Results.waiting()) Results.flush(); });

const pics={}; let studioS=null;            // Figurenbilder: einmal mit dem Spiel-Renderer zeichnen und merken
function portraits(){
  const px=184, k=gl.getPixelRatio(), q=px/k, small=cv.width<px||cv.height<px;
  if (!studioS){ const s=new V.Scene(); s.background=new V.Color('#3b2d5e'); s.environment=sc.environment; s.environmentIntensity=.8; const d=new V.DirectionalLight('#ffe9c8',2); d.position.set(-4,7,6); s.add(d); const c=new V.OrthographicCamera(-.8,.8,.92,-.68,.1,40); c.position.set(0,4.4,10); c.lookAt(0,.62,0); c.left=c.bottom=-.88; c.right=c.top=.88; c.updateProjectionMatrix(); studioS={s,c}; }
  for (const e of $$('[data-fig]')){ const t=e.dataset.fig;
    if (!pics[t]&&!small){ const u=T[t], o=new V.Mesh(Figures.geo(t,u.el?2:u.side),mat), p=document.createElement('canvas'); o.rotation.y=u.side?-.45:.45; if (u.el) o.position.y=.08; studioS.s.add(o); p.width=p.height=px; gl.setViewport(0,0,q,q); gl.setScissor(0,0,q,q); gl.setScissorTest(true); gl.render(studioS.s,studioS.c); p.getContext('2d').drawImage(cv,0,cv.height-px,px,px,0,0,px,px); studioS.s.remove(o); pics[t]=p; }
    if (pics[t]) e.getContext('2d').drawImage(pics[t],0,0); }
  gl.setScissorTest(false); gl.setViewport(0,0,W,H); gl.render(sc,cam);
}
function begin(n){ token++; tws.length=0; parts.length=0; clear(); if (n) S=R.create(0); busy=false; ar=null; arDone=null; screen_='play'; board.visible=true; arena.visible=false; wipe(); sync(); closeSheet(); homeView(); save(); hud(); if (S.fight){ busy=true; const my=token; fight(my).then(()=>{ if (my!==token) return; sync(); save(); busy=false; next(); }); } else next(); }
$('#sheet').addEventListener('click',e=>{
  const b=e.target.closest('button'); if (!b) return; audio(); const D=b.dataset;
  if (D.set){ cfg[D.set]=D.set==='human'||D.set==='level'?+D.v:D.v; if (screen_==='start') start(); else { save(); menu(); } }
  else if (D.help) help(D.help); else if (D.tab) scores(D.tab); else if (D.pub) publish(b);
  else if (D.spell){ closeSheet(); startSpell(D.spell); }
  else if (D.dead){ const id=+D.dead; $('#sheet').hidden=true; nextPick({id}); }
  else ({close:closeSheet,back:()=>back?back():closeSheet(),start:()=>{ token++; tws.length=0; ar=null; arDone=null; board.visible=true; arena.visible=false; parts.length=0; busy=false; clear(); start(); sync(); },help,board:()=>scores(),scoresBack:()=>scores(boardTab),account,acCopy,acSave,install,instNow:async()=>{ const ok=await Install.prompt(); say(t_(ok?'inst.started':'inst.failed')); start(); },new:()=>{ begin(true); },new2:()=>begin(true),resume:()=>{ const d=load(); S=d.S; cfg={...cfg,...d.cfg}; begin(false); },sound:()=>{ cfg.sound=!cfg.sound; save(); menu(); },home:()=>{ homeView(); closeSheet(); }})[D.do]();
});
$('#sheet').addEventListener('change',e=>{ if (e.target.id!=='lang') return; Lang.set(e.target.value,true); hud(); screen_==='start'?start():menu(); });
$('#bMenu').onclick=menu; $('#cycle').onclick=light; $('#bPause').onclick=menu; $('#bSpell').onclick=spells; $('#bCancel').onclick=()=>{ clear(); info(null); hud(); }; $('#bL').onclick=()=>turnView(-1); $('#bR').onclick=()=>turnView(1);
// Zurück-Taste der Android-App: true = im Spiel verarbeitet
window.appBack=()=>{ if (screen_==='start') { if ($('#sheet').classList.contains('help')){ start(); return true; } return false; } if (!$('#sheet').hidden) $('#sheet').classList.contains('help')&&back?back():closeSheet(); else if (sel||spell){ clear(); info(null); hud(); } else menu(); return true; };

/* ---------- Start ---------- */
function boot(d){
  const l=load(); if (l) cfg={...cfg,...l.cfg}; resize(); sync(); start();
  if (d&&d.S&&d.playing){ S=d.S; cfg=d.cfg; begin(false); }
  camera(0,true); requestAnimationFrame(loop);
}
const hot=window.claude&&window.claude.hot; if (hot&&hot.snapshot) hot.snapshot(()=>({S,cfg,playing:screen_!=='start'}));
window.CombatChess={frame,stop:()=>{running=false;},get S(){return S;},get ar(){return ar;},get screen(){return screen_;},get cfg(){return cfg;},get busy(){return busy;},cursor:()=>[cur.x,cur.y],act,onCell,begin,cellAt,ground,cam,inp,view,project(x,y){ const v=new V.Vector3(cx(x),0,cx(y)).project(cam); return [(v.x+1)/2*W,(1-v.y)/2*H]; }};
hot&&hot.ready?hot.ready(boot):boot(hot&&hot.data);
}
