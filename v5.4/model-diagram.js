/* SmartShop — perspective schematic, three structural layers, separately lifted parts. */
(() => {
  let seq=0;
  const styles=["band","edge","prism"];
  const internal=["board","battery","camera","charging","internals"];
  const activePart=p=>p==="matrix"?"display":p;
  const css=`
  .ss-device .stack-layer,.ss-device .component{transform-box:view-box;transform:translate3d(var(--lift-x,0px),var(--lift-y,0px),0);opacity:var(--layer-opacity,1);transition:transform 1.05s cubic-bezier(.22,.7,.18,1),opacity .9s cubic-bezier(.22,.7,.18,1)}
  .ss-device .component{transition:transform 1.05s cubic-bezier(.22,.7,.18,1),opacity .9s cubic-bezier(.22,.7,.18,1)}
  .ss-device .component.is-selected .part-outline{stroke:#fff;stroke-width:1.75}
  .ss-device .glass-shine,.ss-device .glass-fracture{opacity:0;transition:opacity .85s cubic-bezier(.22,.7,.18,1)}
  .ss-device[data-glass=broken] .glass-fracture{opacity:1}
  .ss-device[data-glass=budget] .glass-shine{opacity:.15}
  .ss-device[data-glass=good] .glass-shine{opacity:.43}
  .ss-device[data-glass=original] .glass-shine{opacity:.79}
  .ss-device .ghost-layer{pointer-events:none}
  .model-scheme-controls{display:flex;justify-content:center;align-items:center;gap:8px;min-height:42px}
  .model-scheme-controls button{color:inherit;border:1px solid #fff4;border-radius:7px;padding:7px 10px;font:500 12px/1.2 system-ui,sans-serif;background:#191919a8;cursor:pointer}
  .model-scheme-controls button:disabled{opacity:.26;cursor:default}
  @media(prefers-reduced-motion:reduce){.ss-device .stack-layer,.ss-device .component,.ss-device .glass-shine,.ss-device .glass-fracture{transition:none}}
  `;
  function render(modelName,inspect=true,style="prism"){
    if(!styles.includes(style))style="prism";
    const id="ss-glass-"+(++seq), android=!/iphone/i.test(modelName),r=android?14:23;
    const pro18=/iphone\s*18\s*pro/i.test(modelName);
    // Four corners converge subtly toward the far edge. Every line is projected onto the same plane.
    const corners=[[165,83],[287,171],[13,311],[148,410]];
    const W=150,H=310;
    const pt=(x,y,dx=0,dy=0)=>{
      const u=x/W,v=y/H;
      return [(1-v)*((1-u)*corners[0][0]+u*corners[1][0])+v*((1-u)*corners[2][0]+u*corners[3][0])+dx,
        (1-v)*((1-u)*corners[0][1]+u*corners[1][1])+v*((1-u)*corners[2][1]+u*corners[3][1])+dy];
    };
    const d=(points,close=false)=>points.map(([x,y],i)=>{const [a,b]=pt(x,y);return (i?"L":"M")+a.toFixed(2)+" "+b.toFixed(2)}).join(" ")+(close?"Z":"");
    const rounded=(x,y,w,h,r=0)=>{
      r=Math.min(r,w/2,h/2);if(!r)return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
      const pts=[];for(const [cx,cy,a] of [[x+w-r,y+r,-90],[x+w-r,y+h-r,0],[x+r,y+h-r,90],[x+r,y+r,180]])for(let k=0;k<=8;k++){const t=(a+k*90/8)*Math.PI/180;pts.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}return pts;
    };
    const shape=(pts,fill="none",stroke="#9ca4a7",sw=.9,cls="",close=true)=>`<path d="${d(pts,close)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" class="${cls}"/>`;
    const rect=(x,y,w,h,rx=2,fill="none",stroke="#a6adb0",sw=.9,cls="")=>shape(rounded(x,y,w,h,rx),fill,stroke,sw,cls);
    const line=(pts,stroke="#879096",sw=.8,cls="")=>shape(pts,"none",stroke,sw,cls,false);
    const circle=(x,y,a,stroke="#aeb6ba",fill="none",sw=.85)=>shape(Array.from({length:36},(_,k)=>[x+a*Math.cos(k*Math.PI/18),y+a*Math.sin(k*Math.PI/18)]),fill,stroke,sw);
    const screws=points=>points.map(([x,y])=>circle(x,y,2.1)+line([[x-1.3,y],[x+1.3,y]])+line([[x,y-1.3],[x,y+1.3]])).join("");
    const pads=(x,y,n,step=4)=>Array.from({length:n},(_,i)=>rect(x+i*step,y,2,4,0,"#62696d","#889196",.45)).join("");
    const chip=(x,y,w,h)=>rect(x,y,w,h,2,"#22282b","#a9b0b4",.9)+rect(x+3,y+3,w-6,h-6,1,"none","#737e84",.65)+pads(x+3,y-3,Math.max(1,Math.floor((w-5)/4)))+pads(x+3,y+h,Math.max(1,Math.floor((w-5)/4)));
    const part=(name,label,body)=>`<g class="component" data-component="${name}" ${inspect?'role="button" tabindex="0" aria-label="'+label+'" data-node="'+name+'"':""}><title>${label}</title>${body}</g>`;
    const outer=rect(0,0,W,H,r,"#23272b","#e1e4e6",1.3);
    const frame=rect(2,2,146,306,r-1,"#30363a","#858e92",.8);
    const glassPanel=pro18?rect(10,110,130,189,12,"#171b1e","#bac1c4",1.1,"part-outline"):
      rect(7,7,136,296,r-4,"#1b2023","#b2b9bc",1.1,"part-outline");
    const rear=`<g transform="translate(6 10)">${outer}${frame}${pro18?rect(9,8,132,97,13,"#272c30","#99a1a5",.8):""}${part("backglass","Заднее стекло и корпус",glassPanel+line([[15,295],[135,295]],"#555e62",.65))}${screws([[15,15],[135,15],[15,293],[135,293]])}</g>`;
    const midFrame=rect(1,1,148,308,r,"#1e2225","#c9ced0",1.0)+rect(7,7,136,296,r-4,"#111619","#646c71",.8);
    const lens=(x,y,a)=>circle(x,y,a,"#e1e4e6","#14181a",1.1)+circle(x,y,a-3,"#8c979d","none",.8)+circle(x,y,a*.53,"#adb6bb","none",.8)+line([[x-a*.28,y],[x+a*.28,y]],"#78848a",.6)+line([[x,y-a*.28],[x,y+a*.28]],"#78848a",.6);
    const dual=/iphone (11|12|13|14|15|16)(?!.*pro)/i.test(modelName);
    const camera=part("camera","Основная камера",
      rect(10,11,android?55:76,79,9,"#252b2f","#c1c8cc",1.2,"part-outline")+
      (android?lens(30,29,14)+lens(30,60,14)+lens(54,48,6):dual?lens(29,30,15)+lens(62,65,15):lens(29,30,15)+lens(29,65,15)+lens(64,48,15))+
      pads(51,80,7,3)+line([[70,86],[78,91],[91,91]],"#aab5b9",1));
    const board=part("board","Материнская плата",
      shape([[89,12],[137,12],[137,118],[109,118],[109,136],[92,136],[92,88],[84,88],[84,35]],"#242b2d","#c0c9cd",1.1,"part-outline")+
      chip(96,19,32,25)+chip(97,55,31,26)+chip(97,91,30,17)+pads(96,117,6,4)+
      line([[91,49],[132,49],[132,85],[91,85],[91,90]],"#88989e",.75)+screws([[92,16],[132,112]]));
    const battery=part("battery","Аккумулятор",
      rect(12,101,82,154,7,"#2b3135","#c5cdd1",1.3,"part-outline")+
      rect(17,106,72,144,5,"none","#7a858a",.75)+line([[21,113],[85,113]],"#8a959b",.7)+line([[21,243],[85,243]],"#8a959b",.7)+
      shape([[55,151],[41,177],[53,177],[48,198],[68,168],[56,168]],"none","#d0d5d8",1.1)+rect(38,255,31,8,1,"#22282c","#929c9f",.8)+pads(42,257,6,3));
    const port=part("charging","Разъём зарядки",
      rect(10,270,130,30,6,"#252c30","#bbc5ca",1.1,"part-outline")+chip(16,277,29,15)+chip(105,277,28,15)+rect(57,282,36,19,4,"#151a1d","#cbd2d5",1.1)+rect(61,294,28,5,2,"#111518","#b6c0c4",.8)+pads(52,273,12,4));
    const traces=line([[83,94],[83,98],[103,98],[103,249],[126,249],[126,267]],"#7c8b91",1)+line([[101,142],[121,142],[121,238],[110,238],[110,263]],"#626e74",.9)+screws([[9,96],[138,127],[12,263],[138,263]])+
      rect(107,151,23,80,4,"#191f22","#747f84",.75)+rect(112,157,13,68,2,"none","#566369",.65);
    const internals=`<g transform="translate(3 5)">${midFrame}${traces}${board}${battery}${camera}${port}</g>`;
    const displayContour=d(rounded(5,5,140,300,r-3),true);
    const defs=`<defs><clipPath id="${id}-clip"><path d="${displayContour}"/></clipPath><linearGradient id="${id}-glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#181d21"/><stop offset=".58" stop-color="#0e1114"/><stop offset="1" stop-color="#151a1e"/></linearGradient><linearGradient id="${id}-shine" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#d9e8ef" stop-opacity=".04"/><stop offset=".52" stop-color="#dcecf4" stop-opacity=".38"/><stop offset="1" stop-color="#d9e8ef" stop-opacity="0"/></linearGradient></defs>`;
    const shine=style==="edge"
      ?line([[12,64],[12,24],[25,12],[128,12],[138,25],[138,70]],"#f4fbff",2)+line([[138,94],[138,265],[129,291]],"#e1ebf2",1.4)+shape([[8,8],[142,8],[142,82],[8,37]],`url(#${id}-shine)`,"none",0)
      :style==="prism"
        ?shape([[-10,95],[162,-30],[162,25],[-10,150]],`url(#${id}-shine)`,"none",0)+shape([[-10,170],[162,45],[162,58],[-10,183]],"#e6f4fb","none",0)+line([[-10,154],[162,29]],"#d7e8f0",1.1)
        :shape([[-15,82],[162,-10],[162,75],[-15,167]],`url(#${id}-shine)`,"none",0)+line([[-15,147],[162,56]],"#dbeaf3",1.2);
    const cracks=[
      [[7,92],[43,118],[59,98],[102,81],[145,52]],[[43,118],[13,146],[5,179]],[[43,118],[64,150],[69,201],[105,224]],[[43,118],[96,125],[117,152],[145,164]],[[43,118],[30,70],[45,48],[38,6]],[[43,118],[46,132],[28,155]],[[64,150],[102,156],[110,174]],[[43,118],[49,110],[55,118],[51,128],[43,118]],[[102,81],[110,91],[121,88],[130,96]],[[64,150],[54,167],[58,179],[49,190]],[[105,224],[117,239],[141,246]],[[69,201],[56,217],[61,235]]
    ].map((p,i)=>line(p,i%3===0?"#edf4f8":"#bac9d0",i<5?1.05:.65)).join("");
    const old=/iphone (11|12|13|14)(?!.*14 pro)/i.test(modelName);
    const front=outer+rect(4,4,142,302,r-3,`url(#${id}-glass)`,"#b8c2c7",.9)+
      `<g clip-path="url(#${id}-clip)"><g class="glass-shine">${shine}</g><g class="glass-fracture">${cracks}</g></g>`+
      (android?circle(75,13,3.8,"#485359","#090c0e",.7):old?rect(45,5,60,10,5,"#090b0d","#343c41",.6):rect(53,12,44,9,5,"#090b0d","#48545a",.65));
    const layer=(name,body)=>`<g class="stack-layer" data-stack-layer="${name}">${body}</g>`;
    return `<svg class="ss-device" viewBox="0 0 310 470" stroke-linejoin="round" stroke-linecap="round" fill="none" data-glass="clean" aria-label="Трёхслойная схема смартфона: стекло дисплея, внутренние детали, задний корпус">${defs}${layer("backglass",rear)}${layer("internals",internals)}${layer("display",part("display","Дисплей",front))}</svg>`;
  }
  function tier(v){return ({budget_copy:"budget",good_copy:"good",original:"original"})[v]||"budget"}
  function up(part){part=activePart(part);return part==="backglass"?"internals":internal.includes(part)?"display":""}
  function paint(container,part,glass="clean"){
    part=activePart(part);
    const svg=container.querySelector(".ss-device");if(!svg)return;
    svg.dataset.glass=glass;
    const state=part==="display"?"display":part==="backglass"?"back":internal.includes(part)?"inside":"closed";
    const layers={
      closed:{backglass:[0,0,1],internals:[0,0,1],display:[0,0,1]},
      display:{backglass:[0,0,1],internals:[0,0,1],display:[-10,-30,1]},
      inside:{backglass:[0,0,1],internals:[0,0,1],display:[-10,-55,.13]},
      back:{backglass:[0,0,1],internals:[-7,-39,.14],display:[-13,-73,0]}
    }[state];
    for(const layer of svg.querySelectorAll("[data-stack-layer]")){
      const [x,y,o]=layers[layer.dataset.stackLayer];
      layer.style.setProperty("--lift-x",x+"px");layer.style.setProperty("--lift-y",y+"px");layer.style.setProperty("--layer-opacity",String(o));
      layer.classList.toggle("ghost-layer",o<.2);
      layer.setAttribute("aria-hidden",String(o===0));
      layer.querySelectorAll("[role=button]").forEach(n=>n.tabIndex=o<.2?-1:0);
    }
    for(const node of svg.querySelectorAll("[data-component]")){
      const key=node.dataset.component, on=key===part&&key!=="display";
      const offsets={board:[9,-38],battery:[-8,-43],camera:[-4,-40],charging:[7,-38],backglass:[0,0]};
      const [x,y]=on?offsets[key]||[0,0]:[0,0];
      node.style.setProperty("--lift-x",x+"px");node.style.setProperty("--lift-y",y+"px");node.classList.toggle("is-selected",on);
    }
    // SVG draws later siblings above earlier ones. Keep the chosen component above its peers.
    const raised=internal.includes(part)&&part!=="internals"?svg.querySelector('[data-component="'+part+'"]'):null;
    if(raised&&raised!==raised.parentElement.lastElementChild)raised.parentElement.append(raised);
  }
  window.SSModelScheme={render,paint,tier,up,css,styles};
})();