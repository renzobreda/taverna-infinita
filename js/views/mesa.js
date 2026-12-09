/* Taverna Infinita — Mesa do Mestre (Modo Mesa): cockpit de sessão com grupo, centro alternável, contexto e registro. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, badge, modal, closeModal, clear } = TI.ui, db = TI.db, CH = TI.character, R = TI.rules;

  route('mesa', { title: 'Mesa do Mestre', render: () => {
    const c = campaign(); const gm = isGM();
    if (!gm) return TI.ui.emptyState('Área do mestre', 'No modo jogador, use Minha Ficha e Ações.', h('button.btn.primary', { onclick: () => go('aventureiros') }, 'Minha ficha'));
    const sess = c.activeSessionId ? db.get(c.activeSessionId) : null;
    const enc = c.activeEncounterId ? db.get(c.activeEncounterId) : null;
    const view = TI.views._mesaCenter || (enc ? 'combate' : 'cena');
    const filt = TI.views._mesaFilter || 'grupo';

    // Barra persistente
    const bar = h('div.mesa-bar',
      h('strong', c.name), sess ? badge(sess.title, 'ok') : badge('sem sessão ativa', 'warn'),
      h('span.clock', icon('hourglass'), ' ', c.worldDate || 'data do mundo —'), h('span.clock', `${(c.clock && c.clock.seconds) || 0} s`),
      enc ? h('span', 'Combate: ', h('b', enc.name), ` · volta ${enc.round}`) : null,
      h('span.grow'),
      sess && sess.status === 'em andamento' ? [h('button.btn.sm', { onclick: () => sessionAction(sess, 'pausada') }, 'Pausar sessão'), h('button.btn.sm', { onclick: () => TI.views.closeSession(sess) }, 'Finalizar sessão')]
        : h('button.btn.sm.primary', { onclick: () => TI.views.startSession() }, sess ? 'Retomar sessão' : 'Iniciar sessão'),
      h('button.btn.sm', { onclick: () => quickNote() }, icon('quill'), 'Nota'),
      h('button.btn.sm', { onclick: () => TI.views.shield() }, icon('shield'), 'Escudo'),
      h('button.btn.sm', { onclick: () => TI.ui.rollDialog({ label: 'Rolagem rápida', nh: 10 }) }, icon('dice'), 'Rolar'),
      h('button.btn.sm', { onclick: () => TI.views.openPublic() }, icon('tv'), 'Tela pública'),
      h('span.clock', { id: 'sesstimer', title: 'Cronômetro real da sessão' }, TI.views.timerText()), h('button.btn.sm', { onclick: TI.views.toggleTimer }, TI.views._timer && TI.views._timer.running ? 'Parar relógio' : 'Cronômetro'),
      h('button.btn.sm', { onclick: () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); } }, 'Tela cheia'));

    // Painel do grupo — densidade ajustável, seleção múltipla e participantes do combate (mesa_grupo.js)
    const left = TI.views.partyPanel(c, enc, filt);

    // Centro alternável
    const tabs = h('div.tabs', [['cena', 'Cena atual'], ['combate', 'Combate'], ['mapa', 'Mapa'], ['registro', 'Registro']].map(([k, l]) => h('button', { 'aria-selected': view === k, onclick: () => { TI.views._mesaCenter = k; TI.views.render(); } }, l)));
    let center;
    if (view === 'cena') center = sceneView(c, sess);
    else if (view === 'combate') center = enc ? TI.views.combatBoard(enc, { inMesa: true }) : TI.ui.emptyState('Sem encontro ativo', 'Adicione combatentes pelas alas ou crie um encontro.', h('button.btn.primary', { onclick: () => go('combate') }, 'Abrir Mesa de Combate'));
    else if (view === 'mapa') { const m = enc && enc.mapId ? db.get(enc.mapId) : (c.publicMapId ? db.get(c.publicMapId) : db.all('map', c.id)[0]); center = m ? h('div.stack', h('p.muted', 'Mapa: ', h('a', { href: '#/atlas/' + m.id }, m.name)), enc && enc.mapId ? TI.views.tacticalMap(enc) : TI.views.MapCanvas(m, {}).el) : TI.ui.emptyState('Sem mapas', 'Crie um no Atlas.'); }
    else center = logView(c);

    // Painel contextual
    const selA = TI.views._mesaSel ? db.get(TI.views._mesaSel) : null;
    const ctx = h('div.col-scroll.ctx', selA ? contextPanel(selA) : h('div.panel', h('h4', 'Contexto'), h('p.muted', 'Clique no nome de um card para ver capacidades, traços e notas aqui, sem sair da mesa.')),
      isGM() && TI.views.trilhaPanel ? TI.views.trilhaPanel() : null,
      h('div.panel', h('h4', 'Consulta rápida de regras'), ruleSearch()),
      h('div.panel', h('h4', 'Notas fixadas'), h('ul.log', db.all('note', c.id).filter(n => n.pinned).map(n => h('li.' + (n.visibility === 'mestre' ? 'gm' : 'pub'), n.text, ' ', h('button.btn-icon', { onclick: async () => { await db.tx('Desafixar', t => { const x = t.get(n.id); x.pinned = false; t.put(x); }, { campaignId: c.id }); } }, '×'))))));

    return h('div.stack', bar, h('div.mesa', left, h('div', tabs, center), ctx), h('p.src', 'Atalhos: R rolar · N próximo turno · M mesa · C combate · Ctrl+Z desfazer · Ctrl+K busca.'));
  } });

  function sceneView(c, sess) {
    if (!sess) return TI.ui.emptyState('Nenhuma sessão ativa', 'Inicie ou crie uma sessão para acompanhar cenas, pistas e notas.', h('button.btn.primary', { onclick: () => go('diario') }, 'Ir ao Diário'));
    const scenes = sess.scenes || []; const cur = scenes.find(s => s.status === 'em andamento') || scenes.find(s => s.status === 'planejada');
    return h('div.stack',
      cur ? h('div.parchment', h('h2', cur.title), cur.readAloud ? h('p', { style: { fontStyle: 'italic' } }, cur.readAloud) : null, cur.objectives ? h('p', h('b', 'Objetivos: '), cur.objectives) : null) : h('p.muted', 'Sem cena em andamento.'),
      cur && cur.gmNotes ? h('div.panel', h('h4', 'Notas privadas da cena'), h('p', cur.gmNotes)) : null,
      h('div.panel', h('h4', 'Quadro de cenas'), h('ul.log', scenes.map(s => h('li.row.between', h('span', s.title, ' ', badge(s.status, s.status === 'em andamento' ? 'ok' : '')), h('select', { style: { width: 'auto' }, onchange: async (e) => { await db.tx('Cena: ' + e.target.value, t => { const x = t.get(sess.id); x.scenes.find(y => y.id === s.id).status = e.target.value; t.put(x); }, { campaignId: c.id }); } }, ['planejada', 'em andamento', 'resolvida', 'adiada', 'descartada'].map(o => h('option', { selected: s.status === o }, o)))))), h('a', { href: '#/diario/' + sess.id }, 'Editar sessão')),
      h('div.panel', h('h4', 'Notas da sessão'), h('ul.log', (sess.notes || []).slice(-12).reverse().map(n => h('li.' + (n.visibility === 'mestre' ? 'gm' : 'pub'), h('time', new Date(n.at).toLocaleTimeString('pt-BR')), n.text)))));
  }
  function logView(c) {
    const kind = TI.views._logKind || 'todos';
    const logs = db.all('logentry', c.id).filter(l => kind === 'todos' || l.kind === kind).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 150);
    const rolls = db.all('roll', c.id).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 30);
    return h('div.grid2', h('div.panel', h('div.row.between', h('h4', 'Registro cronológico'), h('select', { style: { width: 'auto' }, onchange: (e) => { TI.views._logKind = e.target.value; TI.views.render(); } }, [['todos', 'Tudo'], ['tecnico', 'Log técnico'], ['mestre', 'Notas do mestre'], ['publico', 'Texto público']].map(([v, l]) => h('option', { value: v, selected: kind === v }, l)))),
      h('ul.log', logs.map(l => h('li.' + (l.kind === 'publico' ? 'pub' : l.kind === 'mestre' ? 'gm' : ''), h('time', TI.ui.fmtDate(l.at)), l.text)))),
      h('div.panel', h('h4', 'Rolagens'), h('ul.log', rolls.map(r => h('li.' + (r.visibility === 'mestre' ? 'gm' : 'pub'), h('time', new Date(r.at).toLocaleTimeString('pt-BR')), h('b', r.label || ''), ' ', TI.ui.rollText(r.roll), r.visibility === 'mestre' ? ' (secreta)' : '')))));
  }
  function contextPanel(a) {
    const d = CH.derived(a);
    return h('div.panel', h('div.row.between', h('h3', a.name), h('a', { href: '#/' + TI.views.routeFor(a) + '/' + a.id }, 'Ficha completa')),
      h('dl.kv', ...[['Esquiva', d.Dodge], ['Deslocamento', d.Move], ['Vontade', d.Will], ['Percepção', d.Per], ['Carga', d.enc.name], ['GdP/GeB', d.thrust + '/' + d.swing]].flatMap(([k, v]) => [h('dt', k), h('dd', String(v))])),
      h('h4', 'RD por local'), h('div.chips', Object.entries(d.dr).filter(([, v]) => v).map(([k, v]) => h('span.chip', `${(R.LOCATIONS.find(l => l.id === k) || {}).name}: ${v}`))),
      h('h4', 'Vantagens e desvantagens'), h('table.t', (a.traits || []).map(t => h('tr', h('td', t.name), h('td.n', t.points), h('td', t.selfControl ? h('button.btn.sm', { onclick: () => TI.ui.rollDialog({ label: 'Autocontrole: ' + t.name, nh: t.selfControl, actorId: a.id }) }, 'AC ' + t.selfControl) : t.active || ''), h('td', h('small', t.notes || ''))))),
      (a.racial && a.racial.traits.length) ? h('div', h('h4', 'Raciais'), h('div.chips', a.racial.traits.map(t => h('span.chip', t.name)))) : null,
      h('h4', 'Perícias'), h('div.chips', (a.skills || []).map(s => { const nh = CH.skillLevel(a, s, d); return h('button.chip', { onclick: () => TI.ui.rollDialog({ label: s.name, nh: nh ?? 10, actorId: a.id }) }, `${s.name} ${nh ?? '?'}`); })),
      a.notesPublic ? h('p', h('small', a.notesPublic)) : null, a.secrets ? h('p.alert.err', 'Segredo: ', a.secrets) : null, a.notesPrivate ? h('p.alert.pend', a.notesPrivate) : null);
  }
  function ruleSearch() {
    const out = h('ul.log'); const inp = h('input', { type: 'search', placeholder: 'ex.: choque, esquiva, carga, refino…' });
    const draw = () => { clear(out); const q = inp.value.toLowerCase().trim(); if (!q) return; R.RULES.filter(r => (r.name + r.id).toLowerCase().includes(q)).slice(0, 8).forEach(r => out.appendChild(h('li', r.name, ' ', h('span.src', `${r.src} p.${r.page}`), ' ', badge(r.status, r.status === 'verificada' ? 'ok' : r.status === 'manual' ? 'warn' : '')))); };
    inp.oninput = draw; return h('div.stack', inp, out);
  }
  async function quickNote() {
    const c = campaign(); const txt = h('textarea', { rows: 3 }); const vis = h('select', h('option', { value: 'mestre' }, 'Nota do mestre (privada)'), h('option', { value: 'grupo' }, 'Pública (grupo)'));
    const pin = h('input', { type: 'checkbox' });
    const ents = TI.views.actors().concat(db.all('quest', c.id), db.all('map', c.id));
    const link = h('select', h('option', { value: '' }, '— vincular —'), ents.map(e => h('option', { value: e.id }, e.name || e.title)));
    modal('Nota rápida', h('div.stack', txt, h('div.row', vis, link, h('label.check', pin, 'Fixar'))), [h('button.btn.primary', { onclick: async () => { if (!txt.value.trim()) return; closeModal();
      await db.tx('Nota rápida', t => { t.create('note', { campaignId: c.id, sessionId: c.activeSessionId || null, text: txt.value, visibility: vis.value, pinned: pin.checked, links: link.value ? [link.value] : [], at: db.now(), author: 'mestre' }); if (c.activeSessionId) { const s = t.get(c.activeSessionId); s.notes = (s.notes || []).concat({ id: db.uid('nt'), at: db.now(), text: txt.value, visibility: vis.value }); t.put(s); } TI.views.logEvent(t, c, txt.value, vis.value === 'mestre' ? 'mestre' : 'publico'); }, { campaignId: c.id }); } }, 'Salvar')]);
  }
  async function sessionAction(sess, status) { const c = campaign(); await db.tx('Sessão ' + status, t => { const s = t.get(sess.id); s.status = status; t.put(s); }, { campaignId: c.id }); }

  /** Escudo do mestre: tabelas verificadas consultáveis sem sair da cena. */
  function shield() {
    const sec = (title, ...kids) => h('div.panel', h('h4', title), ...kids);
    modal('Escudo do Mestre', h('div.cards',
      sec('Testes (3d ≤ NH)', h('p', 'Sucesso crítico: 3–4; 5 se NH ≥ 15; 6 se NH ≥ 16. Falha crítica: 18; 17 se NH ≤ 15; falhar por 10+.'), h('p.src', R.ref('roll.crit'))),
      sec('Disputas', h('p', 'Rápida: compare margens; empate ninguém vence. Regular: repita até um vencer e o outro falhar.'), h('p.src', R.ref('roll.quick'))),
      sec('Reação (3d + mod.)', h('table.t', R.REACTION.map((r, i) => h('tr', h('td', i === 0 ? '≤ 0' : `${R.REACTION[i - 1].max + 1}–${r.max === Infinity ? '+' : r.max}`), h('td', r.name)))), h('p.src', R.ref('roll.reaction'))),
      sec('Modificadores de ferimento', h('table.t', [['pa-', '×0,5'], ['cont, qmd, cor, fad, tox, pa', '×1'], ['corte, pa+', '×1,5'], ['perf, pa++', '×2']].map(([a, b]) => h('tr', h('td', a), h('td', b)))), h('p', 'Crânio: RD+2, ×4. Vitais: perf/pa ×3. Pescoço: corte ×2, cont ×1,5.'), h('p.src', R.ref('dmg.wound') + ' · ' + R.ref('dmg.location'))),
      sec('Localização (3d)', h('table.t', R.LOCATIONS.filter(l => l.roll.length).map(l => h('tr', h('td', l.roll.join('–')), h('td', l.name), h('td', String(l.pen))))), h('p.src', R.ref('dmg.location'))),
      sec('PV e PF baixos', h('p', '< 1/3 PV: Desl. e Esquiva à metade. ≤ 0: HT por turno para não desmaiar. −1×PV, −2×PV…: teste de morte; −5×PV: morte. Choque: −1/PV (máx. −4). Ferimento grave > PV/2: HT ou atordoado.'), h('p', '< 1/3 PF: Desl., Esquiva e ST à metade. ≤ 0 PF: gastar PF custa PV. −1×PF: inconsciente.'), h('p.src', R.ref('hp.low') + ' · ' + R.ref('fp.low'))),
      sec('Carga', h('table.t', R.ENC.map(e => h('tr', h('td', e.level + ' ' + e.name), h('td', '≤ ' + e.mult + '×BC'), h('td', 'Desl ×' + e.move), h('td', 'Esq ' + e.dodge)))), h('p.src', R.ref('enc.levels'))),
      sec('Manobras', h('ul', R.MANEUVERS.map(m => h('li', h('b', m.name), ': ', m.defense, '. ', m.note || ''))), h('p.src', R.ref('cmb.maneuvers'))),
      sec('Distância/velocidade', h('p', 'Tabela de Tamanho e Velocidade/Distância: consulta manual no MB p.550 (não automatizada).'), h('p.src', R.ref('cmb.range')))), [], { wide: true });
  }

  Object.assign(TI.views, { shield, quickNote });
})(typeof self !== 'undefined' ? self : globalThis);
