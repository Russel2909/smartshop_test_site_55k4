/* Yandex.Metrika counter 116289774 and lead goals for public SmartShop pages. */
(function () {
    "use strict";

    var COUNTER_ID = 116289774;
    var TAG_SRC = "https://mc.yandex.ru/metrika/tag.js?id=" + COUNTER_ID;
    var lastPriceKey = "";
    var lastPriceAt = 0;

    function safe(fn) {
        try {
            fn();
        } catch (e) {}
    }

    function loadCounter() {
        if (window.__smartshopMetrikaInit) return;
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
                webvisor: true,
                clickmap: true,
                ecommerce: "dataLayer",
                referrer: document.referrer,
                url: location.href,
                accurateTrackBounce: true,
                trackLinks: true
            });
        }
    }

    function reachGoal(name, params) {
        safe(function () {
            if (typeof window.ym !== "function") return;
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
            reachGoal("price_calc", params);
        });
    }

    safe(loadCounter);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
})();
