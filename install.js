/* «بيتك أحلى» — install / add-to-home-screen, same behaviour as the other Karim apps.
   Works in Chrome/Edge (native install prompt) and falls back to step-by-step
   instructions on Safari, iOS and in-app browsers (WhatsApp / Facebook / Instagram). */
(function () {
  'use strict';

  var BRAND = '#9c3b2e';
  var BRAND_D = '#7a2c22';
  var CREAM = '#faf7f2';
  var LS_DISMISS = 'beitakInstDismissedAt';
  var LS_INSTALLED = 'beitakInstInstalled';
  var DISMISS_DAYS = 3;
  var APP_NAME = 'بيتك أحلى';

  /* ---------- service worker ---------- */
  try {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {});
      });
    }
  } catch (e) {}

  /* ---------- apple meta (kept out of the HTML so the page edit stays small) ---------- */
  function addMeta(name, content) {
    try {
      if (document.querySelector('meta[name="' + name + '"]')) return;
      var m = document.createElement('meta');
      m.setAttribute('name', name);
      m.setAttribute('content', content);
      document.head.appendChild(m);
    } catch (e) {}
  }

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.matchMedia && window.matchMedia('(display-mode: minimal-ui)').matches) return true;
    } catch (e) {}
    if (navigator.standalone === true) return true;
    try { if (document.referrer && document.referrer.indexOf('android-app://') === 0) return true; } catch (e) {}
    return false;
  }

  function isInApp() {
    var ua = navigator.userAgent || '';
    if (/WhatsApp|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Twitter|Snapchat|Pinterest|TikTok/i.test(ua)) return true;
    if (/Android/i.test(ua) && /;\s*wv\)/i.test(ua)) return true;
    return false;
  }

  function isIOS() {
    var ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function isAndroid() { return /Android/i.test(navigator.userAgent || ''); }

  if (isStandalone()) {
    try { localStorage.setItem(LS_INSTALLED, '1'); } catch (e) {}
    return;
  }

  var deferred = null;
  var bar = null;
  var shown = false;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    render(true);
    if (shown) syncBar();
  });

  window.addEventListener('appinstalled', function () {
    deferred = null;
    try { localStorage.setItem(LS_INSTALLED, '1'); } catch (e) {}
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    closeSheet();
  });

  function dismissedRecently() {
    try {
      var t = parseInt(localStorage.getItem(LS_DISMISS) || '0', 10);
      if (!t) return false;
      return (Date.now() - t) < DISMISS_DAYS * 86400000;
    } catch (e) { return false; }
  }

  function canPrompt() { return !!deferred; }

  /* ---------- bottom bar ---------- */
  function render(force) {
    if (shown && !force) return;
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { render(force); }); return; }
    if (dismissedRecently()) return;
    if (document.getElementById('be-install-bar')) { shown = true; return; }

    bar = document.createElement('div');
    bar.id = 'be-install-bar';
    bar.setAttribute('dir', 'rtl');
    bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99990;background:#fff;' +
      'border-top:1px solid #e8e2da;box-shadow:0 -6px 20px rgba(31,35,40,.14);' +
      'padding:9px 12px calc(9px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:10px;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,"Noto Kufi Arabic",Arial,sans-serif;color:#1f2328';

    bar.innerHTML =
      '<img src="icon-192.png" alt="" width="34" height="34" style="width:34px;height:34px;border-radius:9px;flex:0 0 auto;display:block">' +
      '<div style="flex:1;min-width:0;line-height:1.35">' +
        '<div style="font-weight:800;font-size:13.5px">ثبّت «' + APP_NAME + '» على موبايلك</div>' +
        '<div id="be-install-sub" style="font-size:12px;color:#6b7280;margin-top:2px">أسرع في الفتح، وتلاقيه على الشاشة الرئيسية</div>' +
      '</div>' +
      '<button id="be-install-go" type="button" style="flex:0 0 auto;background:' + BRAND + ';color:#fff;border:0;border-radius:10px;' +
        'padding:9px 15px;font:800 13px/1 inherit;font-family:inherit;cursor:pointer">تثبيت</button>' +
      '<button id="be-install-x" type="button" aria-label="إغلاق" style="flex:0 0 auto;background:transparent;border:0;color:#6b7280;' +
        'font-size:20px;line-height:1;padding:0 2px;cursor:pointer">×</button>';

    document.body.appendChild(bar);
    reserveSpace(true);
    shown = true;

    document.getElementById('be-install-go').onclick = function () { start(); };
    document.getElementById('be-install-x').onclick = function () {
      try { localStorage.setItem(LS_DISMISS, String(Date.now())); } catch (e) {}
      reserveSpace(false);
      if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
      bar = null; shown = false;
    };

    syncBar();
  }

  function syncBar() {
    var sub = document.getElementById('be-install-sub');
    if (!sub) return;
    sub.textContent = canPrompt() ? 'دوس «تثبيت» وهتلاقيه على شاشة موبايلك'
                                  : 'دوس «تثبيت» وورّيك الخطوات في ثانية';
  }

  function reserveSpace(on) {
    try {
      document.body.style.paddingBottom = on ? '72px' : '';
    } catch (e) {}
  }

  /* ---------- install flow ---------- */
  function start() {
    if (canPrompt()) {
      var p = deferred;
      try {
        p.prompt();
        p.userChoice.then(function (c) {
          if (c && c.outcome === 'accepted') {
            try { localStorage.setItem(LS_INSTALLED, '1'); } catch (e) {}
            reserveSpace(false);
            if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
            bar = null; shown = false;
          } else {
            openSheet();
          }
        }).catch(function () { openSheet(); });
      } catch (e) { openSheet(); }
      deferred = null;
      return;
    }
    openSheet();
  }

  function steps() {
    if (isInApp()) {
      return isIOS()
        ? ['دوس زرار <b>المشاركة</b> (المربع اللي فيه سهم لفوق) تحت.',
           'اختار <b>«فتح في سفاري»</b>.',
           'في سفاري: دوس <b>المشاركة</b> تاني ← <b>«إضافة إلى الشاشة الرئيسية»</b> ← <b>«إضافة»</b>.']
        : ['دوس النقط الثلاثة <b>⋮</b> فوق يمين.',
           'اختار <b>«فتح في كروم»</b>.',
           'في كروم: النقط الثلاثة <b>⋮</b> ← <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.'];
    }
    if (isIOS()) {
      return ['افتح الصفحة من <b>سفاري</b> (التثبيت على الآيفون من سفاري بس).',
              'دوس زرار <b>المشاركة</b> تحت (المربع اللي فيه سهم لفوق).',
              'اختار <b>«إضافة إلى الشاشة الرئيسية»</b> ← <b>«إضافة»</b>.'];
    }
    if (isAndroid()) {
      return ['دوس النقط الثلاثة <b>⋮</b> فوق يمين في كروم.',
              'اختار <b>«تثبيت التطبيق»</b> (أو <b>«إضافة إلى الشاشة الرئيسية»</b>).',
              'دوس <b>«تثبيت»</b> في الرسالة اللي هتظهر.'];
    }
    return ['في كروم أو إيدج: دوس أيقونة <b>التثبيت</b> اللي في شريط العنوان (شكل شاشة صغيرة).',
            'أو من القائمة <b>⋮</b> ← <b>«تثبيت بيتك أحلى»</b>.',
            'على الموبايل: <b>⋮</b> ← <b>«إضافة إلى الشاشة الرئيسية»</b>.'];
  }

  var sheet = null;
  function openSheet() {
    if (sheet) return;
    sheet = document.createElement('div');
    sheet.id = 'be-install-sheet';
    sheet.setAttribute('dir', 'rtl');
    sheet.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(31,35,40,.55);' +
      'display:flex;align-items:flex-end;justify-content:center;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,"Noto Kufi Arabic",Arial,sans-serif';
    var items = steps().map(function (s, i) {
      return '<div style="display:flex;gap:9px;align-items:flex-start;margin:0 0 11px">' +
        '<span style="flex:0 0 auto;width:22px;height:22px;border-radius:50%;background:' + BRAND + ';color:#fff;' +
        'font:800 12px/22px system-ui,sans-serif;text-align:center">' + (i + 1) + '</span>' +
        '<span style="font-size:14px;line-height:1.6;color:#1f2328">' + s + '</span></div>';
    }).join('');
    sheet.innerHTML =
      '<div style="width:100%;max-width:460px;background:' + CREAM + ';border-radius:18px 18px 0 0;' +
        'padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));box-shadow:0 -10px 30px rgba(0,0,0,.25)">' +
        '<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">' +
          '<img src="icon-192.png" alt="" width="40" height="40" style="width:40px;height:40px;border-radius:11px;display:block">' +
          '<div style="flex:1"><div style="font-weight:800;font-size:16px;color:' + BRAND_D + '">تثبيت «' + APP_NAME + '»</div>' +
          '<div style="font-size:12.5px;color:#6b7280;margin-top:2px">خطوتين وهتلاقي التطبيق على شاشة موبايلك</div></div>' +
          '<button id="be-sheet-x" type="button" aria-label="إغلاق" style="background:transparent;border:0;color:#6b7280;' +
            'font-size:24px;line-height:1;padding:0 4px;cursor:pointer">×</button>' +
        '</div>' +
        items +
        '<div style="font-size:12px;color:#6b7280;line-height:1.6;margin-top:4px;border-top:1px dashed #e8e2da;padding-top:10px">' +
          'ملحوظة: التثبيت من جوه واتساب أو فيسبوك مش بيشتغل — لازم تفتح اللينك في كروم أو سفاري.' +
        '</div>' +
        '<button id="be-sheet-ok" type="button" style="width:100%;margin-top:14px;background:' + BRAND + ';color:#fff;border:0;' +
          'border-radius:12px;padding:13px;font:800 15px/1 inherit;font-family:inherit;cursor:pointer">تمام</button>' +
      '</div>';
    document.body.appendChild(sheet);
    document.getElementById('be-sheet-x').onclick = closeSheet;
    document.getElementById('be-sheet-ok').onclick = closeSheet;
    sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
  }

  function closeSheet() {
    if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
    sheet = null;
  }

  /* ---------- boot ---------- */
  function boot() {
    addMeta('apple-mobile-web-app-title', APP_NAME);
    addMeta('apple-mobile-web-app-capable', 'yes');
    addMeta('mobile-web-app-capable', 'yes');
    if (isStandalone()) return;
    setTimeout(function () { render(false); }, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__beitakInstall = { start: start, canPrompt: canPrompt };
})();
