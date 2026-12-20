// Klinifant Margecheck: rekent in je eigen browser uit wat je aan een behandeling overhoudt.
// Wat je invult wordt niet opgeslagen en niet verstuurd: geen netwerkaanroepen met je getallen en geen opslag.
// Alleen als je op de site cookies hebt geaccepteerd, meldt meting.js dat de Margecheck is gebruikt (zonder de getallen).

(function () {
  'use strict';

  var form = document.getElementById('mc-form');
  if (!form) return;

  var $ = function (id) { return document.getElementById(id); };
  var velden = {
    prijs:    { el: $('mc-prijs'),    fout: $('mc-prijs-fout'),    naam: 'de prijs van de behandeling', min: 0.01, max: 100000, soort: 'bedrag' },
    eenheden: { el: $('mc-eenheden'), fout: $('mc-eenheden-fout'), naam: 'het aantal eenheden',          min: 0,    max: 10000,  soort: 'aantal' },
    inkoop:   { el: $('mc-inkoop'),   fout: $('mc-inkoop-fout'),   naam: 'de inkoopprijs per eenheid',   min: 0,    max: 100000, soort: 'bedrag' },
    arts:     { el: $('mc-arts'),     fout: $('mc-arts-fout'),     naam: 'het percentage van de arts',   min: 0,    max: 100,    soort: 'procent' }
  };
  var volgorde = ['prijs', 'eenheden', 'inkoop', 'arts'];
  var leeg = $('mc-leeg');
  var resultaat = $('mc-resultaat');

  var euroFormaat = {
    heel: new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
    cent: new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  };
  var getalFormaat = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 });
  var procentFormaat = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 });

  // "1.250,50", "1250,5", "1250.50", "40%" en "€ 12" worden begrepen. Leeg geeft null, onleesbaar geeft NaN.
  function leesGetal(tekst) {
    var s = String(tekst).replace(/[€%\s\u00a0]/g, '');
    if (s === '') return null;
    if (!/^[0-9.,]+$/.test(s)) return NaN;
    var punten = (s.match(/\./g) || []).length;
    var komma = (s.match(/,/g) || []).length;
    var decimaal = null;
    if (punten && komma) {
      // Wat het laatst komt, is het decimaalteken; het andere teken moet een geldig duizendtal zijn.
      decimaal = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
      var duizendtal = decimaal === ',' ? '.' : ',';
      var delen = s.split(decimaal);
      if (delen.length !== 2 || !/^\d*$/.test(delen[1])) return NaN;
      var heel = delen[0];
      if (!new RegExp('^[1-9]\\d{0,2}(\\' + duizendtal + '\\d{3})+$').test(heel)) return NaN;
      s = heel.split(duizendtal).join('') + '.' + delen[1];
    } else if (komma) {
      if (komma > 1) return NaN;
      s = s.replace(',', '.');
    } else if (punten) {
      if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.split('.').join('');
      else if (punten > 1) return NaN;
    }
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function cent(n) { return Math.round(n * 100); }
  function bedrag(c) {
    var abs = Math.abs(c) / 100;
    var tekst = c % 100 === 0 ? euroFormaat.heel.format(abs) : euroFormaat.cent.format(abs);
    return (c < 0 ? '\u2212' : '') + '\u20ac\u00a0' + tekst;
  }
  function procent(n) { return procentFormaat.format(n) + '%'; }

  function zetFout(sleutel, bericht) {
    var v = velden[sleutel];
    v.fout.textContent = bericht || '';
    if (bericht) v.el.setAttribute('aria-invalid', 'true');
    else v.el.removeAttribute('aria-invalid');
  }

  // Leest een veld. Geeft { leeg: true }, { fout: true } of { waarde: getal }.
  function lees(sleutel) {
    var v = velden[sleutel];
    var n = leesGetal(v.el.value);
    if (n === null) { zetFout(sleutel, ''); return { leeg: true }; }
    // Tijdens het typen geen foutmelding in het veld waar je mee bezig bent ("0" kan het begin van "0,50" zijn).
    if ((isNaN(n) || n < v.min || n > v.max) && document.activeElement === v.el) {
      zetFout(sleutel, '');
      return { bezig: true };
    }
    if (isNaN(n)) {
      zetFout(sleutel, 'Vul ' + v.naam + ' in als getal, bijvoorbeeld 125 of 12,50.');
      return { fout: true };
    }
    if (n < v.min || n > v.max) {
      var bericht;
      if (v.soort === 'procent') bericht = 'Vul een percentage tussen 0 en 100 in.';
      else if (sleutel === 'prijs') bericht = 'Vul een prijs in van minstens \u20ac\u00a00,01 en hooguit \u20ac\u00a0' + euroFormaat.heel.format(v.max) + '.';
      else bericht = 'Vul ' + v.naam + ' in tussen 0 en ' + getalFormaat.format(v.max) + '.';
      zetFout(sleutel, bericht);
      return { fout: true };
    }
    zetFout(sleutel, '');
    return { waarde: n };
  }

  function basis() {
    var gekozen = form.querySelector('input[name="mc-basis"]:checked');
    return gekozen ? gekozen.value : 'prijs';
  }

  function zet(id, tekst) { $(id).textContent = tekst; }

  function toonLeeg(ontbreekt) {
    resultaat.hidden = true;
    leeg.hidden = false;
    var vl = $('mc-voorlees'); if (vl) vl.textContent = '';
    if (ontbreekt.length) {
      var lijst = ontbreekt.join(', ').replace(/, ([^,]*)$/, ' en $1');
      leeg.textContent = '';
      var vet = document.createElement('strong');
      vet.textContent = 'Vul nog in: ';
      leeg.appendChild(vet);
      leeg.appendChild(document.createTextNode(lijst + '. Dan zie je hier wat je overhoudt.'));
    } else {
      leeg.textContent = 'Controleer de ingevulde gegevens. Dan zie je hier wat je overhoudt.';
    }
  }

  // Schermlezers krijgen de uitkomst pas als je even stopt met typen, niet bij elke toets.
  var voorleesTimer = null;
  function voorlees(tekst) {
    var el = $('mc-voorlees');
    if (!el) return;
    clearTimeout(voorleesTimer);
    voorleesTimer = setTimeout(function () { el.textContent = tekst; }, 900);
  }

  // Telt als gebruik: de eerste keer dat jij zelf iets invult of op de knop drukt en er een uitkomst staat.
  // Alleen dat feit gaat naar meting.js (en alleen na toestemming), nooit de ingevulde getallen.
  var zelfGebruikt = false;
  var gebruikGemeld = false;
  function meldGebruik() {
    if (gebruikGemeld || !zelfGebruikt) return;
    gebruikGemeld = true;
    if (window.klMeting && window.klMeting.conversie) window.klMeting.conversie('margecheck_gebruik');
  }

  function bereken() {
    var gelezen = {};
    var ontbreekt = [];
    var fout = false;
    volgorde.forEach(function (k) {
      var r = lees(k);
      if (r.fout) fout = true;
      else if (r.leeg || r.bezig) ontbreekt.push(velden[k].naam);
      else gelezen[k] = r.waarde;
    });
    if (fout || ontbreekt.length) { toonLeeg(fout ? [] : ontbreekt); return; }

    // Alles in hele centen, zodat er geen afrondingsverschillen ontstaan.
    var prijsC = cent(gelezen.prijs);
    var eenheidC = cent(gelezen.inkoop);
    var inkoopC = Math.round(Number((gelezen.eenheden * eenheidC).toFixed(6)));
    var grondslagC = basis() === 'prijs' ? prijsC : Math.max(prijsC - inkoopC, 0);
    var artsC = Math.round(grondslagC * gelezen.arts / 100);
    var overC = prijsC - inkoopC - artsC;
    var overPct = overC / prijsC * 100;

    leeg.hidden = true;
    resultaat.hidden = false;
    meldGebruik();

    // De zin
    var zin = $('mc-zin');
    zin.textContent = '';
    var sterk = function (t) { var s = document.createElement('strong'); s.textContent = t; return s; };
    if (overC >= 0) {
      zin.appendChild(document.createTextNode('Van deze behandeling van '));
      zin.appendChild(sterk(bedrag(prijsC)));
      zin.appendChild(document.createTextNode(' houd je '));
      zin.appendChild(sterk(bedrag(overC)));
      zin.appendChild(document.createTextNode(' over.'));
    } else {
      zin.appendChild(document.createTextNode('Op deze behandeling van '));
      zin.appendChild(sterk(bedrag(prijsC)));
      zin.appendChild(document.createTextNode(' leg je '));
      zin.appendChild(sterk(bedrag(-overC)));
      zin.appendChild(document.createTextNode(' toe.'));
    }
    zet('mc-pct', overC >= 0
      ? 'Dat is ' + procent(overPct) + ' van wat de klant betaalt.'
      : 'Inkoop en aandeel van de arts kosten samen ' + bedrag(inkoopC + artsC) + ': meer dan de klant betaalt.');

    // De balk: aandelen van de prijs. Is er verlies, dan tonen we de verhouding van de kosten.
    var totaal = Math.max(prijsC, inkoopC + artsC);
    var breedte = function (c) { return (Math.max(c, 0) / totaal * 100).toFixed(2) + '%'; };
    $('mc-balk-inkoop').style.width = breedte(inkoopC);
    $('mc-balk-arts').style.width = breedte(artsC);
    $('mc-balk-over').style.width = breedte(overC);

    // De regels
    var eenheden = getalFormaat.format(gelezen.eenheden);
    zet('mc-r-prijs', bedrag(prijsC));
    zet('mc-r-inkoop-naam', 'Inkoop van het product (' + eenheden + ' \u00d7 ' + bedrag(eenheidC) + ')');
    zet('mc-r-inkoop', '\u2212\u00a0' + bedrag(inkoopC));
    zet('mc-r-arts-naam', 'Aandeel van de arts (' + procent(gelezen.arts) + (basis() === 'prijs' ? ' van de prijs' : ' van wat na inkoop overblijft') + ')');
    zet('mc-r-arts', '\u2212\u00a0' + bedrag(artsC));
    zet('mc-r-over', bedrag(overC));

    voorlees(zin.textContent + ' ' + $('mc-pct').textContent);

    var waarschuwing = $('mc-waarschuwing');
    var tekst = '';
    if (overC < 0) tekst = 'Let op: de inkoop en het aandeel van de arts zijn samen hoger dan de prijs. Kijk of de prijs, de inkoop of het percentage anders moet.';
    else if (overC === 0) tekst = 'Let op: er blijft niets over. Je houdt er niets aan over.';
    waarschuwing.textContent = tekst;
    waarschuwing.hidden = !tekst;
  }

  function wis() {
    volgorde.forEach(function (k) { velden[k].el.value = ''; zetFout(k, ''); });
    var standaard = form.querySelector('input[name="mc-basis"][value="prijs"]');
    if (standaard) standaard.checked = true;
    bereken();
    velden.prijs.el.focus();
  }

  function voorbeeld() {
    velden.prijs.el.value = '300';
    velden.eenheden.el.value = '20';
    velden.inkoop.el.value = '5,50';
    velden.arts.el.value = '40';
    bereken();
  }

  form.addEventListener('input', function () { zelfGebruikt = true; bereken(); });
  form.addEventListener('change', function () { zelfGebruikt = true; bereken(); });
  form.addEventListener('focusout', function () { setTimeout(bereken, 0); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    zelfGebruikt = true;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    bereken();
    var uitkomst = $('mc-uitkomst');
    if (uitkomst && uitkomst.scrollIntoView) {
      var rustig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      uitkomst.scrollIntoView({ block: 'start', behavior: rustig ? 'auto' : 'smooth' });
    }
  });
  var wisKnop = $('mc-wis');
  var voorbeeldKnop = $('mc-voorbeeld');
  if (wisKnop) wisKnop.addEventListener('click', wis);
  if (voorbeeldKnop) voorbeeldKnop.addEventListener('click', voorbeeld);

  // Bij terugkeren naar de pagina (bijvoorbeeld met de terugknop) kan de browser velden hebben teruggezet.
  bereken();
})();
