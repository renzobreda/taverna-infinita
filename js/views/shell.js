/* Taverna Infinita — shell operacional: navegação por alas, barra de contexto, busca e utilidades compartilhadas. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, $, clear, icon, state, campaign, isGM, toast, go } = TI.ui, db = TI.db;

  const NAV_GM = [
    ['Taverna', [['salao', 'Salão', 'hall'], ['mesa', 'Mesa do Mestre', 'table'], ['combate', 'Mesa de Combate', 'sword']]],
    ['Gente e feras', [['aventureiros', 'Aventureiros', 'person'], ['habitantes', 'Habitantes', 'people'], ['adversarios', 'Adversários', 'skull'], ['bestiario', 'Bestiário', 'paw']]],
    ['Mundo', [['atlas', 'Atlas', 'map'], ['cronicas', 'Crônicas', 'scroll'], ['diario', 'Diário de Sessões', 'quill'], ['contratos', 'Quadro de Contratos', 'seal'], ['faccoes', 'Guildas e Facções', 'banner']]],
    ['Ofícios e saber', [['forja', 'Arsenal e Forja', 'anvil'], ['grimorio', 'Grimório', 'flask'], ['biblioteca', 'Biblioteca', 'book'], ['ferramentas', 'Dados e Ferramentas', 'dice'], ['config', 'Arquivos e Configurações', 'gear'], ['online', 'Mesa Online', 'key']]]
  ];
  const NAV_PL = [
    ['Taverna', [['salao', 'Salão', 'hall'], ['aventureiros', 'Minha Ficha', 'person'], ['acoes', 'Ações', 'bolt'], ['forja', 'Inventário', 'chest'], ['grimorio', 'Grimório', 'flask']]],
    ['Registros', [['diario', 'Diário', 'quill'], ['contratos', 'Missões', 'seal'], ['cronicas', 'Crônicas Públicas', 'scroll'], ['atlas', 'Atlas Revelado', 'map'], ['faccoes', 'Relações', 'banner']]],
    ['Utilidades', [['online', 'Mesa Online', 'key'], ['ferramentas', 'Dados e Ferramentas', 'dice'], ['config', 'Arquivos e Configurações', 'gear']]]
  ];

  let mainEl = null;
  function render() {
    const app = $('#app'); const r = TI.ui.current();
    document.body.classList.toggle('compact', state.compact);
    document.body.classList.toggle('reduce-motion', state.reduceMotion);
    document.documentElement.style.setProperty('--scale', state.fontScale);
    if (r.name === 'entrada' || (!campaign() && !['config', 'entrada', 'novacampanha', 'publico', 'biblioteca', 'ferramentas', 'online'].includes(r.name))) {
      clear(app); app.appendChild(TI.views.entrada()); document.title = 'Taverna Infinita — GURPS 4ª edição'; return;
    }
    if (r.name === 'publico') { clear(app); app.appendChild(TI.views.publico()); return; }
    const def = TI.ui.routes[r.name] || TI.ui.routes.salao;
    const nav = isGM() ? NAV_GM : NAV_PL;
    const side = h('nav.side#side', { 'aria-label': 'Alas da taverna' },
      h('button.brand-s', { onclick: () => go('entrada'), title: 'Voltar à entrada' }, h('img', { src: 'assets/icons/emblema.svg', alt: '' }), h('span', h('b', 'TAVERNA'), h('i', 'INFINITA · GURPS 4e'))),
      nav.map(([sec, items]) => [h('div.nav-sec', sec), h('div.nav', items.map(([k, label, ic]) => h('a', { href: '#/' + k, 'aria-current': r.name === k ? 'page' : null, onclick: () => $('#side').classList.remove('open') }, icon(ic), label)))]));
    mainEl = h('main.content#content', { tabindex: '-1' });
    const shell = h('div.shell', side, h('div.main', topbar(), mainEl));
    clear(app); app.appendChild(shell);
    const ALAICON = Object.fromEntries(NAV_GM.concat(NAV_PL).flatMap(([, items]) => items.map(([k, , ic]) => [k, ic])));
    setTimeout(() => { const ph = mainEl.querySelector('.page-h'); if (ph && ALAICON[r.name] && !ph.querySelector('.ala-mark')) ph.appendChild(icon(ALAICON[r.name], 'ala-mark')); }, 0);
    try { const tip = TI.views.help && TI.views.help(r.name); if (tip) mainEl.appendChild(tip); const out = def.render(r.args); if (out) mainEl.appendChild(out); }
    catch (e) { console.error(e); mainEl.appendChild(h('div.panel', h('h2', 'Erro ao abrir esta ala'), h('p', String(e && e.message || e)), h('p.muted', 'Seus dados não foram alterados. Registre o erro no relatório de problemas.'))); }
    document.title = (def.title || 'Taverna') + ' — Taverna Infinita';
  }

  function topbar() {
    const c = campaign();
    const ss = h('span.savestate.' + db.saveState, { title: db.lastError || 'Salvo automaticamente no navegador (IndexedDB)' }, db.saveState === 'ok' ? 'Salvo' : db.saveState === 'salvando' ? 'Salvando…' : 'Erro ao salvar');
    const sess = c && c.activeSessionId ? db.get(c.activeSessionId) : null;
    const search = h('input', { type: 'search', placeholder: 'Buscar (Ctrl+K)…', 'aria-label': 'Busca global', style: { maxWidth: '220px' }, id: 'gsearch', onkeydown: (e) => { if (e.key === 'Enter') globalSearch(e.target.value); } });
    return h('header.topbar',
      h('button.btn.sm.menu-btn', { 'aria-label': 'Abrir navegação', onclick: () => $('#side').classList.toggle('open') }, icon('menu')),
      h('span.camp', c ? c.name : 'Sem campanha'), c && c.profile === 'fenda' ? TI.ui.badge('Perfil Fenda', 'warn') : c ? TI.ui.badge('GURPS 4e', 'pub') : null,
      sess ? TI.ui.badge('Sessão: ' + sess.title, 'ok') : null,
      h('span.sep'), ss, h('span.grow'),
      search,
      h('button.btn.sm', { title: 'Paleta de comandos (Ctrl+P ou /)', 'aria-label': 'Paleta de comandos', onclick: () => TI.views.palette() }, 'Comandos'), h('button.btn.sm', { title: 'Rolagem rápida 3d6 (R)', onclick: () => TI.ui.rollDialog({ label: 'Rolagem rápida', nh: 10 }) }, icon('dice'), 'Rolar'),
      c && isGM() ? h('button.btn.sm', { title: 'Desfazer última ação (Ctrl+Z)', onclick: doUndo }, icon('undo')) : null,
      c && isGM() ? h('button.btn.sm', { title: 'Refazer (Ctrl+Y)', onclick: doRedo }, icon('redo')) : null,
      c && isGM() ? h('button.btn.sm', { title: 'Abrir exibição pública (segundo monitor/TV)', onclick: openPublic }, icon('tv')) : null,
      h('div.modepill', { role: 'group', 'aria-label': 'Modo de interface (não é controle de acesso)' },
        h('button', { 'aria-pressed': isGM(), onclick: () => setMode('mestre') }, 'Mestre'),
        h('button', { 'aria-pressed': !isGM(), onclick: () => setMode('jogador') }, 'Jogador')));
  }
  function setMode(m) { const l = state.campaignId && TI.online && TI.online.link(state.campaignId); if (l && l.role === 'jogador' && m === 'mestre') { toast('Nesta mesa você é jogador.', 'warn'); return; } state.mode = m; TI.ui.savePrefs(); if (m === 'jogador') toast('Modo jogador é apenas visual: para entregar dados aos jogadores, use a Exportação Pública.', 'warn'); render(); }
  async function doUndo() { const c = campaign(); if (!c) return; const r = await db.undo(c.id); toast(r.msg, r.ok ? 'ok' : 'warn'); }
  async function doRedo() { const c = campaign(); if (!c) return; const r = await db.redo(c.id); toast(r.msg, r.ok ? 'ok' : 'warn'); }
  function openPublic() { const w = window.open('#/publico', 'taverna_publico', 'width=1280,height=760'); if (!w) toast('O navegador bloqueou a janela. Permita pop-ups para esta página.', 'warn'); setTimeout(TI.ui.broadcastPublic, 800); }

  function globalSearch(q) {
    q = (q || '').trim().toLowerCase(); if (!q) return; const c = campaign(); if (!c) return;
    const hits = db.all(undefined, c.id).filter(r => r.type !== 'audit' && r.type !== 'roll' && (isGM() || r.visibility !== 'mestre') && JSON.stringify([r.name, r.title, r.text, r.description, r.tags, r.question]).toLowerCase().includes(q)).slice(0, 60);
    const where = { actor: (r) => ({ aventureiro: 'aventureiros', habitante: 'habitantes', adversario: 'adversarios', criatura: 'bestiario' }[r.category] + '/' + r.id), canon: () => 'cronicas', quest: () => 'contratos', faction: () => 'faccoes', session: () => 'diario', map: (r) => 'atlas/' + r.id, encounter: () => 'combate', decision: () => 'biblioteca', note: () => 'mesa', source: () => 'cronicas' };
    TI.ui.modal('Busca: ' + q, hits.length ? h('ul.log', hits.map(r => h('li', h('a', { href: '#/' + ((where[r.type] || (() => 'salao'))(r)), onclick: TI.ui.closeModal }, r.name || r.title || r.question || r.id), ' ', TI.ui.badge(r.type), r.visibility === 'mestre' ? TI.ui.visBadge('mestre') : null))) : h('p.muted', 'Nada encontrado.'), [], { wide: true });
  }

  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase(); const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); const s = $('#gsearch'); if (s) s.focus(); }
    if (typing) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); doUndo(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); }
    if (e.key === 'Escape') TI.ui.closeModal();
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === 'r' || e.key === 'R') TI.ui.rollDialog({ label: 'Rolagem rápida', nh: 10 });
      if (e.key === 'm' || e.key === 'M') go('mesa');
      if (e.key === 'c' || e.key === 'C') go('combate');
      if (e.key === 'n' || e.key === 'N') { if (TI.ui.routes.combate && TI.views.nextTurn) TI.views.nextTurn(); }
    }
  });

  /* ---------- utilidades compartilhadas por várias alas ---------- */
  const CAT = { aventureiro: 'Aventureiro', habitante: 'Habitante', adversario: 'Adversário', criatura: 'Criatura' };
  function actors(cat) { const c = campaign(); if (!c) return []; return db.all('actor', c.id).filter(a => (!cat || a.category === cat) && (isGM() || a.visibility !== 'mestre')); }
  async function portraitImg(id, cls) { const img = h('img.' + (cls || 'portrait'), { alt: '' }); if (id) { if (/^data:image\//.test(id)) img.src = id; else { const u = await db.blobURL(id); if (u) img.src = u; } } return img; }
  const CREST = { aventureiro: ['#586548', '#c9d3a5'], habitante: ['#52646d', '#cfe0e8'], adversario: ['#743d3b', '#f1c5bd'], criatura: ['#5a4a2a', '#eac889'] };
  /** Brasão gerado localmente: escudo partido com iniciais (fallback quando não há retrato). */
  function crest(name, category) {
    const [bg, fg] = CREST[category] || ['#3a2a1e', '#eac889']; const ini = String(name || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${bg}'/><stop offset='1' stop-color='#120d0a'/></linearGradient></defs><rect width='64' height='64' fill='#1b1410'/><path d='M12 10h40v18c0 14-9 22-20 27C21 50 12 42 12 28z' fill='url(#g)' stroke='#b58a48' stroke-width='2.5'/><path d='M32 10v45' stroke='#b58a48' stroke-opacity='.35' stroke-width='1.5'/><text x='32' y='37' text-anchor='middle' font-family='Georgia,serif' font-size='17' font-weight='700' fill='${fg}'>${ini.replace(/[<&>'"]/g, '')}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function portraitEl(id, cls, name, category) { const img = h('img.' + (cls || 'portrait'), { alt: '', src: name ? crest(name, category) : 'assets/icons/emblema.svg' }); if (id) { if (/^data:image\//.test(id)) img.src = id; else db.blobURL(id).then(u => { if (u) img.src = u; }); } return img; }
  /** Registro de evento de mesa (log técnico / nota do mestre / texto público). */
  function logEvent(t, c, text, kind, extra) { return t.create('logentry', { campaignId: c.id, sessionId: c.activeSessionId || null, text, kind: kind || 'tecnico', at: db.now(), visibility: kind === 'publico' ? 'grupo' : 'mestre', ...(extra || {}) }); }

  root.TI.views = root.TI.views || {};
  Object.assign(root.TI.views, { crest, render, actors, CAT, portraitImg, portraitEl, logEvent, openPublic });
})(typeof self !== 'undefined' ? self : globalThis);
