// klinifant.nl/hallo: de film en het belformulier.
// De aanvraag gaat naar hetzelfde Google Apps Script als het demoformulier (mail naar beheer@klinifant.nl).
// Zonder JavaScript blijft de film met de gewone knoppen over en verstuurt het formulier zichzelf.
(function () {
  'use strict';

  function $(sel) { return document.querySelector(sel); }

  // ---------- Film ----------
  // De film staat in static/video/hallo-film.mp4. Is dat bestand er niet, dan blijft het stilstaande beeld staan.

  var video = $('[data-video]');
  var filmBlok = $('[data-film]');
  var geluidAan = $('[data-geluid-aan]');
  var speler = $('[data-speler]');
  var speel = $('[data-speel]');
  var stil = $('[data-stil]');
  var balk = $('[data-balk]');
  var tijd = $('[data-tijd]');
  var ondertitel = $('[data-ondertitel]');
  var onderbalk = $('[data-onderbalk]');
  var pauze = $('[data-pauze]'); // zolang het geluid nog niet is aangezet
  var geenFilm = false;

  function klok(s) {
    s = Math.floor(s || 0);
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  function afspelen() {
    var belofte = video.play();
    if (belofte && belofte.catch) belofte.catch(function () { werkKnoppenBij(); });
  }

  function werkKnoppenBij() {
    var staat = video.paused || video.ended;
    speel.classList.toggle('is-gepauzeerd', staat);
    speel.setAttribute('aria-label', video.ended ? 'Speel de film opnieuw' : staat ? 'Speel de film' : 'Pauzeer de film');
    pauze.classList.toggle('is-gepauzeerd', staat);
    pauze.setAttribute('aria-label', speel.getAttribute('aria-label'));
    stil.classList.toggle('is-stil', video.muted);
    stil.setAttribute('aria-label', video.muted ? 'Zet het geluid aan' : 'Zet het geluid uit');
  }

  function werkTijdBij() {
    if (!isFinite(video.duration) || !video.duration) return;
    balk.style.width = (video.currentTime / video.duration * 100) + '%';
    tijd.textContent = klok(video.currentTime) + ' van ' + klok(video.duration);
  }

  function zonderFilm() {
    geenFilm = true;
    geluidAan.hidden = true;
    speler.hidden = true;
    onderbalk.hidden = true;
    video.classList.remove('met-ondertitel');
    filmBlok.classList.add('is-aan'); // zonder film is "Bel mij maar" meteen de hoofdknop
  }

  if (video) {
    video.removeAttribute('controls');
    video.muted = true;
    geluidAan.hidden = false;
    onderbalk.hidden = false;
    video.classList.add('met-ondertitel');

    var bron = video.querySelector('source');
    bron.addEventListener('error', zonderFilm);
    // Was de fout er al, dan blijft dit 3 (NETWORK_NO_SOURCE). Pas na een paar tellen kijken:
    // Safari staat ook op 3 zolang het laden nog moet beginnen.
    setTimeout(function () { if (video.networkState === 3 && video.readyState === 0) zonderFilm(); }, 3000);

    // Ondertitels onder de film in plaats van eroverheen.
    var spoor = video.textTracks && video.textTracks[0];
    if (spoor) {
      spoor.mode = 'hidden';
      // Safari zet het spoor zelf weer aan als iemand ondertiteling altijd aan heeft: dan stond de tekst dubbel.
      video.textTracks.addEventListener('change', function () { if (spoor.mode === 'showing') spoor.mode = 'hidden'; });
      spoor.addEventListener('cuechange', function () {
        var cue = spoor.activeCues && spoor.activeCues[0];
        ondertitel.textContent = cue ? cue.text.replace(/\n/g, ' ') : '';
      });
    }

    ['play', 'pause', 'ended', 'volumechange'].forEach(function (naam) { video.addEventListener(naam, werkKnoppenBij); });
    ['timeupdate', 'loadedmetadata'].forEach(function (naam) { video.addEventListener(naam, werkTijdBij); });

    geluidAan.addEventListener('click', function () {
      video.currentTime = 0;
      video.muted = false;
      geluidAan.hidden = true;
      speler.hidden = false;
      pauze.hidden = true;
      filmBlok.classList.add('is-aan');
      afspelen();
      werkKnoppenBij();
      speel.focus({ preventScroll: true });
    });
    function wissel() {
      if (video.ended) video.currentTime = 0;
      if (video.paused || video.ended) afspelen();
      else video.pause();
    }
    speel.addEventListener('click', wissel);
    pauze.addEventListener('click', wissel);
    werkKnoppenBij();
    stil.addEventListener('click', function () { video.muted = !video.muted; });

    // Zonder geluid vanzelf starten, behalve als iemand minder beweging wil.
    if (!geenFilm && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) afspelen();

    // Wie gaat invullen, hoeft de film er niet doorheen te horen.
    document.querySelectorAll('[data-naar-bellen]').forEach(function (knop) {
      knop.addEventListener('click', function () { video.pause(); });
    });
  }

  // ---------- Belformulier ----------

  var form = $('[data-belform]');
  if (!form || !window.fetch || !window.URLSearchParams) return;
  form.noValidate = true;

  var knop = form.querySelector('[type="submit"]');
  var knopTekst = knop.textContent;
  var verstuurFout = $('[data-verstuurfout]');
  var bezig = false;

  var APP = '<a href="https://wa.me/31612090055?text=Hoi%2C%20ik%20kreeg%20jullie%20doos%20met%20chocola." target="_blank" rel="noopener">stuur ons een WhatsApp-bericht</a>';

  // Geeft een net nummer terug, of '' als het geen telefoonnummer is.
  function nummer(invoer) {
    invoer = invoer.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ''); // richtingstekens uit Contacten
    if (/[^\d\s+().\/-]/.test(invoer)) return '';
    var n = invoer.replace(/[^\d+]/g, '').replace(/^00/, '+').replace(/^31(?=[1-9]\d{8}$)/, '+31').replace(/^\+310/, '+31');
    return /^(0[1-9]\d{8}|\+31[1-9]\d{8}|\+(?!31)[1-9]\d{7,13})$/.test(n) ? n : '';
  }

  var velden = [
    { naam: 'naam', melding: 'Vul je naam in.', goed: function () { return form.elements.naam.value.trim() !== ''; } },
    { naam: 'contact', melding: 'Vul een telefoonnummer in, bijvoorbeeld 06 12 34 56 78.', goed: function () { return nummer(form.elements.contact.value.trim()) !== ''; } },
    { naam: 'moment', melding: 'Kies wanneer we je mogen bellen.', goed: function () { return form.elements.moment.value !== ''; } },
    { naam: 'ja', melding: 'Vink aan dat we je mogen bellen. Zonder jouw ja bellen we niet.', goed: function () { return form.elements.ja.checked; } }
  ];

  function invoerVan(naam) { return form.querySelectorAll('[name="' + naam + '"]'); }

  function zetFout(veld, tekst) {
    var regel = document.getElementById('h-fout-' + veld.naam);
    regel.textContent = tekst;
    regel.hidden = !tekst;
    invoerVan(veld.naam).forEach(function (i) {
      if (tekst) {
        i.setAttribute('aria-invalid', 'true');
        i.setAttribute('aria-describedby', regel.id);
      } else {
        i.removeAttribute('aria-invalid');
        i.removeAttribute('aria-describedby');
      }
    });
  }

  // Een melding verdwijnt zodra het veld klopt.
  ['input', 'change'].forEach(function (soort) {
    form.addEventListener(soort, function (e) {
      velden.forEach(function (veld) {
        if (e.target.name === veld.naam && e.target.getAttribute('aria-invalid') && veld.goed()) zetFout(veld, '');
      });
    });
  });

  function toonVerstuurFout(html) {
    bezig = false;
    knop.disabled = false;
    knop.textContent = knopTekst;
    verstuurFout.innerHTML = html; // alleen vaste teksten van hierboven
    verstuurFout.hidden = false;
  }

  function bericht() {
    var chocola = form.elements.chocola.value;
    return [
      '[Via de kaart: klinifant.nl/hallo]',
      'Bellen: ' + form.elements.moment.value.toLowerCase(),
      'Chocola: ' + (chocola || 'niet ingevuld'),
      'Ja om te bellen: aangevinkt bij "Ja, jullie mogen me bellen over Klinifant."'
    ].join('\n');
  }

  function bedankt() {
    var wanneer = { 'Ochtend': 'in de ochtend', 'Middag': 'in de middag', 'Na vijven': 'na vijven' }[form.elements.moment.value];
    var kop = $('[data-bedankt-kop]');
    kop.textContent = 'Leuk! Rik belt je ' + wanneer + '.';
    if (video) video.pause();
    document.body.classList.add('is-bedankt');
    $('[data-bedankt]').hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    kop.focus({ preventScroll: true });
    // Voor de meting (alleen na toestemming, zie meting.js). Er gaat niets uit het formulier mee.
    document.dispatchEvent(new Event('klinifant:aanvraag-verstuurd'));
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (bezig) return;
    verstuurFout.hidden = true;

    var eersteFout = null;
    velden.forEach(function (veld) {
      var goed = veld.goed();
      zetFout(veld, goed ? '' : veld.melding);
      if (!goed && !eersteFout) eersteFout = invoerVan(veld.naam)[0];
    });
    if (eersteFout) {
      eersteFout.focus();
      return;
    }

    bezig = true;
    knop.disabled = true;
    knop.textContent = 'Bezig met versturen...';

    var telefoon = nummer(form.elements.contact.value.trim());
    var data = new URLSearchParams();
    data.set('naam', form.elements.naam.value.trim());
    data.set('contact', telefoon);
    data.set('bericht', bericht());
    data.set('bot-field', form.elements['bot-field'].value);
    data.set('js', '1');

    var stop = window.AbortController ? new AbortController() : null;
    var wekker = stop && setTimeout(function () { stop.abort(); }, 45000);
    var algemeen = 'Versturen lukte niet. Probeer het nog eens, of ' + APP + '.';

    var offlineBijStart = navigator.onLine === false; // pas later kijken zegt niet of het al weg was
    fetch(form.action, { method: 'POST', body: data, signal: stop ? stop.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (antwoord) {
        clearTimeout(wekker);
        if (antwoord && antwoord.ok) { bedankt(); return; }
        var reden = antwoord && antwoord.reden;
        if (reden === 'ongeldig') toonVerstuurFout('Controleer je naam en telefoonnummer en probeer het nog eens.');
        else if (reden === 'limiet' || reden === 'quotum') toonVerstuurFout('Versturen lukt nu even niet. Je kunt ons wel meteen bereiken: ' + APP + '.');
        else toonVerstuurFout(algemeen);
      })
      .catch(function () {
        clearTimeout(wekker);
        // Alleen zonder verbinding bij de start is er zeker niets verstuurd. Anders kan de aanvraag al binnen zijn.
        toonVerstuurFout(offlineBijStart ? algemeen :
          'We weten niet zeker of je aanvraag is aangekomen. Voor de zekerheid: ' + APP + '. Nog een keer proberen mag ook.');
      });
  });
})();
