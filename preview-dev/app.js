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
      .replace(/айфон/g, "iphone")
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
    models = next;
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
        const res = await fetch("./data/prices.json", { cache: "no-cache" });
        if (!res.ok) throw Error("Прайс недоступен");
        data = await res.json();
      }
      mount(data);
    } catch (e) {
      console.warn("SmartShop:", e.message);
      $("#terms").textContent = "Уточните срок гарантии у мастера до начала ремонта.";
    }
    if (document.activeElement === input) suggestions();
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
  function hits() {
    const q = norm(input.value);
    if (!q && input.value.trim()) return [];
    return models
      .map((m, i) => ({ m, i }))
      .filter(({ m }) => m.keys.some((k) => k.includes(q)))
      .sort((a, b) => Number(b.m.keys.includes(q)) - Number(a.m.keys.includes(q)));
  }
  function suggestions() {
    const rows = hits();
    active = -1;
    input.removeAttribute("aria-activedescendant");
    list.hidden = false;
    let html = rows
      .map(
        ({ m, i }) =>
          `<button type="button" class="row" id="model-${i}" data-model="${i}">${escape(m.title)} ${arrow}</button>`,
      )
      .join("");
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
  function home(focus = false) {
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
    const options = models
      .map((m, i) => (type === m.type ? `<option value="${i}">${escape(m.title)}</option>` : ""))
      .join("");
    show(
      `${back("issues", "Выбрать другую поломку")}<h2>${symptom[2]}</h2><p>${kind}. Выберите модель, если знаете её. Мастеру также можно отправить фото в чате.</p>${options ? `<label for="device">Модель</label><select id="device"><option value="">Не знаю или нет в списке</option>${options}</select>` : ""}${contactButton("Написать мастеру")}`,
      type,
    );
  }
  function variants(s) {
    if (Number.isFinite(s.fixed_price) && s.fixed_price > 0)
      return [{ price: s.fixed_price, title: "Стоимость работы" }];
    return db.tiers
      .map((t) => ({ price: s.prices?.[t.id], title: tierName(t), days: t.warranty_days }))
      .filter((v) => Number.isFinite(v.price) && v.price > 0);
  }
  function selectModel(i, byIssue = false) {
    selected = models[i];
    type = selected.type;
    if (!byIssue) symptom = null;
    if (symptom) {
      const n = selected.services.findIndex((s) => s.id === symptom[0]);
      if (n >= 0) {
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
          : "Уточнить";
        return `<button class="row" data-service="${i}" data-part="${escape(s.id)}"><span>${escape(s.name)}</span><strong>${price}</strong>${arrow}</button>`;
      })
      .join("");
    show(
      `${back("browse", "Изменить модель")}<h2>${escape(selected.title)}</h2><p>Выберите услугу, чтобы сравнить стоимость и гарантию.</p><div class="services">${rows}</div><p class="meta">Первичная диагностика бесплатно · Прайс от ${escape(db.updated_at.split("-").reverse().join("."))}</p><button class="link" data-action="chat">Нужна другая услуга ${arrow}</button>`,
      type,
    );
  }
  function details(i) {
    service = selected.services[i];
    highlight(service.id);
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
      `${symptom ? back("device", "Изменить модель") : back("all", "Все услуги")}<h2>${escape(service.name)}</h2><p>${escape(selected.title)}</p><div class="options">${rows}</div><p class="service-note">${note}</p><div class="summary"><b>Сообщение мастеру</b><p id="quote" aria-live="polite"></p>${contactButton("Выбрать мессенджер")}</div>`,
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
    if (q && found.length && (found.length === 1 || found[0].m.keys.includes(q))) selectModel(found[0].i);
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
    if (d.model != null) return selectModel(Number(d.model));
    if (d.typeChoice) return issueMenu(d.typeChoice);
    if (d.issue) return issueDetail(d.issue);
    if (d.service != null) return details(Number(d.service));
    switch (d.action) {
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
    if (e.target.id === "device" && e.target.value !== "") selectModel(Number(e.target.value), true);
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
