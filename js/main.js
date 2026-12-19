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
