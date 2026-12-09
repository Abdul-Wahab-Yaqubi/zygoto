// Hides the solid boot overlay once the game page has loaded.
// This must stay in an external file: Reddit's webview CSP blocks inline scripts.
(function () {
  var boot = document.getElementById('zygoto-boot');
  if (!boot) return;

  function hide() {
    if (!boot) return;
    var node = boot;
    boot = null;
    node.style.opacity = '0';
    setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 220);
  }

  window.addEventListener('load', hide);
  setTimeout(hide, 6000);
})();
