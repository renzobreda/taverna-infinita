/* Taverna Infinita — Diário de Sessões: agenda, cenas, notas ao vivo, pistas e encerramento com revisão explícita. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, pageHead, badge, form, modal, closeModal, clear } = TI.ui, db = TI.db;
  const uid = db.uid;

  route('diario', { title: 'Diário de Sessões', render: (args) => {
    const c = campaign(); const gm = isGM();
    if (args[0]) return editor(args[0]);
    const list = db.all('session', c.id).filter(s => gm || s.visibility !== 'mestre').sort((a, b) => (b.number || 0) - (a.number || 0));
    return h('div.stack', pageHead('Diário de Sessões', 'Preparar → jogar → registrar → revisar. Registros de sessão geram candidatos ao cânone, nunca fatos automáticos.', gm ? [h('button.btn.primary', { onclick: newSession }, icon('plus'), 'Nova sessão')] : []),
      list.length ? h('div.chron', list.map(s => h('article.ccard.sess.st-' + String(s.status || '').normalize('NFD').replace(/[^\w]+/g, '-'), h('div.sess-n', h('span.eyebrow', 'Sessão'), h('b.fr', String(s.number != null ? s.number : '·'))), h('div.sess-b', h('div.row.between', h('a.nm', { href: '#/diario/' + s.id }, s.title), badge(s.status, s.status === 'em andamento' ? 'ok' : s.status === 'concluída' ? 'pub' : '')),
        h('div.meta', `Data real: ${s.realDate || '—'} · Mundo: ${s.worldDate || '—'}`), h('small', `${(s.scenes || []).length} cenas · ${(s.notes || []).length} notas`),
        gm && s.status !== 'concluída' ? h('button.btn.sm', { onclick: () => startSession(s.id) }, s.status === 'em andamento' ? 'Ir para a mesa' : 'Iniciar') : null)))) : TI.ui.emptyState('Nenhuma sessão', 'Prepare a primeira sessão.'));
  } });

  async function newSession() {
    const c = campaign(); const n = db.all('session', c.id).length + 1;
    const s = await db.tx('Nova sessão', t => t.create('session', { campaignId: c.id, title: `Sessão ${n}`, number: n, status: 'planejada', realDate: new Date().toISOString().slice(0, 10), worldDate: c.worldDate || '', duration: '', attendance: [], objectives: '', prep: '', scenes: [], notes: [], clues: [], pending: [], visibility: 'grupo' }), { campaignId: c.id });
    go('diario/' + s.id);
  }
  async function startSession(id) {
    const c = campaign();
    if (!id) { const open = db.all('session', c.id).find(s => s.status === 'em andamento' || s.status === 'pausada' || s.status === 'planejada'); if (!open) { const n = db.all('session', c.id).length + 1; const ns = await db.tx('Nova sessão', t => t.create('session', { campaignId: c.id, title: `Sessão ${n}`, number: n, status: 'planejada', realDate: new Date().toISOString().slice(0, 10), worldDate: c.worldDate || '', attendance: [], scenes: [], notes: [], clues: [], visibility: 'grupo' }), { campaignId: c.id }); id = ns.id; } else id = open.id; }
    await db.tx('Iniciar sessão', t => { const s = t.get(id); s.status = 'em andamento'; s.startedAt = s.startedAt || db.now(); t.put(s); const x = t.get(c.id); x.activeSessionId = id; t.put(x); TI.views.logEvent(t, c, 'Sessão iniciada: ' + s.title, 'publico'); }, { campaignId: c.id });
    go('mesa');
  }

  function editor(id) {
    const c = campaign(); const s = db.get(id); const gm = isGM(); if (!s) return TI.ui.emptyState('Sessão não encontrada', '');
    const save = async (label) => { await db.tx(label || 'Editar sessão', t => t.put(s), { campaignId: c.id }); };
    const party = TI.views.actors('aventureiro');
    return h('div.stack', pageHead(s.title, `Status: ${s.status}`, [h('button.btn', { onclick: () => go('diario') }, '← Sessões'), TI.ui.isGM() ? TI.ui.delBtn(s, { label: 'Apagar sessão', warn: 'Os registros de rolagem continuam no histórico.', extra: (t) => { const cc = t.get(s.campaignId); if (cc && cc.activeSessionId === s.id) { cc.activeSessionId = null; t.put(cc); } }, after: () => go('diario') }) : null,
      gm && s.status !== 'concluída' ? h('button.btn', { onclick: () => startSession(s.id) }, s.status === 'em andamento' ? 'Ir para a mesa' : 'Iniciar sessão') : null,
      gm && s.status === 'em andamento' ? h('button.btn.primary', { onclick: () => closeSession(s) }, 'Encerrar sessão') : null]),
      h('div.panel', form([{ k: 'title', label: 'Título' }, { k: 'realDate', label: 'Data real', type: 'date' }, { k: 'worldDate', label: 'Data/horário ficcional' }, { k: 'duration', label: 'Duração' },
        { k: 'status', label: 'Status', type: 'select', options: ['planejada', 'em andamento', 'pausada', 'concluída'] }, { k: 'visibility', label: 'Visibilidade', type: 'select', options: [['grupo', 'Grupo'], ['mestre', 'Somente mestre']] },
        { k: 'objectives', label: 'Objetivos', type: 'textarea', wide: true }].concat(gm ? [{ k: 'prep', label: 'Preparação (privada)', type: 'textarea', wide: true }] : []).concat([{ k: 'publicSummary', label: 'Relato compartilhado', type: 'textarea', wide: true }]).concat(gm ? [{ k: 'gmSummary', label: 'Resumo do mestre (privado)', type: 'textarea', wide: true }] : []), s, () => save())),
      h('div.panel', h('h4', 'Presença'), h('div.chips', party.map(a => h('button.chip' + ((s.attendance || []).includes(a.id) ? '.on' : ''), { onclick: async () => { s.attendance = (s.attendance || []).includes(a.id) ? s.attendance.filter(x => x !== a.id) : (s.attendance || []).concat(a.id); await save('Presença'); } }, a.name)))),
      gm ? TI.views.listEditor('Cenas', s.scenes, [{ k: 'title', label: 'Cena' }, { k: 'status', label: 'Status', type: 'select', options: ['planejada', 'em andamento', 'resolvida', 'adiada', 'descartada'] }, { k: 'readAloud', label: 'Texto a ler' }, { k: 'objectives', label: 'Objetivos' }, { k: 'gmNotes', label: 'Notas privadas' }, { k: 'clues', label: 'Pistas' }],
        () => ({ id: uid('sc'), title: '', status: 'planejada' }), () => save('Cenas'), 'O mestre controla a ordem real; nenhuma trama se executa sozinha.') : null,
      gm ? TI.views.listEditor('Revelações e pistas (quem sabe o quê)', s.clues = s.clues || [], [{ k: 'text', label: 'Pista/revelação' }, { k: 'who', label: 'Quem descobriu' }, { k: 'when', label: 'Momento' }, { k: 'source', label: 'Fonte' }, { k: 'audience', label: 'Público autorizado', type: 'select', options: ['mestre', 'grupo', 'jogador específico'] }, { k: 'open', label: 'Questão em aberto', type: 'checkbox' }],
        () => ({ id: uid('cl'), text: '', audience: 'mestre' }), () => save('Pistas')) : null,
      h('div.panel', h('div.row.between', h('h4', 'Notas da sessão'), h('button.btn.sm', { onclick: () => TI.views.quickNote() }, '+ Nota')),
        h('ul.log', (s.notes || []).filter(n => gm || n.visibility !== 'mestre').map(n => h('li.' + (n.visibility === 'mestre' ? 'gm' : 'pub'), h('time', TI.ui.fmtDate(n.at)), n.text)))));
  }

  /** Resumo estruturado a partir dos registros da sessão — sem IA, sem inventar acontecimentos. */
  function structuredSummary(s) {
    const c = campaign(); const inS = (r) => r.sessionId === s.id || (s.startedAt && r.at >= s.startedAt && (!s.endedAt || r.at <= s.endedAt));
    const logs = db.all('logentry', c.id).filter(inS).sort((a, b) => a.at < b.at ? -1 : 1);
    const rolls = db.all('roll', c.id).filter(inS);
    const encs = db.all('encounter', c.id).filter(e => (e.endedAt && e.endedAt >= (s.startedAt || '')) || e.id === c.activeEncounterId);
    const crits = rolls.filter(r => r.roll && r.roll.critical);
    const hits = logs.filter(l => l.resolution && l.resolution.damage);
    const pres = (s.attendance || []).map(id => (db.get(id) || {}).name).filter(Boolean);
    const lines = [`# ${s.title}${s.worldDate ? ' — ' + s.worldDate : ''}`, `Presentes: ${pres.join(', ') || '—'}`,
      `Encontros: ${encs.map(e => `${e.name} (${e.round || 0} voltas${e.status === 'finalizado' ? ', finalizado' : ''})`).join('; ') || 'nenhum'}`,
      `Rolagens registradas: ${rolls.length} (críticos: ${crits.length})`, `Golpes aplicados: ${hits.length}`, '', 'Registro público da sessão:'];
    logs.filter(l => l.kind === 'publico').slice(0, 60).forEach(l => lines.push('- ' + l.text));
    const notes = (s.notes || []).filter(n => n.visibility !== 'mestre'); if (notes.length) { lines.push('', 'Notas públicas:'); notes.forEach(n => lines.push('- ' + n.text.replace(/\n/g, ' '))); }
    const clues = (s.clues || []).filter(x => x.text); if (clues.length) { lines.push('', 'Pistas registradas:'); clues.forEach(x => lines.push(`- ${x.text}${x.who ? ' (' + x.who + ')' : ''}`)); }
    lines.push('', '(Gerado automaticamente a partir dos registros; revise antes de publicar.)');
    return lines.join('\n');
  }

  /** Encerramento em 10 passos; nada é aplicado sem seleção explícita do mestre. */
  function closeSession(s) {
    const c = campaign(); const party = TI.views.actors('aventureiro').filter(a => !a.archived);
    const summary = h('textarea', { rows: 6 }, s.gmSummary || ''); const pub = h('textarea', { rows: 6 }, s.publicSummary || '');
    const rewards = party.map(a => ({ a, pts: h('input', { type: 'number', value: 0, style: { width: '70px' }, 'aria-label': 'Pontos para ' + a.name }), money: h('input', { type: 'number', value: 0, style: { width: '90px' }, 'aria-label': 'Dinheiro para ' + a.name }), present: h('input', { type: 'checkbox', checked: (s.attendance || []).includes(a.id) || !(s.attendance || []).length }) }));
    const candidates = (s.notes || []).map(n => ({ n, chk: h('input', { type: 'checkbox' }) }));
    const quests = db.all('quest', c.id).filter(q => !['concluída', 'falhou', 'cancelada'].includes(q.status)).map(q => ({ q, sel: h('select', { style: { width: 'auto' } }, ['aberta', 'aceita', 'em andamento', 'concluída', 'falhou', 'cancelada'].map(o => h('option', { selected: q.status === o }, o))) }));
    const clues = (s.clues || []).map(x => ({ x, chk: h('input', { type: 'checkbox', checked: !!x.found }) }));
    const conseq = h('textarea', { rows: 3, placeholder: 'Uma consequência por linha (ficam como pendentes para aplicar nas alas certas)' });
    const nextPend = h('textarea', { rows: 3, placeholder: 'Pendências para a próxima sessão (uma por linha)' });
    const ents = db.all(undefined, c.id).filter(r => ['actor', 'faction'].includes(r.type));
    const relFrom = h('select', h('option', { value: '' }, '—'), ents.map(e => h('option', { value: e.id }, e.name))), relTo = h('select', h('option', { value: '' }, '—'), ents.map(e => h('option', { value: e.id }, e.name)));
    const relKind = h('select', ['aliado', 'inimigo', 'rival', 'dívida', 'promessa', 'vínculo', 'patrono'].map(k => h('option', k)));
    const snap = h('input', { type: 'checkbox', checked: true }); const mkNext = h('input', { type: 'checkbox', checked: true });
    const step = (n, title, ...kids) => h('div.step', h('h4', title), ...kids);
    modal('Encerrar ' + s.title, h('div.steps',
      step(1, 'Revisar acontecimentos', h('div.row', h('button.btn.sm', { onclick: () => { pub.value = structuredSummary(s); } }, 'Gerar resumo estruturado dos registros')), h('label.field', h('span', 'Relato público (vai para jogadores se publicado)'), pub), h('label.field', h('span', 'Resumo do mestre (privado)'), summary)),
      step(2, 'Registrar consequências', conseq),
      step(3, 'Distribuir pontos e 4. recompensas', h('table.t', h('tr', h('th', 'Presente'), h('th', 'Personagem'), h('th', 'Pontos'), h('th', '$')), rewards.map(r => h('tr', h('td', r.present), h('td', r.a.name), h('td', r.pts), h('td', r.money))))),
      step(5, 'Atualizar missões', quests.length ? h('table.t', quests.map(x => h('tr', h('td', x.q.title), h('td', x.sel)))) : h('p.muted', 'Nenhuma missão aberta.')),
      step(6, 'Alterar relações', h('div.row', relFrom, relKind, relTo), h('small', 'Opcional: uma relação nova (fica visível só ao mestre).')),
      step(7, 'Informações descobertas', clues.length ? h('ul.log', clues.map(x => h('li', h('label.check', x.chk, x.x.text)))) : h('p.muted', 'Sem pistas registradas na sessão.')),
      step(8, 'Consolidar no cânone (entram PENDENTES)', candidates.length ? h('ul.log', candidates.map(x => h('li', h('label.check', x.chk, x.n.text.slice(0, 160))))) : h('p.muted', 'Nenhuma nota.')),
      step(9, 'Preparar a próxima sessão', nextPend, h('label.check', mkNext, 'Criar a próxima sessão planejada com estas pendências')),
      step(10, 'Arquivar', h('label.check', snap, 'Salvar snapshot das fichas e do estado da campanha'), h('p.src', 'Nada é aprovado automaticamente; lesões e condições persistentes permanecem nas fichas.'))), [
      h('button.btn.primary', { onclick: async () => { closeModal(); await db.tx('Encerrar sessão ' + s.title, (t) => {
        const x = t.get(s.id); x.status = 'concluída'; x.endedAt = db.now(); x.gmSummary = summary.value; x.publicSummary = pub.value; x.attendance = rewards.filter(r => r.present.checked).map(r => r.a.id);
        x.consequences = conseq.value.split('\n').map(v => v.trim()).filter(Boolean); x.nextPending = nextPend.value.split('\n').map(v => v.trim()).filter(Boolean);
        x.clues = (x.clues || []).map(cl => ({ ...cl, found: clues.find(y => y.x.id === cl.id) ? clues.find(y => y.x.id === cl.id).chk.checked : cl.found })); t.put(x);
        for (const cq of x.consequences) t.create('consequence', { campaignId: c.id, sessionId: s.id, text: cq, status: 'pendente', visibility: 'mestre', at: db.now() });
        for (const r of rewards) { const pts = Number(r.pts.value) || 0, m = Number(r.money.value) || 0; if (!pts && !m) continue; const a = t.get(r.a.id); if (pts) { a.pointsTotal += pts; a.history = (a.history || []).concat({ at: db.now(), text: `+${pts} pontos (${s.title})`, points: pts, sessionId: s.id }); } if (m) { a.money = (a.money || 0) + m; t.create('ledger', { campaignId: c.id, actorId: a.id, amount: m, kind: 'recompensa', note: s.title, at: db.now(), sessionId: s.id, visibility: 'grupo' }); } t.put(a); }
        for (const qx of quests) if (qx.sel.value !== qx.q.status) { const q = t.get(qx.q.id); q.history = (q.history || []).concat({ at: db.now(), text: `${q.status} → ${qx.sel.value} (${s.title})` }); q.status = qx.sel.value; t.put(q); }
        if (relFrom.value && relTo.value && relFrom.value !== relTo.value) t.create('relation', { campaignId: c.id, from: relFrom.value, to: relTo.value, kind: relKind.value, label: s.title, visibility: 'mestre', status: 'ativa', origin: 'encerramento de sessão' });
        for (const cd of candidates.filter(y => y.chk.checked)) t.create('canon', { campaignId: c.id, title: cd.n.text.slice(0, 80), text: cd.n.text, category: 'evento', truth: 'rascunho', approval: 'pendente', visibility: 'mestre', layer: 'mesa', sessionId: s.id, sourceRefs: [{ doc: 'Sessão: ' + s.title, page: '' }], revisions: [], entityRefs: [] });
        if (snap.checked) t.create('snapshot', { campaignId: c.id, sessionId: s.id, at: db.now(), kind: 'sessao', data: { actors: db.all('actor', c.id).map(a => ({ id: a.id, name: a.name, hpCur: a.hpCur, fpCur: a.fpCur, pointsTotal: a.pointsTotal, money: a.money, conditions: a.conditions })) }, visibility: 'mestre' });
        if (mkNext.checked) { const n = db.all('session', c.id).length + 1; t.create('session', { campaignId: c.id, title: `Sessão ${n}`, number: n, status: 'planejada', worldDate: c.worldDate || '', attendance: [], scenes: [], notes: [], clues: [], pending: x.nextPending, prep: x.nextPending.length ? 'Pendências da sessão anterior:\n- ' + x.nextPending.join('\n- ') : '', visibility: 'grupo' }); }
        const cc = t.get(c.id); if (cc.activeSessionId === s.id) cc.activeSessionId = null; t.put(cc);
        TI.views.logEvent(t, c, 'Sessão encerrada: ' + s.title, 'publico');
      }, { campaignId: c.id }); toast('Sessão encerrada. Candidatos ao cânone aguardam revisão em Crônicas.', 'ok'); } }, 'Encerrar e aplicar selecionados')], { wide: true });
  }

  Object.assign(TI.views, { startSession, closeSession, structuredSummary });
})(typeof self !== 'undefined' ? self : globalThis);
