(function () {
  'use strict';

  const FALLBACK_PRICES = {"schema_version":1,"updated_at":"2026-12-28","currency":"RUB","is_demo_prices":true,"note":"Пример структуры прайса с ориентировочными ценами. Перед публикацией в прод итоговые цены подтянутся автоматически из базы сервиса.","tiers":[{"id":"original","label":"Оригинал","short_label":"Оригинал\n365 дн.","warranty_days":365,"warranty_label":"365 дн."},{"id":"good_copy","label":"Копия хор. качества","short_label":"Копия хор.\n90 дн.","warranty_days":90,"warranty_label":"90 дн."},{"id":"budget_copy","label":"Бюджетная копия","short_label":"Бюджетная\n14 дн.","warranty_days":14,"warranty_label":"14 дн."}],"categories":[{"id":"smartphone","label":"Смартфон","brands":[{"id":"apple","label":"iPhone","models":[{"id":"iphone-15-pro","label":"iPhone 15 Pro","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":26900,"good_copy":14900,"budget_copy":9900}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":6900,"good_copy":4500,"budget_copy":3200}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель USB-C","prices":{"original":5900,"good_copy":4200,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2500,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":4900,"good_copy":3500,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":13900,"good_copy":8900,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"стекло корпуса, питание и громкость","prices":{"original":8500,"good_copy":5900,"budget_copy":4500}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":4500,"fixed_prefix":"от"}]},{"id":"iphone-14","label":"iPhone 14","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":16900,"good_copy":9900,"budget_copy":6500}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":5500,"good_copy":3900,"budget_copy":2900}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель","prices":{"original":4900,"good_copy":3500,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2500,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":4200,"good_copy":2900,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":9900,"good_copy":6500,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"стекло корпуса, питание и громкость","prices":{"original":6500,"good_copy":4900,"budget_copy":3900}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":4000,"fixed_prefix":"от"}]},{"id":"iphone-13","label":"iPhone 13","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":14900,"good_copy":8900,"budget_copy":5500}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":4900,"good_copy":3500,"budget_copy":2500}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель","prices":{"original":4500,"good_copy":3200,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2500,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":3900,"good_copy":2700,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":8900,"good_copy":5900,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"стекло корпуса, питание и громкость","prices":{"original":5900,"good_copy":4500,"budget_copy":3500}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":3900,"fixed_prefix":"от"}]},{"id":"iphone-12","label":"iPhone 12","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":11900,"good_copy":6900,"budget_copy":4500}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":4200,"good_copy":3100,"budget_copy":2300}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель","prices":{"original":3900,"good_copy":2900,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2000,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":3500,"good_copy":2500,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":7500,"good_copy":4900,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"стекло корпуса, питание и громкость","prices":{"original":5200,"good_copy":3900,"budget_copy":3100}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":3500,"fixed_prefix":"от"}]},{"id":"iphone-11","label":"iPhone 11","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":7900,"good_copy":4900,"budget_copy":3500}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":3500,"good_copy":2700,"budget_copy":1900}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель","prices":{"original":3500,"good_copy":2500,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2000,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":2900,"good_copy":2100,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":5900,"good_copy":3900,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"стекло корпуса, питание и громкость","prices":{"original":4500,"good_copy":3500,"budget_copy":2800}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":3200,"fixed_prefix":"от"}]}]},{"id":"samsung","label":"Samsung","models":[{"id":"galaxy-s23","label":"Galaxy S23","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":15900,"good_copy":9900,"budget_copy":null}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":4500,"good_copy":3200,"budget_copy":2400}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель USB-C","prices":{"original":3900,"good_copy":2900,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2500,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":3500,"good_copy":2500,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":7900,"good_copy":5200,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"стекло корпуса, питание и громкость","prices":{"original":4200,"good_copy":2900,"budget_copy":2200}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":3800,"fixed_prefix":"от"}]},{"id":"galaxy-a54","label":"Galaxy A54","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":8900,"good_copy":5500,"budget_copy":3900}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":3500,"good_copy":2600,"budget_copy":1900}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель USB-C","prices":{"original":2900,"good_copy":2200,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2000,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":2800,"good_copy":2100,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":4900,"good_copy":3500,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"стекло корпуса, питание и громкость","prices":{"original":3200,"good_copy":2400,"budget_copy":1900}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":3000,"fixed_prefix":"от"}]}]},{"id":"xiaomi","label":"Xiaomi","models":[{"id":"redmi-note-13","label":"Redmi Note 13","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":6900,"good_copy":4500,"budget_copy":3200}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":3200,"good_copy":2400,"budget_copy":1800}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель USB-C","prices":{"original":2500,"good_copy":1900,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2000,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":2500,"good_copy":1900,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":4200,"good_copy":2900,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"крышка корпуса, питание и громкость","prices":{"original":2900,"good_copy":2100,"budget_copy":1700}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":2800,"fixed_prefix":"от"}]},{"id":"poco-x6","label":"POCO X6","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":7900,"good_copy":5200,"budget_copy":3800}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":3500,"good_copy":2500,"budget_copy":1900}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель USB-C","prices":{"original":2700,"good_copy":2100,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2000,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":2700,"good_copy":2000,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":4500,"good_copy":3200,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"крышка корпуса, питание и громкость","prices":{"original":3100,"good_copy":2300,"budget_copy":1800}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":3000,"fixed_prefix":"от"}]}]},{"id":"honor","label":"Honor","models":[{"id":"honor-x8b","label":"Honor X8b","services":[{"id":"display","name":"Замена дисплея","desc":"трещины, пятна, полосы, нет отклика","prices":{"original":7500,"good_copy":4900,"budget_copy":3500}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, выключается на холоде","prices":{"original":3200,"good_copy":2400,"budget_copy":1800}},{"id":"charging","name":"Замена разъёма зарядки","desc":"не заряжается, отходит кабель USB-C","prices":{"original":2600,"good_copy":1900,"budget_copy":null}},{"id":"water","name":"Чистка после влаги","desc":"попадание воды, ультразвуковая ванна","fixed_price":2000,"fixed_prefix":"от"},{"id":"audio","name":"Замена динамика или микрофона","desc":"тихий звук, хрипы, не слышно собеседника","prices":{"original":2600,"good_copy":1900,"budget_copy":null}},{"id":"camera","name":"Замена камеры","desc":"мутное фото, не фокусируется","prices":{"original":4400,"good_copy":3100,"budget_copy":null}},{"id":"backglass","name":"Замена задней крышки и кнопок","desc":"крышка корпуса, питание и громкость","prices":{"original":2900,"good_copy":2200,"budget_copy":1700}},{"id":"software","name":"Прошивка и восстановление ПО","desc":"зависания, сбой обновления","fixed_price":1500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы","desc":"не включается, перезагрузки, нет сети","fixed_price":2900,"fixed_prefix":"от"}]}]}]},{"id":"laptop","label":"Ноутбук","brands":[{"id":"macbook","label":"Apple MacBook","models":[{"id":"macbook-air-m1","label":"MacBook Air 13\" M1","services":[{"id":"laptop-service","name":"Чистка и замена термопасты","desc":"перегрев, шум вентилятора, профилактика","fixed_price":3500,"fixed_prefix":"от"},{"id":"display","name":"Замена матрицы / экрана в сборе","desc":"трещины, полосы, нет изображения","prices":{"original":28900,"good_copy":19900,"budget_copy":null}},{"id":"battery","name":"Замена аккумулятора","desc":"быстро садится, вздулся, не держит заряд","prices":{"original":11900,"good_copy":7900,"budget_copy":null}},{"id":"charging","name":"Ремонт разъёма питания USB-C","desc":"не заряжается, отходит кабель","prices":{"original":5900,"good_copy":4200,"budget_copy":null}},{"id":"software","name":"Установка и восстановление macOS","desc":"сбой системы, перенос данных","fixed_price":2500,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт материнской платы","desc":"не включается, залитие, короткое замыкание","fixed_price":6500,"fixed_prefix":"от"}]}]},{"id":"windows-laptop","label":"Ноутбуки Windows","models":[{"id":"windows-standard","label":"ASUS / Lenovo / HP / Acer (типовые работы)","services":[{"id":"laptop-service","name":"Чистка системы охлаждения и термопаста","desc":"греется, шумит, сбрасывает частоты","fixed_price":2500,"fixed_prefix":"от"},{"id":"display","name":"Замена матрицы экрана","desc":"разбит экран, полосы, нет подсветки","prices":{"original":8900,"good_copy":6500,"budget_copy":4900}},{"id":"battery","name":"Замена аккумулятора","desc":"не держит заряд, работает только от сети","prices":{"original":5900,"good_copy":3900,"budget_copy":2900}},{"id":"charging","name":"Замена разъёма питания","desc":"не заряжается, отходит штекер","fixed_price":2900,"fixed_prefix":"от"},{"id":"software","name":"Установка Windows, драйверов и чистка ПО","desc":"тормозит, синий экран, сбой запуска","fixed_price":2000,"fixed_prefix":"от"},{"id":"board","name":"Компонентный ремонт платы и цепей питания","desc":"не включается, залитие, нет старта","fixed_price":4500,"fixed_prefix":"от"}]}]}]}]};

  const TG_BASE = 'https://t.me/SmartShop_mos';

  const searchEl = document.getElementById('pick-search');
  const typeEl = document.getElementById('pick-type');
  const brandEl = document.getElementById('pick-brand');
  const modelEl = document.getElementById('pick-model');
  const tbodyEl = document.getElementById('turnkey-body');
  const modelLabelEl = document.getElementById('price-model-label');
  const updatedEl = document.getElementById('price-updated');

  let db = FALLBACK_PRICES;

  function formatRub(val, prefix) {
    if (val === null || val === undefined) return '—';
    const num = Number(val).toLocaleString('ru-RU').replace(/\u00a0/g, ' ');
    return (prefix ? prefix + ' ' : '') + num + ' ₽';
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fillSelect(sel, items, selectedId) {
    sel.innerHTML = items
      .map(function (item) {
        const selected = item.id === selectedId ? ' selected' : '';
        return '<option value="' + escapeHtml(item.id) + '"' + selected + '>' + escapeHtml(item.label) + '</option>';
      })
      .join('');
  }

  function getSelectedCategory() {
    return db.categories.find(function (c) { return c.id === typeEl.value; }) || db.categories[0];
  }

  function getSelectedBrand(cat) {
    return cat.brands.find(function (b) { return b.id === brandEl.value; }) || cat.brands[0];
  }

  function getSelectedModel(brand) {
    return brand.models.find(function (m) { return m.id === modelEl.value; }) || brand.models[0];
  }

  function renderTable() {
    if (!tbodyEl) return;
    const cat = getSelectedCategory();
    const brand = getSelectedBrand(cat);
    const model = getSelectedModel(brand);
    const tiers = db.tiers;

    if (modelLabelEl) {
      modelLabelEl.textContent = brand.label + ' · ' + model.label;
    }

    const rows = [];
    rows.push(
      '<tr>' +
        '<th scope="row">Первичная диагностика</th>' +
        '<td class="is-free" colspan="3">бесплатно</td>' +
      '</tr>'
    );

    model.services.forEach(function (srv) {
      const th =
        '<th scope="row">' +
          escapeHtml(srv.name) +
          (srv.desc ? '<span>' + escapeHtml(srv.desc) + '</span>' : '') +
        '</th>';

      if (typeof srv.fixed_price === 'number') {
        rows.push(
          '<tr>' +
            th +
            '<td class="is-fixed" colspan="3" data-tier="Работа под ключ">' +
              escapeHtml(formatRub(srv.fixed_price, srv.fixed_prefix)) +
            '</td>' +
          '</tr>'
        );
      } else {
        const cells = tiers.map(function (t) {
          const val = srv.prices ? srv.prices[t.id] : null;
          const cls = val !== null && val !== undefined ? ' class="has-price"' : '';
          return '<td' + cls + ' data-tier="' + escapeHtml(t.short_label) + '">' + escapeHtml(formatRub(val)) + '</td>';
        }).join('');
        rows.push('<tr>' + th + cells + '</tr>');
      }
    });

    tbodyEl.innerHTML = rows.join('');
  }

  function syncModels(preferredModelId) {
    const cat = getSelectedCategory();
    const brand = getSelectedBrand(cat);
    fillSelect(modelEl, brand.models, preferredModelId);
    renderTable();
  }

  function syncBrands(preferredBrandId, preferredModelId) {
    const cat = getSelectedCategory();
    fillSelect(brandEl, cat.brands, preferredBrandId);
    syncModels(preferredModelId);
  }

  function initPicker() {
    if (!typeEl || !brandEl || !modelEl) return;
    fillSelect(typeEl, db.categories, db.categories[0].id);
    syncBrands();

    if (updatedEl && db.updated_at) {
      const parts = db.updated_at.split('-');
      updatedEl.textContent = parts.length === 3 ? parts[2] + '.' + parts[1] + '.' + parts[0] : db.updated_at;
    }
  }

  function handleSearch() {
    if (!searchEl) return;
    const q = searchEl.value.trim().toLowerCase();
    if (!q) return;

    for (let i = 0; i < db.categories.length; i++) {
      const cat = db.categories[i];
      for (let j = 0; j < cat.brands.length; j++) {
        const brand = cat.brands[j];
        for (let k = 0; k < brand.models.length; k++) {
          const model = brand.models[k];
          const hay = (cat.label + ' ' + brand.label + ' ' + model.label).toLowerCase();
          if (hay.indexOf(q) !== -1) {
            if (typeEl.value !== cat.id) {
              typeEl.value = cat.id;
            }
            syncBrands(brand.id, model.id);
            return;
          }
        }
      }
    }
  }

  if (typeEl && brandEl && modelEl) {
    typeEl.addEventListener('change', function () { syncBrands(); });
    brandEl.addEventListener('change', function () { syncModels(); });
    modelEl.addEventListener('change', renderTable);
  }

  if (searchEl) {
    searchEl.addEventListener('input', handleSearch);
  }

  initPicker();

  if (typeof fetch === 'function' && window.location.protocol !== 'file:') {
    fetch('./data/prices.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (json) {
        if (json && Array.isArray(json.categories) && json.categories.length) {
          db = json;
          initPicker();
        }
      })
      .catch(function () {
        // Fallback already active
      });
  }

  // Mini-form: "Не нашли свою модель? — Узнать цену"
  const form = document.getElementById('price-ask-form');
  const askModel = document.getElementById('ask-model');
  const askContact = document.getElementById('ask-contact');
  const feedback = document.getElementById('price-ask-feedback');

  function buildTelegramPayload(modelVal, contactVal) {
    const lines = ['Здравствуйте! Подскажите цену ремонта: ' + modelVal];
    if (contactVal) {
      lines.push('Контакт для связи: ' + contactVal);
    }
    const text = lines.join('\n');
    return {
      text: text,
      url: TG_BASE + '?text=' + encodeURIComponent(text)
    };
  }

  if (form && askModel && feedback) {
    askModel.addEventListener('input', function () {
      askModel.classList.remove('is-invalid');
      if (feedback.classList.contains('is-error')) {
        feedback.hidden = true;
      }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const modelVal = askModel.value.trim();
      const contactVal = askContact ? askContact.value.trim() : '';

      if (!modelVal) {
        askModel.classList.add('is-invalid');
        askModel.focus();
        feedback.className = 'price-ask-feedback is-error';
        feedback.textContent = 'Напишите модель и что случилось — например, iPhone 13, треснул экран.';
        feedback.hidden = false;
        return;
      }

      const payload = buildTelegramPayload(modelVal, contactVal);
      form.dataset.lastTgUrl = payload.url;

      feedback.className = 'price-ask-feedback is-ready';
      feedback.innerHTML =
        '<span>Сообщение готово для Telegram <strong>@SmartShop_mos</strong>.</span>' +
        '<span class="price-ask-feedback-actions">' +
          '<a class="btn-inline" href="' + escapeHtml(payload.url) + '" target="_blank" rel="noopener">Открыть в Telegram</a>' +
          '<button type="button" class="btn-inline btn-inline-ghost" id="copy-ask-btn">Скопировать текст</button>' +
        '</span>';
      feedback.hidden = false;

      const copyBtn = document.getElementById('copy-ask-btn');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(payload.text).then(function () {
              copyBtn.textContent = 'Скопировано';
            }).catch(function () {
              copyBtn.textContent = 'Скопируйте из Telegram';
            });
          } else {
            copyBtn.textContent = 'Откройте ссылку рядом';
          }
        });
      }

      window.open(payload.url, '_blank', 'noopener');
    });
  }
})();
