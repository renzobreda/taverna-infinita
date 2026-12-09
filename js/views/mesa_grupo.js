/* Taverna Infinita — Mesa do Mestre: painel do grupo para mesa cheia (densidades, linhas compactas, seleção múltipla, ações em lote) e cronômetro. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, campaign, badge, modal, closeModal } = TI.ui, db = TI.db, CH = TI.character;

  /* ---------- cronômetro real da sessão (não altera o tempo ficcional) ---------- */
  function timerText() { const t = TI.views._timer; if (!t) return '00:00:00'; const ms = (t.acc || 0) + (t.running ? Date.now() - t.start : 0); const m = Math.floor(ms / 60000), sec = Math.floor(ms / 1000) % 60; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${String(sec).padStart(2, '0')}`; }
  function toggleTimer() { const t = TI.views._timer || (TI.views._timer = { acc: 0, running: false }); if (t.running) { t.acc += Date.now() - t.start; t.running = false; } else { t.start = Date.now(); t.running = true; } TI.views.render(); }
  setInterval(() => { const el = document.getElementById('sesstimer'); if (el && TI.views._timer && TI.views._timer.running) el.textContent = timerText(); }, 1000);

  const SEL = () => (TI.views._mesaMulti = TI.views._mesaMulti || new Set());
  function entries(enc, filt) {
    if (enc && ['combate', 'aliados', 'inimigos', 'neutros'].includes(filt)) {
      return enc.participants.filter(p => p.status !== 'retirado').filter(p => filt === 'combate' || (p.side === 'aliado' ? 'aliados' : p.side === 'hostil' ? 'inimigos' : 'neutros') === filt)
        .map(p => ({ key: p.id, a: TI.views.live(enc, p).a, p, enc }));
    }
    return TI.views.actors().filter(a => !a.archived && (filt === 'grupo' ? a.category === 'aventureiro' : filt === 'aliados' ? (a.category === 'habitante' && ['aliado', 'amigável'].includes(a.disposition)) : filt === 'inimigos' ? (a.category === 'adversario' && !a.isTemplate) : filt === 'ausentes' ? a.status === 'ausente' : filt === 'condicoes' ? (a.conditions || []).length : true))
      .map(a => ({ key: a.id, a }));
  }
  const tgt = (x) => x.p ? { encounterId: x.enc.id, participantId: x.p.id } : { actorId: x.a.id };

  function partyPanel(c, enc, filt) {
    const mode = TI.ui.state.cardMode || 'intermediario';
    const list = entries(enc, filt); const sel = SEL();
    for (const k of [...sel]) if (!list.some(x => x.key === k)) sel.delete(k);
    const FILTERS = [['grupo', 'Party'], ...(enc ? [['combate', 'Combate (' + enc.participants.filter(p => p.status !== 'retirado').length + ')'], ['aliados', 'Aliados'], ['inimigos', 'Inimigos'], ['neutros', 'Neutros']] : [['aliados', 'Aliados'], ['inimigos', 'Hostis persistentes']]), ['ausentes', 'Ausentes'], ['condicoes', 'Com condições']];
    const bulk = sel.size ? h('div.bulk', h('b', `${sel.size} selecionado(s)`), h('input#bulkn', { type: 'number', value: 1, min: 0, style: { width: '60px' }, 'aria-label': 'Quantidade para ação em lote' }),
      h('button.btn.sm', { onclick: () => bulkVital(c, list, 'hp', -1) }, '−PV'), h('button.btn.sm', { onclick: () => bulkVital(c, list, 'hp', 1) }, '+PV'), h('button.btn.sm', { onclick: () => bulkVital(c, list, 'fp', -1) }, '−PF'), h('button.btn.sm', { onclick: () => bulkVital(c, list, 'fp', 1) }, '+PF'),
      h('button.btn.sm', { onclick: () => bulkCond(c, list) }, '+ Condição'), h('button.btn.sm.ghost', { onclick: () => { sel.clear(); TI.views.render(); } }, 'Limpar')) : null;
    const items = list.map(x => {
      const chk = h('input', { type: 'checkbox', checked: sel.has(x.key), 'aria-label': 'Selecionar ' + (x.p ? x.p.alias || x.p.name : x.a.name), onchange: (e) => { e.target.checked ? sel.add(x.key) : sel.delete(x.key); TI.views.render(); } });
      if (mode === 'compacto') return miniRow(x, chk);
      const card = TI.views.actorCard(x.a, { compact: mode === 'intermediario', encounterId: x.p ? x.enc.id : null, participant: x.p, selected: TI.views._mesaSel === x.a.id, onOpen: (a) => { TI.views._mesaSel = a.id; if (x.p) TI.views._selPart = x.p.id; TI.views.render(); } });
      card.querySelector('.top').prepend(chk); return card;
    });
    return h('div.col-scroll',
      h('div.chips', FILTERS.map(([k, l]) => h('button.chip' + (filt === k ? '.on' : ''), { onclick: () => { TI.views._mesaFilter = k; TI.views.render(); } }, l))),
      h('div.row', h('span.muted', 'Cards'), h('div.modepill', { role: 'group', 'aria-label': 'Densidade dos cards' }, [['compacto', 'Compacto'], ['intermediario', 'Médio'], ['expandido', 'Expandido']].map(([k, l]) => h('button', { 'aria-pressed': mode === k, onclick: () => { TI.ui.state.cardMode = k; TI.ui.savePrefs(); TI.views.render(); } }, l))),
        list.length ? h('button.btn.sm.ghost', { onclick: () => { list.forEach(x => sel.add(x.key)); TI.views.render(); } }, 'Selecionar todos') : null),
      bulk, items.length ? items : h('p.muted', 'Ninguém neste filtro.'));
  }

  /** Linha compacta: nome, indicadores críticos (choque, atordoamento, HT pendente), manobra, PV/PF editáveis. */
  function miniRow(x, chk) {
    const a = x.a, p = x.p; const d = CH.derived(a); const own = p && !p.persistent;
    const hp = own ? p.hpCur : d.hpCur, hpMax = own ? p.hpMax : d.HP, fp = own ? p.fpCur : d.fpCur, fpMax = own ? p.fpMax : d.FP;
    const conds = ((own ? p.conditions : a.conditions) || []).map(cd => cd.name); const status = p ? p.status : a.status;
    const flags = [];
    if (p && p.shock) flags.push(['Choque ' + p.shock, 'warn']);
    if (conds.some(n => /atordoad/i.test(n))) flags.push(['Atordoado', 'err']);
    if (hp <= -hpMax) flags.push(['Teste de morte', 'err']); else if (hp <= 0) flags.push(['HT p/ consciência', 'err']); else if (hp < hpMax / 3) flags.push(['Cambaleando', 'warn']);
    if (fp < fpMax / 3) flags.push([fp <= 0 ? 'PF ≤ 0' : 'Exausto', fp <= 0 ? 'err' : 'warn']);
    if (['inconsciente', 'morto', 'incapacitado'].includes(status)) flags.push([status, 'err']);
    const critical = flags.some(f => f[1] === 'err'); const t = tgt(x); const nm = p ? (p.alias || p.name) : a.name;
    const pm = (field, cur, max) => h('span.mini-pm', h('button.btn-icon', { 'aria-label': `${field.toUpperCase()} −1 ${nm}`, onclick: () => TI.views.applyVital(t, field, -1) }, '−'),
      h('input', { type: 'number', value: cur, 'aria-label': `${field.toUpperCase()} de ${nm}`, onchange: (e) => TI.views.applyVital(t, field, 0, 'edição manual', Number(e.target.value)) }), h('small', '/' + max),
      h('button.btn-icon', { 'aria-label': `${field.toUpperCase()} +1 ${nm}`, onclick: () => TI.views.applyVital(t, field, 1) }, '+'));
    const man = p && p.maneuver ? (TI.rules.MANEUVERS.find(m => m.id === p.maneuver) || {}).name : '';
    return h('div.minirow' + (critical ? '.crit' : '') + (p && p.side === 'hostil' ? '.foe' : p && p.side === 'neutro' ? '.neutral' : ''),
      chk, h('button.mr-name', { onclick: () => { TI.views._mesaSel = a.id; if (p) TI.views._selPart = p.id; TI.views.render(); }, title: (a.traits || []).map(y => y.name).join(', ') || nm }, nm),
      h('span.mr-v.mr-hp', h('small', 'PV'), pm('hp', hp, hpMax)), h('span.mr-v.mr-fp', h('small', 'PF'), pm('fp', fp, fpMax)),
      h('span.mr-flags', flags.map(([f, k]) => badge(f, k)), conds.filter(n => !/atordoad/i.test(n)).slice(0, 3).map(n => badge(n)), man ? h('small.man', man) : null));
  }

  /** Ações em lote numa única transação (um Ctrl+Z desfaz tudo). */
  async function bulkVital(c, list, field, sign) {
    const n = Math.abs(Number((document.getElementById('bulkn') || {}).value) || 1); const sel = SEL(); const chosen = list.filter(x => sel.has(x.key)); if (!chosen.length) return;
    await db.tx(`Em lote: ${field.toUpperCase()} ${sign > 0 ? '+' : '−'}${n} (${chosen.length})`, (t) => {
      for (const x of chosen) {
        const k = field === 'hp' ? 'hpCur' : 'fpCur';
        if (x.p && !x.p.persistent) { const e = t.get(x.enc.id); const q = e.participants.find(y => y.id === x.p.id); const b = q[k]; q[k] = b + sign * n; t.put(e); TI.views.logEvent(t, c, `${q.alias || q.name}: ${field.toUpperCase()} ${b} → ${q[k]} (lote)`, 'tecnico'); }
        else { const a = t.get(x.p ? x.p.actorId : x.a.id); const d = CH.derived(a); const b = field === 'hp' ? d.hpCur : d.fpCur; a[k] = b + sign * n; t.put(a); TI.views.logEvent(t, c, `${a.name}: ${field.toUpperCase()} ${b} → ${a[k]} (lote)`, 'tecnico'); }
      }
    }, { campaignId: c.id, sessionId: c.activeSessionId });
    TI.ui.broadcastPublic();
  }
  function bulkCond(c, list) {
    const sel = SEL(); const chosen = list.filter(x => sel.has(x.key)); if (!chosen.length) return;
    const name = h('select', TI.views.CONDITIONS.map(x => h('option', x))); const dur = h('input', { type: 'number', placeholder: 'turnos (vazio = manual)' });
    modal(`Condição em ${chosen.length} participante(s)`, h('div.form-grid', h('label.field', h('span', 'Condição'), name), h('label.field', h('span', 'Duração em turnos'), dur)), [h('button.btn.primary', { onclick: async () => {
      closeModal(); const mk = (tid) => ({ id: db.uid('cond'), name: name.value, duration: dur.value ? Number(dur.value) : null, remaining: dur.value ? Number(dur.value) : null, unit: dur.value ? 'turno' : 'manual', targetId: tid, at: db.now() });
      await db.tx(`Em lote: ${name.value} (${chosen.length})`, (t) => {
        for (const x of chosen) { if (x.p && !x.p.persistent) { const e = t.get(x.enc.id); const q = e.participants.find(y => y.id === x.p.id); q.conditions = (q.conditions || []).concat(mk(q.id)); t.put(e); } else { const a = t.get(x.p ? x.p.actorId : x.a.id); a.conditions = (a.conditions || []).concat(mk(a.id)); t.put(a); } }
        TI.views.logEvent(t, c, `${name.value} aplicada em ${chosen.length} participante(s)`, 'tecnico');
      }, { campaignId: c.id });
    } }, 'Aplicar')]);
  }

  Object.assign(TI.views, { partyPanel, miniRow, timerText, toggleTimer, bulkVital });
})(typeof self !== 'undefined' ? self : globalThis);
