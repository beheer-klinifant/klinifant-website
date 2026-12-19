// Klinifant — kleine interacties. De site werkt ook zonder JavaScript.

(function () {
  var header = document.querySelector('.site-header');
  var knop = document.querySelector('.menu-knop');
  var menu = document.getElementById('hoofdmenu');

  // Mobiel menu
  if (header && knop && menu) {
    function zet(open) {
      header.classList.toggle('menu-open', open);
      knop.setAttribute('aria-expanded', String(open));
    }
    knop.addEventListener('click', function () {
      zet(!header.classList.contains('menu-open'));
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) zet(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('menu-open')) {
        zet(false);
        knop.focus();
      }
    });
  }

  // Schaduw onder de header zodra je scrolt
  if (header) {
    var opScroll = function () { header.classList.toggle('is-gescrold', window.scrollY > 8); };
    window.addEventListener('scroll', opScroll, { passive: true });
    opScroll();
  }

  // Jaartal in de footer
  document.querySelectorAll('[data-jaar]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();

// Demoformulier: versturen naar het Google Apps Script (mailt naar beheer@klinifant.nl).
// Het script antwoordt met JSON; alleen bij ok gaat de bezoeker naar de bedankpagina.
(function () {
  var form = document.querySelector('form.demo-formulier');
  if (!form || !window.fetch) return;
  var knop = form.querySelector('[type="submit"]');
  var knopTekst = knop ? knop.textContent : '';
  function herstel() { if (knop) { knop.disabled = false; knop.textContent = knopTekst; } }
  // Terug met de knop van de browser: de pagina komt uit de cache, zet de knop weer goed.
  window.addEventListener('pageshow', herstel);
  var meldingen = {
    ongeldig: 'Vul je naam in, en een e-mailadres of telefoonnummer.',
    limiet: 'Versturen lukt nu even niet. Stuur ons een bericht via WhatsApp, dan reageren we snel.',
    quotum: 'Versturen lukt nu even niet. Stuur ons een bericht via WhatsApp, dan reageren we snel.'
  };
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (knop) { knop.disabled = true; knop.textContent = 'Bezig met versturen...'; }
    var data = new URLSearchParams(new FormData(form));
    data.set('js', '1');
    fetch(form.action, { method: 'POST', body: data })
      .then(function (r) { return r.json(); })
      .then(function (antwoord) {
        if (antwoord && antwoord.ok) {
          window.location.href = form.getAttribute('data-bedankt') || '/demo/bedankt/';
          return;
        }
        herstel();
        alert(meldingen[antwoord && antwoord.reden] || 'Versturen lukte niet. Probeer het nog eens, of stuur ons een bericht via WhatsApp.');
      })
      .catch(function () {
        herstel();
        alert('Versturen lukte niet. Probeer het nog eens, of stuur ons een bericht via WhatsApp.');
      });
  });
})();
