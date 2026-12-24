/* Combat Chess 3D – Echtzeitkampf (ohne Grafik). Licht startet links (-x), Dunkel rechts (+x). */
(function (root) {
'use strict';
const R = root.Rules || require('./rules.js'), T = R.T;
const HW=9, HH=5.5, SPEED=4.6, SHOT=15, TIRED=75;
const hyp=Math.hypot, cl=(v,a,b)=>Math.max(a,Math.min(b,v));

function create(F){                 // F = Rules.fighters(state)
  const L=F.att.side===0?F.att:F.def, D=F.att.side===0?F.def:F.att;
  const mk=(u,x)=>({...u, x, z:0, fx:x<0?1:-1, fz:0, cd:.6, act:0, dealt:0, ready:false, vx:0, vz:0, hurt:0, ai:{t:0,s:1,react:0}});
  const a={t:0, stage:F.stage, f:[mk(L,-7),mk(D,7)], shots:[], walls:[], ev:[], over:0, done:false, attSide:F.att.side};
  let tries=0;
  while (a.walls.length<10 && tries++<400){          // punktsymmetrisch, damit es fair bleibt
    const x=-6+Math.random()*6, z=-4.4+Math.random()*8.8, r=.62;
    if (hyp(x+7,z)<1.9 || hyp(2*x,2*z)<1.9 || a.walls.some(w=>hyp(w.x-x,w.z-z)<1.9||hyp(w.x+x,w.z+z)<1.9)) continue;
    const ph=Math.random()*10, sp=.55+Math.random()*.3;
    a.walls.push({x,z,r,ph,sp,st:2},{x:-x,z:-z,r,ph:ph+2.5,sp,st:2});
  }
  a.walls.forEach(w=>wall(a,w)); return a;
}
function wall(a,w){                 // eigener Helligkeitszyklus 0..5..0
  const p=(w.ph+a.t*w.sp)%10; w.lum=p<=5?p:10-p;
  const d=Math.abs(w.lum-a.stage); w.st = d<.75?0 : d<1.35?1 : 2;   // 0 offen, 1 bremst, 2 fest
}
const winding=f=>{ const t=T[f.form]; return f.act>0 && !!t.wind && t.act-f.act<t.wind; };
function hit(a,f,d,x,z){
  if (f.hp<=0 || a.over>1.1) return;
  if (f.form==='phoenix' && f.act>0) { a.ev.push({k:'block',x,z}); return; }
  if (winding(f)){ f.act=0; a.ev.push({k:'stop',side:f.side,x:f.x,z:f.z}); }     // Treffer beim Ausholen bricht den Schrei ab
  f.hp-=d; f.hurt=.25; a.ev.push({k:'hit',side:f.side,d,x,z});
  if (f.hp<=0){ f.hp=0; f.act=0; a.ev.push({k:'dead',side:f.side,x:f.x,z:f.z}); }
}
// in = [{mx,mz,fire,ax,az}, …]  ax/az: gewünschte Zielrichtung (optional)
function step(a,dt,inp){
  if (a.done) return;
  a.t+=dt; a.walls.forEach(w=>wall(a,w));
  const flip=Math.random()<.5?1:0;             // Reihenfolge wechselt, damit niemand bevorzugt wird
  for (let j=0;j<2;j++){
    const i=j^flip, f=a.f[i], o=a.f[1-i], t=T[f.form], c=inp[i]||{};
    f.hurt=Math.max(0,f.hurt-dt); f.vx=f.vz=0;
    if (f.hp<=0) continue;
    f.cd=Math.max(0,f.cd-dt);
    if (f.cd===0 && !f.ready){ f.ready=true; a.ev.push({k:'ready',side:f.side}); }
    let mx=c.mx||0, mz=c.mz||0; const ml=hyp(mx,mz); if (ml>1){mx/=ml;mz/=ml;}
    if (ml>.2){ f.fx=mx/hyp(mx,mz); f.fz=mz/hyp(mx,mz); }
    const root_=(t.kind==='area'&&f.form==='phoenix'&&f.act>0);
    if (!c.fire && !root_ && ml>.08){
      let v=SPEED*(t.run||1)*(f.act>0?t.drag||1:1);
      for (const w of a.walls) if (w.st===1 && hyp(w.x-f.x,w.z-f.z)<w.r+.45) v*=.45;
      f.vx=mx*v; f.vz=mz*v; f.x+=f.vx*dt; f.z+=f.vz*dt;
    }
    for (const w of a.walls) if (w.st===2){ const dx=f.x-w.x, dz=f.z-w.z, d=hyp(dx,dz)||.01, m=w.r+.42; if (d<m){ f.x=w.x+dx/d*m; f.z=w.z+dz/d*m; } }
    f.x=cl(f.x,-HW+.5,HW-.5); f.z=cl(f.z,-HH+.5,HH-.5);
    if (c.fire && f.cd===0 && o.hp>0){
      let dx=c.ax, dz=c.az; if (dx===undefined || hyp(dx,dz)<.01){ dx=f.fx; dz=f.fz; }
      const l=hyp(dx,dz); dx/=l; dz/=l; f.fx=dx; f.fz=dz; f.cd=t.cd; f.ready=false;
      a.ev.push({k:'fire',side:f.side,form:f.form,x:f.x,z:f.z});
      if (t.kind==='shot') a.shots.push({side:f.side,form:f.form,x:f.x+dx*.6,z:f.z+dz*.6,dx,dz,v:SHOT*t.sp,dmg:t.dmg,age:0,r:t.rock?.4:.26});
      else if (t.kind==='melee'){
        const ex=o.x-f.x, ez=o.z-f.z, d=hyp(ex,ez);
        if (d<1.75 && (d<.8 || (ex*dx+ez*dz)/d>.35)) hit(a,o,t.dmg,o.x,o.z);
      } else { f.act=t.act; f.cd+=f.act*.5; f.dealt=0; f.pre=f.form==='phoenix'?2:0; }
    }
    if (f.act>0){
      f.act=Math.max(0,f.act-dt);
      if (t.act-f.act>=(t.wind||0) && hyp(o.x-f.x,o.z-f.z)<t.rad+.3 && o.hp>0){
        f.pre += dt*(f.form==='phoenix'?7.5:6.5);
        while (f.pre>=1 && f.dealt<t.dmg){ f.pre-=1; f.dealt++; hit(a,o,1,o.x,o.z); }
      }
    }
  }
  for (const q of a.shots){
    q.age+=dt; let v=q.v;
    for (const w of a.walls){ const d=hyp(w.x-q.x,w.z-q.z); if (d<w.r+q.r*.5){ if (w.st===2){ q.dead=true; a.ev.push({k:'block',x:q.x,z:q.z}); } else if (w.st===1) v*=.4; } }
    q.x+=q.dx*v*dt; q.z+=q.dz*v*dt;
    if (Math.abs(q.x)>HW||Math.abs(q.z)>HH) q.dead=true;
    const o=a.f[1-q.side];
    if (!q.dead && o.hp>0 && hyp(o.x-q.x,o.z-q.z)<.5+q.r){ q.dead=true; hit(a,o,q.dmg,q.x,q.z); }
  }
  a.shots=a.shots.filter(q=>!q.dead);
  if (a.t>TIRED) for (const f of a.f) if (f.hp>0 && !a.over){ f.hp-=dt*.8; if (f.hp<=0){ f.hp=0; a.ev.push({k:'dead',side:f.side,x:f.x,z:f.z}); } }
  if (a.f.some(f=>f.hp<=0)){ a.over+=dt; if (a.over>1.6) a.done=true; }
}
/* Kampf-KI: skill 0 leicht, 1 mittel, 2 schwer */
function think(a,i,skill,dt){
  const f=a.f[i], o=a.f[1-i], t=T[f.form], m=f.ai, out={mx:0,mz:0,fire:false};
  if (f.hp<=0 || o.hp<=0) return out;
  const dx=o.x-f.x, dz=o.z-f.z, d=hyp(dx,dz)||.01, ux=dx/d, uz=dz/d;
  m.t-=dt; if (m.t<=0){ m.t=.5+Math.random()*.9; m.s=Math.random()<.5?-1:1; m.err=(Math.random()-.5)*[.5,.3,.1][skill]; }
  let sx=0, sz=0; const react=[.42,.28,.14][skill];
  for (const q of a.shots) if (q.side!==f.side && q.age>react){
    const rx=f.x-q.x, rz=f.z-q.z, al=rx*q.dx+rz*q.dz; if (al<0 || al>q.v*.9) continue;
    const px=rx-q.dx*al, pz=rz-q.dz*al, miss=hyp(px,pz);
    if (miss<.5+q.r+.35){ const s=(px*-q.dz+pz*q.dx)>=0?1:-1; sx=-q.dz*s; sz=q.dx*s; m.dodge=1; }
  }
  const danger=sx||sz;
  if (danger && f.form==='phoenix' && f.cd===0){ out.fire=true; return out; }
  const flee=o.act>0 && d<T[o.form].rad+.7 && !(t.kind==='melee' && winding(o));
  if (flee){ sx=-ux; sz=-uz; }
  if (danger || flee){ out.mx=sx; out.mz=sz; }
  else if (t.kind==='shot'){
    const near=T[o.form].kind==='shot'?5:6.5, k=d<near?-1:d>near+2.5?1:0;
    out.mx=ux*k - uz*m.s*.9; out.mz=uz*k + ux*m.s*.9;
  } else {
    const w=d>3?.75:.15; out.mx=ux - uz*m.s*w; out.mz=uz + ux*m.s*w;
    if (t.kind==='area' && f.cd>.4 && !f.act && d<3.6){ out.mx=-ux-uz*m.s; out.mz=-uz+ux*m.s; }
  }
  if (f.x<-HW+1.4) out.mx+=.9; if (f.x>HW-1.4) out.mx-=.9; if (f.z<-HH+1.3) out.mz+=.9; if (f.z>HH-1.3) out.mz-=.9;
  for (const w of a.walls) if (w.st===2){ const wx=w.x-f.x, wz=w.z-f.z, wd=hyp(wx,wz); if (wd<1.5 && wx*out.mx+wz*out.mz>0){ out.mx+=-wz/wd*m.s*1.2; out.mz+=wx/wd*m.s*1.2; } }
  if (f.cd===0){
    if (t.kind==='melee') out.fire=d<1.65;
    else if (t.kind==='area') out.fire=d<t.rad-.7;
    else if (!danger || skill<1){
      const clear=!a.walls.some(w=>{ if (w.st!==2) return false; const wx=w.x-f.x, wz=w.z-f.z, al=wx*ux+wz*uz; return al>0&&al<d&&Math.abs(wx*uz-wz*ux)<w.r+.2; });
      m.wait=(m.wait||0)+dt;
      if (clear && m.wait>[.5,.28,.04][skill]){ m.wait=0; out.fire=true;
        const lead=[0,.4,.9][skill]*d/(SHOT*t.sp), ax=dx+o.vx*lead, az=dz+o.vz*lead, e=m.err||0;
        out.ax=ax*Math.cos(e)-az*Math.sin(e); out.az=ax*Math.sin(e)+az*Math.cos(e); }
    }
    if (out.fire && out.ax===undefined){ out.ax=dx; out.az=dz; }
  }
  return out;
}
function auto(F,skills){            // Kampf ohne Darstellung ausrechnen
  const a=create(F), dt=1/40; let n=0;
  while (!a.done && n++<40*200){ step(a,dt,[think(a,0,skills[0],dt),think(a,1,skills[1],dt)]); a.ev.length=0; }
  return a;
}
const result=a=>{ const L=a.f[0].hp, D=a.f[1].hp; return a.attSide===0?[L,D]:[D,L]; };
const api={HW,HH,TIRED,create,step,think,auto,result};
root.Arena=api; if (typeof module!=='undefined') module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
