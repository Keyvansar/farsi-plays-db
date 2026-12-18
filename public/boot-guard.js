(function () {
  var BOOT_TIMEOUT_MS = 10000;

  function showBootFallback() {
    var el = document.getElementById('boot-fallback');
    if (el) {
      el.hidden = false;
      el.style.display = 'flex';
    }
  }

  window.addEventListener('error', function () {
    if (!window.__FPDB_MOUNTED__) {
      showBootFallback();
    }
  });

  window.addEventListener('unhandledrejection', function () {
    if (!window.__FPDB_MOUNTED__) {
      showBootFallback();
    }
  });

  window.addEventListener('DOMContentLoaded', function () {
    var reloadBtn = document.getElementById('boot-reload-btn');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', function () {
        window.location.reload();
      });
    }

    window.setTimeout(function () {
      if (window.__FPDB_MOUNTED__) return;
      var root = document.getElementById('root');
      if (!root || root.childElementCount === 0) {
        showBootFallback();
      }
    }, BOOT_TIMEOUT_MS);
  });
})();
