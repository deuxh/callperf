(function () {
  'use strict';
  var C = window.NC_CONFIG || {};
  var T = window.NC_TEXT || {};
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };

  // Menu mobile
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('main-nav');
  function closeMenu() { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
  }

  // Sélecteur de langue : se ferme au clic extérieur et avec Échap
  var lang = document.querySelector('.lang');
  document.addEventListener('click', function (e) { if (lang && lang.open && !lang.contains(e.target)) lang.open = false; });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (lang && lang.open) { lang.open = false; lang.querySelector('summary').focus(); }
    if (nav && nav.classList.contains('is-open')) { closeMenu(); toggle.focus(); }
  });
  document.querySelectorAll('[data-lang-link]').forEach(function (a) {
    a.addEventListener('click', function () { store.set('nc-lang', a.getAttribute('data-lang-link')); });
  });

  // Devise : choix mémorisé, sinon déduite de la langue du navigateur
  function guessCurrency() {
    var l = (navigator.language || '').toLowerCase();
    if (/-ca$/.test(l)) return 'CAD';
    if (/^(en-us|es-(mx|us|co|ar|cl|pe|419))/.test(l)) return 'USD';
    if (/^(fr|es|de|it|nl|pt)/.test(l)) return 'EUR';
    if (T.lang === 'fr') return 'CAD';
    return 'USD';
  }
  var currency = store.get('nc-currency');
  if ((C.currencies || []).indexOf(currency) === -1) currency = guessCurrency();

  function renderPrices() {
    document.querySelectorAll('.currency button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.currency === currency));
    });
    document.querySelectorAll('[data-price]').forEach(function (el) {
      var id = el.dataset.price;
      var value = C.prices && C.prices[id] ? C.prices[id][currency] : null;
      if (typeof value === 'number') {
        var fmt = new Intl.NumberFormat(T.htmlLang || 'fr', { style: 'currency', currency: currency, maximumFractionDigits: 0 });
        el.classList.remove('price-todo');
        el.innerHTML = '<span class="price-amount"></span><span class="price-period"></span>';
        el.children[0].textContent = fmt.format(value);
        el.children[1].textContent = el.dataset.period + ' · ' + currency;
      } else {
        el.classList.add('price-todo');
        el.innerHTML = '<span class="price-amount"></span>';
        el.children[0].textContent = T.pricing.priceTodo;
      }
    });
  }
  document.querySelectorAll('.currency button').forEach(function (b) {
    b.addEventListener('click', function () {
      currency = b.dataset.currency;
      store.set('nc-currency', currency);
      renderPrices();
    });
  });
  renderPrices();

  // Formulaire de devis
  var form = document.getElementById('quote-form');
  if (!form) return;
  var Q = T.quote;
  var status = form.querySelector('.form-status');
  var planSelect = form.querySelector('#q-plan');

  document.querySelectorAll('[data-plan]').forEach(function (a) {
    a.addEventListener('click', function () { planSelect.value = a.dataset.plan; });
  });

  function setError(input, msg) {
    var field = input.closest('.field');
    var err = field.querySelector('.field-error');
    if (!msg) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
      if (err) err.remove();
      return;
    }
    if (!err) {
      err = document.createElement('p');
      err.className = 'field-error';
      err.id = input.id + '-error';
      field.appendChild(err);
    }
    err.textContent = msg;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', err.id);
  }

  function validate() {
    var firstBad = null;
    form.querySelectorAll('[required]').forEach(function (input) {
      var bad = input.type === 'checkbox' ? !input.checked : !input.value.trim();
      var msg = bad ? Q.required : '';
      if (!bad && input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) msg = Q.invalidEmail;
      setError(input, msg);
      if (msg && !firstBad) firstBad = input;
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  form.addEventListener('input', function (e) {
    if (e.target.getAttribute('aria-invalid')) setError(e.target, '');
  });

  function collect() {
    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = String(v).trim(); });
    data.plan = data.plan ? (T.planNames[data.plan] || data.plan) : Q.undecided;
    data.currency = currency;
    data.language = T.lang;
    data.page = location.href;
    return data;
  }

  function asText(d) {
    var f = Q.fields;
    return [
      f.name + ' : ' + d.name, f.company + ' : ' + d.company, f.email + ' : ' + d.email, f.phone + ' : ' + (d.phone || '-'),
      f.country + ' : ' + d.country, f.sector + ' : ' + d.sector, f.plan + ' : ' + d.plan + ' (' + d.currency + ')',
      f.volume + ' : ' + (d.volume || '-'), '', f.message + ' :', d.message || '-',
    ].join('\n');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.className = 'form-status';
    status.textContent = '';
    if (!validate()) return;
    var data = collect();
    var button = form.querySelector('button[type="submit"]');

    if (!C.formEndpoint) {
      var subject = 'Nextcomedia – ' + data.plan + ' – ' + data.company;
      location.href = 'mailto:' + C.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(asText(data));
      status.classList.add('is-ok');
      status.textContent = Q.mailtoNote;
      return;
    }

    var label = button.textContent;
    button.disabled = true;
    button.textContent = Q.sending;
    fetch(C.formEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
    })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        form.reset();
        status.classList.add('is-ok');
        status.textContent = Q.success;
      })
      .catch(function () {
        status.classList.add('is-error');
        status.textContent = Q.error + ' ';
        var a = document.createElement('a');
        a.href = 'mailto:' + C.email;
        a.textContent = C.email;
        status.appendChild(a);
      })
      .finally(function () {
        button.disabled = false;
        button.textContent = label;
      });
  });
})();
