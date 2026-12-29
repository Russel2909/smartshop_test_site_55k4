/* SmartShop — shared schematic phone renderer. No photographic effects. */
(() => {
  const order=["backglass","board","battery","display"];
  const active={display:"display",matrix:"display",battery:"battery",board:"board",charging:"board",camera:"backglass",backglass:"backglass"};
  const styles={
    technical:{matrix:".94 .38 -.34 .83",x:171,y:170,dx:-14,dy:-43,stroke:"#e3e3e3",fill:"#131313",line:"#929292",width:1.15},
    blueprint:{matrix:".97 .17 -.15 .94",x:125,y:161,dx:-9,dy:-43,stroke:"#dcebf3",fill:"#101a21",line:"#7a9aab",width:1.1},
    wire:{matrix:".88 .51 -.44 .76",x:191,y:179,dx:-16,dy:-42,stroke:"#fafafa",fill:"#161616",line:"#686868",width:.95}
  };
  function render(modelName,inspect=true,style="technical"){
    const cfg=styles[style]||styles.technical;
    const android=!/iphone/i.test(modelName),r=android?14:25;
    const rect=(x,y,w,h,rx=2,fill="none",stroke=cfg.stroke)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}"/>`;
    const path=(d,stroke=cfg.line,fill="none")=>`<path d="${d}" stroke="${stroke}" fill="${fill}"/>`;
    const circle=(x,y,r,stroke=cfg.line)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${stroke}"/>`;
    const screws=(points)=>points.map(([x,y])=>circle(x,y,2.1)+path(`M${x-1.3} ${y}h2.6M${x} ${y-1.3}v2.6`)).join("");
    const pads=(x,y,n,step=4)=>Array.from({length:n},(_,i)=>rect(x+i*step,y,2,5,0,"none",cfg.line)).join("");
    const node=(part,label,body)=>`<g ${inspect?'role="button" tabindex="0" aria-label="'+label+'" data-node="'+part+'"':""}><title>${label}</title>${body}</g>`;
    const edge=(fill=cfg.fill)=>rect(3,3,150,310,r,"#101010",cfg.line)+rect(0,0,150,310,r,fill)+rect(4,4,142,302,r-3,"none",cfg.line);
    const chip=(x,y,w,h)=>rect(x,y,w,h,2,"#202020")+rect(x+3,y+3,w-6,h-6,1,"none",cfg.line)+pads(x+4,y-4,Math.max(1,Math.floor((w-6)/4)))+pads(x+4,y+h-1,Math.max(1,Math.floor((w-6)/4)));
    const lens=(x,y,r)=>circle(x,y,r,cfg.stroke)+circle(x,y,r-3,cfg.line)+circle(x,y,r*.54,cfg.stroke)+path(`M${x-r*.36} ${y}h${r*.72}M${x} ${y-r*.36}v${r*.72}`,cfg.line);
    const dual=/iphone (11|12|13|14|15|16)(?!.*pro)/i.test(modelName);
    const old=/iphone (11|12|13|14)(?!.*14 pro)/i.test(modelName);
    const display=node("display","Дисплей",edge()+rect(8,8,134,294,r-6,"#191919",cfg.stroke)+
      (android?circle(75,15,4,cfg.stroke):old?rect(45,8,60,10,5,"#101010"):rect(52,12,46,9,5,"#101010"))+
      path("M19 30V277M131 30V277M19 287H131M22 30H43M107 30H128")+
      path("M24 49H126V266H24Z",cfg.line)+
      Array.from({length:6},(_,i)=>path(`M${25+i*20} 267v12`,cfg.line)).join("")+
      rect(49,286,52,5,1,"none",cfg.line)+
      '<path class="fracture" d="M8 97L40 114 60 90 102 82 142 52M40 114L10 141 8 176M40 114L63 147 69 201 104 224M40 114L96 124 117 151 142 163M40 114L29 69 44 48 39 9M63 147L102 156 110 174" fill="none" stroke="#bbbbbb"/>');
    const battery=node("battery","Аккумулятор",edge()+rect(12,13,126,78,8,"none",cfg.line)+
      rect(12,99,126,170,7,"#232323")+rect(17,104,116,160,4,"none",cfg.line)+
      path("M19 121H131M19 250H131M22 115V253M128 115V253")+
      path("M78 151L61 182H75L70 206L92 174H78Z",cfg.stroke)+
      rect(51,272,48,13,2,"#181818")+pads(55,276,10)+path("M75 285v11h37")+
      screws([[16,22],[134,22],[16,286],[134,286]]));
    const board=node("board","Материнская плата",edge()+
      rect(9,10,132,108,8,"#202020")+chip(16,21,35,27)+chip(61,21,35,27)+chip(107,19,25,32)+chip(18,65,41,33)+chip(69,66,34,32)+
      pads(108,70,6,3)+pads(108,88,6,3)+
      path("M51 34h10M96 35h11M36 48v17M82 48v18M59 81h10M103 81h12v19M23 106h102M12 116v130h20v-96h68v91h34v-125")+
      rect(33,130,65,115,5,"none",cfg.line)+rect(40,138,51,100,3,"none",cfg.line)+
      path("M47 148h37v80H47zM19 126v114M126 126v114")+
      screws([[8,125],[142,125],[9,249],[141,249]]))+
      node("charging","Разъём зарядки",rect(10,260,130,39,7,"#202020")+chip(17,269,29,18)+chip(104,269,29,18)+rect(57,280,36,23,4,"#151515")+rect(61,293,28,5,2,"none",cfg.stroke)+pads(55,267,11)+path("M47 280h9M94 280h10"));
    const camera=android?lens(28,27,17)+lens(28,66,17)+lens(28,105,14)+lens(62,27,6):dual?rect(8,9,76,80,13,"#171717")+lens(29,30,17)+lens(61,65,17)+lens(63,26,5):rect(7,8,136,88,16,"#191919")+lens(34,30,20)+lens(34,72,20)+lens(77,51,20)+lens(119,28,7)+lens(119,75,8);
    const rear=node("backglass","Задняя крышка",edge()+rect(9,9,132,292,r-7,"none",cfg.line)+circle(75,178,38)+circle(75,178,34)+path("M75 216v25M69 218v22M81 218v22M19 113V272M131 113V272")+screws([[17,112],[133,112],[17,284],[133,284]]))+node("camera","Основная камера",camera);
    const bodies={display,battery,board,backglass:rear};
    const markup=order.map((part,i)=>`<g class="stack-layer" data-stack-layer="${part}"><g transform="matrix(${cfg.matrix} ${cfg.x+cfg.dx*i} ${cfg.y+cfg.dy*i})">${bodies[part]}</g></g>`).join("");
    return `<svg viewBox="0 0 340 522" stroke="${cfg.stroke}" stroke-width="${cfg.width}" stroke-linejoin="round" fill="none" aria-label="Схема смартфона: дисплей, аккумулятор, плата и задняя крышка">${markup}</svg>`;
  }
  function paint(container,part){
    const target=order.indexOf(active[part]);
    container.querySelectorAll("[data-stack-layer]").forEach(layer=>{
      const i=order.indexOf(layer.dataset.stackLayer),dist=i-target;
      const opacity=target<0?1:dist===0?1:dist===1?.14:dist>1?0:.72;
      const lift=target<0?0:dist===0?-12:dist===1?-31:dist>1?-52-12*(dist-2):0;
      layer.style.setProperty("--layer-opacity",String(opacity));
      layer.style.setProperty("--layer-lift",lift+"px");
      layer.classList.toggle("is-raised",target>=0&&dist===0);
      layer.classList.toggle("is-ghost",target>=0&&dist>0);
      layer.style.pointerEvents=opacity<.2?"none":"";
      layer.setAttribute("aria-hidden",opacity===0?"true":"false");
      layer.querySelectorAll("[role=button]").forEach(n=>n.tabIndex=opacity<.2?-1:0);
    });
  }
  window.SSModelScheme={render,paint,styles:Object.keys(styles)};
})();