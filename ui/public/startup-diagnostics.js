(() => {
  const rootId = 'root';
  const panelId = 'nada-startup-diagnostics';
  const messages = [];
  let panel;
  function ensurePanel() {
    const root = document.getElementById(rootId);
    if (!root) return null;
    panel = document.getElementById(panelId);
    if (panel) return panel;
    panel = document.createElement('section');
    panel.id = panelId;
    panel.setAttribute('role', 'alert');
    panel.innerHTML = '<div class="nada-diagnostic-card"><div class="nada-diagnostic-title">Диагностика запуска NadaEQ RU</div><p class="nada-diagnostic-copy">Диагностика активна. Ожидаем запуск интерфейса…</p><pre class="nada-diagnostic-log"></pre></div>';
    root.appendChild(panel);
    return panel;
  }
  function report(kind, detail) {
    messages.push(kind + ': ' + String(detail || 'Unknown error').slice(0, 1600));
    if (messages.length > 10) messages.shift();
    const target = ensurePanel();
    if (!target) return;
    target.hidden = false;
    const copy = target.querySelector('.nada-diagnostic-copy');
    if (copy) copy.textContent = 'Интерфейс не запустился. Скопируйте или сфотографируйте сведения ниже.';
    const log = target.querySelector('.nada-diagnostic-log');
    if (log) log.textContent = messages.join('\n\n');
  }
  window.addEventListener('error', (event) => {
    const target = event.target;
    if (target && target !== window && target.tagName === 'SCRIPT') {
      report('SCRIPT LOAD ERROR', target.src || target.outerHTML || 'Unknown script');
    } else {
      report('JAVASCRIPT ERROR', event.message + (event.filename ? ' (' + event.filename + ':' + event.lineno + ':' + event.colno + ')' : ''));
    }
  }, true);
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    report('UNHANDLED PROMISE', reason && (reason.stack || reason.message) || reason);
  });
  // Start immediately: this also works if this file is loaded after DOMContentLoaded.
  window.setTimeout(() => {
    const root = document.getElementById(rootId);
    // Both the full studio and compact tray mixer mount React, but only the
    // studio uses .app-shell. Do not report a false startup failure for mixer.
    if (root && !root.querySelector('[data-nada-app-mounted]')) {
      report('STARTUP TIMEOUT', 'React application was not mounted within 15 seconds. The frontend module may not have executed.');
    }
  }, 15000);
})();