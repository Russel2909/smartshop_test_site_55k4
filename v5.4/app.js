"use strict";
(() => {
  const $ = (selector) => document.querySelector(selector);
  const input = $("#query"),
    list = $("#results"),
    stage = $("#stage"),
    art = $("#art");
  const chat = $("#chat"),
    draft = $("#draft"),
    status = $("#status");
  const arrow = icon("arrow");
  const escape = (text) =>
    String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  const money = (n) => new Intl.NumberFormat("ru-RU").format(n) + " ₽";
  const norm = (text) =>
    text
      .toLowerCase()
      .replace(/айф[оа]н|аифон|iphonе|ipohne|айфн/g, "iphone")
      .replace(/сяоми|ксиаоми|сяом[ий]/g, "xiaomi")
      .replace(/хонор|онор/g, "honor")
      .replace(/хуавей|хуавэй/g, "huawei")
      .replace(/поко/g, "poco")
      .replace(/реалми/g, "realme")
      .replace(/виво/g, "vivo")
      .replace(/оппо/g, "oppo")
      .replace(/гугл/g, "google")
      .replace(/пиксель/g, "pixel")
      .replace(/макс/g, "max").replace(/про/g, "pro")
      .replace(/мини/g, "mini").replace(/плюс/g,"plus")
      .replace(/ультра/g, "ultra").replace(/ноут/g,"note")
      .replace(/([са])(?=\s*\d)/g, letter => letter === "с" ? "s" : "a")
      .replace(/самсунг/g, "samsung")
      .replace(/галакси/g, "galaxy")
      .replace(/редми/g, "redmi")
      .replace(/макбук/g, "macbook")
      .replace(/айпад/g, "ipad")
      .replace(/[^a-zа-яё0-9+]/g, "");
  function icon(name) {
    return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  }
  function back(action = "reset", text = "К поиску") {
    return `<button class="back" data-action="${action}">${icon("back")}${text}</button>`;
  }
  function contactButton(label = "Уточнить у мастера") {
    return `<button class="primary" data-action="chat">${label}${arrow}</button>`;
  }
  let db,
    models = [],
    selected = null,
    service = null,
    type = "smartphone",
    currentMessage = "",
    active = -1;
  function flatten(data) {
    return data.categories.flatMap((c) =>
      c.brands.flatMap((b) =>
        b.models.map((m) => {
          const label = m.label.toLowerCase().startsWith(b.label.toLowerCase())
            ? m.label
            : b.label === "Apple MacBook" || b.label === "Apple iPad"
              ? m.label
              : b.label + " " + m.label;
          return {
            ...m,
            title: label,
            type: c.id,
            kind: c.label,
            brand: b.label,
            keys: [
              m.label,
              label,
              b.label + " " + m.label,
              label.replace("Galaxy ", ""),
              m.label.replace("Galaxy ", ""),
            ].map(norm),
          };
        }),
      ),
    );
  }
  function mount(data) {
    if (
      !data ||
      data.schema_version !== 1 ||
      data.currency !== "RUB" ||
      data.is_demo_prices ||
      !data.tiers?.length
    )
      throw Error("Неверный формат прайса");
    const next = flatten(data);
    if (!next.length || next.some((m) => !Array.isArray(m.services))) throw Error("Пустой прайс");
    db = data;
    models = next.concat((data.directory || []).map(m => ({
      id: "ask-"+m.label, title: m.label, type: "smartphone", services: [], lookup: true,
      keys: [m.label, m.label.replace(/^Samsung /,"Samsung Galaxy "),
        m.label.replace(/^(Samsung |Google )/,""), ...(m.aliases || [])].map(norm)
    })));
    $("#terms").innerHTML = db.tiers
      .map(
        (t) =>
          `<article><span>${escape(t.warranty_days)} дней</span><h3>${escape(tierName(t))}</h3></article>`,
      )
      .join("");
  }
  function tierName(t) {
    return (
      { original: "Оригинал", good_copy: "Аналог высокого качества", budget_copy: "Базовый аналог" }[t.id] ||
      t.label
    );
  }
  const repairNames = {
    display:"Замена дисплея", battery:"Замена аккумулятора",
    charging:"Замена разъёма зарядки", camera:"Замена основной камеры",
    backglass:"Замена задней крышки", matrix:"Замена матрицы",
    keyboard:"Замена клавиатуры", trackpad:"Замена трекпада"
  };
  async function liveRequest(payload, signal) {
    if(!db?.quote_url) throw Error("Нет API");
    const url=new URL(db.quote_url);
    if(url.protocol!=="https:") throw Error("Небезопасный API");
    const controller=new AbortController();
    const abort=()=>controller.abort();
    signal?.addEventListener("abort",abort,{once:true});
    const timer=setTimeout(abort,6500);
    try {
      if(signal?.aborted) throw Error("Отменено");
      const res=await fetch(url,{method:"POST",credentials:"omit",redirect:"error",cache:"no-store",
        headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal});
      if(!res.ok) throw Error("API "+res.status);
      const data=await res.json();
      if(data.currency!=="RUB") throw Error("Валюта");
      return data;
    } finally {clearTimeout(timer);signal?.removeEventListener("abort",abort);}
  }
  async function loadLiveCatalog() {
    try {
      const data=await liveRequest({action:"catalog"});
      if(!Array.isArray(data.models)||!data.models.length) return;
      const known=new Map(models.filter(m=>!m.lookup).map(m=>[m.id,m]));
      const additions=[];
      for(const row of data.models) {
        if(typeof row.id!=="string"||typeof row.label!=="string"||!row.label.trim()) continue;
        const old=known.get(row.id);
        if(old) {
          old.keys=[...new Set([...old.keys,norm(row.label)])];
          old.liveSupported=true;
          continue;
        }
        const dtype=String(row.type||"").toLowerCase();
        const kind=/ноутбук|laptop|macbook/.test(dtype)?"laptop":/планшет|tablet|ipad/.test(dtype)?"tablet":/смартфон|телефон|phone/.test(dtype)?"smartphone":"other";
        const title=row.label;
        const brand=typeof row.brand==="string"?row.brand:"";
        const keys=[title,brand+" "+title,title.replace(/^Samsung /i,"Samsung Galaxy "),title.replace(/^(Samsung |Google )/i,"")].map(norm);
        additions.push({id:row.id,title,brand,type:kind,services:[],keys,liveSupported:true});
      }
      const newKeys=new Set(additions.map(m=>norm(m.title)));
      const existingKeys=new Set([...known.values()].flatMap(m=>m.keys));
      models=models.filter(m=>!m.lookup||(!newKeys.has(norm(m.title))&&!existingKeys.has(norm(m.title))));
      models.push(...additions);
      if(!list.hidden) suggestions();
    } catch { /* The existing dated catalogue remains available. */ }
  }
  function liveServices(data, model) {
    if(data.model!==model.id||!Array.isArray(data.services)) throw Error("Неверный ответ");
    return data.services.filter(s=>Object.hasOwn(repairNames,s.id)).map(s=>{
      const prices=Object.fromEntries(db.tiers.map(t=>[t.id,s.prices?.[t.id]])
        .filter(([,p])=>Number.isSafeInteger(p)&&p>0));
      return {id:s.id,name:repairNames[s.id],prices};
    }).filter(s=>Object.keys(s.prices).length);
  }
  function priceMeta(model) {
    return model.livePrices?"Актуальные цены прайс-бота":"Ориентировочно, по прайсу от "+db.updated_at.split("-").reverse().join(".");
  }
  async function initialize() {
    try {
      // The snapshot is used only when opening a local copy. HTTP always reads the JSON file.
      let data = window.SMARTSHOP_PRICES;
      if (!data) {
        const res = await fetch("./catalog.json", { cache: "no-cache" });
        if (!res.ok) throw Error("Прайс недоступен");
        data = await res.json();
      }
      mount(data);
      await loadLiveCatalog();
      const params = new URLSearchParams(location.search);
      if (params.has("model")) {
        const matches = models.filter(m => m.id === params.get("model"));
        if (matches.length === 1) {
          const m = matches[0];
          await selectModel(models.indexOf(m), params.get("service"));
        } else {
          input.focus();
          list.hidden = false;
          list.innerHTML = '<p role="status">Модель недоступна. Выберите устройство заново.</p>';
        }
      }
    } catch (e) {
      console.warn("SmartShop:", e.message);
      $("#terms").textContent = "Уточните срок гарантии у мастера до начала ремонта.";
    }
    if (document.activeElement === input && list.hidden) suggestions();
  }
  function highlight(part = "") {
    art.dataset.part = part === "matrix" ? "display" : part;
    paintParts(art.dataset.part);
  }
  function hideList() {
    list.hidden = true;
    list.replaceChildren();
    active = -1;
    input.removeAttribute("aria-activedescendant");
  }
  function hits(value=input.value, category=null) {
    const q = norm(value);
    if (!q && value.trim()) return [];
    return models
      .map((m, i) => ({ m, i }))
      .filter(({ m }) => (!category || m.type===category) && m.keys.some((k) => k.includes(q)))
      .sort((a, b) => Number(b.m.keys.includes(q)) - Number(a.m.keys.includes(q)));
  }
  function oneTypo(a,b) {
    if (Math.abs(a.length-b.length)>1 || a.replace(/[^0-9+]/g,"")!==b.replace(/[^0-9+]/g,"")) return false;
    let i=0;
    while (i<a.length && a[i]===b[i]) i++;
    if (a.length!==b.length) return a.length>b.length ? a.slice(i+1)===b.slice(i) : a.slice(i)===b.slice(i+1);
    return a.slice(i+1)===b.slice(i+1) ||
      (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
  }
  function suggestions(limit=12) {
    if (typeof limit !== "number") limit=12;
    const rows = hits();
    active = -1;
    input.removeAttribute("aria-activedescendant");
    list.hidden = false;
    const q=norm(input.value);
    const fuzzy=!rows.length && q.length>=5;
    if(fuzzy) models.forEach((m,i)=>{
      if(m.keys.some(k=>oneTypo(q,k))) rows.push({m,i});
    });
    let html = rows.slice(0, limit)
      .map(
        ({ m, i }) =>
          `<button type="button" class="row" id="model-${i}" data-model="${i}">${escape(m.title)} ${m.lookup ? "<small>Уточнить</small>" : ""} ${arrow}</button>`,
      )
      .join("");
    if (fuzzy && rows.length) html='<p>Возможно, вы имели в виду</p>'+html;
    if (rows.length > limit) html += `<button type="button" class="row" data-more="${limit}">Показать ещё · осталось ${rows.length-limit}</button>`;
    if (!rows.length)
      html = `<p role="status">${db ? "Модель не найдена. Уточните название или спросите мастера." : "Цены сейчас недоступны. Уточните стоимость у мастера."}</p>`;
    list.innerHTML =
      html +
      '<button type="button" class="row" data-action="unknown">Моей модели нет в списке ' +
      arrow +
      "</button>";
  }
  let android=false;
  const scheme=document.createElement("div");
  scheme.className="exploded";
  art.append(scheme);
  const css=document.createElement("style");
  css.textContent=`
    #art .exploded,#art.drawing>svg{display:none}
    #art.drawing{width:100%;min-width:0;color:white}
    #art.drawing .exploded{display:block;width:100%;padding:6px 12px 4px;box-sizing:border-box}
    .alternate a{display:inline-flex;align-items:center;gap:8px;font-weight:700}
    #stage:has(.model-body) h2{font-size:clamp(36px,4vw,58px)}
    #art.drawing:has(.stacked){width:112%;max-width:none;margin-inline:-6%}
    #art.drawing .stacked{padding:0}
    #art.drawing .stacked svg{max-height:min(67svh,740px);width:100%;height:auto;overflow:visible}
    .stacked .stack-layer{transition:transform .4s cubic-bezier(.2,.8,.2,1),opacity .3s ease;transform-box:view-box}
    .stacked .stack-layer.is-raised{transform:translate(-9px,-30px)}
    .stacked .stack-layer.is-muted{opacity:.30}
    .stacked .stack-layer.is-raised .lit{filter:drop-shadow(0 0 4px #fff9)}
    .stacked .stack-layer:hover:not(.is-raised){filter:brightness(1.15)}
    .stacked .edge{stroke:#888;stroke-width:1.05}
    .exploded .fracture{opacity:0;transition:opacity .22s}
    #art[data-cracked=true] .fracture{opacity:1}
    .model-controls{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
    .model-controls .back{margin:0}
    #stage .model-body h3{margin:16px 0 10px;font-size:21px}
    #stage .model-body .back{margin:15px 0 4px}
    #stage .model-body .services{margin:0}
    #stage .model-body .row{min-height:50px;padding:12px 0}
    #stage .model-body .bundle-link{padding:16px 0}
    .model-body{overflow-anchor:none}
    .device-view{overflow-anchor:none}
    .exploded svg{display:block;width:100%;height:auto;max-height:46svh;overflow:visible}
    .exploded .caption{text-align:center;font:13px/1.5 Inter,sans-serif;color:#eee}
    .exploded .caption span{display:block;color:#bbb;font-size:12px}
    #art[data-type=laptop].inspect #laptop-art [data-layer=display]{cursor:pointer}
    .exploded [role=button]{cursor:pointer;touch-action:manipulation;transition:opacity .25s,filter .25s}
    .exploded [role=button]:focus-visible{outline:2px solid #fff}
    #art .exploded .lit{stroke:#fff;filter:drop-shadow(0 0 4px #fffd)}
    .exploded .dim{opacity:.42}
    .exploded .lit>.surface{fill:#494949}
    .exploded .lit .wire{fill:#fff}
    @media(prefers-reduced-motion:no-preference){
      .exploded .panel{animation:unfold .55s cubic-bezier(.2,.8,.2,1) both}
      @keyframes unfold{from{transform:translateX(var(--offset));opacity:.25}to{transform:translateX(0);opacity:1}}
    }
    @media(max-width:800px){
      .device-view #art.drawing{padding:7px 0;width:100%;margin-inline:0}
      .device-view #art.drawing .stacked svg{max-height:min(51svh,390px)}
      .hero:has(#landing:not([hidden])) aside #art.drawing:has(.stacked){display:grid;grid-column:1/-1;width:100%;margin:0 auto 5px}
      .hero:has(#landing:not([hidden])) aside #art.drawing .stacked svg{max-height:300px}
      #stage:has(.symptoms) .exploded svg{max-height:27svh}
      #stage:has(.exploded) .tabs{margin:8px 0}
      #stage:has(.exploded) h2 br{display:none}
      #stage:has(.exploded) h2 br+*{margin-left:5px}
      #stage:has(.exploded) h2{font-size:clamp(28px,7vw,42px)}
    }`;
  document.head.append(css);
  function paintParts(part){
    const activeLayers={display:"display",matrix:"display",battery:"battery",charging:"board",board:"board",camera:"backglass",backglass:"backglass"};
    const activeLayer=activeLayers[part];
    scheme.querySelectorAll("[data-stack-layer]").forEach(layer=>{
      layer.classList.toggle("is-raised",!!activeLayer&&layer.dataset.stackLayer===activeLayer);
      layer.classList.toggle("is-muted",!!activeLayer&&layer.dataset.stackLayer!==activeLayer);
    });
    scheme.querySelectorAll("[data-node]").forEach(node=>{
      node.classList.toggle("lit",node.dataset.node===part);
      node.classList.toggle("dim",!!part && !["water","other"].includes(part) && node.dataset.node!==part);
    });
  }
  function diagram(){
    const inspect=!!stage.querySelector(".device-view");
    const kind=art.dataset.type;
    const landing=!selected&&!inspect;
    const modelName=selected?.title||"iPhone 18 Pro";
    const android=kind==="smartphone"&&!/iphone/i.test(modelName);
    art.classList.toggle("inspect",inspect);
    art.classList.toggle("drawing",kind==="smartphone"||(kind==="tablet"&&inspect));
    scheme.classList.toggle("stacked",kind==="smartphone");
    if(!art.classList.contains("drawing")){scheme.replaceChildren();return;}
    const rect=(x,y,w,h,r=3,fill="#151515",cls="")=>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" class="${cls}"/>`;
    const lens=(x,y,r)=>`<g transform="translate(${x} ${y})"><circle r="${r}" fill="#111"/><circle r="${r-3}" fill="black" stroke="#888"/><circle r="${r*.5}" fill="#262626"/><circle r="${r*.28}" fill="#070707" stroke="#777"/><circle cx="-3" cy="-4" r="2" fill="#ddd"/></g>`;
    const pads=(x,y,n)=>Array.from({length:n},(_,i)=>rect(x+i*5,y,2,4,0,"#ddd")).join("");
    const button=(part,label,body)=>`<g ${inspect?'role="button" tabindex="0" aria-label="'+label+'" data-node="'+part+'"':""}><title>${label}</title>${body}</g>`;
    const frame=rect(4,2,150,310,android?14:26,"#373737")+rect(0,0,150,310,android?14:26,"#080808");
    const panel=(x,y,off,inside)=>`<g transform="matrix(.92 .16 -.13 .94 ${x} ${y})"><g class="panel" style="--offset:${off}px">${inside}</g></g>`;
    const older=/iphone (11|12|13|14)(?!.*14 pro)/i.test(modelName) && !/14 pro/i.test(modelName);
    const dual=/iphone (11|12|13|14|15|16)(?!.*pro)/i.test(modelName);
    const display=button("display","Экран — разбит экран",frame+rect(5,5,140,300,android?11:22,"#161616","surface")+
      (android?lens(75,15,5):older?rect(45,5,60,11,5,"black"):rect(53,12,44,10,5,"black"))+
      '<path class="fracture" d="M6 97L40 114 60 90 102 82 145 52M40 114L10 141 6 176M40 114L63 147 69 201 104 224M40 114L96 124 117 151 145 163M40 114L29 69 44 48 39 7M40 114L43 128 27 156M63 147L102 156 110 174" fill="none" stroke="#aaa"/>');
    if(kind==="tablet"){
      const slab=rect(0,0,228,306,18,"#151515")+rect(5,5,218,296,15,"#222");
      const glass=button("display","Разбит экран",slab+'<path class="fracture" d="M5 80L64 122 90 40 170 5M64 122L118 145 146 226 222 271M64 122L5 169" fill="none"/>');
      const body=slab+button("board","Не включается",rect(10,12,208,34,4,"#333","surface")+pads(54,22,18)+lens(27,29,12))+
        button("battery","Быстро садится",rect(10,52,208,207,6,"#111")+rect(10,52,101,207,6,"#333","surface")+rect(117,52,101,207,6,"#333","surface"))+
        button("charging","Не заряжается",rect(12,265,204,30,4,"#333","surface")+rect(96,287,36,14));
      scheme.innerHTML=`<svg viewBox="0 0 570 376" stroke="#ddd" stroke-width="2" fill="#111" aria-label="Схема планшета">${panel(310,10,-128,body)}${panel(56,44,128,glass)}</svg><div class="caption">Планшет<span>Нажмите на экран, батарею или разъём</span></div>`;
      paintParts(art.dataset.part);
      return;
    }
    const board=button("board","Материнская плата — не включается",
      rect(7,7,136,android?76:99,12,"#252525","surface")+
      (android?lens(25,23,13)+lens(25,48,11)+lens(25,68,8)+rect(46,15,45,43)+rect(96,15,39,26)+pads(52,64,7)+pads(98,49,7):
        rect(14,26,29,53)+rect(48,27,42,37)+rect(96,36,39,41)+rect(46,76,37,25,4,"#555")+lens(106,20,11)+lens(76,15,7)+pads(14,87,5)+pads(92,88,9))+
      rect(54,5,38,4,2,"#555"));
    const battery=button("battery","Аккумулятор — быстро садится",
      (android?rect(10,87,130,165,6,"#303030","surface"):
      '<path class="surface" fill="#303030" d="M10 110H101L111 124H140V257H121V273H38V251H10Z"/>')+
      '<path d="M79 159L58 191H73L70 210L92 177H77Z" fill="#eee" stroke="none"/>');
    const port=button("charging",android?"Субплата и USB-C — не заряжается":"USB-C — не заряжается",
      rect(9,android?258:277,132,android?43:24,6,"#333","surface")+
      (android?rect(13,274,35,22)+rect(99,274,36,22)+pads(53,277,9):rect(13,280,42,17)+rect(92,280,45,17))+
      rect(59,289,32,20,4,"#525252")+rect(62,301,26,6,3,"#000")+
      '<rect x="0" y="262" width="150" height="52" stroke="none" fill="transparent"/>');
    const flex=android?[31,97].map((x,i)=>button("charging","Межплатный шлейф "+(i+1)+" — не заряжается",
      rect(x,72,21,199,2,"#090909","wire")+rect(x-3,70,27,7,1,"#999")+rect(x-3,265,27,7,1,"#999")+
      `<path d="M${x+5} 91v160m11 0V91" stroke="#777" fill="none"/><text x="${x+10}" y="119" stroke="none" fill="#aaa" text-anchor="middle" font-size="12">${i+1}</text>`)).join(""):"";
    const backCameras=dual ? rect(8,9,71,74,16,"#202020")+lens(29,30,17)+lens(/iphone (11|12|16)/i.test(modelName)?29:58,62,17)+lens(61,26,6) :
      rect(6,7,138,88,20,"#202020")+lens(34,30,21)+lens(34,73,21)+lens(73,51,21)+lens(121,25,8)+lens(121,74,9);
    const coverEdge=rect(2,3,150,310,android?14:26,"#444","edge")+rect(0,0,150,310,android?14:26,"#121212","surface");
    const camera=button("camera","Основная камера",android?lens(27,30,18)+lens(27,73,18)+lens(27,116,18)+lens(59,35,6):backCameras);
    const cover=button("backglass","Задняя крышка",coverEdge)+camera;
    // 3D exploded stack. Each layer has the same perspective and a small true depth offset.
    // Main page shows the 18 Pro-style rear/camera face; selected models use their own front.
    const stack=(part,x,y,body)=>`<g class="stack-layer" data-stack-layer="${part}"><g transform="matrix(.95 .44 -.38 .79 ${x} ${y})">${body}</g></g>`;
    const edge=(fill="#111")=>rect(3,3,150,310,android?14:26,"#333","edge")+rect(0,0,150,310,android?14:26,fill);
    const batteryPlate=edge("#101010")+battery+
      '<path d="M17 13H133V95H17ZM15 280H135V297H15Z" stroke="#777" fill="#171717"/><path d="M16 101V268M134 101V268" stroke="#666" fill="none"/>';
    const boardPlate=edge("#0e0e0e")+board+port+flex+
      '<path d="M18 109H132V251H18Z" stroke="#666" fill="#171717"/><path d="M23 118v125m104 0V118M23 121h104m0 118H23" fill="none" stroke="#777"/>';
    // A taller viewBox and compact angled offset keep the pieces large, not spread horizontally.
    const top=landing?cover:display;
    const bottom=landing?display:cover;
    const markup=stack(landing?"display":"backglass",176,170,bottom)+
      stack("board",162,126,boardPlate)+stack("battery",148,82,batteryPlate)+
      stack(landing?"backglass":"display",134,38,top);
    const caption=inspect?'<div class="caption"><span>Нажмите на слой или выберите услугу</span></div>':"";
    scheme.innerHTML=`<svg viewBox="0 0 340 522" stroke="#ddd" stroke-width="1.45" stroke-linejoin="round" fill="#111" aria-label="${landing?"Стилизованная многослойная схема iPhone 18 Pro":"Смартфон: экран, аккумулятор, плата и задняя крышка"}">${markup}</svg>${caption}`;
    paintParts(art.dataset.part);
  }
  scheme.addEventListener("click",event=>{
    const node=event.target.closest("[data-node]");
    if(node){pickPart(node.dataset.node);return;}
    const layer=event.target.closest("[data-stack-layer]");
    if(layer&&art.classList.contains("inspect"))pickPart(layer.dataset.stackLayer);
  });
  scheme.addEventListener("keydown",event=>{
    if(event.target.matches("[data-node]") && ["Enter"," "].includes(event.key)){
      event.preventDefault();
      event.target.dispatchEvent(new MouseEvent("click",{bubbles:true}));
    }
  });
  $("#laptop-art").addEventListener("click",event=>{
    if(!art.classList.contains("inspect"))return;
    if(event.target.closest('[data-layer="display"]'))pickPart("matrix");

  });
  const artHome=art.parentElement;
  const narrow=matchMedia("(max-width: 800px)");
  function positionArt() {
    const slot=stage.querySelector(".device-view");
    if (slot && narrow.matches) slot.append(art);
    else if (art.parentElement!==artHome) artHome.prepend(art);
  }
  narrow.addEventListener("change",positionArt);
  function show(html, device = "smartphone") {
    hideList();
    $("#landing").hidden = true;
    stage.hidden = false;
    stage.innerHTML = html;
    if(!stage.querySelector(".device-view")) art.dataset.cracked="false";
    art.dataset.type = device;
    positionArt();
    diagram();
    $("#panel").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  let requestNo=0;
  function home(focus = false) {
    requestNo++;
    hideList();
    currentMessage = "";
    selected = service = null;
    android=false;
    type = "smartphone";
    art.dataset.type = type;
    art.dataset.cracked="false";
    highlight();
    input.value = "";
    stage.hidden = true;
    stage.replaceChildren();
    positionArt();
    diagram();
    $("#landing").hidden = false;
    window.scrollTo(0, 0);
    if (focus) {
      input.focus({ preventScroll: true });
      suggestions();
      if (innerWidth < 601) $("#prices").scrollIntoView({ block: "start" });
    }
  }
  function modelView(html) {
    art.dataset.cracked=String(["display","matrix"].includes(service?.id));
    const existing = stage.querySelector(".model-body");
    if(existing) {
      existing.innerHTML=html;
      if(existing.getBoundingClientRect().top<0) existing.scrollIntoView({block:"start"});
      return;
    }
    show(`<div class="model-controls">${back("browse","Изменить модель")}</div>
      <h2>${escape(selected.title)}</h2>${type==="other"?"":'<div class="device-view"></div>'}
      <div class="model-body" aria-live="polite">${html}</div>`,type);
  }
  function pickPart(part) {
    if(!selected)return;
    const i=selected.services.findIndex(s=>s.id===part);
    if(i>=0){if(service!==selected.services[i]) details(i);return;}
    const name=({display:"Замена дисплея",matrix:"Замена экрана",battery:"Замена аккумулятора",charging:"Ремонт разъёма зарядки",board:"Диагностика платы",camera:"Замена основной камеры",backglass:"Замена задней крышки"})[part];
    if(!name)return;
    service={id:part,name};
    highlight(part);
    currentMessage=`Здравствуйте! ${selected.title}. ${name}. Подскажите стоимость и срок ремонта.`;
    modelView(back("all","Все услуги")+"<h3>"+name+"</h3><p>Стоимость и срок уточнит мастер.</p>"+contactButton());
  }
  function variants(s) {
    if (Number.isFinite(s.fixed_price) && s.fixed_price > 0)
      return [{ price: s.fixed_price, title: "Стоимость работы" }];
    return db.tiers
      .map((t) => ({ tier:t.id, price: s.prices?.[t.id], title: tierName(t), days: t.warranty_days }))
      .filter((v) => Number.isFinite(v.price) && v.price > 0);
  }
  async function selectModel(i, requested = null) {
    const id=++requestNo;
    const model=models[i];
    if(!model.lookup) {
      currentMessage="";
      show(`${back()}<h2>${escape(model.title)}</h2><p role="status">Загружаем цены…</p>`,model.type);
      model.livePrices=false;
      try {
        const data=await liveRequest({action:"services",model:model.id});
        if(id!==requestNo)return;
        model.services=liveServices(data,model);
        model.livePrices=true;
        if(!model.services.length) model.services=[];
        else if(model.type!=="other") model.services.push({id:"board",name:"Ремонт платы",diagnosis:true});
      } catch {
        if(id!==requestNo)return;
        model.services=[];
        if(model.group){
          try {
            const res=await fetch("./"+model.group+".json",{cache:"no-cache"});
            if(!res.ok) throw Error();
            const pack=await res.json();
            if(id!==requestNo)return;
            if(pack.date!==db.updated_at || !Array.isArray(pack.models[model.id]) || !pack.models[model.id].length) throw Error();
            model.services=pack.models[model.id];
            if(pack.quotes?.length) db.quotes=pack.quotes;
          } catch { /* No dated estimate available. */ }
        }
        if(id!==requestNo)return;
      }
    }
    selected = model;
    type = selected.type;
    android=type==="smartphone" && !/iphone/i.test(selected.title);
    service=null;
    const choice=selected.services.findIndex(s=>s.id===requested);
    if(choice>=0) return details(choice);
    services();
  }
  function invitation(list=false){
    return `<div class="summary"><p>Диагностика всегда бесплатна.</p><p>${list?"Не нашли нужную услугу?":"Если хотите уточнить сроки или наличие детали, напишите мастеру."}</p>${contactButton("Связаться с мастером")}</div>`;
  }
  function services() {
    service = null;
    highlight();
    currentMessage = `Здравствуйте! У меня ${selected.title}. Хочу уточнить детали ремонта.`;
    if(selected.lookup || !selected.services.length){
      modelView('<p>На сайте пока нет цен для этой модели. Выберите деталь на схеме или опишите проблему мастеру.</p>'+contactButton("Описать поломку"));
      return;
    }
    const rows = selected.services
      .map((s, i) => {
        const values = variants(s).map((v) => v.price);
        const price = values.length
          ? (values.length > 1 ? "от " : "") + money(Math.min(...values))
          : s.diagnosis ? "После бесплатной диагностики" : "Уточнить";
        return `<button class="row" data-service="${i}" data-part="${escape(s.id)}"><span>${escape(s.name)}</span><strong>${price}</strong>${arrow}</button>`;
      })
      .join("");
    modelView(`<button class="bundle-link" data-action="bundle">${icon("plus")} Выбрать несколько услуг</button><div class="services">${rows}</div><p class="meta">${escape(priceMeta(selected))}</p>${invitation(true)}`);
  }
  function details(i) {
    service = selected.services[i];
    highlight(service.id);
    if(service.diagnosis) {
      currentMessage=`Здравствуйте! ${selected.title}. Хочу записаться на диагностику платы. Подскажите условия и сроки.`;
      modelView(`${back("all","Все услуги")}<h3>Ремонт платы</h3><p>Стоимость зависит от повреждения. Мастер осмотрит устройство и согласует цену до ремонта.</p><p>Диагностика всегда бесплатна. Если хотите обсудить поломку, напишите мастеру.</p>${contactButton("Связаться с мастером")}`);
      return;
    }
    const options = variants(service);
    currentMessage = `Здравствуйте! ${selected.title}. Интересует услуга «${service.name}». Подскажите стоимость и срок ремонта.`;
    const rows=picker(options,"tier",0,false);
    const note = options.length
      ? service.prices
        ? "В стоимость входят деталь и работа мастера."
        : "Условия гарантии мастер уточнит до начала работ."
      : "Для этой услуги цену уточнит мастер.";
    modelView(
      `${back("all", "Все услуги")}<h3>${escape(service.name)}</h3><div class="options">${rows}</div><p class="service-note">${note}</p><p class="meta">${escape(priceMeta(selected))}</p><button class="bundle-link" data-action="bundle">${icon("plus")} Добавить ещё одну услугу</button>${invitation()}`,
      type,
    );
    updateMessage();
  }
  function updateMessage() {
    const v = variants(service)[Number($("input[name=tier]:checked")?.value||0)];
    if (v)
      currentMessage = `Здравствуйте! ${selected.title}. ${service.name}${v.days ? ", " + v.title.toLowerCase() : ""} — ${money(v.price)}. ${v.days ? "Есть ли деталь в наличии? " : ""}Сколько времени займёт ремонт?`;

  }
  function picker(vs,name,initial,hidden){
    if(!vs.length)return "";
    const title=v=>`<span>${escape(v.title)}${v.days?`<small>Гарантия ${v.days} дней</small>`:""}</span><b>${money(v.price)}</b>`;
    if(vs.length===1)return `<div class="single-price">${title(vs[0])}</div>`;
    const rows=vs.map((v,k)=>`<label class="quality-row"><input type="radio" name="${name}" value="${k}" ${k===initial?"checked":""}><span class="quality-copy">${title(v)}</span></label>`).join("");
    return `<details class="quality" ${hidden?"hidden":""}><summary><span class="chosen">${title(vs[initial])}</span></summary><div role="radiogroup" aria-label="Качество детали">${rows}</div></details>`;
  }
  function bundle() {
    const initial=Number($("input[name=tier]:checked")?.value||0);
    const rows=selected.services.map((s,i)=>{
      const vs=variants(s),picked=s===service;
      const prices=picker(vs,"quality-"+i,picked?initial:0,!picked);
      return `<div class="job"><label><input type="checkbox" value="${i}" ${picked?"checked":""}>${escape(s.name)}</label>
        ${prices||`<small>${s.diagnosis?"После бесплатной диагностики":"Уточнить у мастера"}</small>`}</div>`;
    }).join("");
    service=null;
    highlight();
    show(`${back("all","Все услуги")}<h2>${escape(selected.title)}</h2>
      <p>Выберите услуги и запчасти. Диагностика всегда бесплатна.</p>
      <div class="bundle">${rows}</div>
      <div class="bill"><div class="estimate" aria-live="polite"></div><div id="send-bundle"><small>Если хотите уточнить сроки, напишите мастеру.</small>${contactButton("Связаться с мастером")}</div></div>`,type);
    refreshBundle();
  }
  let quoteRequest,quoteTimer;
  function refreshBundle() {
    clearTimeout(quoteTimer);
    quoteRequest?.abort();
    const choices=[];
    stage.querySelectorAll(".job").forEach(row=>{
      const check=row.querySelector('input[type="checkbox"]'), picker=row.querySelector(".quality");
      if(picker) picker.hidden=!check.checked;
      if(!check.checked)return;

      const s=selected.services[Number(check.value)];
      choices.push({s,row,v:variants(s)[Number(row.querySelector("input[type=radio]:checked")?.value||0)]});
    });
    const output=$(".estimate");
    $("#send-bundle").hidden=!choices.length;
    currentMessage="";
    if(!choices.length) {
      output.textContent="Выберите хотя бы одну услугу.";
      return;
    }
    const items=choices.map(({s,v})=>s.name+(v?.tier ? " ("+v.title.toLowerCase()+")" : ""));
    const quote=(db.quotes||[]).find(q=> q.model===selected.id && q.date===db.updated_at &&
      q.items.length===choices.length && choices.every(({s,v})=>v && q.items.some(x=>
        x.id===s.id && x.tier===v.tier && x.single===v.price)));
    const total=choices.length===1 ? choices[0].v?.price : quote?.total;
    const subtotal=choices.reduce((sum,c)=>sum+(c.v?.price||0),0);
    const missing=choices.filter(c=>!c.v).length;
    const line=(name,value)=>`<div class="sumline"><span>${name}</span><b>${money(value)}</b></div>`;
    let message;
    const model=selected.id, title=selected.title;
    if(db.quote_url && !missing && choices.every(c=>c.v.tier) && choices.length<=5){
      const controller=quoteRequest=new AbortController();
      const request={model,items:choices.map(({s,v})=>({id:s.id,tier:v.tier}))};
      quoteTimer=setTimeout(async()=>{
        if(!output.isConnected)return;
        const timer=setTimeout(()=>controller.abort(),6500);
        try{
          const url=new URL(db.quote_url);
          if(url.protocol!=="https:")return;
          const res=await fetch(url,{method:"POST",credentials:"omit",redirect:"error",cache:"no-store",
            headers:{"Content-Type":"application/json"},body:JSON.stringify(request),signal:controller.signal});
          if(!res.ok)return;
          const data=await res.json();
          if(!output.isConnected||controller.signal.aborted||model!==selected?.id||data.model!==model||
             data.currency!=="RUB"||!Number.isSafeInteger(data.total)||data.total<=0||
             data.singles?.length!==choices.length||!data.singles.every(p=>Number.isSafeInteger(p)&&p>0)||
             data.total>data.singles.reduce((a,b)=>a+b,0))return;
          choices.forEach(({s,v,row},i)=>{if(v.price!==data.singles[i]){s.prices[v.tier]=data.singles[i];v.price=data.singles[i];const chosen=row.querySelector(".chosen b, .single-price b");if(chosen)chosen.textContent=money(v.price);const checked=row.querySelector("input[type=radio]:checked");if(checked)checked.nextElementSibling.querySelector("b").textContent=money(v.price);}});
          render(data.total,true,data.singles.reduce((a,b)=>a+b,0));
        }catch{/* Keep the dated catalogue estimate. */}
        finally{clearTimeout(timer)}
      },320);
    }
    render(total,false);
    function render(total,live,actualSubtotal=subtotal){
    const valid=Number.isSafeInteger(total) && total>0;
    const saved=valid?actualSubtotal-total:0;
    if(valid){
      output.innerHTML=(saved>0?`<small>По отдельности ${money(actualSubtotal)} · Экономия ${money(saved)}</small>`:"")+line("Итого",total);
      message="Итого по сайту "+money(total)+". Подтвердите, пожалуйста, цену и срок ремонта.";
    }else if(!missing){
      output.innerHTML=line("Без скидки",subtotal)+"<small>Мастер уточнит скидку за комплексный ремонт.</small>";
      message="По отдельности "+money(subtotal)+". Сколько будет стоить совместный ремонт и сколько времени он займёт?";
    }else{
      output.innerHTML=(subtotal?line("Сумма по работам с ценой",subtotal):"")+`<small>${subtotal?"Остальные работы":"Работы"} оценим после бесплатной диагностики.</small>`;
      message="Уточните, пожалуйста, общую стоимость и срок ремонта.";
    }
    if(!missing) output.insertAdjacentHTML("beforeend",live?"<small>Цена обновлена</small>":`<small>${escape(priceMeta(selected))}${choices.length>1&&selected.livePrices?" · комплексная скидка уточняется":""}</small>`);
    currentMessage=`Здравствуйте! ${title}.\n${items.join("\n")}\n${message}`;
    }
  }
  function updateLink() {
    $("#to-tg").href = $("#tg").href + "?text=" + encodeURIComponent(draft.value.trim());
    status.textContent = "";
  }
  function openChat(text) {
    draft.value = text || "Здравствуйте! Хочу уточнить стоимость ремонта. ";
    $("#to-max").href = $("#max").href;
    updateLink();
    chat.showModal();
  }
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = "Скопировано";
    } catch {
      draft.focus();
      draft.select();
      status.textContent = "Выберите «Копировать»";
    }
  };
  draft.oninput = updateLink;
  input.addEventListener("input", suggestions);
  input.addEventListener("focus", suggestions);
  input.addEventListener("click", () => {
    if (list.hidden) suggestions();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideList();
      return;
    }
    if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    if (list.hidden) suggestions();
    const buttons = [...list.querySelectorAll("button")];
    active =
      event.key === "ArrowDown"
        ? (active + 1) % buttons.length
        : active < 1
          ? buttons.length - 1
          : active - 1;
    buttons.forEach((b, n) => b.classList.toggle("active", n === active));
    buttons[active].scrollIntoView({ block: "nearest" });
  });
  $("#search").onsubmit = (e) => {
    e.preventDefault();
    if (active >= 0) {
      list.querySelectorAll("button")[active].click();
      return;
    }
    const q = norm(input.value),
      found = hits();
    const exact = found.filter(({m}) => m.keys.includes(q));
    if (q && exact.length === 1) selectModel(exact[0].i);
    else {
      input.focus();
      suggestions();
    }
  };
  function menu(open) {
    $("#burger").setAttribute("aria-expanded", String(open));
    $("#menu").classList.toggle("open", open);
  }
  $("#burger").onclick = () => menu(!$("#menu").classList.contains("open"));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      menu(false);
      hideList();
    }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#prices")) hideList();
    if (!e.target.closest("#burger")) menu(false);
    const b = e.target.closest("button,a");
    if (!b) return;
    const d = b.dataset;
    if (b.matches('[href="#prices"],[href="#top"]')) {
      e.preventDefault();
      home(b.hash === "#prices");
      return;
    }
    if (d.more) {
      const first=Number(d.more);
      suggestions(first+12);
      list.querySelectorAll("[data-model]")[first]?.focus();
      return;
    }
    if (d.model != null) return selectModel(Number(d.model));
    if (d.service != null) {
      details(Number(d.service));
      if(narrow.matches && art.getBoundingClientRect().top < 0) art.scrollIntoView({block:"start"});
      return;
    }
    switch (d.action) {
      case "bundle":
        bundle();
        break;
      case "reset":
        home();
        break;
      case "browse":
        home(true);
        break;
      case "unknown":
        openChat(
          input.value.trim()
            ? `Здравствуйте! Подскажите стоимость ремонта устройства ${input.value.trim()}.`
            : "",
        );
        break;
      case "all":
        services();
        break;
      case "chat":
        openChat(b.closest(".hero") ? currentMessage : "");
        break;
    }
  });
  document.addEventListener("click",e=>{
    stage.querySelectorAll(".quality[open]").forEach(m=>{if(!m.contains(e.target))m.open=false});
  });
  stage.addEventListener("keydown",e=>{
    const m=e.target.closest(".quality");
    if(m && e.key==="Escape"){m.open=false;m.querySelector("summary").focus()}
  });
  stage.onchange = (e) => {
    const menu=e.target.closest(".quality");
    if(menu){
      menu.querySelector(".chosen").innerHTML=e.target.nextElementSibling.innerHTML;
      menu.open=false;
      menu.querySelector("summary").focus({preventScroll:true});
    }
    if (e.target.closest(".bundle")) refreshBundle();

    if (e.target.name === "tier") updateMessage();
  };
  diagram();
  initialize();
})();
