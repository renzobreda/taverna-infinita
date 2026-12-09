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
    document.body.classList.toggle('compact', state.compact); document.body.dataset.route = r.name;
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
    mainEl = h('main.content.view-fade#content', { tabindex: '-1' });
    const ALL = NAV_GM.concat(NAV_PL).flatMap(([, items]) => items), meta = Object.fromEntries(ALL.map(([k, l, ic]) => [k, [l, ic]]));
    const tabKeys = isGM() ? ['mesa', 'combate', 'aventureiros', 'grimorio'] : ['aventureiros', 'acoes', 'forja', 'grimorio'];
    const navItems = (isGM() ? NAV_GM : NAV_PL).flatMap(([, items]) => items), lab = Object.fromEntries(navItems.map(([k, l, ic]) => [k, [l, ic]]));
    const mtabs = h('nav.mtabs', { 'aria-label': 'Atalhos' }, tabKeys.filter(k => lab[k]).map(k => h('a', { href: '#/' + k, 'aria-current': r.name === k ? 'page' : null, onclick: () => $('#side').classList.remove('open') }, icon(lab[k][1]), h('span', lab[k][0].replace('Mesa do Mestre', 'Mesa').replace('Mesa de Combate', 'Combate').replace('Minha Ficha', 'Ficha')))), h('button', { 'aria-label': 'Mais seções', 'aria-expanded': String($('#side') ? $('#side').classList.contains('open') : false), onclick: (e) => { const o = $('#side').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(o)); } }, icon('menu'), h('span', 'Mais')));
    const skip = h('button.skip', { type: 'button', onclick: () => mainEl.focus() }, 'Pular para o conteúdo');
    const collapsed = (() => { try { return localStorage.getItem('ti_side') === '1'; } catch (e) { return false; } })();
    document.body.classList.toggle('side-collapsed', collapsed);
    side.appendChild(h('button.btn.sm.ghost.side-toggle', { type: 'button', 'aria-label': 'Recolher ou expandir o menu lateral', title: 'Recolher/expandir menu', onclick: () => { const on = document.body.classList.toggle('side-collapsed'); try { localStorage.setItem('ti_side', on ? '1' : '0'); } catch (e) {} } }, icon('menu')));
    const shell = h('div.shell', skip, side, h('div.main', topbar(), mainEl), mtabs);
    clear(app); app.appendChild(shell);
    const ALAICON = Object.fromEntries(NAV_GM.concat(NAV_PL).flatMap(([, items]) => items.map(([k, , ic]) => [k, ic])));
    setTimeout(() => { if (!mainEl.querySelector('h1')) mainEl.insertBefore(h('h1.sr', def.title || r.name), mainEl.firstChild); const ph = mainEl.querySelector('.page-h'); if (ph && ALAICON[r.name] && !ph.querySelector('.ala-mark')) ph.appendChild(icon(ALAICON[r.name], 'ala-mark')); }, 0);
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
  /** Retrato gerado localmente (busto estilizado, determinístico pelo nome) quando não há retrato enviado. */
  /* Retratos pintados (pacote preliminar, baixa resolução) usados só como padrão para os personagens da demonstração; o retrato enviado pelo usuário sempre vem antes. */
  const ART = { ilsa: 'ilsa', mira: 'mira', bertrand: 'bertrand', doran: 'duric', lobo: 'lobo', jan: 'taverneiro', ganrik: 'cultista_vermelho', salteador: 'cultista_azul' };
  function crest(name, category) {
    const k = String(name || '').replace(/\(.*?\)/g, '').trim().split(/\s+/)[0].toLowerCase().replace(/,$/, '');
    if (ART[k] && /\(DEMO\)|Lobo Cinzento/i.test(String(name))) return 'assets/art/portraits/' + ART[k] + '.webp';
    return crestDrawn(name, category);
  }
  function crestDrawn(name, category) {
    const nm = String(name || '?').replace(/\(.*?\)/g, '').trim(); let hs = 0; for (const ch of nm) hs = (hs * 31 + ch.charCodeAt(0)) >>> 0;
    const pick = (a) => a[hs % a.length], pick2 = (a) => a[(hs >>> 3) % a.length];
    const skin = pick([['#efc9a5', '#c48f6a'], ['#e2b48c', '#b9835d'], ['#c99772', '#946446'], ['#a8744f', '#7a4d32'], ['#f1d3b8', '#cfa07c']]);
    const cloth = category === 'adversario' ? ['#7a3a35', '#2a1210'] : category === 'habitante' ? pick2([['#7a5836', '#2a1a0e'], ['#4f6a72', '#1a262b'], ['#6b5a2e', '#241d0c']]) : pick2([['#3d5a3a', '#1b2a1a'], ['#5a3a78', '#241532'], ['#6b7686', '#2a313b'], ['#7a4a2c', '#2a170c']]);
    const bg = category === 'adversario' ? ['#4a2420', '#120807'] : category === 'criatura' ? ['#2a3a3a', '#0b1010'] : pick2([['#2c3b2a', '#0d130d'], ['#4a2e5c', '#130d18'], ['#3a4452', '#10141a'], ['#4a3420', '#140d08']]);
    const hair = pick2(['#4a2f1d', '#8a3b24', '#2a2118', '#e8e2d6', '#6b4a2a']);
    const kind = category === 'criatura' ? 'wolf' : category === 'habitante' ? pick(['elder', 'bun', 'cap']) : category === 'adversario' ? pick(['helm', 'hood']) : pick(['hood', 'bun', 'helm']);
    let o = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 120'><defs><radialGradient id='b' cx='.35' cy='.25' r='.95'><stop offset='0' stop-color='${bg[0]}'/><stop offset='1' stop-color='${bg[1]}'/></radialGradient><linearGradient id='s' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${skin[0]}'/><stop offset='1' stop-color='${skin[1]}'/></linearGradient><linearGradient id='c' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${cloth[0]}'/><stop offset='1' stop-color='${cloth[1]}'/></linearGradient><linearGradient id='r' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#ffcf80' stop-opacity='.9'/><stop offset='.35' stop-color='#ffcf80' stop-opacity='0'/></linearGradient><radialGradient id='v' cx='.5' cy='.4' r='.75'><stop offset='.55' stop-color='#000' stop-opacity='0'/><stop offset='1' stop-color='#000' stop-opacity='.6'/></radialGradient></defs><rect width='100' height='120' fill='url(#b)'/>`;
    if (kind === 'wolf') o += `<path d='M16 46L24 14l18 16 8-3 8 3 18-16 8 32c4 28-10 52-34 60-24-8-38-32-34-60z' fill='#6f7b7c'/><path d='M30 70c4-14 14-18 20-18s16 4 20 18c-2 18-10 30-20 34-10-4-18-16-20-34z' fill='#b5bcb8'/><ellipse cx='50' cy='90' rx='9' ry='6.5' fill='#1a1d1d'/><ellipse cx='36' cy='64' rx='5' ry='3' fill='#e0a24a' transform='rotate(18 36 64)'/><ellipse cx='64' cy='64' rx='5' ry='3' fill='#e0a24a' transform='rotate(-18 64 64)'/>`;
    else {
      o += `<path d='M4 120c2-24 18-34 46-34s44 10 46 34z' fill='url(#c)'/>`;
      if (kind === 'helm') o += `<path d='M6 120c0-16 6-26 18-30l8 8-6 22zM94 120c0-16-6-26-18-30l-8 8 6 22z' fill='#8a96a6'/>`;
      o += `<path d='M42 76h16v18c-3 4-13 4-16 0z' fill='url(#s)'/><path d='M42 84h16v6c-4 3-12 3-16 0z' fill='#000' opacity='.18'/>`;
      if (kind === 'bun') o += `<circle cx='50' cy='20' r='9' fill='${hair}'/>`;
      if (kind === 'elder') o += `<path d='M28 60c-2-30 12-42 22-42s24 12 22 42c-4-10-8-14-22-14S32 50 28 60z' fill='${hair}'/>`;
      o += `<ellipse cx='50' cy='56' rx='19' ry='23' fill='url(#s)'/>`;
      if (kind === 'hood') o += `<path d='M24 66C22 28 38 16 50 16s28 12 26 50c-4-12-8-22-26-22s-22 10-26 22z' fill='${cloth[0]}'/><path d='M28 62c4-12 10-18 22-18s18 6 22 18c-4-8-8-12-22-12S32 54 28 62z' fill='#000' opacity='.45'/>`;
      if (kind === 'bun') o += `<path d='M31 52c0-18 8-26 19-26s19 8 19 26c-5-7-9-12-19-12s-14 5-19 12z' fill='${hair}'/>`;
      if (kind === 'cap') o += `<path d='M30 50c0-16 8-26 20-26s20 10 20 26c-6-5-12-7-20-7s-14 2-20 7z' fill='${cloth[0]}'/><rect x='28' y='46' width='44' height='5' rx='2' fill='${cloth[1]}'/>`;
      if (kind === 'helm') o += `<path d='M29 58V44c0-15 9-24 21-24s21 9 21 24v14l-6-3H35z' fill='#8c98a8'/><path d='M50 40v22' stroke='#566070' stroke-width='3.5'/>`;
      if (kind === 'elder') o += `<path d='M36 70c2 14 8 20 14 20s12-6 14-20c-4 4-9 6-14 6s-10-2-14-6z' fill='${hair}'/>`;
      o += `<g fill='#1b120c'><ellipse cx='43' cy='58' rx='2.2' ry='2.6'/><ellipse cx='57' cy='58' rx='2.2' ry='2.6'/></g><path d='M41 52q3-2 6 0M53 52q3-2 6 0M45 70q5 2.5 10 0' stroke='#3a2418' stroke-width='1.2' fill='none' stroke-linecap='round'/>`;
    }
    o += `<rect width='100' height='120' fill='url(#r)' opacity='.5'/><rect width='100' height='120' fill='url(#v)'/></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(o);
  }
  function portraitEl(id, cls, name, category) { const img = h('img.' + (cls || 'portrait'), { alt: '', src: name ? crest(name, category) : 'assets/icons/emblema.svg' }); if (id) { if (/^data:image\//.test(id)) img.src = id; else db.blobURL(id).then(u => { if (u) img.src = u; }); } return img; }
  /** Registro de evento de mesa (log técnico / nota do mestre / texto público). */
  function logEvent(t, c, text, kind, extra) { return t.create('logentry', { campaignId: c.id, sessionId: c.activeSessionId || null, text, kind: kind || 'tecnico', at: db.now(), visibility: kind === 'publico' ? 'grupo' : 'mestre', ...(extra || {}) }); }

  root.TI.views = root.TI.views || {};
  Object.assign(root.TI.views, { crest, render, actors, CAT, portraitImg, portraitEl, logEvent, openPublic });
})(typeof self !== 'undefined' ? self : globalThis);
