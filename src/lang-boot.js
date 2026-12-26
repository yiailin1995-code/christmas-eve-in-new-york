/* Chinese or English. A plain script, so the page is in the right language before anything shows.
   Order: ?lang=en|zh, then an explicit language path, then the visitor's last choice, then the browser's language.
   In HTML, data-en holds the English text and data-en-attr holds attributes ("title=…|alt=…"); in modules use L() from lang.js. */
(() => {
  const asked = new URLSearchParams(location.search).get('lang'), ok = v => v === 'en' || v === 'zh';
  const route = document.documentElement.dataset.edition, root = new URL('..', document.currentScript.src).pathname; // the site may live in a subfolder
  // A language-specific static page already contains the selected UI and metadata.
  if (ok(route) && ok(asked) && asked !== route) {
    const dest = new URL(location.href);
    dest.pathname = root + asked + '/';
    location.replace(dest);
  }
  let kept = null; try { if (ok(asked)) localStorage.setItem('tree-lang', asked); kept = localStorage.getItem('tree-lang'); } catch { /* private mode */ }
  const lang = ok(route) ? route : ok(asked) ? asked : ok(kept) ? kept : /^zh/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'zh' : 'en';
  if (asked !== null) { const u = new URL(location.href); u.searchParams.delete('lang'); history.replaceState(null, '', u); } // a copied address should not decide for friends
  window.EN = lang === 'en';
  if (window.EN) { document.documentElement.lang = 'en'; const t = document.querySelector('title'); document.title = t.dataset.en || t.textContent; }
  window.translate = () => {
    if (!window.EN) return;
    for (const e of document.querySelectorAll('[data-en]')) e.textContent = e.dataset.en;
    for (const e of document.querySelectorAll('[data-en-attr]')) for (const p of e.dataset.enAttr.split('|')) { const i = p.indexOf('='); e.setAttribute(p.slice(0, i), p.slice(i + 1)); }
  };
  window.switchLang = () => {
    const u = new URL(location.href), next = window.EN ? 'zh' : 'en';
    if (ok(route)) u.pathname = root + next + '/';
    u.searchParams.set('lang', next);
    location.replace(u);
  };
})();
