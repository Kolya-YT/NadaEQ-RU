(() => {
  const rootId = 'root';
  const panelId = 'nada-startup-diagnostics';
  const maxMessages = 8;
  const messages = [];
  let panel;
  function ensurePanel() {
    if (panel && panel.isConnected) return panel;
    const root = document.getElementById(rootId);
    if (!root) return null;
    panel = document.getElementById(panelId);
    if (panel) return panel;
    panel = document.createElement('section');
    panel.id = panelId;
    panel.setAttribute('role', 'alert');
    panel.innerHTML = '<div class="nada-diagnostic-card"><div class="nada-diagnostic-title">NadaEQ не смог загрузить интерфейс</div><p class="nada-diagnostic-copy">Собираем сведения об ошибке запуска. Передайте этот экран разработчику.</p><pre class="nada-diagnostic-log"></pre></div>';
    root.appendChild(panel);
    return panel;
  }
  function report(kind, detail) {
    const message = String(detail || 'Unknown error').slice(0, 1200);
    messages.push(kind + ': ' + message);
    if (messages.length > maxMessages) messages.shift();
    const target = ensurePanel();
    if (!target) return;
    target.hidden = false;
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
  window.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById(rootId);
    if (root && !root.firstElementChild) {
      const fallback = document.createElement('div');
      fallback.className = 'nada-startup-fallback';
      fallback.innerHTML = '<div class="nada-diagnostic-card"><div class="nada-diagnostic-title">NadaEQ RU</div><p class="nada-diagnostic-copy">Загрузка интерфейса… Если этот экран не исчезает, приложение не смогло запустить JavaScript.</p><div class="nada-diagnostic-spinner"></div></div>';
      root.appendChild(fallback);
      window.setTimeout(() => {
        if (root && !root.querySelector('.app-shell') && messages.length === 0) {
          report('STARTUP TIMEOUT', 'React interface did not mount within 15 seconds. Check WebView2 and frontend asset loading.');
        }
      }, 15000);
    }
  }, { once: true });
})();