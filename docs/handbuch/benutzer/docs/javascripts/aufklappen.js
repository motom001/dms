// Führt ein Link auf einen Anker, der vor oder in einem aufklappbaren Kasten (??? …) steht,
// öffnet sich der Kasten von selbst – etwa beim „?“ in Ablago, das genau diesen Abschnitt zeigt.
(function () {
  function oeffne() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    var ziel = document.getElementById(id);
    if (!ziel) return;
    var kasten = ziel.closest('details');
    if (!kasten) {
      var p = ziel.parentElement;
      var start = p && p.tagName === 'P' && p.textContent.trim() === '' ? p : ziel;
      var n = start.nextElementSibling;
      if (n && n.tagName === 'DETAILS') kasten = n;
    }
    if (kasten && !kasten.open) {
      kasten.open = true;
      ziel.scrollIntoView();
    }
  }
  window.addEventListener('hashchange', oeffne);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', oeffne);
  else oeffne();
})();
