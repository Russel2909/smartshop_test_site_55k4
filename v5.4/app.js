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
      id: "ask-"+m.label, title: m.label, type: /ipad|tablet|tab\s|планшет/i.test(m.label)?"tablet":/macbook|laptop|ноутбук/i.test(m.label)?"laptop":"smartphone", services: [], lookup: true,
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
    keyboard:"Замена клавиатуры", trackpad:"Замена трекпада", hinges:"Восстановление петель"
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
    return model.livePrices?"":"Ориентировочно, по прайсу от "+db.updated_at.split("-").reverse().join(".");
  }
  function priceMetaMarkup(model) {
    const note=priceMeta(model);
    return note?`<p class="meta">${escape(note)}</p>`:"";
  }
  async function initialize() {
    try {
      // The snapshot is used only when opening a local copy. HTTP always reads the JSON file.
      let data = window.SMARTSHOP_PRICES;
      if (!data) {
        const res = await fetch("/v5.4/catalog.json", { cache: "no-cache" });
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
  const landing=$("#landing");
  function fitSearch(scroll=false){
    if(list.hidden||landing.hidden)return;
    const viewport=window.visualViewport;
    const top=viewport?.offsetTop||0, bottom=top+(viewport?.height||innerHeight);
    const search=$("#search"), box=search.getBoundingClientRect();
    if(innerWidth>800){
      const transform=getComputedStyle(landing).transform;
      const previous=transform==="none"?0:-new DOMMatrixReadOnly(transform).m42;
      const baseBottom=box.bottom+previous;
      const baseTop=landing.getBoundingClientRect().top+previous;
      const maxShift=Math.max(0,baseTop-$("#menu").closest("header").getBoundingClientRect().bottom-12);
      const shift=Math.min(maxShift,Math.max(36,baseBottom+Math.min(350,bottom*.43)+16-bottom));
      landing.dataset.shift=String(shift);
      landing.style.setProperty("--search-shift",shift+"px");
      list.style.maxHeight=Math.max(76,Math.min(350,bottom-baseBottom+shift-12))+"px";
    }else{
      landing.dataset.shift="0";landing.style.removeProperty("--search-shift");
      if(scroll&&bottom-box.bottom<200) window.scrollBy({top:box.top-top-12,behavior:"instant"});
      const next=search.getBoundingClientRect();
      list.style.maxHeight=Math.max(60,Math.min(350,bottom-next.bottom-12))+"px";
    }
  }
  window.addEventListener("resize",()=>fitSearch(true));
  window.visualViewport?.addEventListener("resize",()=>fitSearch(true));
  window.visualViewport?.addEventListener("scroll",()=>fitSearch());
  function hideList() {
    landing.dataset.shift="0";landing.style.removeProperty("--search-shift");
    list.style.removeProperty("max-height");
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
    fitSearch(document.activeElement===input);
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

    .stacked .stack-layer{opacity:var(--layer-opacity,1);transform:translate3d(0,var(--layer-lift,0px),0);transition:transform .9s cubic-bezier(.22,.75,.19,1),opacity .8s cubic-bezier(.22,.75,.19,1);transform-box:view-box}
    .stacked .stack-layer.is-raised{filter:none}
    @media(prefers-reduced-motion:reduce){.stacked .stack-layer{transition:none}}
    @media(min-width:801px){
      .hero:has(#stage:not([hidden])) #panel{margin-top:0;margin-bottom:auto}
      .hero>aside #art.drawing:has(.stacked){width:100%;margin-inline:0}
      .hero>aside #art.drawing .exploded{height:100%;min-height:0;display:grid;place-items:center;padding:0}
      .hero>aside #art.drawing .exploded svg{width:100%;height:100%;max-height:100%;min-height:0;display:block}
    }
    #stage .quality{overflow:hidden}
    #stage .quality-row:first-child{border-top:0}
    #stage .quality-row:last-child{border-radius:0}
    #stage .quality-row{transition:background .22s}
    #stage .quality .quality-row input{border-radius:50%}
    #stage .quality .quality-row input:checked:after{width:7px;height:7px;border:0;border-radius:50%;background:white;transform:none}
    #stage .quality-row:focus-within{outline:2px solid #222;outline-offset:-2px}
    #stage .bundle .quality{margin-left:31px}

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
    #art[data-type=laptop].inspect #laptop-art [data-layer=display]{cursor:pointer}
    .exploded [role=button]{cursor:pointer;touch-action:manipulation}
    .exploded:not(.stacked) [role=button]{transition:opacity .25s,filter .25s}
    .exploded:not(.stacked) [role=button]:focus-visible{outline:2px solid #fff}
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
      .device-view #art.drawing .stacked svg{max-height:min(42svh,300px);filter:none}
      .hero:has(#landing:not([hidden])) aside #art.drawing:has(.stacked){display:grid;grid-column:1/-1;width:100%;margin:0 auto 5px}
      .hero:has(#landing:not([hidden])) aside #art.drawing .stacked svg{max-height:min(42svh,300px)}
      #stage:has(.symptoms) .exploded svg{max-height:27svh}
      #stage:has(.exploded) .tabs{margin:8px 0}
      #stage:has(.exploded) h2 br{display:none}
      #stage:has(.exploded) h2 br+*{margin-left:5px}
      #stage:has(.exploded) h2{font-size:clamp(28px,7vw,42px)}
    }`;
  css.textContent+=SSModelScheme.css;
  document.head.append(css);
  const isPhoneDisplay=s=>["smartphone","tablet"].includes(type)&&s?.id==="display";
  function screenState(state){art.dataset.glass=state;paintParts(art.dataset.part||"");}
  function paintParts(part){
    if(scheme.classList.contains("stacked")){
      SSModelScheme.paint(scheme,part,art.dataset.glass||"clean",true,art.classList.contains("inspect")&&!art.classList.contains("loading"));
      return;
    }
    scheme.querySelectorAll("[data-node]").forEach(node=>{
      node.classList.toggle("lit",node.dataset.node===part);
      node.classList.toggle("dim",!!part && !["water","other"].includes(part) && node.dataset.node!==part);
    });
  }
  let diagramKey="", swapCleanup=null;
  function animateSwap(old,next){
    swapCleanup?.();
    if(!old||!next||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const clone=old;
    clone.removeAttribute("id");
    clone.classList.add("device-outgoing");
    clone.setAttribute("aria-hidden","true");
    clone.querySelectorAll("[tabindex]").forEach(n=>n.removeAttribute("tabindex"));
    art.append(clone);
    const distance=Math.max(art.clientWidth,240)*1.12;
    const timing={duration:620,easing:"cubic-bezier(.22,.75,.19,1)",fill:"both"};
    const gone=clone.animate([{transform:"translateX(0)"},{transform:"translateX("+(-distance)+"px)"}],timing);
    const arriving=next.animate([{transform:"translateX("+distance+"px)"},{transform:"translateX(0)"}],timing);
    const lightAnimations=[];
    // The clipping mask travels with the screen, but the reflection travels in the opposite direction.
    for(const [svg,from,to] of [[clone,0,distance],[next,-distance,0]]){
      const ctm=svg.getScreenCTM?.();
      const scale=ctm?.a?1/Math.hypot(ctm.a,ctm.b):1;
      svg.querySelectorAll(".glass-shine,.glass-clean-shine").forEach(g=>{
        lightAnimations.push(g.animate([{transform:"translateX("+from*scale+"px)"},{transform:"translateX("+to*scale+"px)"}],timing));
      });
    }
    art.classList.add("device-swapping");
    swapCleanup=()=>{gone.cancel();arriving.cancel();lightAnimations.forEach(a=>a.cancel());clone.remove();art.classList.remove("device-swapping");swapCleanup=null;};
    arriving.finished.then(()=>swapCleanup?.()).catch(()=>{});
  }
  function diagram(){
    const inspect=!!stage.querySelector(".device-view");
    const kind=art.dataset.type;
    const modelName=selected?.title||"iPhone 18 Pro";
    const android=kind==="smartphone"&&!/iphone/i.test(modelName);
    const selectedStyle=new URLSearchParams(location.search).get("glass-style")||"prism";
    const key=kind==="smartphone"?(android?"android":"iphone")+":"+selectedStyle:kind==="tablet"?"tablet:"+selectedStyle:kind;
    const changed=diagramKey!==key;
    let outgoing=null;
    if(changed&&diagramKey){
      swapCleanup?.();
      const last=diagramKey==="laptop"?$("#laptop-art"):scheme.querySelector("svg");
      if(last)outgoing=last.cloneNode(true);
    }
    art.classList.toggle("inspect",inspect);
    art.classList.toggle("drawing",kind==="smartphone"||kind==="tablet");
    scheme.classList.toggle("stacked",kind==="smartphone"||kind==="tablet");
    if(changed){
      diagramKey=key;
      if(art.classList.contains("drawing")){
        scheme.innerHTML=SSModelScheme.render(kind==="tablet"?"Tablet":android?"Samsung Galaxy":"iPhone 18 Pro",true,selectedStyle);
      }else scheme.replaceChildren();
    }
    paintParts(art.dataset.part);
    if(changed&&outgoing)animateSwap(outgoing,kind==="laptop"?$("#laptop-art"):scheme.querySelector("svg"));
  }
  scheme.addEventListener("click",event=>{
    if(!art.classList.contains("inspect")||art.classList.contains("loading"))return;
    const node=event.target.closest("[data-node]");
    if(node){const part=node.dataset.node;if(art.dataset.part===part)highlight(SSModelScheme.up(part));else pickPart(part);return;}
    const layer=event.target.closest("[data-stack-layer]");
    if(layer&&art.classList.contains("inspect")){if(layer.dataset.stackLayer==="internals")highlight("internals");else pickPart(layer.dataset.stackLayer);}
  });
  scheme.addEventListener("keydown",event=>{
    if(!art.classList.contains("inspect")||art.classList.contains("loading"))return;
    if(event.key==="Escape"&&art.classList.contains("inspect")){event.preventDefault();highlight(SSModelScheme.up(art.dataset.part||""));return;}
    if(event.target.matches("[data-node]") && ["Enter"," "].includes(event.key)){
      event.preventDefault();
      event.target.dispatchEvent(new MouseEvent("click",{bubbles:true}));
    }
  });
  $("#laptop-art").addEventListener("click",event=>{
    if(!art.classList.contains("inspect")||art.classList.contains("loading"))return;
    const layer=event.target.closest("[data-layer]");
    if(layer){const key=layer.dataset.layer;pickPart(key==="display"?(selected?.services.some(s=>s.id==="matrix")?"matrix":"display"):key);}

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
    if(stage.contains(art))artHome.prepend(art);
    stage.innerHTML = html;
    if(!stage.querySelector(".device-view")){art.dataset.cracked="false";art.dataset.glass="clean";}
    art.dataset.type = device;
    positionArt();
    diagram();
    $("#panel").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  let requestNo=0;
  function home(focus = false) {
    requestNo++;
    art.classList.remove("loading");
    hideList();
    currentMessage = "";
    selected = service = null;
    android=false;
    type = "smartphone";
    if(!focus)art.dataset.type = type;
    art.dataset.cracked="false";
    screenState("clean");
    highlight();
    input.value = "";
    stage.hidden = true;
    if(stage.contains(art))artHome.prepend(art);
    stage.replaceChildren();
    positionArt();
    if(focus){art.classList.remove("inspect");paintParts("");}else diagram();
    $("#landing").hidden = false;
    window.scrollTo(0, 0);
    if (focus) {
      input.focus({ preventScroll: true });
      suggestions();
      if (innerWidth < 801) fitSearch(true);
    }
  }
  function modelView(html) {
    art.dataset.cracked=String(["display","matrix"].includes(service?.id));
    const existing = stage.querySelector(".model-body");
    if(existing) {
      existing.innerHTML=html;
      if(narrow.matches && existing.getBoundingClientRect().top<0 && !document.activeElement?.closest(".model-body")) existing.scrollIntoView({block:"start",behavior:"smooth"});
      return;
    }
    show(`<div class="model-controls">${back("browse","Изменить модель")}</div>
      <h2>${escape(selected.title)}</h2>${type==="other"?"":'<div class="device-view"></div>'}
      <div class="model-body" aria-live="polite">${html}</div>`,type);
  }
  function pickPart(part) {
    if(!selected||art.classList.contains("loading"))return;
    const i=selected.services.findIndex(s=>s.id===part);
    if(i>=0){if(service!==selected.services[i]) details(i);else highlight(part);return;}
    const name=({display:"Замена дисплея",matrix:"Замена экрана",battery:"Замена АКБ",charging:"Ремонт разъёма зарядки",board:"Диагностика платы",camera:"Замена основной камеры",backglass:"Замена задней крышки",keyboard:"Замена клавиатуры",trackpad:"Замена трекпада",hinges:"Восстановление петель"})[part];
    if(!name)return;
    service={id:part,name};
    screenState(isPhoneDisplay(service)?"broken":"clean");
    highlight(part);
    currentMessage=`${selected.title}\n${name}`;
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
    if(!model)return;
    selected=model;
    type=model.type;
    android=type==="smartphone"&&!/iphone/i.test(model.title);
    service=null;
    art.dataset.glass="clean";
    art.dataset.part="";
    art.dataset.cracked="false";
    if(!model.lookup) {
      currentMessage="";
      art.classList.add("loading");
      modelView('<p role="status">Загружаем цены…</p>');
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
            const res=await fetch("/v5.4/"+model.group+".json",{cache:"no-cache"});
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
    if(model.type!=="other"){
      const required=[{id:"board",name:"Ремонт платы",diagnosis:true}];
      if(model.type==="laptop")required.push({id:"keyboard",name:"Замена клавиатуры"},{id:"battery",name:"Замена АКБ"},{id:"hinges",name:"Восстановление петель"});
      for(const row of required)if(!model.services.some(s=>s.id===row.id))model.services.push(row);
      if(model.type==="laptop")model.services=model.services.map(s=>s.id==="battery"?{...s,name:"Замена АКБ"}:s);
    }
    art.classList.remove("loading");
    paintParts(art.dataset.part||"");
    const choice=selected.services.findIndex(s=>s.id===requested);
    if(choice>=0) return details(choice);
    services();
  }
  function invitation(list=false){
    return `<div class="summary"><p>Бесплатная диагностика</p><p class="${list?"missing-service":""}">${list?"Не нашли нужную услугу?":"Если хотите уточнить сроки или наличие детали, напишите мастеру."}</p>${contactButton("Связаться с мастером")}</div>`;
  }
  function services() {
    service = null;
    screenState("clean");
    highlight();
    currentMessage = selected.title;
    if(!selected.services.length){
      modelView('<p>На сайте пока нет цен для этой модели. Опишите проблему мастеру.</p>'+contactButton("Описать поломку"));
      return;
    }
    if(selected.services.some(s=>variants(s).length)) window.dispatchEvent(new Event("ss:price"));
    const rows = selected.services
      .map((s, i) => {
        const values = variants(s).map((v) => v.price);
        const price = values.length
          ? (values.length > 1 ? "от " : "") + money(Math.min(...values))
          : s.diagnosis ? "После диагностики" : "Уточнить";
        return `<button class="row" data-service="${i}" data-part="${escape(s.id)}"><span>${escape(s.name)}</span><strong>${price}</strong>${arrow}</button>`;
      })
      .join("");
    modelView(`<button class="bundle-link" data-action="bundle">${icon("plus")} Выбрать несколько услуг</button><div class="services">${rows}</div>${priceMetaMarkup(selected)}${invitation(true)}`);
  }
  function details(i) {
    service = selected.services[i];
    screenState(isPhoneDisplay(service)?"broken":"clean");
    highlight(service.id);
    if(service.diagnosis) {
      currentMessage=`${selected.title}\nРемонт платы — после диагностики`;
      modelView(`${back("all","Все услуги")}<h3>Ремонт платы</h3><p>Стоимость зависит от повреждения. Мастер осмотрит устройство и согласует цену до ремонта.</p><p>Бесплатная диагностика. Если хотите обсудить поломку, напишите мастеру.</p>${contactButton("Связаться с мастером")}`);
      return;
    }
    const options = variants(service);
    if(options.length) window.dispatchEvent(new Event("ss:price"));
    currentMessage = `${selected.title}\n${service.name}`;
    const rows=picker(options,"tier",isPhoneDisplay(service)?-1:0,false,isPhoneDisplay(service));
    const note = options.length
      ? service.prices
        ? "В стоимость входят деталь и работа мастера."
        : "Условия гарантии мастер уточнит до начала работ."
      : "Для этой услуги цену уточнит мастер.";
    modelView(
      `${back("all", "Все услуги")}<h3>${escape(service.name)}</h3><div class="options">${rows}</div><p class="service-note">${note}</p>${priceMetaMarkup(selected)}<button class="bundle-link" data-action="bundle">${icon("plus")} Добавить ещё одну услугу</button>${invitation()}`,
      type,
    );
    updateMessage();
  }
  function updateMessage() {
    const checked=$("input[name=tier]:checked");
    if(isPhoneDisplay(service)&&!checked)return;
    const v = variants(service)[Number(checked?.value||0)];
    if(isPhoneDisplay(service)&&v)screenState(SSModelScheme.tier(v.tier));
    if (v)
      currentMessage = `${selected.title}\n${service.name}${v.days ? ", " + v.title.toLowerCase() : ""} — ${money(v.price)}`;

  }
  function picker(vs,name,initial,hidden,forceRadio=false){
    if(!vs.length)return "";
    const title=v=>`<span>${escape(v.title)}${v.days?`<small>Гарантия ${v.days} дней</small>`:""}</span><b>${money(v.price)}</b>`;
    if(vs.length===1&&!forceRadio)return `<div class="single-price" ${hidden?"hidden":""}>${title(vs[0])}</div>`;
    const rows=vs.map((v,k)=>`<label class="quality-row"><input type="radio" name="${name}" value="${k}" ${k===initial?"checked":""}><span class="quality-copy">${title(v)}</span></label>`).join("");
    return `<div class="quality" role="radiogroup" aria-label="Качество детали" ${hidden?"hidden":""}>${rows}</div>`;
  }
  function bundle() {
    const initial=Number($("input[name=tier]:checked")?.value||0);
    const rows=selected.services.map((s,i)=>{
      const vs=variants(s),picked=s===service;
      const prices=picker(vs,"quality-"+i,picked?initial:0,!picked);
      return `<div class="job"><label><input type="checkbox" value="${i}" ${picked?"checked":""}>${escape(s.name)}</label>
        ${prices||`<small>${s.diagnosis?"После диагностики":"Уточнить у мастера"}</small>`}</div>`;
    }).join("");
    const pickedPart=service?.id;
    if(isPhoneDisplay(service)){const v=variants(service)[initial];screenState(v?SSModelScheme.tier(v.tier):"broken");}else screenState("clean");
    service=null;
    highlight(pickedPart||"");
    modelView(`${back("all","Все услуги")}
      <p>Выберите услуги и запчасти. Бесплатная диагностика.</p>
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
      row.querySelectorAll(".bundle-price-note").forEach(el=>el.remove());
      row.querySelectorAll("b").forEach(el=>el.classList.remove("regular-price"));
      const check=row.querySelector('input[type="checkbox"]'), picker=row.querySelector(".quality,.single-price");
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
          render(data.total,true,data.singles.reduce((a,b)=>a+b,0),data.discounted);
          window.dispatchEvent(new Event("ss:price"));
        }catch{/* Keep the dated catalogue estimate. */}
        finally{clearTimeout(timer)}
      },320);
    }
    render(total,false);
    function render(total,live,actualSubtotal=subtotal,discounted=choices.map(({s,v})=>quote?.items?.find(x=>x.id===s.id&&x.tier===v?.tier)?.discounted)){
    for(const {row} of choices){row.querySelectorAll(".bundle-price-note").forEach(el=>el.remove());row.querySelectorAll("b").forEach(el=>el.classList.remove("regular-price"));}
    const valid=Number.isSafeInteger(total) && total>0;
    const saved=valid?actualSubtotal-total:0;
    if(valid){
      output.innerHTML=(saved>0?`<small>По отдельности <s>${money(actualSubtotal)}</s> · Экономия ${money(saved)}</small>`:"")+line("Итого",total);
      const hasBreakdown=Array.isArray(discounted)&&discounted.length===choices.length&&discounted.every((p,i)=>Number.isSafeInteger(p)&&p>0&&p<=choices[i].v.price)&&discounted.reduce((a,b)=>a+b,0)===total;
      if(saved>0)choices.forEach(({row,v},i)=>{
        const regular=row.querySelector("input[type=radio]:checked")?.nextElementSibling?.querySelector("b")||row.querySelector(".single-price b");
        if(!regular)return;
        regular.classList.add("regular-price");
        const note=document.createElement("span");note.className="bundle-price-note";
        note.textContent=hasBreakdown?money(discounted[i]):"В комплекте";
        regular.insertAdjacentElement("afterend",note);
      });
      message="Итого по сайту "+money(total)+". Подтвердите, пожалуйста, цену и срок ремонта.";
    }else if(!missing){
      output.innerHTML=line("Без скидки",subtotal)+"<small>Мастер уточнит скидку за комплексный ремонт.</small>";
      message="По отдельности "+money(subtotal)+". Сколько будет стоить совместный ремонт и сколько времени он займёт?";
    }else{
      output.innerHTML=(subtotal?line("Сумма по работам с ценой",subtotal):"")+`<small>${subtotal?"Остальные работы":"Работы"} оценим после бесплатной диагностики.</small>`;
      message="Уточните, пожалуйста, общую стоимость и срок ремонта.";
    }
    if(!missing){
      const note=live?"Цена обновлена":priceMeta(selected)||(choices.length>1?"Комплексная скидка уточняется":"");
      if(note)output.insertAdjacentHTML("beforeend",`<small>${escape(note)}</small>`);
    }
    currentMessage=`${title}\n${items.join("\n")}\n${valid?"Итого: "+money(total):missing?"Часть работ без цены":"По отдельности: "+money(subtotal)}`;
    }
  }
  let chatContext="";
  function composedMessage(){
    return [chatContext,draft.value.trim()].filter(Boolean).join("\n\n");
  }
  function updateLink() {
    const link=new URL($("#tg").href), text=composedMessage();
    if(text)link.searchParams.set("text",text);
    $("#to-tg").href=link.href;
    $("#copy").disabled=!text;
    status.textContent = "";
  }
  function openChat(text) {
    chatContext=text||"";
    const context=$("#chat-context");
    if(context){context.textContent=chatContext;context.hidden=!chatContext;}
    draft.value = "";
    $("#to-max").href = $("#max").href;
    updateLink();
    chat.showModal();
  }
  $("#copy").onclick = async () => {
    const text=composedMessage();
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "Скопировано";
    } catch {
      const field=document.createElement("textarea");
      field.value=text;field.style.cssText="position:fixed;opacity:0;pointer-events:none";
      chat.append(field);field.select();
      let ok=false;try{ok=document.execCommand("copy")}catch{}
      field.remove();draft.focus();
      status.textContent=ok?"Скопировано":"Не удалось скопировать";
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
            ? input.value.trim()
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
  stage.onchange = (e) => {
    if (e.target.closest(".bundle")) {
      const row=e.target.closest(".job");
      const checked=row?.querySelector('input[type="checkbox"]:checked')||stage.querySelector('.job input[type="checkbox"]:checked');
      const picked=checked?selected.services[Number(checked.value)]:null;
      if(isPhoneDisplay(picked)){const job=checked.closest(".job"),v=variants(picked)[Number(job.querySelector("input[type=radio]:checked")?.value||0)];screenState(v?SSModelScheme.tier(v.tier):"broken");}else screenState("clean");
      highlight(picked?.id||"");
      refreshBundle();
    }
    if (e.target.name === "tier") updateMessage();
  };
  diagram();
  initialize();
})();
