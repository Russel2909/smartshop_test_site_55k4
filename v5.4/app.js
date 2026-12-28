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
  const problems = [
    ["display", "screen", "Разбит экран"],
    ["battery", "battery", "Быстро садится"],
    ["charging", "cable", "Не заряжается"],
    ["water", "water", "Попала вода"],
    ["power", "power", "Не включается"],
    ["other", "chat", "Другая проблема"],
  ];
  let db,
    models = [],
    selected = null,
    service = null,
    symptom = null,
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
      { original: "Оригинал", good_copy: "Копия хорошего качества", budget_copy: "Бюджетная копия" }[t.id] ||
      t.label
    );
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
      const params = new URLSearchParams(location.search);
      if (params.has("model")) {
        const matches = models.filter(m => m.id === params.get("model"));
        if (matches.length === 1) {
          const m = matches[0];
          await selectModel(models.indexOf(m), false, params.get("service"));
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
    art.dataset.part = part === "power" ? "board" : part;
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
  function show(html, device = "smartphone") {
    hideList();
    $("#landing").hidden = true;
    stage.hidden = false;
    stage.innerHTML = html;
    art.dataset.type = device;
    $("#panel").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  let requestNo=0;
  function home(focus = false) {
    requestNo++;
    hideList();
    currentMessage = "";
    selected = service = symptom = null;
    type = "smartphone";
    art.dataset.type = type;
    highlight();
    input.value = "";
    stage.hidden = true;
    stage.replaceChildren();
    $("#landing").hidden = false;
    window.scrollTo(0, 0);
    if (focus) {
      input.focus({ preventScroll: true });
      suggestions();
      if (innerWidth < 601) $("#prices").scrollIntoView({ block: "start" });
    }
  }
  function issueMenu(category = "smartphone") {
    type = category;
    symptom = null;
    service = null;
    selected = null;
    currentMessage = "";
    highlight();
    const tabs = (
      db?.categories || [
        { id: "smartphone", label: "Смартфон" },
        { id: "laptop", label: "Ноутбук" },
        { id: "tablet", label: "Планшет" },
      ]
    )
      .map(
        (c) =>
          `<button aria-pressed="${type === c.id}" data-type-choice="${escape(c.id)}">${escape(c.label)}</button>`,
      )
      .join("");
    show(
      `${back()}<h2>Что случилось<br>с устройством?</h2><div class="tabs">${tabs}</div><div class="symptoms">${problems.map(([key, pic, text]) => `<button data-issue="${key}" data-part="${key}">${icon(pic)}${text}${arrow}</button>`).join("")}</div><button class="link" data-action="browse">Смотреть цены по модели ${arrow}</button>`,
      type,
    );
  }
  function issueDetail(id) {
    service = selected = null;
    symptom = problems.find((p) => p[0] === id);
    highlight(id);
    const kind =
      db?.categories.find((c) => c.id === type)?.label ||
      { smartphone: "Смартфон", tablet: "Планшет", laptop: "Ноутбук" }[type];
    const text = id === "other" ? "Опишу проблему в чате." : symptom[2] + ".";
    currentMessage = `Здравствуйте! ${kind}. ${text} Помогите определить модель и стоимость ремонта.`;
    show(
      `${back("issues","Выбрать другую поломку")}<h2>${symptom[2]}</h2>
      <p>${kind}. Введите название модели или отправьте мастеру описание проблемы.</p>
      <input id="device" type="search" maxlength="80" autocomplete="off" aria-label="Поиск модели" placeholder="${type==="smartphone" ? "Например, айфон 13" : type==="laptop" ? "Например, MacBook Air" : "Например, iPad"}"/>
      <div id="choices"></div>${contactButton("Написать мастеру")}`,type);
    const field=$("#device"), choices=$("#choices");
    function refresh(limit=5) {
      const rows=hits(field.value,type);
      const q=norm(field.value);
      const fuzzy=!rows.length && q.length>=5;
      if(fuzzy) models.forEach((m,i)=>{
        if(m.type===type && m.keys.some(k=>oneTypo(q,k))) rows.push({m,i});
      });
      const typed=field.value.trim();
      currentMessage=`Здравствуйте! ${kind}. ${typed ? "Модель — "+typed+". " : ""}${text} Подскажите стоимость и срок ремонта.`;
      choices.innerHTML=(fuzzy && rows.length ? "<small>Возможно, вы имели в виду</small>" : "")+
        rows.slice(0,limit).map(({m,i})=>`<button class="row" data-pick="${i}"><span>${escape(m.title)}</span>${m.lookup?"<small>Уточнить</small>":""}${arrow}</button>`).join("")+
        (rows.length>limit ? '<button class="link" id="more-issues">Показать ещё</button>' : "")+
        (!rows.length ? "<p>Модель не найдена. Мастер поможет уточнить стоимость.</p>" : "");
      if($("#more-issues")) $("#more-issues").onclick=()=>{
        refresh(limit+10);
        choices.querySelectorAll("[data-pick]")[limit]?.focus();
      };
    }
    field.oninput=()=>refresh();
    field.onkeydown=e=>{
      if(e.key!=="Enter") return;
      const exact=hits(field.value,type).filter(({m})=>m.keys.includes(norm(field.value)));
      if(exact.length===1) selectModel(exact[0].i,true);
    };
    refresh();
  }
  function variants(s) {
    if (Number.isFinite(s.fixed_price) && s.fixed_price > 0)
      return [{ price: s.fixed_price, title: "Стоимость работы" }];
    return db.tiers
      .map((t) => ({ tier:t.id, price: s.prices?.[t.id], title: tierName(t), days: t.warranty_days }))
      .filter((v) => Number.isFinite(v.price) && v.price > 0);
  }
  async function selectModel(i, byIssue = false, requested = null) {
    const id=++requestNo;
    const model=models[i];
    if(!model.lookup && !model.services.length) {
      currentMessage="";
      show(`${back()}<h2>${escape(model.title)}</h2><p role="status">Загружаем цены…</p>`,model.type);
      try {
        const res=await fetch("./"+model.group+".json",{cache:"no-cache"});
        if(!res.ok) throw Error();
        const pack=await res.json();
        if(id!==requestNo)return;
        if(pack.date!==db.updated_at || !Array.isArray(pack.models[model.id]) || !pack.models[model.id].length) throw Error();
        model.services=pack.models[model.id];
        if(pack.quotes?.length) db.quotes=pack.quotes;
      } catch {
        if(id!==requestNo)return;
        currentMessage=`Здравствуйте! ${model.title}. ${byIssue?symptom[2]+". ":""}Подскажите стоимость ремонта.`;
        show(`${back()}<h2>${escape(model.title)}</h2><p>Цены временно недоступны. Уточните стоимость у мастера.</p>${contactButton()}`,model.type);
        return;
      }
    }
    selected = model;
    type = selected.type;
    if (!byIssue) symptom = null;
    if (selected.lookup) {
      currentMessage = `Здравствуйте! У меня ${selected.title}. Подскажите стоимость и срок ремонта. Проблема — `;
      if (symptom) {
        currentMessage=`Здравствуйте! ${selected.title}. ${symptom[2]}. Подскажите стоимость и срок ремонта.`;
        show(`${back("device","Изменить модель")}<h2>${escape(selected.title)}</h2><p>${symptom[2]}. Мастер уточнит стоимость и срок ремонта. Модель и поломка уже в сообщении.</p>${contactButton("Написать мастеру")}`,type);
        return;
      }
      highlight();
      show(`${back("browse","Изменить модель")}<h2>${escape(selected.title)}</h2><p>Для этой модели пока нет цен на сайте. Опишите поломку в сообщении мастеру. Если знаете номер модели, добавьте его к описанию.</p>${contactButton("Описать поломку")}`,type);
      return;
    }
    if (symptom) {
      const part = type==="laptop" && symptom[0]==="display" ? "matrix" : symptom[0];
      const n = selected.services.findIndex((s) => s.id === part);
      if (n >= 0 && part !== "charging") {
        details(n);
        return;
      }
      // A symptom alone cannot establish that the board or the connector needs replacing.
      service = null;
      currentMessage = `Здравствуйте! ${selected.title}. ${symptom[2]}. Подскажите, когда можно подойти на диагностику и сколько может стоить ремонт?`;
      show(
        `${back("device", "Изменить модель")}<h2>${escape(selected.title)}</h2><p>${symptom[2]}. Для этой неисправности стоимость уточнит мастер после осмотра.</p>${contactButton()}<button class="link" data-action="all">Все услуги для модели ${arrow}</button>`,
        type,
      );
      return;
    }
    const choice=selected.services.findIndex(s=>s.id===requested);
    if(choice>=0) return details(choice);
    services();
  }
  function services() {
    symptom = null;
    service = null;
    highlight();
    currentMessage = `Здравствуйте! Подскажите стоимость ремонта ${selected.title}.`;
    const rows = selected.services
      .map((s, i) => {
        const values = variants(s).map((v) => v.price);
        const price = values.length
          ? (values.length > 1 ? "от " : "") + money(Math.min(...values))
          : s.diagnosis ? "После осмотра" : "Уточнить";
        return `<button class="row" data-service="${i}" data-part="${escape(s.id)}"><span>${escape(s.name)}</span><strong>${price}</strong>${arrow}</button>`;
      })
      .join("");
    show(
      `${back("browse", "Изменить модель")}<h2>${escape(selected.title)}</h2><p>Выберите услугу, чтобы сравнить стоимость и гарантию.</p><button class="bundle-link" data-action="bundle">${icon("plus")} Выбрать несколько услуг</button><div class="services">${rows}</div><p class="meta">Первичная диагностика бесплатно · Прайс от ${escape(db.updated_at.split("-").reverse().join("."))}</p><button class="link" data-action="chat">Нужна другая услуга ${arrow}</button>`,
      type,
    );
  }
  function details(i) {
    service = selected.services[i];
    highlight(service.id);
    if(service.diagnosis) {
      currentMessage=`Здравствуйте! ${selected.title}. Хочу записаться на диагностику платы. Подскажите условия и сроки.`;
      show(`${back("all","Все услуги")}<h2>Ремонт платы</h2><p>${escape(selected.title)}</p><p>Стоимость зависит от повреждения. Мастер осмотрит устройство и согласует цену до ремонта. Если понадобится платная диагностика, предупредим заранее.</p>${contactButton("Обсудить диагностику")}`,type);
      return;
    }
    const options = variants(service);
    currentMessage = `Здравствуйте! ${selected.title}. Интересует услуга «${service.name}». Подскажите стоимость и срок ремонта.`;
    const rows = options
      .map(
        (v, n) =>
          `<label class="option"><input type="radio" name="tier" value="${n}" ${n === 0 ? "checked" : ""}><span><b>${escape(v.title)}</b>${v.days ? `<small>Гарантия ${escape(v.days)} дней</small>` : ""}</span><strong>${money(v.price)}</strong></label>`,
      )
      .join("");
    const note = options.length
      ? service.prices
        ? "В цену входят деталь и работа мастера. Наличие уточним перед визитом."
        : "Условия гарантии мастер уточнит до начала работ."
      : "Для этой услуги цену уточнит мастер.";
    show(
      `${symptom ? back("device", "Изменить модель") : back("all", "Все услуги")}<h2>${escape(service.name)}</h2><p>${escape(selected.title)}</p><div class="options">${rows}</div><p class="service-note">${note}</p><button class="bundle-link" data-action="bundle">${icon("plus")} Добавить ещё услугу</button><div class="summary"><b>Сообщение мастеру</b><p id="quote" aria-live="polite"></p>${contactButton("Выбрать мессенджер")}</div>`,
      type,
    );
    updateMessage();
  }
  function updateMessage() {
    const v = variants(service)[Number($("input[name=tier]:checked")?.value)];
    if (v)
      currentMessage = `Здравствуйте! ${selected.title}. ${service.name}${v.days ? ", " + v.title.toLowerCase() : ""} — ${money(v.price)}. ${v.days ? "Есть ли деталь в наличии? " : ""}Когда можно подойти?`;
    $("#quote").textContent = currentMessage;
  }
  function bundle() {
    const initial = Number($("input[name=tier]:checked")?.value || 0);
    const rows = selected.services.map((s,i) => {
      const vs = variants(s);
      const picked = s === service;
      const options = vs.map((v,k) =>
        `<option value="${k}" ${picked && k===initial ? "selected" : ""}>${escape(v.title)} · ${money(v.price)}</option>`).join("");
      return `<div class="job"><label><input type="checkbox" value="${i}" ${picked?"checked":""}>${escape(s.name)}</label>
        ${vs.length>1 ? `<select aria-label="${escape(s.name)} — вариант детали" ${picked?"":"hidden"}>${options}</select>` :
        `<small>${vs.length ? escape(vs[0].title)+" · "+money(vs[0].price) : s.diagnosis ? "После диагностики" : "Уточнить у мастера"}</small>`}</div>`;
    }).join("");
    service = symptom = null;
    highlight();
    show(`${back("all","Все услуги")}<h2>${escape(selected.title)}</h2>
      <p>Отметьте нужные услуги. Для каждой детали можно выбрать свой вариант.</p>
      <div class="bundle">${rows}</div>
      <div class="estimate" aria-live="polite"></div><div id="send-bundle">${contactButton("Выбрать мессенджер")}</div>`,type);
    refreshBundle();
  }
  function refreshBundle() {
    const choices=[];
    stage.querySelectorAll(".job").forEach(row=>{
      const check=row.querySelector("input"), select=row.querySelector("select");
      if(select) select.hidden=!check.checked;
      if(!check.checked) return;
      const s=selected.services[Number(check.value)];
      choices.push({s,v:variants(s)[Number(select?.value||0)]});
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
    const valid=Number.isSafeInteger(total) && total>0;
    const saved=valid ? choices.reduce((sum,c)=>sum+c.v.price,0)-total : 0;
    output.innerHTML=valid ? `<b>Итого ${money(total)}</b>${saved>0 ? `<small>Вместе дешевле на ${money(saved)}</small>` : ""}<small>Прайс от ${escape(db.updated_at.split("-").reverse().join("."))}. Наличие деталей уточните перед визитом.</small>`
      : "<b>Стоимость уточнит мастер</b><small>В сообщении будут все выбранные услуги. Мастер рассчитает их вместе.</small>";
    currentMessage=`Здравствуйте! ${selected.title}.\n${items.join("\n")}\n${valid ? "Итого по сайту "+money(total)+". Подтвердите, пожалуйста, цену и срок ремонта." : "Подскажите общую стоимость и срок ремонта."}`;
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
    if (d.pick != null) return selectModel(Number(d.pick),true);
    if (d.model != null) return selectModel(Number(d.model));
    if (d.typeChoice) return issueMenu(d.typeChoice);
    if (d.issue) return issueDetail(d.issue);
    if (d.service != null) return details(Number(d.service));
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
      case "problems":
        issueMenu();
        break;
      case "issues":
        issueMenu(type);
        break;
      case "device":
        issueDetail(symptom[0]);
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
    if (e.target.closest(".bundle")) refreshBundle();

    if (e.target.name === "tier") updateMessage();
  };
  for (const name of ["pointerover", "focusin"])
    stage.addEventListener(name, (e) => {
      const b = e.target.closest("[data-part]");
      if (b) highlight(b.dataset.part);
    });
  for (const name of ["pointerout", "focusout"])
    stage.addEventListener(name, (e) => {
      if (e.target.closest("[data-part]")) highlight(service?.id || symptom?.[0]);
    });
  initialize();
})();
