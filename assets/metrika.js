/* Yandex.Metrika counter 116289774 and lead goals for public SmartShop pages. */
(function () {
    "use strict";

    var COUNTER_ID = 116289774;
    var TAG_SRC = "https://mc.yandex.ru/metrika/tag.js?id=" + COUNTER_ID;
    var lastPriceKey = "";
    var lastPriceAt = 0;
    var CONSENT_KEY = "smartshop-cookie-consent-v1";
    var choice = null;
    try { choice = localStorage.getItem(CONSENT_KEY); } catch (e) {}
    var banner;
    function accepted() { return choice === "yes"; }
    function externalWidgets() {
        document.querySelectorAll("[data-external-widget]").forEach(function (container) {
            var iframe=container.querySelector("iframe[data-src]");
            var button=container.querySelector("[data-load-widget]");
            if (!iframe || !button) return;
            function load() {
                if (!iframe.getAttribute("src")) iframe.setAttribute("src",iframe.dataset.src);
                iframe.hidden=false; button.hidden=true;
                var note=container.querySelector(".ss-widget-note"); if(note) note.hidden=true;
            }
            button.addEventListener("click",load,{once:true});
            if (accepted()) load();
        });
    }
    function clearMetrika() {
        try {
            for (var i=localStorage.length-1;i>=0;i--) {
                var k=localStorage.key(i); if (/^_?ym[_-]/i.test(k)) localStorage.removeItem(k);
            }
            document.cookie.split(";").forEach(function(raw) {
                var name=raw.split("=")[0].trim();
                if (/^_?ym[_-]/i.test(name)) {
                    document.cookie=name+"=; Max-Age=0; Path=/";
                    document.cookie=name+"=; Max-Age=0; Path=/; Domain=.smartshop.moscow";
                }
            });
        } catch(e) {}
    }
    function showSettings() {
        if (!banner) {
            banner=document.createElement("section"); banner.className="ss-cookie-banner";
            banner.setAttribute("aria-label","Настройки cookie");
            banner.innerHTML='<strong>Использование cookie</strong><p>Разрешить аналитику и виджеты Яндекс Карт? Основные функции будут работать и без них. <a href="/cookies/">Подробнее</a>.</p><div class="ss-cookie-actions"><button type="button" data-choice="yes">Принять</button><button type="button" data-choice="no">Только необходимые</button></div>';
            document.body.appendChild(banner);
            banner.addEventListener("click",function(e){
                var button=e.target.closest("[data-choice]"); if(!button)return;
                var previous=choice; choice=button.dataset.choice;
                var stored=false;
                try { localStorage.setItem(CONSENT_KEY,choice); stored=true; } catch(err) {}
                banner.hidden=true;
                if (choice==="no") {
                    clearMetrika();
                    if(previous==="yes" || window.__smartshopMetrikaInit) {
                        if(typeof window.ym==="function") window.ym(COUNTER_ID,"destruct");
                        document.querySelectorAll("[data-external-widget] iframe").forEach(function(frame){frame.removeAttribute("src");frame.hidden=true;var container=frame.closest("[data-external-widget]");container.querySelector("[data-load-widget]").hidden=false;var note=container.querySelector(".ss-widget-note");if(note)note.hidden=false;});
                        if(stored) location.reload();
                    }
                } else {
                    loadCounter();
                    document.querySelectorAll("[data-load-widget]").forEach(function(el){if(!el.hidden)el.click();});
                }
            });
        }
        banner.hidden=false;
    }

    function safe(fn) {
        try {
            fn();
        } catch (e) {}
    }

    function loadCounter() {
        if (!accepted() || window.__smartshopMetrikaInit) return;
        window.__smartshopMetrikaInit = true;
        (function (m, e, t, r, i, k, a) {
            m[i] = m[i] || function () {
                (m[i].a = m[i].a || []).push(arguments);
            };
            m[i].l = 1 * new Date();
            for (var j = 0; j < e.scripts.length; j++) {
                if (e.scripts[j].src === r) {
                    return;
                }
            }
            k = e.createElement(t);
            a = e.getElementsByTagName(t)[0];
            k.async = 1;
            k.src = r;
            a.parentNode.insertBefore(k, a);
        })(window, document, "script", TAG_SRC, "ym");

        if (typeof window.ym === "function") {
            window.ym(COUNTER_ID, "init", {
                ssr: true,
                webvisor: false,
                clickmap: false,
                
                referrer: document.referrer ? document.referrer.split(/[?#]/)[0] : "",
                url: location.origin + location.pathname,
                accurateTrackBounce: true,
                trackLinks: false
            });
        }
    }

    function reachGoal(name, params) {
        safe(function () {
            if (!accepted() || typeof window.ym !== "function") return;
            if (params) window.ym(COUNTER_ID, "reachGoal", name, params);
            else window.ym(COUNTER_ID, "reachGoal", name);
        });
    }

    function hrefOf(anchor) {
        return String(anchor.getAttribute("href") || "").trim();
    }

    function parsedUrl(href) {
        try {
            return new URL(href, location.href);
        } catch (e) {
            return null;
        }
    }

    function hostOf(url) {
        return String(url.hostname || "").replace(/^www\./i, "").toLowerCase();
    }

    function pathOf(url) {
        var path = String(url.pathname || "").replace(/\/+$/, "") || "/";
        return path.toLowerCase();
    }

    function isPhoneHref(href) {
        return /^tel:/i.test(href);
    }

    function isTelegramHref(href) {
        var url = parsedUrl(href);
        if (!url) return /(?:^|\/\/)(?:t\.me|telegram\.me|telegram\.org)\b/i.test(href) || /(?:^|\/)tg\/?(?:[?#]|$)/i.test(href);
        var host = hostOf(url);
        var path = pathOf(url);
        return host === "t.me" || host === "telegram.me" || host === "telegram.org" || path === "/tg";
    }

    function isMaxHref(href) {
        var url = parsedUrl(href);
        if (!url) return /(?:^|\/\/)(?:www\.)?max\.ru\b/i.test(href) || /(?:^|\/)max\/?(?:[?#]|$)/i.test(href);
        var host = hostOf(url);
        var path = pathOf(url);
        return host === "max.ru" || path === "/max";
    }

    function isWhatsAppHref(href) {
        var url = parsedUrl(href);
        if (!url) return /(?:wa\.me|whatsapp\.com)\b/i.test(href);
        var host = hostOf(url);
        return host === "wa.me" || host === "whatsapp.com" || host.slice(-13) === ".whatsapp.com";
    }

    function isMessengerHref(href) {
        return isTelegramHref(href) || isMaxHref(href) || isWhatsAppHref(href);
    }

    function onClick(event) {
        safe(function () {
            var node = event.target;
            if (!node) return;
            if (node.nodeType !== 1) node = node.parentElement;
            if (!node || !node.closest) return;
            var anchor = node.closest("a[href]");
            if (!anchor) return;
            var href = hrefOf(anchor);
            if (!href) return;
            if (isPhoneHref(href)) reachGoal("phone_click");
            if (isTelegramHref(href)) reachGoal("telegram_click");
            if (isMaxHref(href)) reachGoal("max_click");
            if (isMessengerHref(href)) reachGoal("messenger_click");
        });
    }

    function priceParams(form) {
        var params = {};
        var root = document.querySelector("#prices");
        var select = (form && form.querySelector("#model-select")) || document.querySelector("#model-select");
        var model = "";
        if (root && root.dataset && root.dataset.model) model = String(root.dataset.model).trim();
        if (!model && select && select.value) model = String(select.value).trim();
        if (model) params.model = model;
        if (root && root.dataset && root.dataset.service) {
            var service = String(root.dataset.service).trim();
            if (service) params.service = service;
        }
        return params;
    }

    function onSubmit(event) {
        safe(function () {
            var form = event.target;
            if (!form || form.id !== "quote-form") return;
            var select = form.querySelector("#model-select") || document.querySelector("#model-select");
            if (!select || !select.value) return;
            var params = priceParams(form);
            var key = (params.model || "") + "|" + (params.service || "");
            var now = Date.now();
            if (key === lastPriceKey && now - lastPriceAt < 1500) return;
            lastPriceKey = key;
            lastPriceAt = now;
            reachGoal("price_calc");
        });
    }

    if (accepted()) safe(loadCounter);
    safe(externalWidgets);
    if (choice !== "yes" && choice !== "no") showSettings();
    document.addEventListener("click",function(event){if(event.target.closest("[data-cookie-settings]"))showSettings();});
    window.addEventListener("ss:price",function(){var now=Date.now();if(now-lastPriceAt<1500)return;lastPriceAt=now;reachGoal("price_calc");});
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
})();
