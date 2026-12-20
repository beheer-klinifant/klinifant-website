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
  var pakketBlok = form.querySelector('[data-pakket]');
  var pakketNaam = form.querySelector('[data-pakket-naam]');
  var pakketWijzig = form.querySelector('[data-pakket-wijzig]');
  var pakketKeuze = form.querySelector('[data-pakket-keuze]');
  var pakketVeld = form.elements.pakket;
  var keuzes = { weg: '', huidig: '', pakket: '' };
  // Zonder prototype, zodat ?pakket=constructor niet als pakket telt.
  var pakketten = Object.create(null);
  pakketten.starter = 'Starter';
  pakketten.kliniek = 'Kliniek';
  pakketten['kliniek-plus'] = 'Kliniek Plus';
  var pakketSleutel = '';
  var pakketGezien = false;
  var pakketDemo = form.querySelector('[data-geen-pakket]');
  var nu = 1;
  // Komt iemand binnen met ?pakket=kliniek (vanaf de prijskaarten), dan is stap 1 niet meer nodig.
  var eerste = 1;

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
      teller.textContent = 'Stap ' + (n - eerste + 1) + ' van ' + (4 - eerste);
      balken.forEach(function (b, i) { b.hidden = i < eerste - 1; b.classList.toggle('is-klaar', i < n); });
      terug.hidden = n === eerste;
    }
    // De pakketregel staat bij "direct beginnen" of als je via de prijskaarten komt, en blijft staan zodat je kunt terugwisselen.
    if (n === 1 || n === 4) {
      pakketGezien = false;
    } else if (eerste === 2 || keuzes.weg === 'Direct beginnen') {
      pakketGezien = true;
    }
    pakketBlok.hidden = !pakketGezien;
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
      k.classList.toggle('is-gekozen', k.getAttribute('data-waarde') === keuzes[veld]);
    });
  }

  function pakketBekend(sleutel) {
    return Object.prototype.hasOwnProperty.call(pakketten, sleutel);
  }

  function pakketSluit() {
    pakketKeuze.hidden = true;
    pakketWijzig.setAttribute('aria-expanded', 'false');
  }

  // Zet de regel "Je kiest: ...", de knoppen en het verborgen veld gelijk met wat gekozen is.
  function werkPakketBij() {
    keuzes.pakket = pakketBekend(pakketSleutel) ? pakketten[pakketSleutel] : '';
    pakketVeld.value = keuzes.pakket;
    pakketNaam.textContent = keuzes.pakket || (keuzes.weg === 'Eerst een demo' ? 'eerst een demo' : 'direct beginnen');
    pakketKeuze.querySelectorAll('[data-kies-pakket]').forEach(function (k) {
      var aan = k.getAttribute('data-kies-pakket') === pakketSleutel;
      k.classList.toggle('is-gekozen', aan);
      k.setAttribute('aria-pressed', String(aan));
    });
    var demo = keuzes.weg === 'Eerst een demo';
    pakketDemo.classList.toggle('is-gekozen', demo);
    pakketDemo.setAttribute('aria-pressed', String(demo));
  }

  // Past alleen ?pakket aan; andere parameters (utm, gclid) blijven staan.
  function werkUrlBij() {
    if (!(window.history && history.replaceState)) return;
    var p = new URLSearchParams(location.search);
    if (keuzes.pakket) p.set('pakket', pakketSleutel); else p.delete('pakket');
    var q = p.toString();
    history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
  }

  pakketWijzig.addEventListener('click', function () {
    var open = pakketKeuze.hidden;
    pakketKeuze.hidden = !open;
    pakketWijzig.setAttribute('aria-expanded', String(open));
  });
  pakketKeuze.querySelectorAll('[data-kies-pakket]').forEach(function (k) {
    k.addEventListener('click', function () {
      pakketSleutel = k.getAttribute('data-kies-pakket');
      keuzes.weg = 'Direct beginnen';
      markeer('weg');
      werkPakketBij();
      werkUrlBij();
      pakketSluit();
      pakketWijzig.focus();
    });
  });
  pakketDemo.addEventListener('click', function () {
    pakketSleutel = '';
    keuzes.weg = 'Eerst een demo';
    markeer('weg');
    werkPakketBij();
    werkUrlBij();
    pakketSluit();
    pakketWijzig.focus();
  });

  form.classList.add('is-actief', 'is-gestart');
  var gevraagd = (new URLSearchParams(location.search).get('pakket') || '').toLowerCase();
  if (pakketBekend(gevraagd)) {
    pakketSleutel = gevraagd;
    keuzes.weg = 'Direct beginnen';
    markeer('weg');
    werkPakketBij();
    eerste = 2;
    toon(2, false);
  } else {
    werkPakketBij();
    toon(1, false);
  }

  form.querySelectorAll('.aanvraag-optie').forEach(function (knop) {
    knop.addEventListener('click', function () {
      var veld = knop.getAttribute('data-veld');
      keuzes[veld] = knop.getAttribute('data-waarde');
      markeer(veld);
      if (veld === 'weg') {
        var hadPakket = !!pakketSleutel;
        if (keuzes.weg === 'Eerst een demo') pakketSleutel = '';
        werkPakketBij();
        if (hadPakket && !pakketSleutel) werkUrlBij();
      }
      toon(veld === 'weg' ? 2 : 3, true);
    });
  });

  terug.addEventListener('click', function () {
    fout.hidden = true;
    if (nu > eerste) toon(nu - 1, true);
  });

  function samenvatting() {
    var stuk = [];
    if (keuzes.weg) stuk.push('Wil: ' + keuzes.weg);
    if (keuzes.pakket) stuk.push('Pakket: ' + keuzes.pakket);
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
    // De keuzes uit stap 1 en 2, het pakket en het telefoonnummer gaan ook mee in het bericht, zodat alles bij elkaar in de mail staat.
    data.set('bericht', kopregel ? '[' + kopregel + ']' + (bericht ? '\n\n' + bericht : '') : bericht);
    data.set('js', '1');

    fetch(form.action, { method: 'POST', body: data })
      .then(function (r) { return r.json(); })
      .then(function (antwoord) {
        if (antwoord && antwoord.ok) {
          overzicht.textContent = '';
          if (keuzes.pakket) rij('Pakket', keuzes.pakket);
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
