"use strict";
(async () => {
  if(!window.SSModelSearch)await import("/assets/model-search.js?v=1");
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
  const searchTools=window.SSModelSearch, norm=searchTools.norm;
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
            title: searchTools.label({...m,label}),
            searchLabels: [...searchTools.labels({...m,label,brand:b.label}),m.label],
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
      searchLabels: searchTools.labels(m),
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
  let catalogPromise=null, ambiguousModels=new Map();
  async function loadLiveCatalog() {
    try {
      const data=await liveRequest({action:"catalog"});
      if(!Array.isArray(data.models)||!data.models.length) return;
      ambiguousModels=searchTools.ambiguous(data.models);
      const known=new Map(models.filter(m=>!m.lookup).map(m=>[m.id,m]));
      const additions=[];
      for(const row of data.models) {
        if(typeof row.id!=="string"||typeof row.label!=="string"||!row.label.trim()) continue;
        const old=known.get(row.id);
        if(old) {
          old.keys=[...new Set([...old.keys,norm(row.label)])];
          old.searchLabels=[...new Set([...old.searchLabels,...searchTools.labels(row)])];
          old.liveSupported=true;
          continue;
        }
        const dtype=String(row.type||"").toLowerCase();
        const kind=/ноутбук|laptop|macbook/.test(dtype)?"laptop":/планшет|tablet|ipad/.test(dtype)?"tablet":/смартфон|телефон|phone/.test(dtype)?"smartphone":"other";
        const title=searchTools.label(row);
        const brand=typeof row.brand==="string"?row.brand:"";
        const keys=[title,brand+" "+title,title.replace(/^Samsung /i,"Samsung Galaxy "),title.replace(/^(Samsung |Google )/i,"")].map(norm);
        if(!additions.some(m=>m.id===row.id)) additions.push({id:row.id,title,brand,type:kind,services:[],keys,searchLabels:searchTools.labels(row),liveSupported:true});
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
      catalogPromise=loadLiveCatalog();
      await catalogPromise;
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
      .filter(({ m }) => (!category || m.type===category) && (m.keys.some((k) => k.includes(q)) || searchTools.matches(value,m.searchLabels||[])))
      .sort((a, b) => Number(b.m.keys.includes(q)) - Number(a.m.keys.includes(q)));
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
      if(m.keys.some(k=>searchTools.oneTypo(q,k)) || searchTools.fuzzy(input.value,m.searchLabels||[])) rows.push({m,i});
    });
    const groups=new Set();
    const visible=rows.filter(({m})=>{
      const group=ambiguousModels.get(m.id);
      if(!group)return true;
      if(groups.has(group))return false;
      groups.add(group);return true;
    });
    let html = visible.slice(0, limit)
      .map(
        ({ m, i }) =>
          `<button type="button" class="row" id="model-${i}" data-model="${i}">${escape(m.title)} ${ambiguousModels.has(m.id) ? "<small>Уточнить модификацию</small>" : m.lookup ? "<small>Уточнить</small>" : ""} ${arrow}</button>`,
      )
      .join("");
    if (fuzzy && rows.length) html='<p>Возможно, вы имели в виду</p>'+html;
    if (visible.length > limit) html += `<button type="button" class="row" data-more="${limit}">Показать ещё · осталось ${visible.length-limit}</button>`;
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
    closeBundle();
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
    if(bundleState)closeBundle();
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
    // Do not fetch a price until the live catalogue has resolved name collisions.
    if(catalogPromise)await catalogPromise;
    if(id!==requestNo)return;
    if(ambiguousModels.has(model.id)){
      hideList();
      openChat(model.title+"\nУточните точную модификацию устройства.");
      return;
    }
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
  function priceEvent(name,source="live"){window.dispatchEvent(new CustomEvent("ss:"+name,{detail:{source}}));}
  function services() {
    service = null;
    screenState("clean");
    highlight();
    currentMessage = selected.title;
    if(!selected.services.length){
      modelView('<p>На сайте пока нет цен для этой модели. Опишите проблему мастеру.</p>'+contactButton("Описать поломку"));
      return;
    }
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
    if(selected.services.some(s=>variants(s).length))priceEvent("price-view",selected.livePrices?"live":"reserve");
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
    if(options.length)priceEvent("price-view",selected.livePrices?"live":"reserve");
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
  let bundleState=null;
  function closeBundle(){
    if(bundleState){bundleState.controller.abort();bundleState=null;}
  }
  function bundle() {
    closeBundle();
    const model=selected, activeService=service;
    const chosen=$("input[name=tier]:checked");
    const rows=model.services.map((s,i)=>{
      const vs=variants(s),picked=s===activeService;
      // Preserve an already chosen option from the single-service view.
      // Every newly opened service, including a one-option service, needs an explicit choice.
      const initial=picked?(chosen?Number(chosen.value):vs.length===1&&!isPhoneDisplay(s)?0:-1):-1;
      const prices=picker(vs,"quality-"+i,initial,!picked,true);
      return `<div class="job"><label><input type="checkbox" value="${i}" ${picked?"checked":""}>${escape(s.name)}</label>
        ${prices?'<small class="bundle-choice-hint" hidden></small>'+prices:`<small>${s.diagnosis?"После диагностики":"Уточнить у мастера"}</small>`}</div>`;
    }).join("");
    const pickedPart=activeService?.id;
    if(isPhoneDisplay(activeService)){const v=chosen?variants(activeService)[Number(chosen.value)]:null;screenState(v?SSModelScheme.tier(v.tier):"broken");}else screenState("clean");
    service=null;
    highlight(pickedPart||"");
    modelView(`${back("all","Все услуги")}
      <p>Выберите услуги и запчасти. Бесплатная диагностика.</p>
      <div class="bundle">${rows}</div>
      <div class="bill"><div class="estimate" aria-live="polite"></div><div id="send-bundle"><small>Если хотите уточнить сроки, напишите мастеру.</small>${contactButton("Связаться с мастером")}</div></div>`,type);
    bundleState={model,order:[],cache:new Map(),queue:[],running:0,version:0,controller:new AbortController()};
    refreshBundle();
  }
  const itemKey=c=>c.s.id+":"+c.v.tier;
  const bundleActive=state=>bundleState===state && selected===state.model && !!stage.querySelector(".bundle")&&!state.controller.signal.aborted;
  function bundleQuote(state,items,version){
    if(!items.length)return Promise.resolve({total:0,singles:new Map(),live:true});
    if(items.some(c=>!c.v))return Promise.resolve(null);
    if(items.length===1){
      const c=items[0];
      return Promise.resolve({total:c.v.price,singles:new Map(c.v.tier?[[itemKey(c),c.v.price]]:[]),live:!!state.model.livePrices});
    }
    if(!db.quote_url||items.length>5||items.some(c=>!c.v.tier))return Promise.resolve(null);
    const sorted=[...items].sort((a,b)=>a.s.id.localeCompare(b.s.id));
    const key=sorted.map(c=>itemKey(c)+":"+c.v.price).join("|");
    const cached=state.cache.get(key);
    if(cached && (cached.pending||Date.now()-cached.time<45000)){
      cached.version=version;
      return cached.promise;
    }
    const entry={key,version,pending:true,time:0,items:sorted};
    entry.promise=new Promise(resolve=>{entry.resolve=resolve;});
    state.cache.set(key,entry);
    state.queue.push(entry);
    pumpBundleQuotes(state);
    return entry.promise;
  }
  function pumpBundleQuotes(state){
    while(state.running<2&&state.queue.length){
      const entry=state.queue.shift();
      if(!bundleActive(state)||entry.version!==state.version){
        if(state.cache.get(entry.key)===entry)state.cache.delete(entry.key);
        entry.resolve(null);continue;
      }
      state.running++;
      (async()=>{
        let result=null;
        const request={model:state.model.id,items:entry.items.map(c=>({id:c.s.id,tier:c.v.tier}))};
        try{
          let data;
          for(let attempt=0;attempt<3;attempt++){
            if(!bundleActive(state)||entry.version!==state.version)return;
            try{data=await liveRequest(request,state.controller.signal);break;}
            catch(e){
              if(e.message!=="API 429"||attempt===2)throw e;
              await new Promise(resolve=>setTimeout(resolve,2200));
            }
          }
          if(!data||data.model!==state.model.id||
             !Number.isSafeInteger(data.total)||data.total<=0||
             !Array.isArray(data.singles)||data.singles.length!==entry.items.length||
             !data.singles.every((price,i)=>Number.isSafeInteger(price)&&price>0&&price===entry.items[i].v.price)||
             data.total>data.singles.reduce((a,b)=>a+b,0))return;
          result={total:data.total,singles:new Map(entry.items.map((c,i)=>[itemKey(c),data.singles[i]])),live:true};
        }catch{/* No invented discount on failed or throttled requests. */}
        finally{
          entry.pending=false;entry.time=Date.now();entry.resolve(result);
          if(!result&&state.cache.get(entry.key)===entry)state.cache.delete(entry.key);
          state.running--;pumpBundleQuotes(state);
        }
      })();
    }
  }
  function bundleDelta(base,combined,candidate){
    if(!base||!combined||!candidate.v?.tier)return null;
    // The prices underlying both quotes must match; never subtract incompatible snapshots.
    if([...base.singles].some(([key,price])=>combined.singles.get(key)!==price)||
       combined.singles.get(itemKey(candidate))!==candidate.v.price)return null;
    const delta=combined.total-base.total;
    return Number.isSafeInteger(delta)&&delta>=0&&delta<=candidate.v.price?delta:null;
  }
  function refreshBundle() {
    const state=bundleState;
    if(!state||!bundleActive(state))return;
    const version=++state.version;
    const fresh=()=>bundleActive(state)&&version===state.version;
    const rows=[...stage.querySelectorAll(".job")].map((row,i)=>{
      const s=state.model.services[i],vs=variants(s),check=row.querySelector('input[type="checkbox"]');
      const picker=row.querySelector(".quality"),chosen=row.querySelector('input[type="radio"]:checked');
      if(picker)picker.hidden=!check.checked;
      const v=check.checked&&chosen?vs[Number(chosen.value)]:null;
      row.querySelectorAll("input[type=radio]").forEach(el=>el.disabled=false);
      row.querySelectorAll(".bundle-price-note").forEach(el=>el.remove());
      row.querySelectorAll("b").forEach(el=>el.classList.remove("regular-price"));
      const hint=row.querySelector(".bundle-choice-hint");
      if(hint){hint.hidden=!check.checked;hint.textContent=chosen?"":"Выберите вариант запчасти";if(chosen)hint.hidden=true;}
      return {i,s,vs,row,check,v,pending:check.checked&&vs.length>0&&!v,confirmed:check.checked&&(!vs.length||!!v)};
    });
    const byId=new Map(rows.map(c=>[c.i,c]));
    state.order=state.order.filter(i=>byId.get(i)?.confirmed);
    for(const c of rows)if(c.confirmed&&!state.order.includes(c.i))state.order.push(c.i);
    const choices=state.order.map(i=>byId.get(i));
    const pending=rows.filter(c=>c.pending);
    const known=choices.filter(c=>c.v);
    const unknown=choices.length-known.length;
    const subtotal=known.reduce((sum,c)=>sum+c.v.price,0);
    const output=stage.querySelector(".estimate"),send=stage.querySelector("#send-bundle");
    const sendButton=send.querySelector("button");
    send.hidden=!choices.length;
    sendButton.disabled=!!pending.length;
    const line=(name,value)=>`<div class="sumline"><span>${name}</span><b>${money(value)}</b></div>`;
    function renderSummary(result,loading=false){
      if(!fresh())return;
      const valid=!!result&&Number.isSafeInteger(result.total)&&result.total>0;
      const total=valid?result.total:subtotal;
      const saved=valid?Math.max(0,subtotal-total):0;
      let html="";
      if(!choices.length)html=pending.length?"Выберите вариант запчасти.":"Выберите хотя бы одну услугу.";
      else if(unknown)html=(subtotal?line("По услугам с ценой",subtotal):"")+'<small>Остальные работы оценит мастер после диагностики.</small>';
      else if(loading)html=line("По отдельности",subtotal)+'<small>Рассчитываем комплексную стоимость…</small>';
      else if(valid)html=(saved>0?`<small>По отдельности <s>${money(subtotal)}</s> · Экономия ${money(saved)}</small>`:"")+line("Итого",total)+(result.live?"":priceMeta(state.model)?`<small>${escape(priceMeta(state.model))}</small>`:"");
      else html=line("По отдельности",subtotal)+'<small>Комплексную скидку уточнит мастер.</small>';
      if(pending.length&&choices.length)html+='<small>Добавляемая услуга не включена в итог до выбора запчасти.</small>';
      output.innerHTML=html;
      currentMessage=[state.model.title,...choices.map(({s,v})=>s.name+(v?.tier?" ("+v.title.toLowerCase()+")":"")),
        unknown?"Часть работ без цены":valid?"Итого: "+money(total):loading?"Комплексная стоимость рассчитывается; итог уточняется.":choices.length?"По отдельности: "+money(subtotal)+"; итог со скидкой уточнит мастер.":"",
        pending.length?"Добавляемая услуга не включена до выбора запчасти.":"",
        !state.model.livePrices?priceMeta(state.model):""].filter(Boolean).join("\n");
      if(chat.open&&chatBundle===state)setChatContext(currentMessage);
      if(valid&&result.live&&known.length>1&&!pending.length&&!unknown)priceEvent("quote-success");
      if(!loading&&!valid&&known.length>1&&!pending.length&&!unknown)priceEvent("quote-unavailable");
    }
    if(!choices.length||unknown)renderSummary(null);
    else{
      renderSummary(null,choices.length>1);
      bundleQuote(state,known,version).then(result=>{
        if(!result&&!state.model.livePrices&&known.every(c=>c.v.tier)){
          const dated=(db.quotes||[]).find(q=>q.model===state.model.id&&q.date===db.updated_at&&q.items.length===known.length&&
            known.every(c=>q.items.some(x=>x.id===c.s.id&&x.tier===c.v.tier&&x.single===c.v.price)));
          if(dated&&Number.isSafeInteger(dated.total)&&dated.total>0&&dated.total<=subtotal)result={total:dated.total,live:false};
        }
        renderSummary(result);
      });
    }
    // A row's displayed price is the marginal cost at its place in the
    // confirmation order. The API remains the only source of bundle totals.
    function showMarginal(c,k,delta){
      if(!fresh())return;
      const price=c.row.querySelectorAll(".quality-row")[k]?.querySelector("b"),v=c.vs[k];
      if(!price||delta==null||delta>=v.price)return;
      price.classList.add("regular-price");
      const note=document.createElement("span");
      note.className="bundle-price-note";
      note.textContent=money(delta);
      price.insertAdjacentElement("afterend",note);
    }
    async function preview(c,prefix){
      if(!prefix.length||unknown||prefix.length>=5||prefix.some(x=>!x.v?.tier)||!c.vs.some(v=>v.tier))return;
      const hint=c.row.querySelector(".bundle-choice-hint");
      if(hint){hint.hidden=false;hint.textContent="Рассчитываем цену добавления…";}
      if(c.pending)c.row.querySelectorAll("input[type=radio]").forEach(r=>r.disabled=true);
      const basePromise=bundleQuote(state,prefix,version);
      // Start candidates together, with a bounded queue and a shared quote cache.
      const candidates=c.vs.map((v,k)=>{
        const candidate={...c,v};
        return {k,candidate,promise:bundleQuote(state,[...prefix,candidate],version)};
      });
      const base=await basePromise;
      let found=false;
      await Promise.all(candidates.map(async({k,candidate,promise})=>{
        const combined=await promise;
        if(!fresh())return;
        if(c.pending){const radio=c.row.querySelectorAll("input[type=radio]")[k];if(radio)radio.disabled=false;}
        const delta=bundleDelta(base,combined,candidate);
        if(delta!==null){found=true;showMarginal(c,k,delta);}
      }));
      if(!fresh()||!hint)return;
      if(found){hint.hidden=false;hint.textContent="Цена при добавлении к выбранным услугам";}
      else {hint.hidden=false;hint.textContent="Комплексную скидку уточнит мастер.";}
    }
    // Calculate new, unconfirmed rows first, then confirmed rows in selection order.
    for(const c of pending)preview(c,known);
    let prefix=[];
    for(const c of choices){if(c.v){preview(c,[...prefix]);prefix.push(c);}}
  }
  let chatContext="", chatBundle=null;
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
  function setChatContext(text){
    chatContext=text||"";
    const context=$("#chat-context");
    if(context){context.textContent=chatContext;context.hidden=!chatContext;}
    updateLink();
  }
  function openChat(text,follow=null) {
    chatBundle=follow;
    draft.value = "";
    setChatContext(text);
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
        openChat(b.closest(".hero") ? currentMessage : "", b.closest("#send-bundle")?bundleState:null);
        break;
    }
  });
  stage.onchange = (e) => {
    if (e.target.closest(".bundle")) {
      const row=e.target.closest(".job");
      const check=row?.querySelector('input[type="checkbox"]');
      if(e.target===check&&!check.checked)row.querySelectorAll('input[type="radio"]').forEach(r=>r.checked=false);
      const active=check?.checked?check:stage.querySelector('.job input[type="checkbox"]:checked');
      const picked=active?selected.services[Number(active.value)]:null;
      if(isPhoneDisplay(picked)){
        const radio=active.closest(".job").querySelector("input[type=radio]:checked");
        const v=radio?variants(picked)[Number(radio.value)]:null;
        screenState(v?SSModelScheme.tier(v.tier):"broken");
      }else screenState("clean");
      highlight(picked?.id||"");
      refreshBundle();
    }
    if (e.target.name === "tier") updateMessage();
  };
  diagram();
  initialize();
})();
