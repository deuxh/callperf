#!/usr/bin/env node
// Génère le site statique dans dist/ : une page par langue (/, /en/, /es/).
// Usage : node build.js
const fs = require('fs');
const path = require('path');
const content = require('./src/content');
const config = require('./src/config');

const LANGS = ['fr', 'en', 'es'];
const OUT = path.join(__dirname, 'dist');
const urlFor = (lang) => (lang === 'fr' ? '/' : `/${lang}/`);

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Icônes au trait (style Lucide), dessinées à la main.
const ICONS = {
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  home: '<path d="M3.5 10.5 12 4l8.5 6.5"/><path d="M5.5 9v10.5h13V9"/><path d="M10 19.5v-5h4v5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M3 12.5h18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  phone: '<path d="M5 4h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.3 6.3l1.4-2.2L20 15.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
};
const icon = (name, cls = 'icon') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

function page(lang) {
  const t = content[lang];
  const canonical = config.siteUrl + urlFor(lang);
  const alternates = LANGS.map(
    (l) => `<link rel="alternate" hreflang="${content[l].htmlLang}" href="${config.siteUrl + urlFor(l)}">`
  ).join('\n  ');

  const langMenu = LANGS.map(
    (l) =>
      `<li><a href="${urlFor(l)}" hreflang="${l}" lang="${l}" data-lang-link="${l}"${l === lang ? ' aria-current="true"' : ''}>${esc(content[l].langName)}</a></li>`
  ).join('');

  const navLinks = [
    ['#secteurs', t.nav.sectors],
    ['#methode', t.nav.method],
    ['#forfaits', t.nav.pricing],
    ['#conformite', t.nav.compliance],
    ['#faq', t.nav.faq],
  ];

  const plans = t.pricing.plans
    .map((p) => {
      const price =
        p.period === 'onQuote'
          ? `<p class="price"><span class="price-amount">${esc(t.pricing.onQuote)}</span></p>`
          : `<p class="price" data-price="${p.id}" data-period="${esc(t.pricing[p.period])}"><span class="price-amount">${esc(t.pricing.priceTodo)}</span></p>`;
      return `
        <article class="plan${p.recommended ? ' plan--featured' : ''}" aria-labelledby="plan-${p.id}">
          ${p.recommended ? `<p class="plan-badge">${esc(t.pricing.recommended)}</p>` : ''}
          <h3 id="plan-${p.id}">${esc(p.name)}</h3>
          <p class="plan-for">${esc(p.for)}</p>
          ${price}
          <ul class="checklist">${p.features.map((f) => `<li>${icon('check')}<span>${esc(f)}</span></li>`).join('')}</ul>
          <a class="btn ${p.recommended ? 'btn-primary' : 'btn-secondary'} btn-block" href="#devis" data-plan="${p.id}">${esc(t.pricing.cta)}</a>
        </article>`;
    })
    .join('');

  const options = (arr) => arr.map((v) => `<option>${esc(v)}</option>`).join('');
  const f = t.quote.fields;

  return `<!doctype html>
<html lang="${t.htmlLang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(t.meta.title)}</title>
  <meta name="description" content="${esc(t.meta.description)}">
  <link rel="canonical" href="${canonical}">
  ${alternates}
  <link rel="alternate" hreflang="x-default" href="${config.siteUrl}/">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(t.meta.title)}">
  <meta property="og:description" content="${esc(t.meta.description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:locale" content="${t.locale}">
  <meta name="twitter:card" content="summary">
  <meta name="theme-color" content="#020618">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Poppins:wght@600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css">
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Nextcomedia',
    url: config.siteUrl,
    email: config.email,
    telephone: config.phoneMain.tel,
    description: t.meta.description,
    address: { '@type': 'PostalAddress', addressLocality: 'Montréal', addressRegion: 'QC', addressCountry: 'CA' },
    areaServed: ['CA', 'US', 'FR', 'BE', 'CH', 'ES', 'MX'],
    knowsLanguage: ['fr', 'en', 'es'],
  })}</script>
</head>
<body>
  <a class="skip" href="#main">${esc(t.skip)}</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="${urlFor(lang)}" aria-label="Nextcomedia">
        <img src="/favicon.svg" alt="" width="34" height="34">
        <span>Nextcomedia</span>
      </a>
      <nav class="main-nav" id="main-nav" aria-label="Navigation">
        <ul>${navLinks.map(([h, l]) => `<li><a href="${h}">${esc(l)}</a></li>`).join('')}<li class="nav-cta"><a class="btn btn-primary btn-block" href="#devis">${esc(t.nav.quote)}</a></li></ul>
      </nav>
      <div class="header-actions">
        <details class="lang">
          <summary aria-label="${esc(t.nav.language)}">${icon('globe')}<span>${lang.toUpperCase()}</span></summary>
          <ul>${langMenu}</ul>
        </details>
        <a class="btn btn-primary btn-sm header-cta" href="#devis">${esc(t.nav.quote)}</a>
        <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-nav">${icon('menu')}<span class="sr-only">${esc(t.nav.menu)}</span></button>
      </div>
    </div>
  </header>

  <main id="main">
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <p class="eyebrow">${esc(t.hero.eyebrow)}</p>
          <h1>${esc(t.hero.title)}</h1>
          <p class="lead">${esc(t.hero.lead)}</p>
          <div class="cta-row">
            <a class="btn btn-primary" href="#forfaits">${esc(t.hero.ctaPrimary)} ${icon('arrow')}</a>
            <a class="btn btn-secondary" href="#devis">${esc(t.hero.ctaSecondary)}</a>
          </div>
        </div>
        <dl class="facts">
          ${t.hero.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
        </dl>
      </div>
    </section>

    <section class="section" id="secteurs" aria-labelledby="h-sectors">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">${esc(t.sectors.eyebrow)}</p>
          <h2 id="h-sectors">${esc(t.sectors.title)}</h2>
          <p class="lead">${esc(t.sectors.lead)}</p>
        </div>
        <div class="sector-grid">
          ${t.sectors.items
            .map(
              (s) => `<article class="sector">
            <span class="sector-icon">${icon(s.icon)}</span>
            <h3>${esc(s.title)}</h3>
            <p>${esc(s.text)}</p>
          </article>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <section class="section section-soft" id="methode" aria-labelledby="h-method">
      <div class="container method-grid">
        <div class="section-head sticky-head">
          <p class="eyebrow">${esc(t.method.eyebrow)}</p>
          <h2 id="h-method">${esc(t.method.title)}</h2>
          <p class="lead">${esc(t.method.lead)}</p>
        </div>
        <ol class="steps">
          ${t.method.steps
            .map(
              ([h, p], i) => `<li>
            <span class="step-num" aria-hidden="true">0${i + 1}</span>
            <div><h3>${esc(h)}</h3><p>${esc(p)}</p></div>
          </li>`
            )
            .join('')}
        </ol>
      </div>
    </section>

    <section class="section section-dark" id="organisation" aria-labelledby="h-model">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">${esc(t.model.eyebrow)}</p>
          <h2 id="h-model">${esc(t.model.title)}</h2>
          <p class="lead">${esc(t.model.lead)}</p>
        </div>
        <div class="model-grid">
          ${t.model.cards
            .map(
              ([place, role, text]) => `<article class="model-card">
            <p class="model-place">${icon('pin')} ${esc(place)}</p>
            <h3>${esc(role)}</h3>
            <p>${esc(text)}</p>
          </article>`
            )
            .join('')}
        </div>
        <p class="disclaimer">${esc(t.model.disclaimer)}</p>
      </div>
    </section>

    <section class="section" id="forfaits" aria-labelledby="h-pricing">
      <div class="container">
        <div class="pricing-head">
          <div class="section-head">
            <p class="eyebrow">${esc(t.pricing.eyebrow)}</p>
            <h2 id="h-pricing">${esc(t.pricing.title)}</h2>
            <p class="lead">${esc(t.pricing.lead)}</p>
          </div>
          <div class="currency" role="group" aria-label="${esc(t.pricing.currency)}">
            ${config.currencies.map((c) => `<button type="button" data-currency="${c}" aria-pressed="false">${c}</button>`).join('')}
          </div>
        </div>
        <div class="plan-grid">${plans}</div>
      </div>
    </section>

    <section class="section section-soft" id="conformite" aria-labelledby="h-compliance">
      <div class="container compliance-grid">
        <div class="section-head">
          <p class="eyebrow">${esc(t.compliance.eyebrow)}</p>
          <h2 id="h-compliance">${esc(t.compliance.title)}</h2>
          <p class="lead">${esc(t.compliance.lead)}</p>
        </div>
        <ul class="checklist checklist-card">
          ${t.compliance.items.map((i) => `<li>${icon('lock')}<span>${esc(i)}</span></li>`).join('')}
        </ul>
      </div>
    </section>

    <section class="section" id="faq" aria-labelledby="h-faq">
      <div class="container faq-grid">
        <div class="section-head">
          <p class="eyebrow">${esc(t.faq.eyebrow)}</p>
          <h2 id="h-faq">${esc(t.faq.title)}</h2>
        </div>
        <div class="faq-list">
          ${t.faq.items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
        </div>
      </div>
    </section>

    <section class="section section-dark" id="devis" aria-labelledby="h-quote">
      <div class="container quote-grid">
        <div class="section-head">
          <p class="eyebrow">${esc(t.quote.eyebrow)}</p>
          <h2 id="h-quote">${esc(t.quote.title)}</h2>
          <p class="lead">${esc(t.quote.lead)}</p>
          <ul class="contact-list">
            <li>${icon('phone')}<span><small>${esc(t.quote.phoneLabel)}</small><a href="tel:${config.phoneMain.tel}">${config.phoneMain.label}</a></span></li>
            <li>${icon('mail')}<span><small>${esc(t.quote.emailLabel)}</small><a href="mailto:${config.email}">${config.email}</a></span></li>
          </ul>
        </div>
        <form class="quote-form" id="quote-form" novalidate data-lang="${lang}">
          <div class="field"><label for="q-name">${esc(f.name)} *</label><input id="q-name" name="name" autocomplete="name" required></div>
          <div class="field"><label for="q-company">${esc(f.company)} *</label><input id="q-company" name="company" autocomplete="organization" required></div>
          <div class="field"><label for="q-email">${esc(f.email)} *</label><input id="q-email" name="email" type="email" autocomplete="email" required></div>
          <div class="field"><label for="q-phone">${esc(f.phone)}</label><input id="q-phone" name="phone" type="tel" autocomplete="tel"></div>
          <div class="field"><label for="q-country">${esc(f.country)} *</label><select id="q-country" name="country" required><option value="">${esc(t.quote.choose)}</option>${options(t.quote.countries)}</select></div>
          <div class="field"><label for="q-sector">${esc(f.sector)} *</label><select id="q-sector" name="sector" required><option value="">${esc(t.quote.choose)}</option>${options(t.sectors.items.map((s) => s.title))}</select></div>
          <div class="field"><label for="q-plan">${esc(f.plan)}</label><select id="q-plan" name="plan"><option value="">${esc(t.quote.undecided)}</option>${t.pricing.plans.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="q-volume">${esc(f.volume)}</label><input id="q-volume" name="volume" inputmode="numeric" placeholder="${esc(t.quote.placeholders.volume)}"></div>
          <div class="field field-full"><label for="q-message">${esc(f.message)}</label><textarea id="q-message" name="message" rows="4" placeholder="${esc(t.quote.placeholders.message)}"></textarea></div>
          <div class="field field-full field-check"><input id="q-consent" name="consent" type="checkbox" required><label for="q-consent">${esc(f.consent)} *</label></div>
          <div class="field-full">
            <button class="btn btn-primary btn-block" type="submit">${esc(t.quote.submit)}</button>
            <p class="form-status" role="status" aria-live="polite"></p>
          </div>
        </form>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="container footer-grid">
      <div>
        <p class="brand brand-light"><img src="/favicon.svg" alt="" width="30" height="30"><span>Nextcomedia</span></p>
        <p>${esc(t.footer.about)}</p>
      </div>
      <div>
        <h2>${esc(t.footer.nav)}</h2>
        <ul>${navLinks.map(([h, l]) => `<li><a href="${h}">${esc(l)}</a></li>`).join('')}</ul>
      </div>
      <div>
        <h2>${esc(t.footer.legal)}</h2>
        <ul><li><a href="#conformite">${esc(t.footer.privacy)}</a></li><li><a href="#conformite">${esc(t.footer.terms)}</a></li></ul>
        <ul class="footer-langs">${langMenu}</ul>
      </div>
      <div>
        <h2>${esc(t.footer.contact)}</h2>
        <ul>
          <li>${esc(t.footer.hq)}</li>
          <li><a href="mailto:${config.email}">${config.email}</a></li>
          <li><a href="tel:${config.phoneMain.tel}">${config.phoneMain.label}</a></li>
          <li><a href="tel:${config.phoneBusiness.tel}">${config.phoneBusiness.label}</a></li>
        </ul>
      </div>
    </div>
    <div class="container footer-bottom">
      <p class="footer-warning">${esc(t.footer.warning)}</p>
      <p>© ${new Date().getFullYear()} Nextcomedia. ${esc(t.footer.rights)} · Québec (CA) · Bénin (BJ)</p>
    </div>
  </footer>

  <script>window.NC_TEXT = ${JSON.stringify({ quote: t.quote, pricing: { priceTodo: t.pricing.priceTodo }, lang, htmlLang: t.htmlLang, planNames: Object.fromEntries(t.pricing.plans.map((p) => [p.id, p.name])) })};</script>
  <script src="/config.js"></script>
  <script src="/app.js" defer></script>
</body>
</html>
`;
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const lang of LANGS) {
  const dir = path.join(OUT, lang === 'fr' ? '' : lang);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(lang));
}
for (const file of ['styles.css', 'app.js', 'config.js']) fs.copyFileSync(path.join(__dirname, 'src', file), path.join(OUT, file));
for (const file of fs.readdirSync(path.join(__dirname, 'public'))) fs.copyFileSync(path.join(__dirname, 'public', file), path.join(OUT, file));

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LANGS.map(
  (l) => `  <url>
    <loc>${config.siteUrl + urlFor(l)}</loc>
    <lastmod>${today}</lastmod>
${LANGS.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${config.siteUrl + urlFor(a)}"/>`).join('\n')}
  </url>`
).join('\n')}
</urlset>
`
);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
console.log(`Site généré dans ${path.relative(process.cwd(), OUT) || 'dist'}/ (${LANGS.join(', ')})`);
