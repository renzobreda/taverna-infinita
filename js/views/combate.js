/* Taverna Infinita — Mesa de Combate: encontro, ordem por Velocidade Básica, manobras, assistente de ataque/defesa/dano, undo. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, pageHead, badge, modal, closeModal, clear } = TI.ui, db = TI.db, CH = TI.character, R = TI.rules, CB = TI.combat;
  const uid = db.uid;

  /** Cria participantes a partir de um ator. Aventureiros e habitantes persistentes ficam ligados à ficha (PV/PF na ficha). */
  function pushParticipants(e, a, qty) {
    const d = CH.derived(a);
    const persistent = a.category === 'aventureiro' || (a.category === 'habitante' && !a.isTemplate) || (!a.isTemplate && qty === 1 && a.category !== 'criatura');
    const existing = e.participants.filter(p => p.templateId === a.id).length;
    for (let i = 0; i < qty; i++) {
      const p = { id: uid('pt'), actorId: a.id, templateId: persistent ? null : a.id, persistent, name: a.name + (!persistent && (qty > 1 || existing) ? ' #' + (existing + i + 1) : ''), alias: '',
        side: a.category === 'aventureiro' ? 'aliado' : a.category === 'habitante' && a.disposition !== 'hostil' && a.disposition !== 'inimigo' ? 'neutro' : 'hostil', isPC: a.category === 'aventureiro',
        speed: d.Speed, dx: d.DX, tieBreak: Math.random(), hpMax: d.HP, fpMax: d.FP, hpCur: persistent ? d.hpCur : d.HP, fpCur: persistent ? d.fpCur : d.FP,
        conditions: [], status: 'ativo', maneuver: null, maneuverOpt: null, defensesUsed: 0, hidden: false, showHP: a.category === 'aventureiro', joinedRound: e.round || 0 };
      e.participants.push(p);
      if (e.status === 'ativo') insertByOrder(e, p);
    }
  }
  function insertByOrder(e, p) {
    const sorted = CB.turnOrder(e.participants.filter(x => e.order.includes(x.id) || x.id === p.id));
    const cur = e.order[e.turnIndex];
    e.order = sorted.map(x => x.id);
    e.turnIndex = Math.max(0, e.order.indexOf(cur));
  }
  /** Ator efetivo (ficha) e números vivos do participante. */
  function live(e, p) {
    const a = db.get(p.actorId) || CH.blankCharacter();
    if (p.persistent) { const d = CH.derived(a); return { a, d, hp: d.hpCur, fp: d.fpCur, hpMax: d.HP, fpMax: d.FP, conditions: a.conditions || [] }; }
    const tmp = { ...a, hpCur: p.hpCur, fpCur: p.fpCur }; const d = CH.derived(tmp); return { a: tmp, d, hp: p.hpCur, fp: p.fpCur, hpMax: p.hpMax, fpMax: p.fpMax, conditions: p.conditions || [] };
  }
  const active = (p) => !['morto', 'retirado', 'fugiu'].includes(p.status);

  async function mutate(label, fn) { const c = campaign(); await db.tx(label, (t) => { const e = t.get(c.activeEncounterId); const r = fn(e, t, c); t.put(e); return r; }, { campaignId: c.id, sessionId: c.activeSessionId }); TI.ui.broadcastPublic(); }

  async function start() {
    await mutate('Iniciar combate', (e, t, c) => {
      const ps = e.participants.filter(active).map(p => { const L = live(e, p); return { ...p, speed: L.d.Speed, dx: L.d.DX }; });
      e.order = CB.turnOrder(ps).map(p => p.id); e.turnIndex = 0; e.round = 1; e.status = 'ativo'; e.startedAt = db.now(); e.viewIndex = null;
      const ties = CB.unresolvedTies(ps);
      TI.views.logEvent(t, c, `Combate iniciado: ${e.name}. Ordem por Velocidade Básica, desempate DX (${R.ref('cmb.order')}).` + (ties.length ? ` Empates sorteados: ${ties.map(g => g.map(id => (e.participants.find(p => p.id === id) || {}).name).join(' = ')).join('; ')} — reordene se preferir.` : ''), 'tecnico');
    });
  }
  async function nextTurn(force) {
    const c = campaign(); const e = c && c.activeEncounterId ? db.get(c.activeEncounterId) : null; if (!e || e.status !== 'ativo') return;
    if (e.pending && !force) { if (!await TI.ui.confirmDlg('Ação não resolvida', 'Há uma ação pendente no assistente. Avançar mesmo assim? (fica registrado)', 'Avançar')) return; }
    await mutate('Próximo turno', (e2, t, c2) => {
      if (e2.pending) { TI.views.logEvent(t, c2, 'Turno avançado com ação pendente (override do mestre).', 'tecnico'); e2.pending = null; }
      const n = e2.order.length; if (!n) return;
      let idx = e2.turnIndex, guard = 0, wrapped = false;
      do { idx++; if (idx >= n) { idx = 0; wrapped = true; } guard++; } while (guard <= n && !active(e2.participants.find(p => p.id === e2.order[idx]) || {}));
      if (wrapped) { e2.round++; const cc = t.get(c2.id); cc.clock = cc.clock || { seconds: 0 }; cc.clock.seconds = (cc.clock.seconds || 0) + 1; t.put(cc); } // 1 segundo por volta, não por participante (MB p.363)
      e2.turnIndex = idx; e2.viewIndex = null;
      const p = e2.participants.find(x => x.id === e2.order[idx]);
      p.defensesUsed = 0; p.parriesUsed = 0; p.maneuverPrev = p.maneuver; p.maneuver = null; p.shock = 0;
      // expira efeitos com duração em turnos do ator
      const expire = (list, owner) => { const out = []; for (const cd of list || []) { if (cd.unit === 'turno' && cd.remaining != null) { cd.remaining -= 1; if (cd.remaining <= 0) { TI.views.logEvent(t, c2, `Efeito expirou: ${cd.name} (${owner})`, 'tecnico'); continue; } } out.push(cd); } return out; };
      if (p.persistent) { const a = t.get(p.actorId); if (a) { a.conditions = expire(a.conditions, a.name); t.put(a); } } else p.conditions = expire(p.conditions, p.name);
      const L = live(e2, p);
      if (L.hp <= 0 && active(p) && p.status !== 'inconsciente') e2.htQueue = (e2.htQueue || []).filter(q => !(q.pid === p.id && q.kind === 'consciencia')).concat({ id: uid('ht'), pid: p.id, kind: 'consciencia', mod: -Math.floor(-L.hp / L.hpMax) });
      if (L.hp <= 0 && active(p)) TI.views.logEvent(t, c2, `${p.alias || p.name} está com ${L.hp} PV: teste de HT no início do turno para não desmaiar (${R.ref('hp.low')}).`, 'tecnico', { alert: true });
      TI.views.logEvent(t, c2, `Volta ${e2.round} — turno de ${p.alias || p.name}`, 'publico');
    });
  }
  TI.views.nextTurn = () => nextTurn(false);

  /* ---------- Página ---------- */
  route('combate', { title: 'Mesa de Combate', render: () => {
    const c = campaign(); const gm = isGM();
    const e = c.activeEncounterId ? db.get(c.activeEncounterId) : null;
    const saved = db.all('encounter', c.id).filter(x => x.id !== c.activeEncounterId);
    const head = pageHead('Mesa de Combate', 'Turnos de 1 segundo por personagem; a volta inteira avança 1 s no relógio ficcional.', gm ? [
      h('button.btn', { onclick: () => encounterPicker(saved) }, 'Encontros salvos (' + saved.length + ')'),
      h('button.btn.primary', { onclick: newEncounter }, icon('plus'), 'Novo encontro')] : []);
    if (!e) return h('div.stack', head, TI.ui.emptyState('Nenhum encontro ativo', 'Crie um encontro vazio ou adicione personagens, adversários e criaturas a partir das suas alas.', gm ? h('button.btn.primary', { onclick: newEncounter }, 'Novo encontro') : null));
    return h('div.stack', head, combatBoard(e, { full: true }));
  } });

  /** Quadro de combate reutilizável (Mesa do Mestre usa a versão compacta). */
  function combatBoard(e, opts = {}) {
    const gm = isGM(); const c = campaign();
    const curId = e.order[e.turnIndex]; const viewId = e.viewIndex != null ? e.order[e.viewIndex] : curId;
    const cur = e.participants.find(p => p.id === curId);
    const sel = e.participants.find(p => p.id === (TI.views._selPart || viewId)) || cur || e.participants[0];
    const bar = h('div.mesa-bar',
      h('strong', e.name), badge(e.status, e.status === 'ativo' ? 'ok' : e.status === 'pausado' ? 'warn' : ''), h('span.clock', `Volta ${e.round || 0}`), h('span.clock', icon('hourglass'), ` ${(c.clock && c.clock.seconds) || 0} s`),
      cur ? h('span', 'Agora: ', h('b', cur.alias || cur.name), cur.maneuver ? ' · ' + (R.MANEUVERS.find(m => m.id === cur.maneuver) || {}).name : '') : null,
      h('span.grow'),
      gm && e.status === 'preparando' ? h('button.btn.primary', { onclick: start, disabled: !e.participants.length }, 'Iniciar') : null,
      gm && e.status === 'ativo' ? [h('button.btn', { onclick: () => mutate('Inspecionar anterior', (x) => { const i = x.viewIndex != null ? x.viewIndex : x.turnIndex; x.viewIndex = (i - 1 + x.order.length) % x.order.length; }), title: 'Anterior: só navega/inspeciona; não desfaz' }, '◀ Anterior'),
        opts.compact ? h('button.btn.primary', { onclick: () => nextTurn(false), title: 'Próximo turno (N)' }, 'Próximo ▶') : null, h('button.btn', { onclick: () => mutate('Pausar combate', x => { x.status = 'pausado'; }) }, 'Pausar')] : null,
      gm && e.status === 'pausado' ? h('button.btn.primary', { onclick: () => mutate('Retomar combate', x => { x.status = 'ativo'; }) }, 'Retomar') : null,
      gm ? h('button.btn', { onclick: addParticipantDialog }, icon('plus'), 'Participante/reforço') : null,
      gm && e.status !== 'finalizado' ? h('button.btn.danger', { onclick: () => finish(e) }, 'Finalizar') : null);

    const orderIds = e.status === 'preparando' ? CB.turnOrder(e.participants.map(p => { const L = live(e, p); return { ...p, speed: L.d.Speed, dx: L.d.DX }; })).map(p => p.id) : e.order;
    const list = h('ol.order', { 'aria-label': 'Ordem de ação' }, orderIds.map((id, i) => {
      const p = e.participants.find(x => x.id === id); if (!p) return null; const L = live(e, p);
      if (!gm && p.hidden) return null;
      return h('li.' + (p.side === 'aliado' ? 'ally' : p.side === 'hostil' ? 'foe' : 'neutral') + (id === curId && e.status === 'ativo' ? '.cur' : '') + (active(p) ? '' : '.out'),
        { onclick: () => { TI.views._selPart = id; TI.views.render(); }, tabindex: 0, onkeydown: (ev) => { if (ev.key === 'Enter') { TI.views._selPart = id; TI.views.render(); } } },
        h('span.pos', String(i + 1)), h('span', h('b', p.alias || p.name), h('small', ` · Vel ${L.d.Speed} · DX ${L.d.DX}`), p.waiting ? badge('aguardando', 'warn') : null, (L.conditions || []).length ? h('div', h('small', L.conditions.map(x => x.name + (x.remaining != null ? `(${x.remaining})` : '')).join(', '))) : null),
        h('span.hp' + (L.hp <= 0 ? '.neg' : L.hp < L.hpMax / 3 ? '.low' : ''), gm || p.showHP ? `${L.hp}/${L.hpMax}` : TI.io.woundLabel({ hpCur: L.hp, hpMax: L.hpMax }), p.maneuver ? h('small.man', (R.MANEUVERS.find(m => m.id === p.maneuver) || {}).name) : null),
        gm && e.status === 'ativo' ? h('span.reord', h('button.btn-icon', { 'aria-label': 'Subir ' + p.name, onclick: (ev) => { ev.stopPropagation(); reorder(id, -1); } }, '▴'), h('button.btn-icon', { 'aria-label': 'Descer ' + p.name, onclick: (ev) => { ev.stopPropagation(); reorder(id, 1); } }, '▾')) : h('span'));
    }));

    /* Faixa de turnos: retratos na ordem de ação; tocar em um retrato inspeciona o participante (mesma ação da lista). */
    const ribbon = h('div.tribbon', { role: 'group', 'aria-label': 'Ordem de turnos' },
      h('div.rnd', h('span.eyebrow', 'Volta'), h('b.fr', String(e.round || 0))),
      h('div.rlist', orderIds.map((id, i) => {
        const p = e.participants.find(x => x.id === id); if (!p || (!gm && p.hidden)) return null; const L = live(e, p), act = id === curId && e.status === 'ativo';
        const known = gm || p.showHP, pct = L.hpMax ? Math.max(0, Math.min(100, Math.round(100 * L.hp / L.hpMax))) : 0;
        return h('button.rib.' + (p.side === 'aliado' ? 'ally' : p.side === 'hostil' ? 'foe' : 'neutral') + (act ? '.act' : '') + (sel && sel.id === id ? '.sel' : '') + (active(p) ? '' : '.out'),
          { type: 'button', 'aria-label': `${p.alias || p.name}${act ? ' (turno atual)' : ''}, posição ${i + 1}`, onclick: () => { TI.views._selPart = id; TI.views.render(); } },
          TI.views.portraitEl(L.a.portrait, 'portrait', L.a.name, L.a.category), h('span.rn', (p.alias || p.name).replace(/\(.*?\)/g, '').trim().split(' ')[0]),
          known ? h('span.rh' + (L.hp <= 0 ? '.neg' : L.hp < L.hpMax / 3 ? '.low' : ''), h('i', { style: { width: pct + '%' } })) : null);
      })),
      gm && e.status === 'ativo' ? h('button.btn.primary.rnext', { onclick: () => nextTurn(false), title: 'Próximo turno (N)' }, 'Próximo turno ', icon('hourglass')) : null);
    const selPanel = sel ? (() => { const L = live(e, sel); return h('div.stack',
      TI.views.actorCard(L.a, { encounterId: e.id, participant: sel, compact: true, onOpen: () => go(TI.views.routeFor(L.a) + '/' + L.a.id),
        extra: gm ? h('button.btn.sm', { onclick: () => partMenu(e, sel) }, 'Mais…') : null }),
      gm ? maneuverPanel(e, sel) : null); })() : null;

    const center = h('div.stack', gm ? htPanel(e) : null, gm && e.status === 'ativo' ? resolver(e, sel || cur) : null, opts.full ? TI.views.tacticalMap(e) : null);
    const logs = db.all('logentry', c.id).filter(l => gm || l.visibility !== 'mestre').sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 40);
    const logPanel = h('div.panel', h('h4', 'Registro'), h('ul.log', logs.map(l => h('li.' + (l.kind === 'publico' ? 'pub' : l.kind === 'mestre' ? 'gm' : ''), h('time', new Date(l.at).toLocaleTimeString('pt-BR')), l.text))));
    if (opts.compact) return h('div.stack', bar, h('div.panel', list), selPanel);
    if (opts.inMesa) return h('div.stack', bar, e.order.length ? ribbon : null, gm ? htPanel(e) : null, h('div.mesa-combat', h('div.stack', h('div.panel', h('h4', 'Ordem de ação'), list), gm ? (sel ? maneuverPanel(e, sel) : null) : null), h('div.stack', gm && e.status === 'ativo' ? resolver(e, sel || cur) : null)));
    return h('div.stack', bar, orderIds.length ? ribbon : null, h('div.mesa.mesa-hero', h('div.col-scroll.hero', selPanel), h('div', center), h('div.col-scroll.ctx', h('div.panel', h('h4', 'Ordem de ação'), list, e.status === 'preparando' ? h('p.src', 'Ordem prevista: Velocidade Básica, desempate DX, depois sorteio. ' + R.ref('cmb.order')) : null), logPanel)));
  }

  /** Testes de HT pendentes: o mestre rola (ou insere dados físicos) e confirma o efeito; nada é aplicado sem clique. */
  const HTK = { atordoamento: 'Ferimento grave: HT para não ficar atordoado e cair', consciencia: 'PV ≤ 0: HT para continuar consciente', morte: 'Limiar de -PV: HT para não morrer' };
  function htPanel(e) {
    const q = (e.htQueue || []).filter(x => e.participants.some(p => p.id === x.pid)); if (!q.length) return null;
    return h('div.panel.htq', h('h4', `Testes de HT pendentes (${q.length})`), h('p.src', R.ref('cmb.httests')), q.map(item => {
      const p = e.participants.find(x => x.id === item.pid); const L = live(e, p); const nh = L.d.HT + (item.mod || 0);
      const phys = h('input', { placeholder: 'dados', style: { width: '80px' }, 'aria-label': 'Dados físicos do teste de HT' });
      return h('div.row.between', h('span', h('b', p.alias || p.name), ` — ${HTK[item.kind]}${item.mult ? ` (−${item.mult}×PV)` : ''}: HT ${L.d.HT}${item.mod ? ' ' + item.mod : ''} = ${nh}`),
        h('span.row', phys, h('button.btn.sm.primary', { onclick: () => { const ns = phys.value.trim() ? phys.value.trim().split(/[\s,+]+/).map(Number) : undefined; resolveHT(e, item, nh, ns && ns.length === 1 ? ns[0] : ns); } }, 'Rolar HT'), h('button.btn.sm.ghost', { onclick: () => mutate('Dispensar teste de HT', (x) => { x.htQueue = x.htQueue.filter(y => y.id !== item.id); }) }, 'Dispensar')));
    }));
  }
  async function resolveHT(e, item, nh, dice) {
    const r = TI.dice.successRoll(nh, dice); const p = e.participants.find(x => x.id === item.pid); const nm = p.alias || p.name;
    await TI.ui.logRoll(r, { label: `${nm}: HT (${item.kind})` }); TI.ui.showRoll(r, 'HT — ' + nm);
    let effect = null;
    if (!r.success) {
      if (item.kind === 'atordoamento') effect = { conds: ['Atordoado', 'Caído'], status: -r.margin >= 5 ? 'inconsciente' : null, text: -r.margin >= 5 ? 'Falhou por 5+: desmaia (MB p.420)' : 'Atordoado e caído (MB p.420)' };
      if (item.kind === 'consciencia') effect = { status: 'inconsciente', text: 'Desmaia (MB p.419)' };
      if (item.kind === 'morte') effect = -r.margin <= 2 ? { conds: ['Ferimento mortal'], text: 'Falhou por 1–2: morrendo, ainda não morto (MB p.419/423)' } : { status: 'morto', text: 'Falha no teste de morte (MB p.419)', confirm: true };
    }
    if (effect && effect.confirm && !await TI.ui.confirmDlg('Confirmar morte', `${nm} falhou no teste de morte (${TI.ui.rollText(r)}). Marcar como morto? O mestre pode decidir outra coisa.`, 'Marcar como morto', true)) effect = { text: 'Mestre não aplicou a morte (decisão registrada)' };
    await mutate(`HT ${item.kind}: ${nm}`, (x, t, c) => {
      x.htQueue = (x.htQueue || []).filter(y => y.id !== item.id);
      const q = x.participants.find(y => y.id === p.id);
      if (effect) {
        const add = (effect.conds || []).map(n => ({ id: uid('cond'), name: n, unit: 'manual', at: db.now() }));
        if (q.persistent && q.actorId) { const a = t.get(q.actorId); a.conditions = (a.conditions || []).concat(add); if (effect.status) a.status = effect.status; t.put(a); } else q.conditions = (q.conditions || []).concat(add);
        if (effect.status) q.status = effect.status;
      }
      TI.views.logEvent(t, c, `${nm}: teste de HT (${item.kind}) ${TI.ui.rollText(r)}${effect ? ' → ' + effect.text : ' → resistiu'}.`, 'publico');
    });
  }
  async function reorder(id, dir) { await mutate('Reordenar manualmente', (e, t, c) => { const i = e.order.indexOf(id), j = i + dir; if (j < 0 || j >= e.order.length) return; const cur = e.order[e.turnIndex]; [e.order[i], e.order[j]] = [e.order[j], e.order[i]]; e.turnIndex = e.order.indexOf(cur); TI.views.logEvent(t, c, 'Ordem ajustada manualmente pelo mestre.', 'tecnico'); }); }

  function maneuverPanel(e, p) {
    const sel = h('select', { 'aria-label': 'Manobra' }, h('option', { value: '' }, '— escolher manobra —'), R.MANEUVERS.map(m => h('option', { value: m.id, selected: p.maneuver === m.id }, m.name)));
    const opt = h('select', { 'aria-label': 'Opção', style: { display: p.maneuver === 'ataque_total' ? '' : 'none' } }, ['determinado', 'forte', 'duplo', 'longo'].map(o => h('option', { selected: p.maneuverOpt === o }, o)));
    sel.onchange = () => { opt.style.display = sel.value === 'ataque_total' ? '' : 'none'; mutate('Manobra: ' + sel.value, (x, t, c) => { const q = x.participants.find(y => y.id === p.id); q.maneuver = sel.value || null; q.maneuverOpt = sel.value === 'ataque_total' ? opt.value : null; q.waiting = sel.value === 'aguardar'; TI.views.logEvent(t, c, `${q.alias || q.name} escolhe ${(R.MANEUVERS.find(m => m.id === q.maneuver) || {}).name || '—'}`, 'publico'); }); };
    opt.onchange = () => mutate('Opção de Ataque Total', (x) => { x.participants.find(y => y.id === p.id).maneuverOpt = opt.value; });
    const m = R.MANEUVERS.find(x => x.id === p.maneuver);
    const pos = h('select', { 'aria-label': 'Postura', onchange: (ev) => mutate('Postura: ' + ev.target.value, (x, t, c) => { const q = x.participants.find(y => y.id === p.id); q.posture = ev.target.value; TI.views.logEvent(t, c, `${q.alias || q.name} fica ${(R.POSTURES.find(z => z.id === q.posture) || {}).name.toLowerCase()}.`, 'publico'); }) }, R.POSTURES.map(z => h('option', { value: z.id, selected: (p.posture || 'empe') === z.id }, z.name)));
    return h('div.panel', h('h4', 'Manobra e postura'), h('div.row', sel, opt, pos), m ? h('p', h('small', `Defesa: ${m.defense} · Movimento: ${m.move}. ${m.note || ''}`)) : null,
      p.waiting ? h('button.btn.sm', { onclick: () => mutate('Interrupção (Aguardar)', (x, t, c) => { const q = x.participants.find(y => y.id === p.id); q.waiting = false; TI.views.logEvent(t, c, `${q.alias || q.name} dispara a ação aguardada fora da ordem (Aguardar, MB p.366).`, 'publico'); }) }, 'Disparar ação aguardada') : null,
      h('p.src', R.ref('cmb.maneuvers')));
  }

  function partMenu(e, p) {
    const side = h('select', ['aliado', 'neutro', 'hostil'].map(s => h('option', { selected: p.side === s }, s)));
    const alias = h('input', { value: p.alias || '', placeholder: 'Apelido exibido' });
    modal('Participante: ' + p.name, h('div.form-grid', h('label.field', h('span', 'Lado'), side), h('label.field', h('span', 'Apelido'), alias),
      h('label.check', h('input', { type: 'checkbox', checked: p.hidden, id: 'pm-h' }), 'Oculto dos jogadores'), h('label.check', h('input', { type: 'checkbox', checked: p.showHP, id: 'pm-s' }), 'Mostrar PV exatos ao público')), [
      h('button.btn.danger', { onclick: async () => { closeModal(); await mutate('Retirar ' + p.name, (x, t, c) => { const q = x.participants.find(y => y.id === p.id); q.status = 'retirado'; TI.views.logEvent(t, c, `${q.name} retirado do combate (histórico preservado).`, 'tecnico'); }); } }, 'Retirar do combate'),
      p.templateId ? h('button.btn', { onclick: async () => { closeModal(); const a = db.get(p.templateId); if (a) await TI.views.addToEncounter(a, 1); } }, 'Duplicar (nova instância)') : null,
      h('button.btn', { onclick: async () => { closeModal(); await mutate('Pular turno', (x, t, c) => { const why = 'pulado pelo mestre'; TI.views.logEvent(t, c, `${p.name}: turno ${why}.`, 'tecnico'); }); nextTurn(true); } }, 'Pular turno (com registro)'),
      h('button.btn.primary', { onclick: async () => { const hid = document.getElementById('pm-h').checked, sh = document.getElementById('pm-s').checked; closeModal(); await mutate('Editar participante', (x) => { const q = x.participants.find(y => y.id === p.id); q.side = side.value; q.alias = alias.value; q.hidden = hid; q.showHP = sh; }); } }, 'Salvar')]);
  }

  /* ---------- Assistente determinístico de resolução ---------- */
  function resolver(e, actorP) {
    const gm = isGM(); if (!actorP) return null;
    const A = live(e, actorP);
    const st = TI.views._res && TI.views._res.encId === e.id && TI.views._res.actorId === actorP.id ? TI.views._res : (TI.views._res = { encId: e.id, actorId: actorP.id, step: 1, mods: [], targetId: null, weaponId: null, loc: 'tronco' });
    const box = h('div.panel', h('div.row.between', h('h3', 'Resolver ação — ' + (actorP.alias || actorP.name)), h('div.row', h('button.btn.sm', { onclick: () => { TI.views._res = null; TI.views.render(); } }, 'Recomeçar'),
      h('button.btn.sm', { onclick: () => directDamage(e) }, 'Dano direto'), h('button.btn.sm', { onclick: () => TI.ui.rollDialog({ label: 'Teste secreto do mestre', nh: 10, secret: true }) }, 'Teste secreto'),
      h('button.btn.sm', { onclick: () => noteAction(e, actorP) }, 'Ação não mecânica'))));
    const steps = h('div.steps'); box.appendChild(steps);
    const weapons = (A.a.weapons || []); const skills = (A.a.skills || []);
    const targets = e.participants.filter(p => p.id !== actorP.id && active(p));
    // 1. alvo e arma
    if (st.targetId === null && !st.touched) { const foe = targets.find(p => (actorP.side === 'aliado' ? p.side === 'hostil' : p.side === 'aliado')); if (foe) st.targetId = foe.id; }
    if (!st.weaponId && !st.touched) { const w0 = weapons.find(w => w.favorite) || weapons[0]; if (w0) st.weaponId = 'w:' + w0.id; }
    const tSel = h('select', { 'aria-label': 'Alvo' }, h('option', { value: '' }, '— sem alvo cadastrado —'), targets.map(p => h('option', { value: p.id, selected: st.targetId === p.id }, p.alias || p.name)));
    const wSel = h('select', { 'aria-label': 'Arma ou perícia' }, h('option', { value: '' }, '— escolha —'), weapons.map(w => h('option', { value: 'w:' + w.id, selected: st.weaponId === 'w:' + w.id }, `${w.name} (${CH.weaponDamage(A.a, w, A.d)} ${w.type || ''})`)), skills.map(s => h('option', { value: 's:' + s.id, selected: st.weaponId === 's:' + s.id }, `Perícia: ${s.name}`)), h('option', { value: 'manual', selected: st.weaponId === 'manual' }, 'NH manual'));
    tSel.onchange = () => { st.touched = true; st.targetId = tSel.value || null; TI.views.render(); }; wSel.onchange = () => { st.touched = true; st.weaponId = wSel.value || null; st.step = 1; TI.views.render(); };
    steps.appendChild(h('div.step', h('h4', 'Ator, alvo e ação'), h('div.form-grid', h('label.field', h('span', 'Alvo'), tSel), h('label.field', h('span', 'Arma / perícia / mágica'), wSel))));
    if (!st.weaponId) return box;
    const weapon = st.weaponId.startsWith('w:') ? weapons.find(w => 'w:' + w.id === st.weaponId) : null;
    const skill = weapon ? skills.find(s => s.name === weapon.skill) : st.weaponId.startsWith('s:') ? skills.find(s => 's:' + s.id === st.weaponId) : null;
    const baseNH = skill ? CH.skillLevel(A.a, skill, A.d) : (st.manualNH ?? 10);
    // 2. modificadores
    const man = CB.maneuverSkillMod(actorP.maneuver, actorP.maneuverOpt);
    const auto = [];
    if (man.mod) auto.push({ label: man.note, value: man.mod, src: R.ref('cmb.allout') });
    if (actorP.shock) auto.push({ label: 'Choque', value: actorP.shock, src: R.ref('hp.shock') });
    const posA = R.POSTURES.find(x => x.id === (actorP.posture || 'empe')); if (posA.atk) auto.push({ label: 'Postura do atacante: ' + posA.name, value: posA.atk, src: R.ref('cmb.posture') });
    const tP = st.targetId ? e.participants.find(p => p.id === st.targetId) : null; const posT = tP ? R.POSTURES.find(x => x.id === (tP.posture || 'empe')) : null;
    if (posT && posT.target) auto.push({ label: 'Alvo ' + posT.name.toLowerCase(), value: posT.target, src: R.ref('cmb.posture') });
    const locObj = R.LOCATIONS.find(l => l.id === st.loc) || R.LOCATIONS[0];
    if (c().optionalRules && c().optionalRules.hitLocation && locObj.pen) auto.push({ label: 'Golpe dirigido: ' + locObj.name, value: locObj.pen, src: R.ref('dmg.location') });
    const all = auto.concat(st.mods);
    let eff = baseNH + all.reduce((s, m) => s + m.value, 0); if (man.cap && eff > man.cap) eff = man.cap;
    const locSel = h('select', { 'aria-label': 'Local do golpe' }, R.LOCATIONS.map(l => h('option', { value: l.id, selected: st.loc === l.id }, `${l.name} (${l.pen})`)), h('option', { value: '__rolar', selected: st.loc === '__rolar' }, 'Rolar local (3d)'));
    locSel.onchange = () => { st.loc = locSel.value; TI.views.render(); };
    const addMod = h('input', { type: 'number', placeholder: '±', style: { width: '70px' } }); const addLbl = h('input', { placeholder: 'Distância, tamanho, iluminação, cobertura, postura…' });
    steps.appendChild(h('div.step', h('h4', 'NH e modificadores'),
      skill || weapon ? null : h('label.field', h('span', 'NH manual'), h('input', { type: 'number', value: baseNH, onchange: (ev) => { st.manualNH = Number(ev.target.value); TI.views.render(); } })),
      h('div.form-grid', h('label.field', h('span', 'Local'), locSel), h('div.field', h('span', 'Adicionar modificador'), h('div.row', addMod, addLbl, h('button.btn.sm', { onclick: () => { const v = Number(addMod.value); if (!v) return; st.mods.push({ label: addLbl.value || 'Manual', value: v }); TI.views.render(); } }, '+')))),
      h('div.calc', `NH base ${baseNH}${skill ? ` (${skill.name})` : ''}\n` + all.map((m, i) => `${m.value >= 0 ? '+' : ''}${m.value}  ${m.label}${m.src ? '  [' + m.src + ']' : ''}`).join('\n') + `\n= NH efetivo ${eff}${man.cap ? ` (máx. ${man.cap})` : ''}`),
      st.mods.length ? h('button.btn.sm', { onclick: () => { st.mods = []; TI.views.render(); } }, 'Limpar modificadores manuais') : null,
      actorP.maneuver && !['ataque', 'ataque_total', 'avancar_atacar', 'aguardar'].includes(actorP.maneuver) && weapon ? h('p.alert', `A manobra atual (${(R.MANEUVERS.find(m => m.id === actorP.maneuver) || {}).name}) normalmente não permite atacar.`) : null,
      !actorP.maneuver && weapon ? h('p.alert.pend', 'Nenhuma manobra registrada para este turno.') : null,
      h('div.row', h('button.btn.primary', { onclick: () => doAttackRoll(e, st, eff, null, actorP, weapon || skill) }, icon('dice'), 'Rolar ataque'), physicalInput((dice) => doAttackRoll(e, st, eff, dice, actorP, weapon || skill)))));
    // 3. defesa
    if (st.attack) {
      steps.appendChild(h('div.step', h('h4', 'Resultado do ataque'), h('p', h('b', TI.ui.rollText(st.attack))),
        st.attack.result === 'falha_critica' ? h('p.alert.err', 'Erro crítico: consulte a Tabela de Erro Crítico (MB p.556) — resolução do mestre.') : null));
      if (st.attack.success) {
        const T = st.targetId ? e.participants.find(p => p.id === st.targetId) : null;
        if (T) {
          const TL = live(e, T); const defs = CB.defensesFor(T.maneuver);
          const parry = Math.max(...(TL.a.weapons || []).map(w => CH.parryFor(TL.a, w, TL.d) ?? -99), -99);
          const shS = (TL.a.skills || []).find(s => /escudo|capa/i.test(s.name)); const block = shS ? 3 + Math.floor(CH.skillLevel(TL.a, shS, TL.d) / 2) + CH.defenseBonus(TL.a) : null;
          const posD = R.POSTURES.find(x => x.id === (T.posture || 'empe')).def;
          const retreat = !!st.retreat; const fence = /esgrima|rapieira|sabre|terçado|boxe|caratê|judô/i.test(((TL.a.weapons || [])[0] || {}).skill || '');
          const parryRep = R.parryRepeatPenalty(T.parriesUsed || 0, fence || (TL.a.traits || []).some(x => /Treinado por um Mestre|Mestre de Armas/i.test(x.name)), false);
          const bonus = (defs.bonus || 0) + posD;
          const rd = retreat ? 3 : 0, rp = retreat ? (fence ? 3 : 1) : 0; const opts = [['esquiva', `Esquiva ${TL.d.Dodge + bonus + rd}`, TL.d.Dodge + bonus + rd]].concat(parry > -99 && !(defs.noParryWithWeapon) ? [['aparar', `Aparar ${parry + bonus + rp + parryRep}`, parry + bonus + rp + parryRep]] : []).concat(block ? [['bloqueio', `Bloqueio ${block + bonus + rp}`, block + bonus + rp]] : []);
          const crit = st.attack.result === 'sucesso_critico';
          steps.appendChild(h('div.step', h('h4', 'Defesa de ' + (T.alias || T.name)),
            crit ? h('p.alert', 'Sucesso crítico no ataque: o alvo não tem direito a defesa ativa (MB p.381).') : !defs.allowed ? h('p.alert', defs.note) : h('div.stack',
              h('div.row', h('label.check', h('input', { type: 'checkbox', checked: retreat, onchange: (ev) => { st.retreat = ev.target.checked; TI.views.render(); } }), 'Retirada (+3 Esquiva / +' + (fence ? 3 : 1) + ' Aparar/Bloqueio)'),
                h('small', `Postura do alvo: ${R.POSTURES.find(x => x.id === (T.posture || 'empe')).name} (${posD})`), parryRep ? h('small', ` · aparos repetidos neste turno: ${parryRep}`) : null),
              h('p.src', `Esquiva ${R.ref('sec.dodge')} · Aparar ${R.ref('cmb.parry')} · Bloqueio ${R.ref('cmb.block')} · Retirada ${R.ref('cmb.retreat')} · Posturas ${R.ref('cmb.posture')} · Aparos repetidos ${R.ref('cmb.parryrepeat')}. Finta: use o modificador. ${defs.note || ''}`),
              h('div.row', opts.map(([k, l, v]) => h('button.btn', { onclick: () => doDefense(e, st, T, k, v, null) }, l)), h('input#defmod', { type: 'number', placeholder: 'mod.', style: { width: '70px' }, 'aria-label': 'Modificador de defesa' }),
                h('button.btn', { onclick: () => { st.defense = { skipped: true }; TI.views.render(); } }, 'Sem defesa'))),
            st.defense && !st.defense.skipped ? h('p', h('b', TI.ui.rollText(st.defense.roll))) : null,
            crit || !defs.allowed ? h('button.btn', { onclick: () => { st.defense = { skipped: true }; TI.views.render(); } }, 'Continuar para o dano') : null));
          if ((st.defense && (st.defense.skipped || !st.defense.roll.success))) steps.appendChild(damageStep(e, st, actorP, T, weapon));
          if (st.defense && st.defense.roll && st.defense.roll.success) steps.appendChild(h('div.step', h('h4', 'Defendido'), h('button.btn.primary', { onclick: () => commitMiss(e, st, actorP, T, 'defendido') }, 'Registrar e encerrar ação')));
        } else steps.appendChild(h('div.step', h('h4', 'Sem alvo cadastrado'), h('p', 'Ataque bem-sucedido registrado. Defina o efeito manualmente.'), h('button.btn.primary', { onclick: () => commitMiss(e, st, actorP, null, 'acerto sem alvo') }, 'Registrar')));
      } else steps.appendChild(h('div.step', h('h4', 'Errou'), h('button.btn.primary', { onclick: () => commitMiss(e, st, actorP, null, 'errou') }, 'Registrar e encerrar ação')));
    }
    return box;
  }
  const c = () => campaign();
  function physicalInput(cb) {
    const i = h('input', { placeholder: 'dados físicos', style: { width: '120px' }, 'aria-label': 'Dados físicos (3 valores ou total)' });
    return h('span.row', i, h('button.btn', { onclick: () => { const ns = i.value.trim().split(/[\s,+]+/).map(Number).filter(n => !Number.isNaN(n)); if (ns.length === 3 && ns.every(n => n >= 1 && n <= 6)) cb(ns); else if (ns.length === 1 && ns[0] >= 3 && ns[0] <= 18) cb(ns[0]); else toast('Informe 3 dados (1–6) ou total 3–18.', 'warn'); } }, 'Usar'));
  }
  async function doAttackRoll(e, st, eff, dice, p, w) {
    const r = TI.dice.successRoll(eff, dice); st.attack = r; st.defense = null; st.damage = null;
    if (st.loc === '__rolar') { const lr = TI.dice.successRoll(99); const loc = R.locationByRoll(lr.total); st.loc = loc.id; toast(`Local rolado: ${lr.total} → ${loc.name}`, 'ok'); }
    await TI.ui.logRoll(r, { label: `${p.alias || p.name}: ataque${w ? ' (' + w.name + ')' : ''}`, actorId: p.actorId });
    await mutate('Ação pendente', (x) => { x.pending = { actorId: p.id, at: db.now() }; });
    TI.ui.showRoll(r, 'Ataque'); TI.views.render();
  }
  async function doDefense(e, st, T, kind, value, dice) {
    const m = Number((document.getElementById('defmod') || {}).value || 0);
    const usedPen = 0; // defesas sucessivas: penalidades conforme regras ativas — registradas, aplicação manual via modificador
    const r = TI.dice.successRoll(value + m - usedPen, dice); st.defense = { kind, roll: r };
    await TI.ui.logRoll(r, { label: `${T.alias || T.name}: ${kind}` });
    await mutate('Defesa registrada', (x) => { const q = x.participants.find(y => y.id === T.id); q.defensesUsed = (q.defensesUsed || 0) + 1; if (kind === 'aparar') q.parriesUsed = (q.parriesUsed || 0) + 1; });
    TI.ui.showRoll(r, 'Defesa: ' + kind); TI.views.render();
  }
  function damageStep(e, st, P, T, weapon) {
    const A = live(e, P), TL = live(e, T);
    const expr0 = weapon ? CH.weaponDamage(A.a, weapon, A.d) : '1d';
    const expr = h('input', { value: st.dmgExpr || expr0, style: { width: '90px' }, 'aria-label': 'Expressão de dano' });
    const type = h('select', { 'aria-label': 'Tipo de dano' }, Object.entries(R.DAMAGE_TYPES).map(([k, v]) => h('option', { value: k, selected: (st.dmgType || (weapon && weapon.type) || 'cont') === k }, `${k} — ${v}`)));
    const drAuto = TL.d.dr[st.loc] ?? 0;
    const dr = h('input', { type: 'number', value: st.drOverride ?? drAuto, style: { width: '70px' }, 'aria-label': 'RD' });
    const div = h('input', { type: 'number', value: st.armorDiv || 1, step: '0.1', style: { width: '70px' }, 'aria-label': 'Divisor de armadura' });
    const allOutStrong = P.maneuver === 'ataque_total' && P.maneuverOpt === 'forte';
    const doRoll = async (dice) => {
      let ex = expr.value.trim(); const p0 = TI.dice.parseDamage(ex); if (!p0) return toast('Expressão inválida (use nd±m).', 'warn');
      if (allOutStrong) { const add = Math.max(2, p0.n); ex = `${p0.n}d${p0.mod + add >= 0 ? '+' : ''}${p0.mod + add}`; }
      st.dmgExpr = expr.value; st.dmgType = type.value; st.drOverride = Number(dr.value); st.armorDiv = Number(div.value) || 1;
      const r = TI.dice.rollDamage(ex, { dice, type: type.value });
      st.damage = { roll: r, calc: CB.resolveDamage({ basic: r.total, type: type.value, dr: Number(dr.value), location: st.loc, armorDivisor: st.armorDiv, hpMax: TL.hpMax, flexibleArmor: !!(c().optionalRules && c().optionalRules.flexibleArmor) }) };
      await TI.ui.logRoll(r, { label: `Dano em ${T.alias || T.name}` }); TI.ui.showRoll(r, 'Dano'); TI.views.render();
    };
    const physD = h('input', { placeholder: 'dados de dano (ex.: 4 2)', style: { width: '150px' }, 'aria-label': 'Dados físicos de dano' });
    const res = st.damage;
    return h('div.step', h('h4', 'Dano, RD e lesão'),
      h('div.row', h('label.field', h('span', 'Dano'), expr), h('label.field', h('span', 'Tipo'), type), h('label.field', h('span', `RD (${(R.LOCATIONS.find(l => l.id === st.loc) || {}).name}: ${drAuto})`), dr), h('label.field', h('span', 'Divisor'), div)),
      allOutStrong ? h('p.src', 'Ataque Total (Forte): +2 de dano ou +1 por dado, o que for maior — ' + R.ref('cmb.allout')) : null,
      h('div.row', h('button.btn.primary', { onclick: () => doRoll() }, icon('dice'), 'Rolar dano'), physD, h('button.btn', { onclick: () => { const ns = physD.value.trim().split(/[\s,+]+/).map(Number).filter(n => n >= 1 && n <= 6); doRoll(ns); } }, 'Usar dados físicos')),
      res ? h('div.stack', h('div.calc', res.calc.steps.join('\n') + `\nRefs: ${res.calc.refs.join(' · ')}`),
        res.calc.major && c().optionalRules.shockAndMajor ? h('p.alert', `Ferimento grave (lesão > PV/2): ${T.alias || T.name} deve testar HT para não ficar atordoado e cair. ${R.ref('hp.major')}`) : null,
        res.calc.crippled ? h('p.alert.err', 'Membro/extremidade incapacitado — confirme efeitos com o mestre.') : null,
        h('p', `Antes: ${TL.hp}/${TL.hpMax} PV → depois: ${TL.hp - res.calc.injury}/${TL.hpMax} PV · choque ${CB.shockPenalty(res.calc.injury, TL.hpMax)}`),
        CB.thresholdsCrossed(TL.hp, TL.hp - res.calc.injury, TL.hpMax).map(t => h('p.alert', t)),
        h('div.row', h('button.btn.primary', { onclick: () => commitDamage(e, st, P, T) }, 'Confirmar e aplicar'), h('button.btn', { onclick: () => { st.damage = null; TI.views.render(); } }, 'Descartar'))) : null);
  }

  /** Transação única e idempotente: aplica lesão, choque, ferimento grave e registra memória de cálculo. */
  async function commitDamage(e, st, P, T) {
    if (st.committing) return; st.committing = true;
    const inj = st.damage.calc.injury; const calc = st.damage.calc; const cc = c();
    await db.tx(`Ataque de ${P.alias || P.name} em ${T.alias || T.name}: ${inj} PV`, (t) => {
      const x = t.get(e.id); const q = x.participants.find(y => y.id === T.id);
      let before, max, name = q.alias || q.name;
      if (q.persistent) { const a = t.get(q.actorId); const d = CH.derived(a); before = d.hpCur; max = d.HP; a.hpCur = before - inj; if (calc.crippled) a.conditions = (a.conditions || []).concat({ id: uid('cond'), name: 'Membro incapacitado (' + st.loc + ')', unit: 'manual' }); t.put(a); }
      else { before = q.hpCur; max = q.hpMax; q.hpCur = before - inj; if (calc.crippled) q.conditions = (q.conditions || []).concat({ id: uid('cond'), name: 'Membro incapacitado (' + st.loc + ')', unit: 'manual' }); }
      if (cc.optionalRules.shockAndMajor) q.shock = CB.shockPenalty(inj, max);
      x.pending = null; t.put(x);
      const entry = { attacker: P.id, target: T.id, attack: st.attack, defense: st.defense, damage: st.damage, before, after: before - inj, ruleProfile: cc.profile, rulesVersion: 1 };
      TI.views.logEvent(t, cc, `${P.alias || P.name} atinge ${name} (${(R.LOCATIONS.find(l => l.id === st.loc) || {}).name}): ${st.damage.roll.total} ${calc.type} − RD ${calc.dr} → ${inj} PV. PV ${before} → ${before - inj}.`, 'publico', { resolution: entry });
      for (const al of CB.thresholdsCrossed(before, before - inj, max)) TI.views.logEvent(t, cc, `${name}: ${al}`, 'tecnico', { alert: true });
      if (calc.major && cc.optionalRules.shockAndMajor) { TI.views.logEvent(t, cc, `${name}: ferimento grave — teste de HT pendente (atordoamento/queda).`, 'tecnico', { alert: true }); x.htQueue = (x.htQueue || []).concat({ id: uid('ht'), pid: q.id, kind: 'atordoamento', mod: 0 }); }
      for (let k = 1; k <= 4; k++) if (before > -k * max && before - inj <= -k * max) x.htQueue = (x.htQueue || []).concat({ id: uid('ht'), pid: q.id, kind: 'morte', mod: 0, mult: k });
      t.put(x);
    }, { campaignId: cc.id, sessionId: cc.activeSessionId });
    TI.views._res = null; TI.ui.broadcastPublic(); toast('Ação aplicada. Ctrl+Z desfaz a transação inteira.', 'ok');
  }
  async function commitMiss(e, st, P, T, what) {
    const cc = c();
    await db.tx(`Ação de ${P.alias || P.name}: ${what}`, (t) => { const x = t.get(e.id); x.pending = null; t.put(x); TI.views.logEvent(t, cc, `${P.alias || P.name}: ataque ${what}${T ? ' — ' + (T.alias || T.name) : ''}.`, 'publico', { resolution: { attack: st.attack, defense: st.defense } }); }, { campaignId: cc.id });
    TI.views._res = null;
  }
  function directDamage(e) {
    const tSel = h('select', e.participants.filter(active).map(p => h('option', { value: p.id }, p.alias || p.name)));
    const amt = h('input', { type: 'number', value: 1 }); const why = h('input', { placeholder: 'Motivo (queda, fogo, veneno…)' });
    modal('Registrar dano direto (lesão final)', h('div.form-grid', h('label.field', h('span', 'Alvo'), tSel), h('label.field', h('span', 'PV perdidos'), amt), h('label.field.wide', h('span', 'Motivo'), why)), [
      h('button.btn.primary', { onclick: async () => { closeModal(); await TI.views.applyVital({ encounterId: e.id, participantId: tSel.value }, 'hp', -Math.abs(Number(amt.value) || 0), why.value || 'dano direto'); } }, 'Aplicar')]);
  }
  function noteAction(e, p) {
    const k = h('select', ['fuga', 'rendição', 'negociação', 'falha não mecânica', 'outro'].map(x => h('option', x))); const txt = h('textarea', { rows: 3 });
    modal('Ação não mecânica', h('div.stack', h('label.field', h('span', 'Tipo'), k), h('label.field', h('span', 'Descrição'), txt)), [h('button.btn.primary', { onclick: async () => { closeModal(); await mutate('Ação: ' + k.value, (x, t, cc) => { if (k.value === 'fuga') x.participants.find(y => y.id === p.id).status = 'fugiu'; TI.views.logEvent(t, cc, `${p.alias || p.name}: ${k.value}. ${txt.value}`, 'publico'); }); } }, 'Registrar')]);
  }

  /* ---------- Criar/gerir encontros ---------- */
  async function newEncounter() {
    const cc = c(); const name = await TI.ui.promptDlg('Novo encontro', 'Nome do encontro', 'Encontro'); if (!name) return;
    await db.tx('Novo encontro ' + name, (t) => { const e = t.create('encounter', { campaignId: cc.id, name, status: 'preparando', round: 0, turnIndex: 0, order: [], participants: [], effects: [], mapId: null, visibility: 'mestre' }); const x = t.get(cc.id); x.activeEncounterId = e.id; t.put(x); }, { campaignId: cc.id });
  }
  function addParticipantDialog() {
    const cc = c(); const all = TI.views.actors().filter(a => !a.archived);
    const qty = h('input', { type: 'number', value: 1, min: 1, max: 50, style: { width: '70px' } });
    const groups = ['aventureiro', 'habitante', 'adversario', 'criatura'].map(cat => h('div', h('h4', TI.views.CAT[cat]), h('div.chips', all.filter(a => a.category === cat).map(a => h('button.chip', { onclick: async () => { closeModal(); await TI.views.addToEncounter(a, a.category === 'aventureiro' ? 1 : Math.max(1, Number(qty.value) || 1)); } }, a.name)))));
    modal('Adicionar participante / reforço', h('div.stack', h('label.field', h('span', 'Quantidade (modelos)'), qty), groups, h('p.src', 'Modelos geram instâncias com PV/PF próprios; o modelo nunca é ferido. Reforços entram na ordem pela Velocidade.')), [], { wide: true });
  }
  function encounterPicker(saved) {
    const cc = c();
    modal('Encontros salvos', saved.length ? h('ul.log', saved.map(e => h('li.row.between', h('span', e.name, ' ', badge(e.status), ` · ${e.participants.length} participantes${e.round ? ' · volta ' + e.round : ''}`), h('span.row',
      h('button.btn.sm', { onclick: async () => { closeModal(); await db.tx('Retomar ' + e.name, t => { const x = t.get(cc.id); x.activeEncounterId = e.id; t.put(x); }, { campaignId: cc.id }); } }, e.status === 'finalizado' ? 'Abrir' : 'Retomar'),
      h('button.btn.sm.danger', { onclick: async () => { closeModal(); await TI.ui.deleteRecord(e); } }, 'Apagar'),
      h('button.btn.sm', { onclick: async () => { closeModal(); const copy = { ...db.clone(e), id: uid('encounter'), name: e.name + ' (modelo)', status: 'preparando', round: 0, turnIndex: 0, order: [], pending: null, participants: e.participants.filter(p => !p.isPC).map(p => ({ ...p, id: uid('pt'), hpCur: p.hpMax, fpCur: p.fpMax, conditions: [], status: 'ativo' })) }; await db.tx('Duplicar encontro', t => t.put(copy), { campaignId: cc.id }); toast('Modelo de encontro duplicado.', 'ok'); } }, 'Duplicar como modelo'))))) : h('p.muted', 'Nenhum encontro salvo.'), [], { wide: true });
  }

  /** Encerrar: resumo editável → diário (com confirmação). Não publica cânone. */
  function finish(e) {
    const cc = c();
    const parts = e.participants.map(p => { const L = live(e, p); return `${p.alias || p.name}: ${L.hp}/${L.hpMax} PV, ${p.status}${(L.conditions || []).length ? ' · ' + L.conditions.map(x => x.name).join(', ') : ''}`; }).join('\n');
    const summary = h('textarea', { rows: 8 }, `Encontro: ${e.name}\nVoltas: ${e.round} (${e.round} s ficcionais)\n\nParticipantes:\n${parts}\n\nRecursos gastos, itens perdidos, fugitivos, pistas:\n`);
    const loot = h('textarea', { rows: 3, placeholder: 'Saque/recompensas propostos (vão para o diário como proposta; dinheiro/itens só após lançamento na Forja)' });
    const toDiary = h('input', { type: 'checkbox', checked: !!cc.activeSessionId });
    modal('Finalizar encontro', h('div.stack', h('label.field', h('span', 'Resumo (editável)'), summary), h('label.field', h('span', 'Recompensas propostas'), loot), h('label.check', toDiary, 'Enviar resumo ao diário da sessão ativa'), h('p.src', 'Nada é publicado no cânone automaticamente.')), [
      h('button.btn.primary', { onclick: async () => { closeModal(); await db.tx('Finalizar ' + e.name, (t) => {
        const x = t.get(e.id); x.status = 'finalizado'; x.endedAt = db.now(); x.summary = summary.value; x.lootProposal = loot.value; t.put(x);
        const camp = t.get(cc.id); camp.activeEncounterId = null; t.put(camp);
        if (toDiary.checked && cc.activeSessionId) { const s = t.get(cc.activeSessionId); if (s) { s.notes = (s.notes || []).concat({ id: uid('nt'), at: db.now(), text: summary.value + (loot.value ? '\nRecompensas propostas: ' + loot.value : ''), visibility: 'mestre', kind: 'encontro', encounterId: e.id }); t.put(s); } }
        TI.views.logEvent(t, cc, `Encontro finalizado: ${e.name}.`, 'publico');
      }, { campaignId: cc.id }); } }, 'Finalizar')], { wide: true });
  }

  Object.assign(TI.views, { pushParticipants, combatBoard, live });
  TI.views.openAttack = (encId, partId) => { const cc = c(); if (cc.activeEncounterId !== encId) return; TI.views._selPart = partId; TI.views._res = null; const ce = db.get(encId); const p = ce.participants.find(x => x.id === partId); if (p) TI.views._res = { encId, actorId: partId, step: 1, mods: [], targetId: null, weaponId: null, loc: 'tronco' }; go('combate'); TI.views.render(); };
})(typeof self !== 'undefined' ? self : globalThis);
