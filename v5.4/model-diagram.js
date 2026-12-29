/* SmartShop — perspective schematic, three structural layers, separately lifted parts. */
(() => {
  let seq=0;
  const styles=["band","edge","prism"];
  const internal=["board","battery","camera","charging","internals"];
  const activePart=p=>p==="matrix"?"display":p;
  const css=`
  .ss-device .stack-layer,.ss-device .component{transform-box:view-box;transform:translate3d(var(--lift-x,0px),var(--lift-y,0px),0);opacity:var(--layer-opacity,1);transition:transform 1.05s cubic-bezier(.22,.7,.18,1),opacity .9s cubic-bezier(.22,.7,.18,1)}
  .ss-device .component{opacity:1;transition:transform 1.05s cubic-bezier(.22,.7,.18,1),opacity .9s cubic-bezier(.22,.7,.18,1)}
  .ss-device .component:focus,.ss-device .component:focus-visible{outline:none}
  .ss-device .component:focus-visible .part-outline,.ss-device .component:focus-visible>path:first-of-type{stroke:#fff;stroke-width:1.75}
  .ss-device .component.is-selected .part-outline{stroke:#fff;stroke-width:1.75}
  .ss-device .glass-shine,.ss-device .glass-clean-shine,.ss-device .glass-fracture{opacity:0;transition:opacity .85s cubic-bezier(.22,.7,.18,1)}
  .ss-device[data-glass=clean] .glass-clean-shine{opacity:.30}
  .ss-device[data-glass=broken] .glass-fracture{opacity:1}
  .ss-device[data-glass=budget] .glass-shine{opacity:.15}
  .ss-device[data-glass=good] .glass-shine{opacity:.43}
  .ss-device[data-glass=original] .glass-shine{opacity:.79}
  .ss-device .ghost-layer{pointer-events:none}
  @media(prefers-reduced-motion:reduce){.ss-device .stack-layer,.ss-device .component,.ss-device .glass-shine,.ss-device .glass-clean-shine,.ss-device .glass-fracture{transition:none}}
  `;
  function render(modelName,inspect=true,style="prism"){
    if(!styles.includes(style))style="prism";
    const id="ss-glass-"+(++seq), tablet=/tablet/i.test(modelName), android=!/iphone/i.test(modelName),r=tablet?9:android?14:23;
    const pro18=/iphone\s*18\s*pro/i.test(modelName);
    // Approximate four screen corners from the user's photo, using a true planar homography.
    const corners=tablet?[[155,72],[329,151],[-14,245],[205,365]]:[[187,83],[320,145],[15,259],[175,367]];
    const W=150,H=310;
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=corners;
    const dx1=x1-x3,dx2=x2-x3,dx3=x0-x1-x2+x3,dy1=y1-y3,dy2=y2-y3,dy3=y0-y1-y2+y3;
    const den=dx1*dy2-dx2*dy1,g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den;
    const aa=x1-x0+g*x1,bb=x2-x0+h*x2,dd=y1-y0+g*y1,ee=y2-y0+h*y2;
    let mirrorInside=false;
    const pt=(x,y,dx=0,dy=0)=>{
      if(mirrorInside)x=W-x;
      const u=x/W,v=y/H,z=g*u+h*v+1;
      return [(aa*u+bb*v+x0)/z+dx,(dd*u+ee*v+y0)/z+dy];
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
    const part=(name,label,body)=>`<g class="component" data-component="${name}" aria-label="${label}" ${inspect?'role="button" tabindex="0" data-node="'+name+'"':""}>${body}</g>`;
    const outer=rect(0,0,W,H,r,"#23272b","#e1e4e6",1.3);
    const frame=rect(2,2,146,306,r-1,"#30363a","#858e92",.8);
    const glassPanel=pro18?rect(10,110,130,189,12,"#171b1e","#bac1c4",1.1,"part-outline"):
      rect(7,7,136,296,r-4,"#1b2023","#b2b9bc",1.1,"part-outline");
    const rear=`<g transform="translate(6 10)">${outer}${frame}${pro18?rect(9,8,132,97,13,"#272c30","#99a1a5",.8):""}${part("backglass","Заднее стекло и корпус",glassPanel+line([[15,295],[135,295]],"#555e62",.65))}${screws([[15,15],[135,15],[15,293],[135,293]])}</g>`;
    const midFrame=rect(1,1,148,308,r,"#1e2225","#c9ced0",1.0)+rect(7,7,136,296,r-4,"#111619","#646c71",.8);
    mirrorInside=true;
    // Compact optical symbols.
    const lens=(x,y,a,ring=1)=>circle(x,y,a,"#e0e5e8","#171b1e",1.15)+circle(x,y,a-2.7,"#919da3","none",.75)+circle(x,y,a*.56,"#c0c9cd","#101417",.65)+(ring===2?circle(x,y,a*.76,"#657379","none",.55):"");
    const dual=/iphone (11|12|13|14|15|16)(?!.*pro)/i.test(modelName);
    const dots=(x,y,cols,rows,step=5)=>Array.from({length:rows},(_,j)=>Array.from({length:cols},(_,i)=>circle(x+i*step,y+j*step,.65,"#859096","#859096",.35)).join("")).join("");
    const smd=(x,y,n,step=5)=>Array.from({length:n},(_,i)=>rect(x+i*step,y,2.4,3.8,.4,"#373f43","#8b969a",.55)).join("");
    // Balanced triangular camera arrangement: equal diameters, an equilateral centre spacing, constant clearances.
    const cameras=tablet?[[28,29,11]]:android?[[28,29,14],[28,67,14],[61,48,7]]:dual?[[28,29,14],[28,67,14]]:[[28,29,14],[28,67,14],[61,48,14]];
    const camera=part("camera","Основная камера",
      rect(9,10,tablet?38:71,tablet?45:76,11,"#22282b","#a9b5b9",1,"part-outline")+
      cameras.map(([x,y,r])=>lens(x,y,r,1)).join(""));
    const boardShape=(coords)=>shape(coords,"#242b2d","#c0c9cd",1.05,"part-outline");
    // Single L-shaped PCB, one large IC and six connector symbols.
    const connector=(x,y,w,h,vertical=false)=>{
      let out=rect(x,y,w,h,1.5,"#161d20","#c1cbd0",1)+rect(x+2,y+2,w-4,h-4,.7,"#232b2e","#87989f",.6);
      if(vertical){const n=Math.max(2,Math.floor((h-4)/2.5));for(let i=0;i<n;i++)out+=line([[x+2,y+2+i*2.5],[x+w-2,y+2+i*2.5]],"#a6b0b4",.65);}
      else{const n=Math.max(2,Math.floor((w-4)/2.5));for(let i=0;i<n;i++)out+=line([[x+2+i*2.5,y+2],[x+2+i*2.5,y+h-2]],"#a6b0b4",.65);}
      return out;
    };
    // User-marked positions: central IC, upper and lower side connectors, transverse bottom socket.
    const plan={chip:[104,105,30,45],ports:[[88,32,8,20,true],[119,24,14,7],[123,77,11,7],[102,191,8,15,true],[121,184,13,7],[109,245,21,6]],
      wires:[
        [[107,102],[107,94],[103,94],[103,46],[96,46]],
        [[112,102],[112,90],[107,90],[107,41],[96,41]],
        [[116,102],[116,72],[120,72],[120,31]],
        [[120,102],[120,69],[125,69],[125,31]],
        [[125,102],[125,84]],[[130,102],[130,84]],
        [[107,154],[107,169],[113,169],[113,194],[110,194]],
        [[112,154],[112,166],[117,166],[117,202],[110,202]],
        [[117,154],[117,162],[122,162],[122,184]],
        [[122,154],[122,159],[129,159],[129,184]],
        [[129,154],[129,157],[135,157],[135,226],[126,226],[126,245]],
        [[132,154],[132,156],[138,156],[138,233],[129,233],[129,245]]
      ]};
    const board=part("board","Материнская плата",
      tablet
      ?boardShape([[57,10],[140,10],[140,86],[57,86]])+chip(65,20,37,34)+chip(110,20,24,33)+connector(72,66,55,8)+screws([[62,14],[135,81]])
      :android
      ?boardShape([[84,10],[140,10],[140,96],[109,96],[109,102],[84,102]])+
        chip(93,20,38,33)+connector(96,65,33,8)+connector(103,87,18,8)+screws([[89,14],[135,91]])
      :boardShape([[84,10],[140,10],[140,258],[99,258],[99,96],[84,96]])+
        plan.wires.map((p,i)=>line(p,i%2?"#667c84":"#9bafb5",.65)).join("")+
        chip(...plan.chip)+plan.ports.map(p=>connector(...p)).join("")+screws([[89,14],[135,254]]));
    const battery=part("battery","Аккумулятор",
      rect(12,101,tablet?126:82,154,1,"#2b3135","#c5cdd1",1.15,"part-outline")+
      rect(17,106,tablet?116:72,144,1,"none","#7a858a",.65)+(tablet?line([[75,106],[75,250]],"#111619",3):"")+line([[21,113],[85,113]],"#8a959b",.7)+line([[21,243],[85,243]],"#8a959b",.7)+
      shape([[55,151],[41,177],[53,177],[48,198],[68,168],[56,168]].map(([x,y])=>[106-x,y]),"none","#d0d5d8",.9));
    const port=part("charging","Разъём зарядки",
      rect(10,270,130,30,6,"#252c30","#bbc5ca",1.0,"part-outline")+chip(16,277,29,15)+chip(105,277,28,15)+rect(57,282,36,19,4,"#151a1d","#cbd2d5",1.1)+rect(61,294,28,5,2,"#111518","#b6c0c4",.8)+pads(52,273,12,4));
    const flex=(x)=>rect(x,103,7,160,1,"#303a3e","#87959a",.7)+line([[x+2,107],[x+2,259]],"#a0a9ad",.55)+line([[x+5,107],[x+5,259]],"#697b81",.55)+connector(x-1,102,9,7)+connector(x-1,259,9,7);
    const traces=(tablet?line([[75,86],[75,101],[130,101]],"#9ca4a7",.9):android?flex(106)+flex(122):line([[83,94],[83,98],[99,98],[99,261],[126,261],[126,267]],"#7c8b91",.75)+line([[101,206],[107,206],[107,258],[110,258],[110,263]],"#626e74",.65))+screws([[9,96],[138,127],[12,263],[138,263]]);
    const internals=`<g transform="translate(3 5)">${midFrame}${traces}${board}${battery}${camera}${port}</g>`;
    mirrorInside=false;
    const displayContour=d(rounded(5,5,140,300,r-3),true);
    const defs=`<defs><clipPath id="${id}-clip"><path d="${displayContour}"/></clipPath><linearGradient id="${id}-glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#181d21"/><stop offset=".58" stop-color="#0e1114"/><stop offset="1" stop-color="#151a1e"/></linearGradient><linearGradient id="${id}-shine" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#d9e8ef" stop-opacity=".04"/><stop offset=".52" stop-color="#dcecf4" stop-opacity=".38"/><stop offset="1" stop-color="#d9e8ef" stop-opacity="0"/></linearGradient></defs>`;
    const shine=style==="edge"
      ?line([[12,64],[12,24],[25,12],[128,12],[138,25],[138,70]],"#f4fbff",2)+line([[138,94],[138,265],[129,291]],"#e1ebf2",1.4)+shape([[8,8],[142,8],[142,82],[8,37]],`url(#${id}-shine)`,"none",0)
      :style==="prism"
        ?shape([[-10,95],[162,-30],[162,25],[-10,150]],`url(#${id}-shine)`,"none",0)+shape([[-10,170],[162,45],[162,58],[-10,183]],"#e6f4fb","none",0)+line([[-10,154],[162,29]],"#d7e8f0",1.1)
        :shape([[-15,82],[162,-10],[162,75],[-15,167]],`url(#${id}-shine)`,"none",0)+line([[-15,147],[162,56]],"#dbeaf3",1.2);
    // A restrained, narrow version of the prism reflection on an intact device.
    const cleanShine=shape([[-10,113],[162,-12],[162,8],[-10,133]],`url(#${id}-shine)`,"none",0)+
      shape([[-10,170],[162,45],[162,49],[-10,174]],"#c9dce6","none",0)+line([[-10,154],[162,29]],"#b6c8d1",.65);
    const cracks=[
      [[7,92],[43,118],[59,98],[102,81],[145,52]],[[43,118],[13,146],[5,179]],[[43,118],[64,150],[69,201],[105,224]],[[43,118],[96,125],[117,152],[145,164]],[[43,118],[30,70],[45,48],[38,6]],[[43,118],[46,132],[28,155]],[[64,150],[102,156],[110,174]],[[43,118],[49,110],[55,118],[51,128],[43,118]],[[102,81],[110,91],[121,88],[130,96]],[[64,150],[54,167],[58,179],[49,190]],[[105,224],[117,239],[141,246]],[[69,201],[56,217],[61,235]]
    ].map((p,i)=>line(p,i%3===0?"#edf4f8":"#bac9d0",i<5?1.05:.65)).join("");
    const old=/iphone (11|12|13|14)(?!.*14 pro)/i.test(modelName);
    const front=outer+rect(4,4,142,302,r-3,`url(#${id}-glass)`,"#b8c2c7",.9)+
      `<g clip-path="url(#${id}-clip)"><g class="glass-clean-shine">${cleanShine}</g><g class="glass-shine">${shine}</g><g class="glass-fracture">${cracks}</g></g>`+
      (tablet?circle(75,8,2.1,"#485359","#090c0e",.6):android?circle(75,13,3.8,"#485359","#090c0e",.7):old?rect(45,5,60,10,5,"#090b0d","#343c41",.6):rect(53,12,44,9,5,"#090b0d","#48545a",.65));
    const layer=(name,body)=>`<g class="stack-layer" data-stack-layer="${name}">${body}</g>`;
    return `<svg class="ss-device" viewBox="${tablet?"-43 -4 395 394":"-34 0 370 390"}" stroke-linejoin="round" stroke-linecap="round" fill="none" data-glass="clean" aria-label="Трёхслойная схема ${tablet?"планшета":"смартфона"}: стекло дисплея, внутренние детали, задний корпус">${defs}${layer("backglass",rear)}${layer("internals",internals)}${layer("display",part("display","Дисплей",front))}</svg>`;
  }
  function tier(v){return ({budget_copy:"budget",good_copy:"good",original:"original"})[v]||"budget"}
  function up(part){part=activePart(part);return part==="backglass"?"internals":internal.includes(part)?"display":""}
  function paint(container,part,glass="clean",landing=false,interactive=true){
    part=activePart(part);
    const svg=container.querySelector(".ss-device");if(!svg)return;
    svg.dataset.glass=glass;
    const state=part==="display"?"display":part==="backglass"?"back":internal.includes(part)?"inside":landing?"landing":"closed";
    const layers={
      landing:{backglass:[0,0,1],internals:[3,-35,1],display:[6,-70,1]},
      closed:{backglass:[0,0,1],internals:[0,0,1],display:[0,0,1]},
      display:{backglass:[0,0,1],internals:[3,-35,1],display:[6,-82,1]},
      inside:{backglass:[0,0,1],internals:[3,-35,1],display:[6,-70,.13]},
      back:{backglass:[0,0,1],internals:[3,-35,.14],display:[6,-70,0]}
    }[state];
    for(const layer of svg.querySelectorAll("[data-stack-layer]")){
      const [x,y,o]=layers[layer.dataset.stackLayer];
      layer.style.setProperty("--lift-x",x+"px");layer.style.setProperty("--lift-y",y+"px");layer.style.setProperty("--layer-opacity",String(o));
      layer.classList.toggle("ghost-layer",o<.2);
      layer.setAttribute("aria-hidden",String(o===0));
      layer.querySelectorAll("[data-node]").forEach(n=>{
        const enabled=interactive&&o>=.2;
        if(enabled){n.setAttribute("role","button");n.setAttribute("tabindex","0");}
        else {n.removeAttribute("role");n.removeAttribute("tabindex");}
      });
    }
    // Reorder first, before setting lift targets. Moving a node after setting
    // transform can cancel the browser's transition on that newly moved node.
    const raised=internal.includes(part)&&part!=="internals"?svg.querySelector('[data-component="'+part+'"]'):null;
    if(raised&&raised!==raised.parentElement.lastElementChild){
      const focused=document.activeElement===raised;
      raised.parentElement.append(raised);
      // Commit the starting transform in the new paint order, then animate it.
      raised.getBoundingClientRect();
      if(focused&&interactive)raised.focus({preventScroll:true});
    }
    for(const node of svg.querySelectorAll("[data-component]")){
      const key=node.dataset.component, on=key===part&&key!=="display";
      const offsets={board:[0,-22],battery:[0,-24],camera:[0,-23],charging:[0,-22],backglass:[0,0]};
      const [x,y]=on?offsets[key]||[0,0]:[0,0];
      node.style.setProperty("--lift-x",x+"px");node.style.setProperty("--lift-y",y+"px");node.classList.toggle("is-selected",on);
    }
  }
  window.SSModelScheme={render,paint,tier,up,css,styles};
})();
