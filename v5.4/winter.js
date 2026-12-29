/* SmartShop winter atmosphere. Decorative only; no dependencies or pricing logic. */
(() => {
  "use strict";
  if (document.getElementById("ss-snow")) return;
  const canvas = document.createElement("canvas");
  canvas.id = "ss-snow";
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("role", "presentation");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  document.body.append(canvas);

  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const surfaceSelector = "#search, .primary, .actions > a, .actions > button, .inside .go, #burger";
  const darkSelector = "aside, footer, .device-view, .primary, .inside .go, .actions > :not(aside *)";
  const rnd = (a,b) => a + Math.random()*(b-a);
  let W=0, H=0, raf=0, last=0, time=0, dirty=true, nextMeasure=0;
  let flakes=[], surfaces=[], darkRegions=[];
  const settled = new Map();

  // Match the stub's three depths, adding a faint slate tint for white sections.
  function sprite(soft, dark) {
    const c=document.createElement("canvas");
    c.width=c.height=64;
    const g=c.getContext("2d");
    const gradient=g.createRadialGradient(32,32,0,32,32,32);
    const color=dark?"239,246,255":"126,151,178";
    gradient.addColorStop(0, "rgba("+color+",1)");
    gradient.addColorStop(soft?.35:.68, "rgba("+color+","+(soft?.55:.85)+")");
    gradient.addColorStop(1,"rgba("+color+",0)");
    g.fillStyle=gradient;
    g.fillRect(0,0,64,64);
    return c;
  }
  const sprites=[
    [sprite(false,false),sprite(false,true)],
    [sprite(false,false),sprite(false,true)],
    [sprite(true,false),sprite(true,true)]
  ];
  const defs=[
    {density:1/6500,r:[.8,1.55],vy:[16,29],sway:[3,7],alpha:[.38,.65],wind:.35},
    {density:1/14000,r:[1.6,3],vy:[30,49],sway:[8,16],alpha:[.48,.8],wind:.7},
    {density:1/85000,r:[4.5,8],vy:[40,62],sway:[14,24],alpha:[.28,.48],wind:1.1}
  ];
  function make(i,anywhere) {
    const d=defs[i];
    return {i,x:rnd(-50,W+50),y:anywhere?rnd(-15,H+15):rnd(-35,-5),
      r:rnd(...d.r),vy:rnd(...d.vy),sway:rnd(...d.sway),phase:rnd(0,Math.PI*2),
      freq:rnd(.4,1.1),alpha:rnd(...d.alpha)};
  }
  function resize() {
    W=innerWidth; H=innerHeight;
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(W*dpr);
    canvas.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    flakes=defs.flatMap((d,i)=>Array.from({length:Math.min([230,110,24][i],Math.max(3,Math.round(W*H*d.density*(W<600?.8:1))))},()=>make(i,true)));
    dirty=true;
  }
  function rect(el) {
    const r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.right>0&&r.left<W&&r.bottom>-12&&r.top<H?r:null;
  }
  function contains(r,x,y) {
    return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  }
  function onDark(x,y) {
    // White CTA inside the dark sidebar must remain readable.
    for (let i=surfaces.length-1;i>=0;i--) {
      const s=surfaces[i];
      if (contains(s.r,x,y)) return s.dark;
    }
    return darkRegions.some(r=>contains(r,x,y));
  }
  function measure() {
    dirty=false;
    nextMeasure=time+.18;
    darkRegions=Array.from(document.querySelectorAll(darkSelector),rect).filter(Boolean);
    surfaces=[];
    for (const [el] of settled) if (!el.isConnected) settled.delete(el);
    for (const el of document.querySelectorAll(surfaceSelector)) {
      if (el.closest("dialog") || el.closest("[hidden]")) continue;
      const r=rect(el);
      if (!r||r.width<28||r.height<22||getComputedStyle(el).visibility!=="visible") continue;
      const dark=el.matches(darkSelector)&&!el.matches("aside .actions > *");
      const capacity=Math.min(30,Math.max(5,Math.round(r.width/18)));
      if (!settled.has(el)) {
        const initial=[];
        for(let i=0;i<Math.min(5,Math.ceil(capacity/3));i++)
          initial.push({u:rnd(.12,.88),r:rnd(.9,2.1),age:rnd(0,7),life:rnd(21,36)});
        settled.set(el,initial);
      }
      surfaces.push({el,r,dark,capacity,bank:settled.get(el)});
    }
  }
  function land(f,oldY) {
    if (f.i===2) return false;
    for (const s of surfaces) {
      const {r,bank,capacity,el}=s;
      if(oldY+f.r>r.top || f.y+f.r<r.top || f.x<r.left+8 || f.x>r.right-8) continue;
      const hit=document.elementFromPoint(f.x,Math.min(H-1,r.top+3));
      if(!hit||!el.contains(hit)) continue;
      const u=(f.x-r.left)/r.width;
      const nearby=bank.filter(p=>Math.abs(p.u-u)*r.width<7).length;
      if(bank.length>=capacity||nearby>=2) return false;
      bank.push({u,r:Math.min(f.r,2.6),age:0,life:rnd(22,42)});
      return true;
    }
    return false;
  }
  function paint(dt) {
    ctx.clearRect(0,0,W,H);
    if (dirty || time>=nextMeasure) measure();
    const wind=-18+(Math.sin(time*.23)*.6+Math.sin(time*.071+1.7)*.4)*43;
    for (let i=0;i<flakes.length;i++) {
      let f=flakes[i],d=defs[f.i];
      if (dt) {
        const oldY=f.y;
        f.phase+=f.freq*dt;
        f.x+=(wind*d.wind+Math.sin(f.phase)*f.sway+Math.cos(f.phase*.37)*f.sway*.4)*dt;
        f.y+=(f.vy+Math.sin(f.phase*.5)*4)*dt;
        if (land(f,oldY)||f.y-f.r>H+10) f=flakes[i]=make(f.i,false);
        if(f.x<-70) f.x=W+60;
        if(f.x>W+70) f.x=-60;
      }
      const dark=onDark(f.x,f.y);
      const size=f.r*2.2;
      ctx.globalAlpha=f.alpha*(dark?1:.48);
      ctx.drawImage(sprites[f.i][Number(dark)],f.x-size/2,f.y-size/2,size,size);
    }
    for (const bank of settled.values()) {
      for(let i=bank.length-1;i>=0;i--) {
        bank[i].age+=dt;
        if(bank[i].age>=bank[i].life) bank.splice(i,1);
      }
    }
    for (const {r,bank,dark,el} of surfaces) {
      if (r.top<-4||r.top>H) continue;
      for(const p of bank) {
        const x=r.left+p.u*r.width;
        const y=r.top-.4;
        const hit=document.elementFromPoint(x,Math.min(H-1,r.top+3));
        if(!hit||!el.contains(hit)) continue;
        const opacity=Math.min(1,(p.life-p.age)/5);
        // A little frost rests on the upper edge, never covering the label or input.
        ctx.globalAlpha=opacity*(dark?.88:.58);
        ctx.drawImage(sprites[0][Number(dark)],x-p.r*1.35,y-p.r*1.15,p.r*2.7,p.r*2.3);
      }
    }
    ctx.globalAlpha=1;
  }
  function frame(now) {
    const dt=last?Math.min((now-last)/1000,.05):.016;
    last=now;time+=dt;paint(dt);
    raf=requestAnimationFrame(frame);
  }
  function start() {
    cancelAnimationFrame(raf);last=0;
    if(document.hidden||reduced.matches){ctx.clearRect(0,0,W,H);return;}
    raf=requestAnimationFrame(frame);
  }
  function scroll() {
    dirty=true;
    // The pattern is shared across dark windows; only 18% of the normal scroll speed.
    root.style.setProperty("--ss-pattern-scroll",(-scrollY*.18)+"px");
  }
  addEventListener("scroll",scroll,{passive:true});
  addEventListener("resize",()=>{resize();scroll();},{passive:true});
  document.addEventListener("visibilitychange",start);
  if(reduced.addEventListener) reduced.addEventListener("change",start);
  else if(reduced.addListener) reduced.addListener(start);
  resize();scroll();start();
})();
