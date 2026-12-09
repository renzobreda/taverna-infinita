/* Taverna Infinita — arranque: abre o banco local, conecta eventos e renderiza. */
(function (root) {
  'use strict';
  const TI = root.TI;
  let pending = null;
  function rerender() {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = null;
      if (document.getElementById('overlay')) return; // não destrói diálogos abertos; renderiza ao fechar
      const y = window.scrollY; const ae = document.activeElement; const key = ae && ae.getAttribute && (ae.getAttribute('aria-label') || ae.id);
      TI.views.render(); window.scrollTo(0, y);
      if (key) { const el = document.querySelector(`[aria-label="${CSS.escape(key)}"]`) || document.getElementById(key); if (el && el.focus) el.focus({ preventScroll: true }); }
    });
  }
  async function boot() {
    await TI.db.open();
    if (TI.ui.state.campaignId && !TI.db.get(TI.ui.state.campaignId)) { TI.ui.state.campaignId = null; TI.ui.savePrefs(); }
    TI.db.on((kind) => { if (kind === 'change' || kind === 'save') rerender(); if (kind === 'error') TI.ui.toast('Erro de gravação: ' + (TI.db.lastError || ''), 'err'); });
    window.addEventListener('hashchange', () => { const fx = document.getElementById('rollfx'); if (fx) fx.classList.remove('show'); TI.views._res = null; TI.views._selPart = null; window.scrollTo(0, 0); TI.views.render(); const m = document.getElementById('content'); if (m) m.focus({ preventScroll: true }); });
    // re-renderiza ao fechar diálogos (alterações feitas enquanto o diálogo estava aberto)
    new MutationObserver(() => { if (!document.getElementById('overlay') && TI._hadOverlay) { TI._hadOverlay = false; rerender(); } if (document.getElementById('overlay')) TI._hadOverlay = true; }).observe(document.body, { childList: true });
    if (TI.ui.state.ambient) document.addEventListener('pointerdown', () => TI.ui.toggleAmbient(true), { once: true });
    TI.views.render();
    root.TI_READY = true;
  }
  window.addEventListener('error', (e) => { try { TI.ui.toast('Erro inesperado: ' + e.message, 'err'); } catch (x) { /* nada */ } });
  boot();
})(typeof self !== 'undefined' ? self : globalThis);
