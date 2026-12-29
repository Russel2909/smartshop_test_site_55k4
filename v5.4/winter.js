/* SmartShop winter atmosphere: page-space snowflakes and element-space frost. */
(() => {
  "use strict";
  if(document.getElementById("ss-snow")) return;
  const root=document.documentElement;
  const overlay=document.createElement("div");
  overlay.id="ss-snow";
  overlay.setAttribute("aria-hidden","true");
  document.body.append(overlay);
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const surfaceSelector="#search,.primary,.actions > a,.actions > button,.inside .go,#burger";
  const patternSelector="aside,footer,.device-view,.primary,.inside .go,.actions > :not(aside *)";
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const TILE=768;
  let W=0, docH=0, dpr=1, raf=0, last=0, time=0, nextMeasure=0, dirty=true;
  let flakes=[], surfaces=[], darkRegions=[];
  const tiles=new Map(), seeded=new WeakSet(), aligned=new WeakSet();
  const defs=[
    {density:1/6500,r:[.8,1.55],vy:[16,29],sway:[3,7],alpha:[.38,.65],wind:.35},
    {density:1/14000,r:[1.6,3],vy:[30,49],sway:[8,16],alpha:[.48,.8],wind:.7},
    {density:1/85000,r:[4.5,8],vy:[40,62],sway:[14,24],alpha:[.28,.48],wind:1.1}
  ];
  function sprite(soft,dark){
    const c=document.createElement("canvas");c.width=c.height=64;
    const g=c.getContext("2d");if(!g)return c;
    const grad=g.createRadialGradient(32,32,0,32,32,32);
    const color=dark?"239,246,255":"126,151,178";
    grad.addColorStop(0,"rgba("+color+",1)");
    grad.addColorStop(soft?.35:.68,"rgba("+color+","+(soft?.55:.85)+")");
    grad.addColorStop(1,"rgba("+color+",0)");
    g.fillStyle=grad;g.fillRect(0,0,64,64);return c;
  }
  const sprites=[[sprite(false,false),sprite(false,true)],[sprite(false,false),sprite(false,true)],[sprite(true,false),sprite(true,true)]];
  function make(i,y){
    const d=defs[i];
    return {i,x:rnd(-50,W+50),y:y??rnd(-12,docH+12),r:rnd(...d.r),vy:rnd(...d.vy),sway:rnd(...d.sway),
      phase:rnd(0,Math.PI*2),freq:rnd(.4,1.1),alpha:rnd(...d.alpha)};
  }
  function pageHeight(){
    const main=document.querySelector("main");
    const footer=document.querySelector("body > footer");
    return Math.max(innerHeight,document.body.offsetHeight,
      main?Math.ceil(main.getBoundingClientRect().bottom+scrollY):0,
      footer?Math.ceil(footer.getBoundingClientRect().bottom+scrollY):0);
  }
  function resize(){
    const width=root.clientWidth, height=pageHeight();
    const scale=Math.min(devicePixelRatio||1,1.5);
    // Native scroll timeline offsets the pattern by roughly one third of page travel.
    const depth=Math.round(Math.min(850,Math.max(0,height-root.clientHeight)*.34))+"px";
    if(root.style.getPropertyValue("--ss-pattern-depth")!==depth)root.style.setProperty("--ss-pattern-depth",depth);
    if(width===W&&height===docH&&scale===dpr)return;
    const oldW=W,oldH=docH; W=width;docH=height;dpr=scale;
    overlay.style.height=docH+"px";
    for(const t of tiles.values())t.canvas.remove();tiles.clear();
    if(!oldH||oldW!==W){
      flakes=defs.flatMap((d,i)=>Array.from({length:Math.min([2300,1100,220][i],Math.max(3,Math.round(W*docH*d.density*(W<600?.8:1))))},()=>make(i)));
    }else{
      // Keep existing particles attached to their page coordinates on content changes.
      flakes=flakes.filter(f=>f.y<=docH+30);
      for(let i=0;i<defs.length;i++){
        const count=flakes.filter(f=>f.i===i).length;
        const target=Math.min([2300,1100,220][i],Math.max(3,Math.round(W*docH*defs[i].density*(W<600?.8:1))));
        for(let n=count;n<target;n++)flakes.push(make(i,rnd(Math.min(oldH,docH),docH)));
      }
    }
    dirty=true;
    alignPatterns(true);
  }
  function ensureTiles(){
    // Absolute canvases scroll with the document. Only nearby tiles use backing memory.
    const first=Math.max(0,Math.floor((scrollY-innerHeight)/TILE));
    const end=Math.min(Math.ceil(docH/TILE)-1,Math.floor((scrollY+innerHeight*2)/TILE));
    for(const [key,t] of tiles)if(key<first||key>end){t.canvas.remove();tiles.delete(key)}
    for(let i=first;i<=end;i++){
      if(tiles.has(i))continue;
      const top=i*TILE,h=Math.min(TILE,docH-top);
      const canvas=document.createElement("canvas");
      canvas.style.top=top+"px";canvas.style.height=h+"px";
      canvas.width=Math.round(W*dpr);canvas.height=Math.round(h*dpr);
      const ctx=canvas.getContext("2d");if(!ctx)continue;
      ctx.setTransform(dpr,0,0,dpr,0,0);overlay.append(canvas);
      tiles.set(i,{canvas,ctx,top,h});
    }
  }
  function visibleRect(el){
    const r=el.getBoundingClientRect();
    if(r.width<=0||r.height<=0||r.right<=0||r.left>=W||r.bottom<-30||r.top>innerHeight+30)return null;
    return {left:r.left+scrollX,right:r.right+scrollX,top:r.top+scrollY,bottom:r.bottom+scrollY,width:r.width,height:r.height};
  }
  function contains(r,x,y){return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom}
  function isDark(x,y){
    for(let i=surfaces.length-1;i>=0;i--)if(contains(surfaces[i].r,x,y))return surfaces[i].dark;
    return darkRegions.some(r=>contains(r,x,y));
  }
  function alignPatterns(force=false){
    for(const el of document.querySelectorAll(patternSelector)){
      if(!force&&aligned.has(el))continue;
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height)continue;
      // Layout alignment only: never write background-position on scroll.
      el.style.setProperty("--ss-pat-x",-(r.left+scrollX)%136+"px");
      el.style.setProperty("--ss-pat-y",-(r.top+scrollY)%136+"px");
      aligned.add(el);
    }
  }
  function deposit(el,u,r,dark,life){
    if(reduce.matches)return;
    const frost=document.createElement("span");
    frost.className="ss-frost-dot"+(dark?" ss-frost-light":"");
    frost.setAttribute("aria-hidden","true");
    frost.style.left=(u*100)+"%";
    frost.style.setProperty("--ss-flake-size",(r*2.7)+"px");
    frost.style.setProperty("--ss-flake-life",life+"s");
    // A real child, not viewport canvas geometry: scroll, sticky motion and layout travel with it.
    if(getComputedStyle(el).position==="static")el.classList.add("ss-frost-host");
    el.append(frost);
    frost.addEventListener("animationend",()=>frost.remove(),{once:true});
  }
  function measure(){
    dirty=false;nextMeasure=time+.16;resize();ensureTiles();alignPatterns();
    darkRegions=Array.from(document.querySelectorAll(patternSelector),visibleRect).filter(Boolean);
    surfaces=[];
    for(const el of document.querySelectorAll(surfaceSelector)){
      if(el.closest("dialog,[hidden]"))continue;
      const r=visibleRect(el);
      if(!r||r.width<28||r.height<22||getComputedStyle(el).visibility!=="visible")continue;
      const dark=el.matches(patternSelector)&&!el.matches("aside .actions > *");
      const capacity=Math.min(32,Math.max(5,Math.round(r.width/18)));
      if(!seeded.has(el)&&!reduce.matches){
        seeded.add(el);
        for(let i=0;i<Math.min(7,Math.ceil(capacity/3));i++)deposit(el,rnd(.10,.90),rnd(.9,2.0),dark,rnd(24,40));
      }
      surfaces.push({el,r,dark,capacity});
    }
  }
  function land(f,oldY){
    if(f.i===2)return false;
    for(const {el,r,dark,capacity} of surfaces){
      if(oldY+f.r>r.top||f.y+f.r<r.top||f.x<r.left+8||f.x>r.right-8)continue;
      const hit=document.elementFromPoint(f.x-scrollX,r.top-scrollY+3);
      if(!hit||!el.contains(hit))continue;
      const bank=el.querySelectorAll(":scope > .ss-frost-dot");
      if(bank.length>=capacity)return false;
      const u=(f.x-r.left)/r.width;
      const nearby=Array.from(bank).filter(p=>Math.abs(parseFloat(p.style.left)/100-u)*r.width<7).length;
      if(nearby>=2)return false;
      deposit(el,u,Math.min(f.r,2.6),dark,rnd(22,42));return true;
    }
    return false;
  }
  function paint(dt){
    if(dirty||time>=nextMeasure)measure();
    for(const t of tiles.values())t.ctx.clearRect(0,0,W,t.h);
    const wind=-18+(Math.sin(time*.23)*.6+Math.sin(time*.071+1.7)*.4)*43;
    for(let i=0;i<flakes.length;i++){
      let f=flakes[i],d=defs[f.i];
      if(dt){
        const oldY=f.y;
        f.phase+=f.freq*dt;
        f.x+=(wind*d.wind+Math.sin(f.phase)*f.sway+Math.cos(f.phase*.37)*f.sway*.4)*dt;
        f.y+=(f.vy+Math.sin(f.phase*.5)*4)*dt;
        if(land(f,oldY))f=flakes[i]=make(f.i,(f.y-docH*.35+docH)%docH);
        else if(f.y-f.r>docH+10)f=flakes[i]=make(f.i,rnd(-35,-5));
        if(f.x<-70)f.x=W+60;if(f.x>W+70)f.x=-60;
      }
      const size=f.r*2.2,half=size/2;
      const first=Math.floor((f.y-half)/TILE),end=Math.floor((f.y+half)/TILE);
      if(!tiles.has(first)&&!tiles.has(end))continue;
      const dark=isDark(f.x,f.y);
      for(let j=first;j<=end;j++){
        const t=tiles.get(j);if(!t)continue;
        t.ctx.globalAlpha=f.alpha*(dark?1:.48);
        t.ctx.drawImage(sprites[f.i][Number(dark)],f.x-half,f.y-t.top-half,size,size);
        t.ctx.globalAlpha=1;
      }
    }
  }
  function frame(now){
    const dt=last?Math.min((now-last)/1000,.05):.016;last=now;time+=dt;
    paint(dt);raf=requestAnimationFrame(frame);
  }
  function start(){
    cancelAnimationFrame(raf);last=0;
    if(document.hidden||reduce.matches){overlay.hidden=true;return}
    overlay.hidden=false;dirty=true;raf=requestAnimationFrame(frame);
  }
  addEventListener("scroll",()=>{dirty=true},{passive:true});
  addEventListener("resize",()=>{dirty=true;resize()},{passive:true});
  if("ResizeObserver" in window){
    const observer=new ResizeObserver(()=>{dirty=true;resize()});
    observer.observe(document.querySelector("main")||document.body);
  }
  document.addEventListener("visibilitychange",start);
  if(reduce.addEventListener)reduce.addEventListener("change",start);else reduce.addListener(start);
  resize();start();
})();
