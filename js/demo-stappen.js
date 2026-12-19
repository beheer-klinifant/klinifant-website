// Klinifant: aanvraag in stappen (demo of direct beginnen).
// Zonder JavaScript blijft het gewone formulier met naam, contact en bericht over.
// De aanvraag gaat naar hetzelfde Google Apps Script als het oude demoformulier.
(function () {
  var wrap = document.querySelector('[data-aanvraag]');
  var form = wrap && wrap.querySelector('form.aanvraag-form');
  if (!form || !window.fetch) return;

  var stappen = form.querySelectorAll('.aanvraag-stap');
  var kop = form.querySelector('[data-aanvraag-kop]');
  var teller = form.querySelector('[data-teller]');
  var balken = form.querySelectorAll('[data-balk]');
  var terug = form.querySelector('[data-terug]');
  var fout = form.querySelector('[data-fout]');
  var verstuur = form.querySelector('[type="submit"]');
  var verstuurTekst = verstuur ? verstuur.textContent : '';
  var overzicht = form.querySelector('[data-overzicht]');
  var keuzes = { weg: '', huidig: '' };
  var nu = 1;

  var meldingen = {
    ongeldig: 'Vul je naam, e-mailadres en telefoonnummer in.',
    limiet: 'Versturen lukt nu even niet. Stuur ons een bericht via WhatsApp, dan reageren we snel.',
    quotum: 'Versturen lukt nu even niet. Stuur ons een bericht via WhatsApp, dan reageren we snel.'
  };
  var algemeneFout = 'Versturen lukte niet. Probeer het nog eens, of stuur ons een bericht via WhatsApp.';

  function toon(n, focus) {
    nu = n;
    stappen.forEach(function (s) {
      var dit = Number(s.getAttribute('data-stap')) === n;
      s.classList.toggle('is-huidig', dit);
    });
    var invoer = n <= 3;
    kop.hidden = !invoer;
    if (invoer) {
      teller.textContent = 'Stap ' + n + ' van 3';
      balken.forEach(function (b, i) { b.classList.toggle('is-klaar', i < n); });
      terug.hidden = n === 1;
    }
    if (focus) {
      var titel = form.querySelector('[data-stap="' + n + '"] .aanvraag-titel');
      if (titel) {
        titel.focus({ preventScroll: true });
        var top = wrap.getBoundingClientRect().top;
        if (top < 0 || top > window.innerHeight * 0.5) {
          wrap.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        }
      }
    }
  }

  function markeer(veld) {
    form.querySelectorAll('[data-veld="' + veld + '"]').forEach(function (k) {
      k.setAttribute('aria-pressed', String(k.getAttribute('data-waarde') === keuzes[veld]));
    });
  }

  form.classList.add('is-actief');
  toon(1, false);

  form.querySelectorAll('.aanvraag-optie').forEach(function (knop) {
    knop.setAttribute('aria-pressed', 'false');
    knop.addEventListener('click', function () {
      var veld = knop.getAttribute('data-veld');
      keuzes[veld] = knop.getAttribute('data-waarde');
      markeer(veld);
      toon(veld === 'weg' ? 2 : 3, true);
    });
  });

  terug.addEventListener('click', function () {
    fout.hidden = true;
    if (nu > 1) toon(nu - 1, true);
  });

  function samenvatting() {
    var stuk = [];
    if (keuzes.weg) stuk.push('Wil: ' + keuzes.weg);
    if (keuzes.huidig) stuk.push('Nu: ' + keuzes.huidig);
    var tel = form.elements.telefoon.value.trim();
    if (tel) stuk.push('Telefoon: ' + tel);
    return stuk.join(' | ');
  }

  function rij(naam, waarde) {
    var dt = document.createElement('dt');
    dt.textContent = naam;
    var dd = document.createElement('dd');
    dd.textContent = waarde;
    overzicht.appendChild(dt);
    overzicht.appendChild(dd);
  }

  function herstel() {
    if (verstuur) { verstuur.disabled = false; verstuur.textContent = verstuurTekst; }
  }
  // Terug met de knop van de browser: de pagina komt uit de cache, zet de knop weer goed.
  window.addEventListener('pageshow', herstel);

  function toonFout(tekst) {
    fout.textContent = tekst;
    fout.hidden = false;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    fout.hidden = true;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    if (verstuur) { verstuur.disabled = true; verstuur.textContent = 'Bezig met versturen...'; }

    var data = new URLSearchParams(new FormData(form));
    var bericht = (data.get('bericht') || '').trim();
    var kopregel = samenvatting();
    // De keuzes uit stap 1 en 2 en het telefoonnummer gaan ook mee in het bericht (het script kent alleen naam, kliniek, contact en bericht).
    data.set('bericht', kopregel ? '[' + kopregel + ']' + (bericht ? '\n\n' + bericht : '') : bericht);
    data.set('js', '1');

    fetch(form.action, { method: 'POST', body: data })
      .then(function (r) { return r.json(); })
      .then(function (antwoord) {
        if (antwoord && antwoord.ok) {
          overzicht.textContent = '';
          if (keuzes.weg) rij('Je wilt', keuzes.weg === 'Direct beginnen' ? 'Direct beginnen' : 'Eerst een demo');
          if (keuzes.huidig) rij('Nu', keuzes.huidig === 'Werkt nu bij een andere partij' ? 'Bij een andere partij' : 'Nog niet met software');
          rij('E-mail', form.elements.contact.value.trim());
          rij('Telefoon', form.elements.telefoon.value.trim());
          toon(4, true);
          return;
        }
        herstel();
        toonFout(meldingen[antwoord && antwoord.reden] || algemeneFout);
      })
      .catch(function () {
        herstel();
        toonFout(algemeneFout);
      });
  });
})();
