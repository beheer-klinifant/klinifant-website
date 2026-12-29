// Klinifant: meting met toestemming.
//
// Wat dit bestand doet
// - Toont een cookiebanner (Accepteren / Weigeren) zodra er minstens één account-ID hieronder is ingevuld.
// - Laadt Google Ads (gtag), de Meta-pixel en het LinkedIn Insight Tag pas ná "Accepteren".
//   Zonder keuze of na "Weigeren" gaat er geen enkel verzoek naar Google, Meta of LinkedIn.
// - Stuurt na een geslaagde demo-aanvraag een conversie, alleen na toestemming.
// - Bewaart de keuze in localStorage (sleutel kl-cookie-keuze, 12 maanden) en vuurt het event
//   "kl-toestemming" af op document (detail.keuze is "ja" of "nee").
// - De link "Cookie-instellingen" onderaan elke pagina (data-cookie-instellingen) opent de banner opnieuw.
//
// Zonder JavaScript laadt er niets en werkt de site gewoon.

(function () {
  'use strict';

  // ============================================================================
  // INSTELLINGEN: hier vult Rik de account-ID's in. Een lege waarde betekent dat die tag niet laadt.
  // Zijn ze allemaal leeg, dan toont de site ook geen banner (er valt niets om toestemming voor te vragen).
  // Zet in de accounts zelf deze functies UIT, want de privacyverklaring belooft dat formuliergegevens niet naar
  // de diensten gaan: Meta "automatische geavanceerde matching", Google "verbeterde conversies" en
  // LinkedIn "enhanced conversion tracking".
  // ============================================================================
  var INSTELLINGEN = {
    // Google Ads: tag-ID, te vinden bij Google Ads > Doelen > Conversies > Tag instellen. Vorm: AW-XXXXXXXXXX
    googleAdsId: 'AW-18646570159',
    // Google Ads: conversie voor een demo-aanvraag. Vorm: AW-XXXXXXXXXX/XXXXXXXXXXXXXXXXXX
    // (het deel achter de schuine streep is het conversielabel van de conversieactie)
    googleAdsConversie: 'AW-18646570159/YFGzCIGY3NAdEK-psLtF',
    // Meta (Facebook en Instagram): pixel-ID (dataset-ID), alleen cijfers. Vorm: 15 cijfers
    metaPixelId: '',
    // LinkedIn: Partner-ID van het Insight Tag, alleen cijfers. Vorm: 7 cijfers
    linkedinPartnerId: '10358122',
    // LinkedIn: ID van de conversieregel "Demo-aanvraag", alleen cijfers. Vorm: 8 cijfers
    linkedinConversieId: '',

    // Tweede, kleinere conversie: iemand gebruikt de Margecheck (eerste keer iets invullen met uitkomst).
    // Google Ads: conversie "Margecheck gebruikt". Vorm: AW-XXXXXXXXXX/XXXXXXXXXXXXXXXXXX (zelfde account als googleAdsId)
    googleAdsConversieMargecheck: 'AW-18646570159/Yjm8CISY3NAdEK-psLtF',
    // LinkedIn: ID van de conversieregel "Margecheck gebruikt", alleen cijfers
    linkedinConversieIdMargecheck: '',
    // Meta heeft hiervoor geen apart ID nodig: dat is het aangepaste event "MargecheckGebruikt".

    // Derde conversie: de film is bekeken (minstens 75% afgespeeld, hooguit één keer per paginabezoek).
    // Google Ads: conversie "Film bekeken". Vorm: AW-XXXXXXXXXX/XXXXXXXXXXXXXXXXXX (zelfde account als googleAdsId)
    googleAdsConversieFilm: 'AW-18646570159/XdhwCJe26tAdEK-psLtF',
    // LinkedIn: ID van de conversieregel "Film bekeken", alleen cijfers
    linkedinConversieIdFilm: ''
    // Meta: het aangepaste event "FilmBekeken".
  };
  // ============================================================================

  var CONTROLE = {
    googleAdsId: /^AW-\d{6,15}$/,
    googleAdsConversie: /^AW-\d{6,15}\/[A-Za-z0-9_-]{6,}$/,
    metaPixelId: /^\d{8,20}$/,
    linkedinPartnerId: /^\d{4,12}$/,
    linkedinConversieId: /^\d{4,12}$/,
    googleAdsConversieMargecheck: /^AW-\d{6,15}\/[A-Za-z0-9_-]{6,}$/,
    linkedinConversieIdMargecheck: /^\d{4,12}$/,
    googleAdsConversieFilm: /^AW-\d{6,15}\/[A-Za-z0-9_-]{6,}$/,
    linkedinConversieIdFilm: /^\d{4,12}$/
  };
  // Alleen waarden die eruitzien als een ID doen mee; een typefout laadt dus niets in plaats van iets geks.
  var ID = {};
  Object.keys(CONTROLE).forEach(function (naam) {
    var waarde = String(INSTELLINGEN[naam] || '').trim();
    ID[naam] = CONTROLE[naam].test(waarde) ? waarde : '';
    if (waarde && !ID[naam] && window.console) console.warn('meting.js: ' + naam + ' lijkt geen geldig ID en wordt genegeerd.');
  });
  ['googleAdsConversie', 'googleAdsConversieMargecheck', 'googleAdsConversieFilm'].forEach(function (naam) {
    if (ID[naam] && ID[naam].split('/')[0] !== ID.googleAdsId) {
      if (window.console) console.warn('meting.js: ' + naam + ' hoort bij een ander account dan googleAdsId en wordt genegeerd.');
      ID[naam] = '';
    }
  });
  var ACTIEF = !!(ID.googleAdsId || ID.metaPixelId || ID.linkedinPartnerId);

  var SLEUTEL = 'kl-cookie-keuze';
  var VERSIE = 1; // ophogen als er een dienst bijkomt: dan vragen we opnieuw
  var GELDIG_MS = 365 * 24 * 60 * 60 * 1000;
  var geheugen = null; // keuze voor deze pagina als localStorage niet werkt
  var geladen = false;
  var wachtrij = [];
  var banner = null;
  var opener = null;

  // ---------- Keuze opslaan en lezen ----------

  function lees() {
    var ruw;
    try {
      ruw = window.localStorage.getItem(SLEUTEL);
    } catch (e) {
      return geheugen;
    }
    if (!ruw) return geheugen;
    var o;
    try { o = JSON.parse(ruw); } catch (e) { return geheugen; }
    if (!o || (o.k !== 'ja' && o.k !== 'nee') || o.v !== VERSIE || typeof o.t !== 'number') return geheugen;
    if (Date.now() - o.t > GELDIG_MS) return geheugen;
    return o.k;
  }

  function bewaar(keuze) {
    geheugen = keuze;
    try {
      window.localStorage.setItem(SLEUTEL, JSON.stringify({ k: keuze, t: Date.now(), v: VERSIE }));
    } catch (e) { /* geen opslag: de keuze geldt dan alleen voor deze pagina */ }
  }

  // ---------- Tags laden (alleen na toestemming) ----------

  function laadScript(url) {
    var s = document.createElement('script');
    s.async = true;
    s.src = url;
    document.head.appendChild(s);
  }

  function googleAds() {
    if (!ID.googleAdsId) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    // De bezoeker heeft toestemming gegeven, anders was dit script niet geladen.
    window.gtag('consent', 'default', {
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted'
    });
    window.gtag('js', new Date());
    window.gtag('config', ID.googleAdsId);
    laadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID.googleAdsId));
  }

  function metaPixel() {
    if (!ID.metaPixelId || window.fbq) return;
    var n = window.fbq = function () {
      if (n.callMethod) n.callMethod.apply(n, arguments); else n.queue.push(arguments);
    };
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    laadScript('https://connect.facebook.net/en_US/fbevents.js');
    // Geen automatische configuratie: de pixel leest dan zelf geen knoppen en formuliervelden uit.
    window.fbq('set', 'autoConfig', false, ID.metaPixelId);
    window.fbq('init', ID.metaPixelId);
    window.fbq('track', 'PageView');
  }

  function linkedin() {
    if (!ID.linkedinPartnerId) return;
    window._linkedin_partner_id = ID.linkedinPartnerId;
    window._linkedin_data_partner_ids = window._linkedin_data_partner_ids || [];
    window._linkedin_data_partner_ids.push(ID.linkedinPartnerId);
    if (!window.lintrk) {
      window.lintrk = function (a, b) { (window.lintrk.q = window.lintrk.q || []).push([a, b]); };
      window.lintrk.q = [];
    }
    laadScript('https://snap.licdn.com/li.lms-analytics/insight.min.js');
  }

  function laadTags() {
    if (geladen || !ACTIEF) return;
    geladen = true;
    googleAds();
    metaPixel();
    linkedin();
  }

  // ---------- Conversies ----------

  // Er gaat nooit iets uit het formulier mee: alleen het feit dat er een aanvraag is gedaan.
  var CONVERSIES = {
    demo_aanvraag: function () {
      if (ID.googleAdsId && ID.googleAdsConversie && window.gtag) {
        window.gtag('event', 'conversion', { send_to: ID.googleAdsConversie });
      }
      if (ID.metaPixelId && window.fbq) {
        window.fbq('track', 'Lead');
      }
      if (ID.linkedinPartnerId && ID.linkedinConversieId && window.lintrk) {
        window.lintrk('track', { conversion_id: Number(ID.linkedinConversieId) });
      }
    },
    margecheck_gebruik: function () {
      if (ID.googleAdsId && ID.googleAdsConversieMargecheck && window.gtag) {
        window.gtag('event', 'conversion', { send_to: ID.googleAdsConversieMargecheck });
      }
      if (ID.metaPixelId && window.fbq) {
        window.fbq('trackCustom', 'MargecheckGebruikt');
      }
      if (ID.linkedinPartnerId && ID.linkedinConversieIdMargecheck && window.lintrk) {
        window.lintrk('track', { conversion_id: Number(ID.linkedinConversieIdMargecheck) });
      }
    }
  };
  CONVERSIES.film_bekeken = function () {
    if (ID.googleAdsId && ID.googleAdsConversieFilm && window.gtag) {
      window.gtag('event', 'conversion', { send_to: ID.googleAdsConversieFilm });
    }
    if (ID.metaPixelId && window.fbq) {
      window.fbq('trackCustom', 'FilmBekeken');
    }
    if (ID.linkedinPartnerId && ID.linkedinConversieIdFilm && window.lintrk) {
      window.lintrk('track', { conversion_id: Number(ID.linkedinConversieIdFilm) });
    }
  };
  // Deze conversie telt hooguit één keer per sessie (de eerste keer dat je de Margecheck gebruikt).
  var EENMAAL = { margecheck_gebruik: true };
  function alGeteld(naam) {
    try { return window.sessionStorage.getItem('kl-conversie-' + naam) === '1'; } catch (e) { return false; }
  }

  function verstuurConversie(naam) {
    CONVERSIES[naam]();
    try { window.sessionStorage.setItem('kl-conversie-' + naam, '1'); } catch (e) { /* geen sessionStorage */ }
  }

  function conversie(naam) {
    if (!ACTIEF || !CONVERSIES[naam]) return;
    if (EENMAAL[naam] && alGeteld(naam)) return;
    var keuze = lees();
    if (keuze === 'ja') {
      laadTags();
      verstuurConversie(naam);
    } else if (keuze === null && wachtrij.indexOf(naam) === -1) {
      // Nog geen keuze: pas versturen als de bezoeker alsnog accepteert. Bij weigeren vervalt hij.
      wachtrij.push(naam);
    }
  }

  // ---------- Cookies opruimen bij intrekken ----------

  function wisCookies() {
    var host = location.hostname.split('.');
    var domeinen = [''];
    for (var i = 0; i < host.length - 1; i++) domeinen.push('; domain=' + host.slice(i).join('.'));
    document.cookie.split(';').forEach(function (c) {
      var naam = c.split('=')[0].trim();
      if (!/^(_gcl_|_gac_|_ga|_gid|_fbp$|_fbc$|li_fat_id$|ln_or$|li_giant$|li_sugr$|_li_)/.test(naam)) return;
      domeinen.forEach(function (d) {
        document.cookie = naam + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
      });
    });
  }

  // ---------- Banner ----------

  function maak(tag, eigenschappen, tekst) {
    var e = document.createElement(tag);
    Object.keys(eigenschappen || {}).forEach(function (k) { e.setAttribute(k, eigenschappen[k]); });
    if (tekst) e.textContent = tekst;
    return e;
  }

  function dienstenTekst() {
    var namen = [];
    if (ID.googleAdsId) namen.push('Google Ads');
    if (ID.metaPixelId) namen.push('Meta (Facebook en Instagram)');
    if (ID.linkedinPartnerId) namen.push('LinkedIn');
    if (namen.length < 2) return namen[0];
    return namen.slice(0, -1).join(', ') + ' en ' + namen[namen.length - 1];
  }

  var statusRegel = null;
  var sluitKnop = null;

  function bouwBanner() {
    if (banner) return;
    banner = maak('div', {
      'class': 'kl-cookie', id: 'kl-cookie', role: 'region',
      'aria-labelledby': 'kl-cookie-titel', 'aria-describedby': 'kl-cookie-tekst', tabindex: '-1'
    });
    banner.hidden = true;

    var kader = maak('div', { 'class': 'kl-cookie-kader' });
    kader.appendChild(maak('p', { id: 'kl-cookie-titel', 'class': 'kl-cookie-titel' }, 'Mogen we meten wat onze advertenties opleveren?'));

    var tekst = maak('p', { id: 'kl-cookie-tekst', 'class': 'kl-cookie-tekst' },
      'Met jouw toestemming gebruiken we ' + dienstenTekst() + ' om te zien welke advertenties tot een demo- of belafspraakaanvraag, gebruik van de Margecheck of het bekijken van de film leiden, ' +
      'en om je later advertenties van ons te kunnen tonen. ' +
      'Die diensten plaatsen dan cookies en krijgen gegevens over je bezoek. Zonder toestemming laden ze niet. ' +
      'De website werkt hetzelfde, wat je ook kiest. Je kunt je keuze altijd wijzigen via Cookie-instellingen onderaan de pagina. ');
    tekst.appendChild(maak('a', { href: '/privacy/#cookies' }, 'Lees meer in de privacyverklaring'));
    tekst.appendChild(document.createTextNode('.'));
    kader.appendChild(tekst);

    statusRegel = maak('p', { 'class': 'kl-cookie-status' });
    statusRegel.hidden = true;
    kader.appendChild(statusRegel);

    var knoppen = maak('div', { 'class': 'kl-cookie-knoppen' });
    var ja = maak('button', { type: 'button', 'class': 'kl-cookie-knop kl-cookie-ja', 'data-keuze': 'ja' }, 'Accepteren');
    var nee = maak('button', { type: 'button', 'class': 'kl-cookie-knop kl-cookie-nee', 'data-keuze': 'nee' }, 'Weigeren');
    knoppen.appendChild(ja);
    knoppen.appendChild(nee);
    kader.appendChild(knoppen);

    sluitKnop = maak('button', { type: 'button', 'class': 'kl-cookie-sluit' }, 'Sluiten zonder te wijzigen');
    sluitKnop.hidden = true;
    kader.appendChild(sluitKnop);

    banner.appendChild(kader);
    document.body.insertBefore(banner, document.body.firstChild);

    ja.addEventListener('click', function () { kies('ja'); });
    nee.addEventListener('click', function () { kies('nee'); });
    sluitKnop.addEventListener('click', verberg);
  }

  var meter = null;
  function meetBanner() {
    if (banner && !banner.hidden) document.documentElement.style.setProperty('--kl-cookie-hoogte', banner.offsetHeight + 'px');
  }

  function toonBanner(heropend) {
    bouwBanner();
    var nu = lees();
    statusRegel.hidden = !heropend || !nu;
    statusRegel.textContent = nu === 'ja' ? 'Je keuze nu: geaccepteerd.' : nu === 'nee' ? 'Je keuze nu: geweigerd.' : '';
    sluitKnop.hidden = !heropend;
    banner.hidden = false;
    document.body.classList.add('kl-cookie-open');
    document.documentElement.classList.add('kl-cookie-open');
    meetBanner();
    if (window.ResizeObserver && !meter) { meter = new ResizeObserver(meetBanner); meter.observe(banner); }
    if (heropend) {
      opener = document.activeElement;
      banner.focus();
    }
  }

  function verberg() {
    var hadFocus = banner && banner.contains(document.activeElement);
    if (banner) banner.hidden = true;
    document.body.classList.remove('kl-cookie-open');
    document.documentElement.classList.remove('kl-cookie-open');
    if (opener && opener.focus && document.contains(opener)) {
      opener.focus();
    } else if (hadFocus) {
      // Anders valt de focus naar de bovenkant van de pagina; zet hem bij de inhoud.
      var inhoud = document.getElementById('inhoud');
      if (inhoud) { inhoud.setAttribute('tabindex', '-1'); inhoud.focus({ preventScroll: true }); }
    }
    opener = null;
  }

  function kies(keuze) {
    bewaar(keuze);
    verberg();
    if (keuze === 'ja') {
      laadTags();
      var open = wachtrij.splice(0);
      open.forEach(function (naam) { if (!(EENMAAL[naam] && alGeteld(naam))) verstuurConversie(naam); });
    } else {
      wachtrij = [];
      wisCookies();
      if (geladen) {
        // De tags draaien al op deze pagina: opnieuw laden, zodat er niets meer meeloopt.
        document.dispatchEvent(new CustomEvent('kl-toestemming', { detail: { keuze: keuze } }));
        location.reload();
        return;
      }
    }
    document.dispatchEvent(new CustomEvent('kl-toestemming', { detail: { keuze: keuze } }));
  }

  // Een pagina kan de eerste vraag uitstellen met data-cookie-later op een onderdeel: de banner komt dan pas
  // als de bezoeker daar naartoe scrolt. Tot die tijd laadt er niets (klinifant.nl/hallo, zodat het welkom vrij blijft).
  function toonBannerStraks() {
    var vanaf = document.querySelector('[data-cookie-later]');
    if (!vanaf || !window.IntersectionObserver) { toonBanner(false); return; }
    var kijker = new IntersectionObserver(function (lijst) {
      var bereikt = lijst.some(function (o) { return o.isIntersecting || o.boundingClientRect.top < 0; });
      if (!bereikt) return;
      kijker.disconnect();
      if (lees() === null) toonBanner(false);
    }, { rootMargin: '0px 0px -60% 0px' });
    kijker.observe(vanaf);
    // Bij het bedankscherm is dat onderdeel weg: dan alsnog vragen.
    document.addEventListener('klinifant:aanvraag-verstuurd', function () {
      kijker.disconnect();
      if (lees() === null) toonBanner(false);
    });
  }

  // ---------- Demo-aanvraag herkennen ----------

  function bewaakAanvraag() {
    // Pagina's of scripts mogen dit event zelf afvuren zodra een aanvraag is gelukt.
    document.addEventListener('klinifant:aanvraag-verstuurd', function () { meldAanvraag(); });

    // Het demoformulier (demo-stappen.js) toont stap 4 pas als het script het JSON-antwoord ok kreeg.
    var klaar = document.querySelector('[data-aanvraag] .aanvraag-stap[data-stap="4"]');
    if (klaar && window.MutationObserver) {
      new MutationObserver(function () {
        if (klaar.classList.contains('is-huidig')) meldAanvraag();
      }).observe(klaar, { attributes: true, attributeFilter: ['class'] });
    }

    // Onthoud dat dit tabblad het formulier verstuurt, voor de terugval hieronder.
    var aanvraagForm = document.querySelector('form.aanvraag-form');
    if (aanvraagForm) {
      aanvraagForm.addEventListener('submit', function () {
        if (lees() !== 'ja') return; // alleen na toestemming, zoals de privacyverklaring zegt
        try { window.sessionStorage.setItem('kl-aanvraag-verstuurd', String(Date.now())); } catch (e) { /* geen sessionStorage */ }
      });
    }

    // Terugval zonder fetch: het formulier gaat gewoon door naar de bedankpagina.
    if (/^\/demo\/bedankt(\/|\/index\.html)?$/.test(location.pathname)) {
      // Alleen tellen als dit tabblad het formulier net heeft verstuurd (en niet via een bladwijzer of gedeelde link),
      // en niet nog eens als de aanvraag in deze sessie al is geteld.
      var verstuurd = 0;
      try {
        verstuurd = Number(window.sessionStorage.getItem('kl-aanvraag-verstuurd')) || 0;
        window.sessionStorage.removeItem('kl-aanvraag-verstuurd');
      } catch (e) { /* geen sessionStorage */ }
      if (verstuurd && Date.now() - verstuurd < 10 * 60 * 1000 && !alGeteld('demo_aanvraag')) meldAanvraag();
    }
  }

  // ---------- Film bekeken ----------

  // Telt als bekeken: er is in totaal minstens 75% van de duur echt afgespeeld, hooguit één keer per paginabezoek.
  // We tellen kijktijd: alleen kleine, gewone stappen van het afspeelpunt tellen mee. Doorspoelen telt dus niet als kijken.
  // Eén luisteraar op document (timeupdate bubbelt niet, daarom met capture), zodat ook later ingevoegde films meetellen.
  function bewaakFilm() {
    var gemeld = false;
    var staat = new WeakMap(); // per video: { vorige, totaal }
    document.addEventListener('timeupdate', function (e) {
      var v = e.target;
      if (gemeld || !v.matches || !v.matches('figure.c4-video video, [data-film] video')) return;
      var s = staat.get(v);
      if (!s) { s = { vorige: null, totaal: 0 }; staat.set(v, s); }
      var nu = v.currentTime;
      // De film op /hallo start vanzelf zonder geluid: dat telt nog niet als kijken.
      if (v.seeking || v.paused || (v.muted && v.closest('[data-film]'))) { s.vorige = nu; return; }
      var stap = s.vorige === null ? 0 : nu - s.vorige;
      s.vorige = nu;
      if (stap > 0 && stap <= 1.5) s.totaal += stap;
      if (isFinite(v.duration) && v.duration > 0 && s.totaal / v.duration >= 0.75) {
        gemeld = true;
        conversie('film_bekeken');
      }
    }, true);
    // Na spoelen of pauze begint het tellen opnieuw vanaf het nieuwe punt.
    ['seeked', 'play', 'pause'].forEach(function (naam) {
      document.addEventListener(naam, function (e) {
        var s = e.target && staat.get(e.target);
        if (s) s.vorige = null;
      }, true);
    });
  }

  var aanvraagGemeld = false;
  function meldAanvraag() {
    if (aanvraagGemeld) return;
    aanvraagGemeld = true;
    conversie('demo_aanvraag');
  }

  // ---------- Start ----------

  function start() {
    // De link "Cookie-instellingen" werkt ook zonder tags: dan gaat hij naar de uitleg in de privacyverklaring.
    document.addEventListener('click', function (e) {
      var link = e.target.closest && e.target.closest('[data-cookie-instellingen]');
      if (!link || !ACTIEF) return;
      e.preventDefault();
      toonBanner(true);
    });

    var keuze = lees();
    if (ACTIEF) {
      if (keuze === 'ja') laadTags();
      else {
        // Geen geldige toestemming (geweigerd, verlopen of gewist): zorg dat er ook geen meetcookies blijven staan.
        wisCookies();
        if (keuze === null) toonBannerStraks();
      }
      // Keuze gewijzigd in een ander tabblad: hier meebewegen.
      var invoerGedaan = false;
      document.addEventListener('input', function () { invoerGedaan = true; });
      window.addEventListener('storage', function (e) {
        if (e.key !== SLEUTEL) return;
        var nu = lees();
        if (nu === 'ja') {
          verberg();
          laadTags();
          wachtrij.splice(0).forEach(function (naam) { if (!(EENMAAL[naam] && alGeteld(naam))) verstuurConversie(naam); });
        } else {
          wachtrij = [];
          if (nu === 'nee') verberg();
          wisCookies();
          // Er gaat vanaf nu niets meer uit (conversies kijken naar de keuze). Opnieuw laden stopt de tags helemaal,
          // maar alleen als je hier niets hebt ingevuld, zodat een half ingevuld formulier niet verdwijnt.
          if (geladen && !invoerGedaan) location.reload();
        }
      });
      // Escape sluit de heropende banner, alleen als de focus erin staat
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && banner && !banner.hidden && !sluitKnop.hidden && banner.contains(document.activeElement)) verberg();
      });
    }
    bewaakAanvraag();
    bewaakFilm();
  }

  window.klMeting = {
    // Voor andere pagina's: klMeting.conversie('demo_aanvraag') meldt een aanvraag (alleen na toestemming).
    conversie: conversie,
    instellingen: function () { if (ACTIEF) toonBanner(true); },
    keuze: lees
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
