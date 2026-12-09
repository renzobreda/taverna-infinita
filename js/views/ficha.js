/* Taverna Infinita — Aventureiros: lista, editor completo de ficha, cards vivos, manual operacional, evolução, impressão. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, pageHead, badge, form, modal, closeModal, clear } = TI.ui, db = TI.db, CH = TI.character, R = TI.rules;
  const uid = db.uid;
  const CONDITIONS = ['Atordoado', 'Caído', 'Agarrado', 'Cego', 'Surpreso', 'Choque', 'Sangrando', 'Inconsciente', 'Exausto', 'Envenenado', 'Em pânico'];
  const STATUSES = ['ativo', 'ausente', 'incapacitado', 'inconsciente', 'morto', 'retirado', 'desaparecido'];

  /* ---------- transações de PV/PF (idempotentes: botão trava até concluir) ---------- */
  let busy = false;
  /** target: {actorId} | {encounterId, participantId}. Atualiza a ficha persistente quando o participante é um aventureiro/NPC persistente. */
  async function applyVital(target, field, delta, reason, setTo) {
    if (busy) return; busy = true;
    try {
      const c = campaign();
      await db.tx(`${field === 'hp' ? 'PV' : 'PF'} ${setTo != null ? '= ' + setTo : (delta > 0 ? '+' : '') + delta}${reason ? ' (' + reason + ')' : ''}`, (t) => {
        let actorId = target.actorId, label = '';
        if (target.encounterId) {
          const e = t.get(target.encounterId); const p = e.participants.find(x => x.id === target.participantId);
          if (p.actorId && p.persistent) actorId = p.actorId;
          else { const key = field === 'hp' ? 'hpCur' : 'fpCur'; const before = p[key]; p[key] = setTo != null ? setTo : p[key] + delta; label = `${p.alias || p.name}: ${field.toUpperCase()} ${before} → ${p[key]}`; t.put(e); TI.views.logEvent(t, c, label + (reason ? ' — ' + reason : ''), 'tecnico', { actorRef: p.id }); return; }
        }
        const a = t.get(actorId); const d = CH.derived(a); const key = field === 'hp' ? 'hpCur' : 'fpCur';
        const before = field === 'hp' ? d.hpCur : d.fpCur; const after = setTo != null ? setTo : before + delta;
        a[key] = after; t.put(a);
        TI.views.logEvent(t, c, `${a.name}: ${field.toUpperCase()} ${before} → ${after}${reason ? ' — ' + reason : ''}`, 'tecnico', { actorRef: a.id });
        if (field === 'hp' && after < before) for (const al of TI.combat.thresholdsCrossed(before, after, d.HP)) TI.views.logEvent(t, c, `${a.name}: ${al}`, 'tecnico', { alert: true });
      }, { campaignId: c.id, sessionId: c.activeSessionId });
      TI.ui.broadcastPublic();
      /* Fase 07: feedback visual de dano/cura (número flutuante + pulso do retrato). Só apresentação. */
      requestAnimationFrame(() => { try {
        const reduce = TI.ui.state.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches; const a0 = target.actorId ? db.get(target.actorId) : null;
        const d = setTo != null ? null : delta; if (d == null || !d) return;
        const el = document.querySelector('.ccard.sel, .rib.act, .ccard') ; if (!el || !el.animate) return;
        const r = el.getBoundingClientRect(), f = document.createElement('div'); f.setAttribute('aria-hidden', 'true'); f.className = 'vfloat ' + (d < 0 ? 'dmg' : 'heal'); f.textContent = (d < 0 ? '−' : '+') + Math.abs(d) + ' ' + field.toUpperCase();
        f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top + 30) + 'px'; document.body.appendChild(f);
        if (reduce) setTimeout(() => f.remove(), 1800); else { f.animate([{ opacity: 1, transform: 'translate(-50%,0)' }, { opacity: 0, transform: 'translate(-50%,-42px)' }], { duration: 800, easing: 'ease-out' }).onfinish = () => f.remove(); el.animate(d < 0 ? [{ boxShadow: '0 0 0 0 var(--err)' }, { boxShadow: '0 0 0 12px transparent' }] : [{ boxShadow: '0 0 0 0 var(--ok)' }, { boxShadow: '0 0 0 14px transparent' }], { duration: 600 }); }
        void a0; } catch (e) { /* feedback é opcional */ } });
    } finally { busy = false; }
  }

  /* ---------- Card vivo (visão da ficha real) ---------- */
  function vitalMeter(label, cur, max, cls, onDelta, onSet) {
    const pct = Math.max(0, Math.min(100, (cur / max) * 100));
    const inp = h('input', { type: 'number', value: cur, 'aria-label': label + ' atual', onchange: (e) => onSet(Number(e.target.value)) });
    const R = 46, CIRC = 2 * Math.PI * R, arc = CIRC * .75, col = cur < 0 || cur / max < 1 / 3 ? 'var(--err)' : cls === 'fp' ? 'var(--amber)' : 'var(--ok)';
    const gauge = h('div.gauge', { 'aria-hidden': 'true' }); gauge.innerHTML = `<svg viewBox="0 0 120 120"><circle class="gt" cx="60" cy="60" r="${R}" stroke-dasharray="${arc} ${CIRC}" transform="rotate(135 60 60)"/><circle class="gv" cx="60" cy="60" r="${R}" style="stroke:${col}" stroke-dasharray="${arc * (cur < 0 ? 0 : pct / 100)} ${CIRC}" transform="rotate(135 60 60)"/></svg><div class="gtx"><b class="fr">${cur}</b><span>/ ${max}</span><small>${label}</small></div>`;
    return h('div.meter' + (cls ? '.' + cls : '') + (cur < 0 ? '.neg' : ''), gauge,
      h('div.lbl', h('span', label), h('b', `${cur}/${max}`)), h('div.track', h('div.fill', { style: { width: (cur < 0 ? 100 : pct) + '%' } })),
      h('div.pm', h('button.btn.sm', { 'aria-label': label + ' −1', onclick: () => onDelta(-1) }, '−'), inp, h('button.btn.sm', { 'aria-label': label + ' +1', onclick: () => onDelta(1) }, '+')));
  }
  /** opts: {encounterId, participant, compact, onOpen, selected} */
  function actorCard(a, opts = {}) {
    const p = opts.participant; const gm = isGM();
    const persistent = !p || p.persistent;
    const d = CH.derived(a);
    const hpCur = persistent ? d.hpCur : p.hpCur, hpMax = persistent ? d.HP : p.hpMax, fpCur = persistent ? d.fpCur : p.fpCur, fpMax = persistent ? d.FP : p.fpMax;
    const target = p ? { encounterId: opts.encounterId, participantId: p.id } : { actorId: a.id };
    const conds = (p ? p.conditions : a.conditions) || [];
    const traits = a.traits || [];
    const showT = opts.compact ? traits.filter(t => t.active === 'ativo' || t.selfControl).slice(0, 4) : traits;
    const vs = persistent ? CH.vitalState(a).alerts : TI.combat.thresholdsCrossed(hpMax, hpCur, hpMax);
    const favs = (a.weapons || []).filter(w => w.favorite).concat((a.skills || []).filter(s => s.favorite));
    const card = h('article.ccard' + (opts.selected ? '.sel' : '') + (['morto', 'inconsciente', 'incapacitado'].includes(p ? p.status : a.status) ? '.down' : ''), { 'aria-label': 'Card de ' + a.name },
      h('div.top', TI.views.portraitEl(a.portrait, null, a.name, a.category),
        h('div.grow', h('button.nm', { onclick: () => opts.onOpen ? opts.onOpen(a, p) : go(routeFor(a) + '/' + a.id) }, p ? (p.alias || p.name) : a.name),
          h('div.meta', [a.race, a.profession, a.player].filter(Boolean).join(' · ') || TI.views.CAT[a.category])),
        h('select', { 'aria-label': 'Status', style: { width: 'auto' }, onchange: (e) => setStatus(target, e.target.value) }, STATUSES.map(s => h('option', { selected: s === (p ? p.status : a.status) }, s)))),
      (gm || a.category === 'aventureiro' || (p && p.showHP)) ? h('div.bars',
        vitalMeter('PV', hpCur, hpMax, '', (dl) => applyVital(target, 'hp', dl), (v) => applyVital(target, 'hp', 0, 'edição manual', v)),
        vitalMeter('PF', fpCur, fpMax, 'fp', (dl) => applyVital(target, 'fp', dl), (v) => applyVital(target, 'fp', 0, 'edição manual', v))) : h('p.muted', TI.io.woundLabel({ hpCur, hpMax })),
      h('div.statline', ['ST', 'DX', 'IQ', 'HT'].map(k => h('span', k, h('b', d[k]))), h('span', 'Vel', h('b', d.Speed)), h('span', 'Desl', h('b', d.Move))),
      h('div.statline', h('span', 'Esq', h('b', d.Dodge)), h('span', 'Von', h('b', d.Will)), h('span', 'Per', h('b', d.Per)), h('span', 'RD', h('b', d.dr.tronco)), h('span', 'Carga', h('b', d.enc.level)), h('span', 'GdP/GeB', h('b', { style: { fontSize: '.72rem' } }, d.thrust + '/' + d.swing))),
      (gm || a.category === 'aventureiro') && traits.length ? h('div',
        h('div.chips', showT.map(t => h('span.chip.' + (t.kind === 'vantagem' ? 'adv' : t.kind === 'desvantagem' ? 'dis' : 'quirk'), { title: (t.notes || '') + (t.selfControl ? ` · autocontrole ${t.selfControl}` : ''), onclick: t.selfControl ? () => TI.ui.rollDialog({ label: `Autocontrole: ${t.name}`, nh: t.selfControl, actorId: a.id }) : null }, t.name + (t.selfControl ? ` (${t.selfControl})` : '')))),
        opts.compact && traits.length > showT.length ? h('button.btn.sm.ghost', { onclick: () => traitsModal(a) }, `+${traits.length - showT.length} traços`) : null) : null,
      favs.length ? h('div.chips', favs.map(f => f.damage !== undefined
        ? h('button.chip', { onclick: () => attackFromCard(a, f, opts) }, icon('sword'), ` ${f.name} ${CH.weaponDamage(a, f)} ${f.type || ''}`)
        : h('button.chip', { onclick: () => TI.ui.rollDialog({ label: f.name, nh: CH.skillLevel(a, f) ?? 10, actorId: a.id }) }, icon('dice'), ` ${f.name} ${CH.skillLevel(a, f) ?? '?'}`))) : null,
      conds.length ? h('div.chips', conds.map((cd, i) => h('span.chip.on', { title: cd.duration ? `duração: ${cd.remaining ?? cd.duration} ${cd.unit || ''}` : '' }, cd.name + (cd.remaining != null ? ` (${cd.remaining})` : ''), ' ', h('button.btn-icon', { 'aria-label': 'Remover condição ' + cd.name, style: { fontSize: '.9rem', padding: 0 }, onclick: () => removeCondition(target, i) }, '×')))) : null,
      vs.length ? h('div.alerts', vs.map(t => h('div.alert', t))) : null,
      h('div.row', h('button.btn.sm', { onclick: () => damageQuick(target, a) }, icon('heart'), 'Dano/Cura'), h('button.btn.sm', { onclick: () => addCondition(target) }, '+ Condição'), h('button.btn.sm', { onclick: () => TI.ui.rollDialog({ label: a.name + ': HT', nh: d.HT, actorId: a.id }) }, 'Teste HT'), opts.extra || null));
    if (!canEdit(a)) { card.querySelectorAll('select, .bars input, .bars button, .chips .btn-icon').forEach((e) => { e.disabled = true; }); [...card.querySelectorAll('button')].filter((b) => /Dano\/Cura|\+ Condição/.test(b.textContent)).forEach((b) => { b.disabled = true; }); }
    return card;
  }
  const routeFor = (a) => ({ aventureiro: 'aventureiros', habitante: 'habitantes', adversario: 'adversarios', criatura: 'bestiario' }[a.category] || 'aventureiros');

  async function setStatus(target, status) {
    const c = campaign();
    await db.tx('Status: ' + status, (t) => {
      if (target.encounterId) { const e = t.get(target.encounterId); const p = e.participants.find(x => x.id === target.participantId); p.status = status; if (p.persistent && p.actorId) { const a = t.get(p.actorId); a.status = status; t.put(a); } t.put(e); }
      else { const a = t.get(target.actorId); a.status = status; t.put(a); }
      TI.views.logEvent(t, c, 'Status alterado para ' + status, 'tecnico');
    }, { campaignId: c.id });
  }
  function addCondition(target) {
    const name = h('select', CONDITIONS.map(x => h('option', x)).concat([h('option', { value: '__outro' }, 'Outra…')]));
    const other = h('input', { placeholder: 'Nome da condição/efeito' });
    const dur = h('input', { type: 'number', placeholder: 'vazio = manual' }); const unit = h('select', ['turno', 'segundo', 'minuto', 'hora', 'dia', 'manual'].map(u => h('option', u)));
    const secret = h('input', { type: 'checkbox' });
    modal('Adicionar condição/efeito', h('div.form-grid', h('label.field', h('span', 'Condição'), name), h('label.field', h('span', 'Outra'), other), h('label.field', h('span', 'Duração'), dur), h('label.field', h('span', 'Unidade'), unit), h('label.check', secret, 'Oculta dos jogadores')), [
      h('button.btn.primary', { onclick: async () => {
        const nm = name.value === '__outro' ? other.value.trim() : name.value; if (!nm) return;
        const cond = { id: uid('cond'), name: nm, duration: dur.value ? Number(dur.value) : null, remaining: dur.value ? Number(dur.value) : null, unit: unit.value, secret: secret.checked, at: db.now() };
        const c = campaign();
        await db.tx('Condição: ' + nm, (t) => {
          if (target.encounterId) { const e = t.get(target.encounterId); const p = e.participants.find(x => x.id === target.participantId); p.conditions = (p.conditions || []).concat({ ...cond, targetId: p.id }); if (p.persistent && p.actorId) { const a = t.get(p.actorId); a.conditions = (a.conditions || []).concat(cond); t.put(a); } t.put(e); }
          else { const a = t.get(target.actorId); a.conditions = (a.conditions || []).concat(cond); t.put(a); }
          TI.views.logEvent(t, c, 'Condição aplicada: ' + nm, 'tecnico');
        }, { campaignId: c.id }); closeModal();
      } }, 'Aplicar')]);
  }
  async function removeCondition(target, idx) {
    const c = campaign();
    await db.tx('Remover condição', (t) => {
      if (target.encounterId) { const e = t.get(target.encounterId); const p = e.participants.find(x => x.id === target.participantId); const cd = p.conditions.splice(idx, 1)[0]; if (p.persistent && p.actorId) { const a = t.get(p.actorId); a.conditions = (a.conditions || []).filter(x => x.id !== cd.id && x.name !== cd.name); t.put(a); } t.put(e); }
      else { const a = t.get(target.actorId); a.conditions.splice(idx, 1); t.put(a); }
    }, { campaignId: c.id });
  }
  function damageQuick(target, a) {
    const amt = h('input', { type: 'number', value: 1, min: 0 }); const reason = h('input', { placeholder: 'Motivo (ex.: golpe de machado)' });
    const kind = h('select', h('option', { value: 'dmg' }, 'Lesão (perde PV)'), h('option', { value: 'heal' }, 'Cura (recupera PV)'), h('option', { value: 'fp' }, 'Gastar PF'), h('option', { value: 'fprec' }, 'Recuperar PF'));
    modal('Dano, cura e fadiga — ' + a.name, h('div.stack', h('div.form-grid', h('label.field', h('span', 'Operação'), kind), h('label.field', h('span', 'Quantidade'), amt), h('label.field.wide', h('span', 'Motivo'), reason)),
      h('p.src', 'Lesão já calculada (após RD e modificador). Para memória completa de ataque/defesa/RD use a Mesa de Combate. ' + R.ref('dmg.wound'))), [
      h('button.btn.primary', { onclick: async () => { const n = Math.abs(Number(amt.value) || 0); if (!n) return; closeModal(); const k = kind.value;
        await applyVital(target, k === 'dmg' || k === 'heal' ? 'hp' : 'fp', k === 'dmg' || k === 'fp' ? -n : n, reason.value || (k === 'dmg' ? 'lesão' : k === 'heal' ? 'cura' : k === 'fp' ? 'gasto de PF' : 'recuperação')); } }, 'Aplicar')]);
  }
  function traitsModal(a) {
    modal('Traços — ' + a.name, h('table.t', h('tr', h('th', 'Traço'), h('th', 'Tipo'), h('th', 'Pts'), h('th', 'Autocontrole'), h('th', 'Notas')),
      (a.traits || []).map(t => h('tr', h('td', t.name), h('td', t.kind), h('td.n', t.points), h('td', t.selfControl ? h('button.btn.sm', { onclick: () => { closeModal(); TI.ui.rollDialog({ label: 'Autocontrole: ' + t.name, nh: t.selfControl, actorId: a.id }); } }, String(t.selfControl)) : '—'), h('td', t.notes || '')))), [], { wide: true });
  }
  function attackFromCard(a, w, opts) {
    if (TI.views.openAttack && opts.encounterId) return TI.views.openAttack(opts.encounterId, opts.participant ? opts.participant.id : null, w.id);
    const nh = CH.weaponNH(a, w) ?? 10;
    TI.ui.rollDialog({ label: `${a.name}: ataque com ${w.name}`, nh, actorId: a.id, onDone: (r) => { if (r.success) toast(`Acertou se o alvo falhar na defesa. Dano: ${CH.weaponDamage(a, w)} ${w.type || ''}`, 'ok'); } });
  }

  /* ---------- Lista de Aventureiros ---------- */

  /** Editor de retrato: arrastar para enquadrar, controle de zoom; devolve JPEG 320×320 embutido (viaja com a ficha para os outros jogadores). */
  function portraitEditor(srcUrl) {
    return new Promise((resolve) => {
      const V = 260, OUT = 320; const img = new Image(); let zoom = 1, ox = 0, oy = 0, done = false;
      const cv = h('canvas', { width: V, height: V, style: { width: V + 'px', height: V + 'px', maxWidth: '100%', borderRadius: '8px', border: '1px solid var(--line)', touchAction: 'none', cursor: 'grab', background: '#222' } });
      const draw = (ctx, size) => {
        const k = size / V, s = Math.max(V / img.naturalWidth, V / img.naturalHeight) * zoom, w = img.naturalWidth * s, hh = img.naturalHeight * s;
        const mx = Math.max(0, (w - V) / 2), my = Math.max(0, (hh - V) / 2); ox = Math.min(mx, Math.max(-mx, ox)); oy = Math.min(my, Math.max(-my, oy));
        ctx.fillStyle = '#222'; ctx.fillRect(0, 0, size, size); ctx.drawImage(img, (V / 2 - w / 2 + ox) * k, (V / 2 - hh / 2 + oy) * k, w * k, hh * k);
      };
      const paint = () => draw(cv.getContext('2d'), V);
      const zoomEl = h('input', { type: 'range', min: 1, max: 4, step: 0.01, value: 1, 'aria-label': 'Zoom', style: { width: '100%' }, oninput: (e) => { zoom = Number(e.target.value); paint(); } });
      let drag = null;
      cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, ox, oy }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
      cv.addEventListener('pointermove', (e) => { if (!drag) return; const r = cv.getBoundingClientRect(), f = V / r.width; ox = drag.ox + (e.clientX - drag.x) * f; oy = drag.oy + (e.clientY - drag.y) * f; paint(); });
      const end = () => { drag = null; cv.style.cursor = 'grab'; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      const finish = (val) => { if (done) return; done = true; resolve(val); };
      img.onerror = () => { toast('Não consegui abrir essa imagem.', 'err'); finish(null); };
      img.onload = () => {
        paint();
        const box = TI.ui.modal('Ajustar retrato', h('div.stack', { style: { alignItems: 'center' } }, cv, h('label.field', { style: { width: '100%' } }, h('span', 'Zoom'), zoomEl), h('p.muted', 'Arraste a imagem para enquadrar o rosto.')), [
          h('button.btn', { onclick: () => { TI.ui.closeModal(); finish(null); } }, 'Cancelar'),
          h('button.btn.primary', { onclick: () => { const o = document.createElement('canvas'); o.width = o.height = OUT; draw(o.getContext('2d'), OUT); const url = o.toDataURL('image/jpeg', 0.85); TI.ui.closeModal(); finish(url); } }, 'Usar este enquadramento')]);
        new MutationObserver((_, ob) => { if (!document.body.contains(box)) { ob.disconnect(); finish(null); } }).observe(document.body, { childList: true });
      };
      img.src = srcUrl;
    });
  }

  // jogador da mesa online só trabalha na ficha que o mestre atribuiu a ele: nada de criar, importar ou duplicar personagem
  const onlinePlayer = () => { const l = TI.online && TI.online.link && campaign() && TI.online.link(campaign().id); return !!(l && l.role === 'jogador'); };
  // jogador da mesa online só altera a ficha atrelada ao perfil dele (e fichas locais soltas dele); as dos outros ficam só para leitura. O mestre controla tudo.
  const canEdit = (a) => { if (!onlinePlayer()) return true; const l = TI.online.link(campaign().id); return !!(l && (a.id === l.actorId || a.mine)) || (a.imported !== 'online' && (!a.category || a.category === 'aventureiro')); };
  // mestre apaga qualquer ficha; jogador online só apaga fichas locais extras (nunca a ficha atribuída a ele, que veio da mesa)
  const canDelete = (a) => { if (isGM()) return true; const l = TI.online && TI.online.link && TI.online.link(a.campaignId); return !!(l && l.role === 'jogador' && a.imported !== 'online' && a.category === 'aventureiro'); };
  route('aventureiros', { title: 'Aventureiros', render: (args) => {
    if (args[0]) return sheet(args[0]);
    const c = campaign(); const gm = isGM();
    let list = TI.views.actors('aventureiro'); const showArch = { v: false }; const q = { v: '' };
    const grid = h('div.cards');
    const draw = () => { clear(grid); const l = list.filter(a => (showArch.v || !a.archived) && (!q.v || JSON.stringify([a.name, a.player, a.race, a.profession, a.tags]).toLowerCase().includes(q.v))); if (!l.length) grid.appendChild(TI.ui.emptyState('Sem aventureiros', 'Crie um personagem pelo criador guiado ou importe uma ficha.')); l.forEach(a => grid.appendChild(actorCard(a, { extra: h('span.row', h('button.btn.sm.primary', { 'aria-label': (canEdit(a) ? 'Editar ficha de ' : 'Ver ficha de ') + a.name, onclick: () => go(routeFor(a) + '/' + a.id) }, canEdit(a) ? 'Editar ficha' : 'Ver ficha'), canDelete(a) ? h('button.btn.sm.danger', { 'aria-label': 'Apagar ' + a.name, onclick: () => TI.ui.deleteRecord(a) }, 'Apagar') : null) }))); };
    draw();
    return h('div.stack', pageHead(gm ? 'Aventureiros' : 'Minha Ficha', 'Cards vivos: cada número vem da ficha real e é salvo na hora.', [
      onlinePlayer() ? h('button.btn.primary', { onclick: pickLocalSheets }, 'Trazer minha ficha salva neste navegador') : null,
      h('button.btn', { onclick: recoverSheets }, 'Recuperar ficha perdida'),
      onlinePlayer() ? null : h('button.btn', { onclick: importSheet }, 'Importar ficha (JSON)'),
      onlinePlayer() ? null : h('button.btn.primary', { onclick: () => newCharacter(c) }, icon('plus'), 'Novo personagem')]),
      h('div.row', h('input', { type: 'search', placeholder: 'Filtrar por nome, jogador, raça, profissão, tag…', oninput: (e) => { q.v = e.target.value.toLowerCase(); draw(); }, style: { maxWidth: '360px' } }), h('label.check', h('input', { type: 'checkbox', onchange: (e) => { showArch.v = e.target.checked; draw(); } }), 'Mostrar arquivados')),
      grid);
  } });


  /** Resgate: procura, no histórico de alterações DESTE navegador, cópias de fichas de aventureiro que foram apagadas ou ficaram menos completas. */
  const LISTK = ['traits', 'skills', 'techniques', 'spells', 'weapons', 'armor', 'items', 'goals', 'relations', 'journal'];
  const sheetScore = (a) => LISTK.reduce((n, k) => n + ((a[k] || []).length), 0) + (a.name && a.name !== 'Novo aventureiro' ? 1 : 0) + (a.race ? 1 : 0) + (a.profession ? 1 : 0);
  function findLostSheets() {
    const best = new Map();
    for (const au of db.all('audit')) for (const rec of Object.values(au.before || {}).concat(Object.values(au.after || {}))) {
      if (!rec || rec.type !== 'actor' || (rec.category && rec.category !== 'aventureiro')) continue;
      const sc = sheetScore(rec), cur = best.get(rec.id);
      if (!cur || sc > cur.sc || (sc === cur.sc && String(au.at) > String(cur.at))) best.set(rec.id, { rec, sc, at: au.at });
    }
    const out = [];
    for (const [id, b] of best) { const now = db.get(id); const nowSc = now ? sheetScore(now) : -1; if (b.sc > 0 && b.sc > nowSc) out.push({ ...b, id, state: !now ? 'apagada' : (now.archived ? 'arquivada' : 'atual com menos dados') }); }
    return out.sort((x, y) => y.sc - x.sc || String(y.at).localeCompare(String(x.at)));
  }
  function replacementFor(target, src) {
    const s = { ...src }; for (const k of ['id', 'type', 'campaignId', 'category', 'playerId', 'visibility', 'portrait', 'imported', 'mine', 'createdAt', 'updatedAt', 'schemaVersion', 'archived', 'mergedInto', 'mergedAt']) delete s[k];
    const base = CH.blankCharacter(), keep = {}; for (const k of ['id', 'type', 'campaignId', 'category', 'playerId', 'visibility', 'imported', 'mine', 'createdAt', 'schemaVersion', 'notesPrivate', 'secrets']) if (target[k] !== undefined) keep[k] = target[k];
    return { ...base, ...s, portrait: target.portrait || src.portrait || null, ...keep, attrs: { ...base.attrs, ...(s.attrs || {}) }, buy: { ...base.buy, ...(s.buy || {}) } };
  }
  function recoverSheets() {
    const c = campaign(), l = onlinePlayer() ? TI.online.link(c.id) : null, found = findLostSheets();
    const fmt = (d) => { try { return TI.ui.fmtDate(d); } catch (e) { return String(d); } };
    const actions = (f) => {
      const row = [h('button.btn.sm', { onclick: () => TI.ui.download('ficha-' + String(f.rec.name || 'recuperada').replace(/\W+/g, '_') + '.json', JSON.stringify({ format: 'taverna-infinita-ficha', version: 1, exportedAt: db.now(), actor: { ...f.rec, notesPrivate: undefined, secrets: undefined } }, null, 1)) }, 'Baixar JSON')];
      if (l) {
        row.unshift(h('button.btn.sm', { onclick: async () => { try {
          const tmp = { ...db.clone(f.rec), id: db.uid('actor'), campaignId: c.id, category: 'aventureiro', archived: false }; delete tmp.imported; delete tmp.mine; delete tmp.mergedInto;
          await db.tx('Resgate de ficha', t => t.put(tmp), { campaignId: c.id }); await TI.online.mergeFrom(c.id, [tmp.id]); closeModal(); TI.views.render(); } catch (e) { toast(e.message, 'err'); } } }, 'Mesclar na minha ficha'));
        row.unshift(h('button.btn.sm.primary', { onclick: async () => { const t0 = l.actorId && db.get(l.actorId); if (!t0) { toast('Sua ficha da mesa ainda não chegou. Aguarde e tente de novo.', 'warn'); return; }
          if (!await TI.ui.confirmDlg('Substituir sua ficha?', 'Sua ficha da mesa será trocada por “' + (f.rec.name || 'sem nome') + '”. Dá pra desfazer com Ctrl+Z.', 'Sim, substituir', true)) return; closeModal();
          await db.tx('Resgate: substituir ficha', t => t.put(replacementFor(t0, f.rec)), { campaignId: c.id }); toast('Ficha restaurada. Ela será enviada ao mestre em instantes.', 'ok'); TI.views.render(); } }, 'Substituir minha ficha por esta'));
      } else {
        row.unshift(h('button.btn.sm.primary', { onclick: async () => { const exists = db.get(f.id); const rec = { ...db.clone(f.rec), campaignId: c.id, category: 'aventureiro', archived: false }; delete rec.mergedInto; delete rec.mergedAt;
          if (exists) { rec.id = db.uid('actor'); rec.name = (rec.name || 'Ficha') + ' (restaurada)'; }
          await db.tx('Resgate de ficha', t => t.put(rec), { campaignId: c.id }); closeModal(); toast('Ficha restaurada.', 'ok'); TI.views.render(); } }, 'Restaurar'));
      }
      return h('span.row', row);
    };
    const body = found.length ? h('div.stack', h('p.muted', 'Cópias encontradas no histórico deste navegador (a mais completa de cada ficha). Escolha a que você quer de volta.'),
      h('ul.log', found.map(f => h('li', h('div', h('b', f.rec.name || '(sem nome)'), h('small', ` · ${f.state} · ${f.sc} itens/campos · salva em ${fmt(f.at)}`)), actions(f)))))
      : h('p.muted', 'Nenhuma cópia perdida foi encontrada no histórico deste navegador. Se a ficha estava em outro navegador ou aparelho, faça o resgate lá. Também vale conferir “Mostrar arquivados” na lista de aventureiros.');
    modal('Recuperar ficha perdida', body, [], { wide: true });
  }

  /** Jogador online: lista as fichas soltas deste navegador (de qualquer campanha local) e traz a escolhida para a ficha dele na mesa. */
  function pickLocalSheets() {
    const c = campaign(), l = TI.online.link(c.id);
    const cands = db.all('actor').filter(a => (!a.category || a.category === 'aventureiro') && a.imported !== 'online' && !a.mergedInto && !a.archived && !(l && a.id === l.actorId));
    const count = (a) => ['skills', 'traits', 'items', 'spells', 'weapons', 'armor'].reduce((n, k) => n + (a[k] || []).length, 0);
    const body = cands.length ? h('div.stack', h('p.muted', 'Escolha a ficha que é sua. Ela entra na sua ficha da mesa (o que já está preenchido lá não é sobrescrito) e a antiga fica arquivada.'),
      h('ul.log', cands.map(a => { const camp = db.get(a.campaignId); return h('li.row.between', h('span', h('b', a.name || '(sem nome)'), h('small', ` · ${camp ? camp.name : 'outra campanha'} · ${count(a)} itens/perícias`)),
        h('button.btn.sm.primary', { onclick: async () => { try { await TI.online.mergeFrom(c.id, [a.id]); closeModal(); TI.views.render(); } catch (e) { toast(e.message, 'err'); } } }, 'Trazer para minha ficha')); })))
      : h('p.muted', 'Nenhuma ficha solta foi encontrada neste navegador. Se a sua ficha está em outro navegador ou aparelho: abra o site lá, abra a ficha, toque em “Exportar ficha”, e aqui dentro da sua ficha use “Importar JSON nesta ficha”.');
    modal('Minhas fichas salvas neste navegador', body, [], { wide: true });
  }
  async function newCharacter(c, category) {
    if (onlinePlayer()) { toast('Na mesa online você usa só a ficha que o mestre atribuiu a você. Use “Importar JSON nesta ficha” dentro dela.', 'warn'); return; }
    category = category || 'aventureiro';
    const base = CH.blankCharacter();
    base.pointsTotal = c.pointsStart || 150; base.money = category === 'aventureiro' ? (c.startingMoney || 0) : 0;
    const name = await TI.ui.promptDlg('Novo personagem', 'Nome', ''); if (!name) return;
    const rec = await db.tx('Criar ' + name, (t) => t.create('actor', { ...base, name, campaignId: c.id, category, status: 'ativo', visibility: category === 'adversario' ? 'mestre' : 'grupo', isTemplate: category === 'adversario' || category === 'criatura', verification: category === 'criatura' || category === 'adversario' ? 'customizada' : undefined, history: [{ at: db.now(), text: `Criado com ${base.pointsTotal} pontos` }] }), { campaignId: c.id });
    go(routeFor(rec) + '/' + rec.id);
  }
  async function importSheet() {
    if (onlinePlayer()) { toast('Na mesa online, importe dentro da sua ficha: botão “Importar JSON nesta ficha”.', 'warn'); return; }
    const f = await TI.ui.pickFile('.json'); if (!f) return;
    try {
      const obj = JSON.parse(await f.text()); if (obj.format !== 'taverna-infinita-ficha' || !obj.actor || typeof obj.actor.name !== 'string') throw new Error('Arquivo não é uma ficha da Taverna Infinita.');
      const c = campaign(); const a = { ...CH.blankCharacter(), ...obj.actor, id: uid('actor'), campaignId: c.id, portrait: null };
      await db.tx('Importar ficha ' + a.name, t => t.put(a), { campaignId: c.id }); toast('Ficha importada como novo registro (o original não foi alterado).', 'ok'); TI.views.render();
    } catch (e) { toast('Importação recusada: ' + e.message, 'err'); }
  }

  /* ---------- Editor de ficha ---------- */
  function sheet(id, tabInit) {
    const c = campaign(); const a = db.get(id);
    if (!a) return TI.ui.emptyState('Ficha não encontrada', 'O registro pode ter sido removido.');
    const gm = isGM();
    const prof = c.profile === 'fenda' ? { ...TI.fenda.PROFILE, disadvLimit: c.disadvLimit, quirkLimit: c.quirkLimit, maxSkill: c.maxSkill } : { disadvLimit: c.disadvLimit, quirkLimit: c.quirkLimit, maxSkill: c.maxSkill };
    let tab = tabInit || (TI.views._sheetTab || 'atributos');
    const readOnly = !canEdit(a);
    const save = async (label) => { if (readOnly) { toast('Esta ficha é de outro jogador: só o mestre pode alterá-la.', 'warn'); return; } await db.tx(label || ('Editar ficha ' + a.name), t => t.put(a), { campaignId: c.id }); };
    const host = h('div');
    const sidePanel = h('div.stack');
    const drawSide = () => {
      clear(sidePanel); const d = CH.derived(a); const pb = CH.pointBreakdown(a); const val = CH.validate(a, prof);
      sidePanel.append(
        h('div.panel.sheet-hero', h('div.row', TI.views.portraitEl(a.portrait, 'portrait.big', a.name, a.category), h('div', h('h2', { style: { margin: 0 } }, a.name), h('small', [a.race, a.profession].filter(Boolean).join(' · ')))),
          h('div.row', { style: { marginTop: '.5rem' } }, h('button.btn.sm', { onclick: async () => { const n = await TI.ui.promptDlg('Renomear personagem', 'Nome do personagem', a.name || ''); if (n == null) return; const nm = String(n).trim(); if (!nm) { toast('O nome não pode ficar vazio.', 'warn'); return; } a.name = nm; await save('Renomear personagem'); rerender(); } }, 'Editar nome'), h('button.btn.sm', { onclick: async () => { const f = await TI.ui.pickFile('image/*'); if (!f) return; if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) { toast('Use PNG, JPG, WebP ou GIF.', 'warn'); return; } if (f.size > 12 * 1024 * 1024) { toast('Imagem maior que 12 MB.', 'warn'); return; } const u = URL.createObjectURL(f); const url = await portraitEditor(u); URL.revokeObjectURL(u); if (url) { a.portrait = url; await save('Retrato'); rerender(); } } }, 'Retrato'), (a.portrait && /^data:image\//.test(a.portrait)) ? h('button.btn.sm', { onclick: async () => { const url = await portraitEditor(a.portrait); if (url) { a.portrait = url; await save('Ajustar retrato'); rerender(); } } }, 'Ajustar') : null, a.portrait ? h('button.btn.sm', { onclick: async () => { a.portrait = null; await save('Remover retrato'); rerender(); } }, 'Remover') : null)),
        actorCard(a, { onOpen: () => {} }),
        h('div.panel', h('h4', 'Pontos'), h('div.ptsum',
          ...[['Total', a.pointsTotal], ['Gastos', pb.total], ['Não gastos', pb.unspent], ['Atributos', pb.attrPts], ['Secundárias', pb.secPts], ['Vantagens', pb.adv], ['Desvantagens', pb.disadv], ['Peculiaridades', pb.quirks], ['Perícias/Téc.', pb.skills], ['Magias', pb.spells], ['Modelo racial', pb.racial]].map(([k, v]) => h('div' + (k === 'Não gastos' && v < 0 ? '.bad' : ''), k, h('b', v))))),
        val.length ? h('div.panel', h('h4', 'Validação'), h('div.alerts', val.map(v => h('div.alert' + (v.level === 'erro' ? '.err' : v.level === 'pendente' ? '.pend' : ''), v.msg, v.ref ? h('small', ' · ' + v.ref) : null)))) : h('div.panel', h('h4', 'Validação'), h('p', badge('Sem erros', 'ok'))),
        h('div.panel', h('h4', 'Derivados'), h('dl.kv', ...[['PV', d.HP], ['PF', d.FP], ['Vontade', d.Will], ['Percepção', d.Per], ['Velocidade Básica', d.Speed], ['Desl. Básico', d.BasicMove], ['Deslocamento (carga)', d.Move], ['Esquiva', d.Dodge], ['Base de Carga', d.BL + ' kg'], ['Peso carregado', d.weight + ' kg'], ['Carga', d.enc.name], ['Dano GdP/GeB', d.thrust + ' / ' + d.swing]].flatMap(([k, v]) => [h('dt', k), h('dd', String(v))])),
          h('p.src', `Velocidade/Esquiva ${R.ref('sec.speed')} · BC ${R.ref('st.bl')} · Dano ${R.ref('st.damage')} · Carga ${R.ref('enc.levels')}`), d.notes.map(n => h('div.alert', n))));
    };
    const tabsEl = h('div.tabs', { role: 'tablist' });
    const body = h('div');
    const TABS = [['atributos', 'Atributos'], ['tracos', 'Vantagens e desvantagens'], ['pericias', 'Perícias e técnicas'], ['magias', 'Magias e poderes'], ['equip', 'Arsenal e inventário'], ['manual', 'Manual do personagem'], ['bio', 'Biografia e relações'], ['evolucao', 'Evolução e diário']];
    const drawTabs = () => { clear(tabsEl); TABS.forEach(([k, l]) => tabsEl.appendChild(h('button', { role: 'tab', 'aria-selected': tab === k, onclick: () => { tab = k; TI.views._sheetTab = k; drawTabs(); drawBody(); } }, l))); };
    const rerender = () => { drawSide(); drawBody(); };
    const onCh = async () => { await save(); rerender(); };

    function drawBody() {
      clear(body); const d = CH.derived(a);
      if (tab === 'atributos') {
        const attrBox = (k, cost) => h('div.attr', h('label', k), h('input', { type: 'number', value: a.attrs[k], 'aria-label': k, onchange: async (e) => { const v = Number(e.target.value); if (!Number.isInteger(v) || v < 1) { e.target.classList.add('invalid'); return; } a.attrs[k] = v; await onCh(); } }),
          h('small', `${(a.attrs[k] - 10) * cost} pts${a.racial && a.racial.attrs[k] ? ` · racial ${a.racial.attrs[k] > 0 ? '+' : ''}${a.racial.attrs[k]}` : ''}`));
        const buyRow = (k, label, per, unit) => h('tr', h('td', label), h('td.n', String(k === 'Speed' ? d.Speed : k === 'Move' ? d.BasicMove : d[k === 'Will' ? 'Will' : k])),
          h('td', h('input', { type: 'number', value: a.buy[k] || 0, style: { width: '80px' }, onchange: async (e) => { const v = Number(e.target.value); if (!Number.isInteger(v)) return; a.buy[k] = v; await onCh(); } })), h('td.n', String((a.buy[k] || 0) * per)), h('td.src', unit));
        body.append(h('div.panel', h('h3', 'Atributos primários'), h('div.attrs', attrBox('ST', 10), attrBox('DX', 20), attrBox('IQ', 20), attrBox('HT', 10)), h('p.src', 'ST/HT 10 pts, DX/IQ 20 pts por nível — ' + R.ref('attr.cost'))),
          h('div.panel', h('h3', 'Características secundárias'), h('p.muted', 'Compras independentes a partir do valor calculado; não alteram os atributos.'),
            h('table.t', h('tr', h('th', 'Característica'), h('th', 'Valor'), h('th', 'Ajuste'), h('th', 'Pts'), h('th', 'Regra')),
              buyRow('HP', 'Pontos de Vida', 2, R.ref('sec.hp')), buyRow('FP', 'Pontos de Fadiga', 3, R.ref('sec.fp')), buyRow('Will', 'Vontade', 5, R.ref('sec.will')), buyRow('Per', 'Percepção', 5, R.ref('sec.per')), buyRow('Speed', 'Velocidade Básica (em 0,25)', 5, R.ref('sec.speed')), buyRow('Move', 'Deslocamento Básico', 5, R.ref('sec.move')))),
          h('div.panel', h('h3', 'Pontuação e modelo'), form([{ k: 'pointsTotal', label: 'Pontos totais do personagem', type: 'number' }, { k: 'sm', label: 'Modificador de Tamanho', type: 'number' }, { k: 'tl', label: 'NT', type: 'number' }], a, onCh),
            c.profile === 'fenda' ? raceSelector(a, onCh) : h('p.muted', 'Modelos raciais: adicione os componentes como traços (campanha genérica).')));
      }
      if (tab === 'tracos') body.append(listEditor('Vantagens, desvantagens e peculiaridades', a.traits, [
        { k: 'name', label: 'Nome' }, { k: 'kind', label: 'Tipo', type: 'select', options: ['vantagem', 'desvantagem', 'peculiaridade', 'traço'] }, { k: 'level', label: 'Nível', type: 'number', w: 60 }, { k: 'points', label: 'Pts', type: 'number', w: 70 },
        { k: 'selfControl', label: 'Autocontrole', type: 'select', options: [['', '—'], ['6', '6'], ['9', '9'], ['12', '12'], ['15', '15']] }, { k: 'active', label: 'Efeito', type: 'select', options: ['passivo', 'ativo', 'gatilho'] }, { k: 'notes', label: 'Notas / fonte (livro p.)' }],
        () => ({ id: uid('tr'), name: '', kind: 'vantagem', points: 0, active: 'passivo' }), onCh, 'Custos inseridos pelo jogador/mestre conforme o livro; o catálogo completo não é reproduzido. Ampliações/limitações: anote o custo final e a fonte.',
        a.racial && a.racial.traits.length ? h('div', h('h4', 'Do modelo racial (já incluídos no custo racial — não somar de novo)'), h('div.chips', a.racial.traits.map(t => h('span.chip.' + (t.kind === 'vantagem' ? 'adv' : t.kind === 'desvantagem' ? 'dis' : 'quirk'), `${t.name} [${t.points}]`)))) : null, null, { actorId: a.id, kinds: ['vantagem', 'desvantagem', 'peculiaridade'] }));
      if (tab === 'pericias') {
        body.append(listEditor('Perícias', a.skills, [{ k: 'name', label: 'Perícia (Especialização)' }, { k: 'attr', label: 'Atr.', type: 'select', options: ['ST', 'DX', 'IQ', 'HT', 'Per', 'Will'], w: 70 }, { k: 'diff', label: 'Dif.', type: 'select', options: ['F', 'M', 'D', 'MD'], w: 60 }, { k: 'points', label: 'Pts', type: 'number', w: 60 },
          { k: 'bonus', label: 'Bônus', type: 'number', w: 60 }, { k: 'defaultLevel', label: 'Predef. (sem pts)', type: 'number', w: 80 }, { k: '_nh', label: 'NH', calc: (s) => { const l = CH.skillLevel(a, s, d); const rel = s.points ? R.skillRelative(Number(s.points), s.diff) : null; return l == null ? '—' : `${l} (${s.attr}${rel != null ? (rel >= 0 ? '+' : '') + rel : ''})`; } },
          { k: 'favorite', label: '★', type: 'checkbox' }, { k: 'notes', label: 'Notas/fonte' }], () => ({ id: uid('sk'), name: '', attr: 'DX', diff: 'M', points: 1 }), onCh,
          'NH = atributo + nível relativo pela Tabela de Custo das Perícias (' + R.ref('skill.cost') + '). Predefinidos: informe o NH manualmente (não somamos predefinidos automaticamente).',
          null, (s) => h('button.btn.sm', { onclick: () => TI.ui.rollDialog({ label: s.name, nh: CH.skillLevel(a, s, d) ?? 10, actorId: a.id }) }, icon('dice')), { actorId: a.id, kinds: ['pericia'] }),
          listEditor('Técnicas', a.techniques, [{ k: 'name', label: 'Técnica' }, { k: 'skillRef', label: 'Perícia base' }, { k: 'levelRel', label: 'Nível rel. à perícia', type: 'number', w: 90 }, { k: '_nh', label: 'NH', calc: (t) => { const b = (a.skills || []).find(x => x.name === t.skillRef); const l = b ? CH.skillLevel(a, b, d) : null; return l == null ? '—' : String(l + (Number(t.levelRel) || 0)); } }, { k: 'points', label: 'Pts', type: 'number', w: 60 }, { k: 'notes', label: 'Notas/fonte (ex.: MA p.)' }], () => ({ id: uid('tq'), name: '', points: 1 }), onCh, 'Técnicas do MB p.230–233 no catálogo; Artes Marciais: registro manual com página.', null, null, { actorId: a.id, kinds: ['tecnica'] }));
      }
      if (tab === 'magias') body.append(listEditor('Magias e poderes', a.spells, [{ k: 'name', label: 'Mágica/poder' }, { k: 'college', label: 'Escola' }, { k: 'attr', label: 'Atr.', type: 'select', options: ['IQ', 'Will', 'HT', 'DX'], w: 60 }, { k: 'diff', label: 'Dif.', type: 'select', options: ['D', 'MD', 'M', 'F'], w: 60 }, { k: 'points', label: 'Pts', type: 'number', w: 60 },
        { k: '_nh', label: 'NH', calc: (s) => { const l = CH.skillLevel(a, { ...s, attr: s.attr || 'IQ' }, d); return l == null ? '—' : String(l + (Number(s.aptitude) || 0)); } }, { k: 'cost', label: 'Custo (PF)' }, { k: 'time', label: 'Tempo' }, { k: 'duration', label: 'Duração' }, { k: 'maintain', label: 'Manut.' }, { k: 'notes', label: 'Pré-req./fonte' }],
        () => ({ id: uid('sp'), name: '', attr: 'IQ', diff: 'D', points: 1 }), onCh, 'Magia padrão: ' + R.ref('magic.std') + '. Custos/tempos são registrados conforme o livro ativo; gastar PF gera transação na ficha.', null,
        (s) => h('button.btn.sm', { onclick: () => TI.ui.rollDialog({ label: 'Mágica: ' + s.name, nh: CH.skillLevel(a, { ...s, attr: s.attr || 'IQ' }, d) ?? 10, actorId: a.id, onDone: async (r) => { const cost = parseInt(s.cost, 10); if (cost && await TI.ui.confirmDlg('Gastar PF', `Deduzir ${cost} PF de ${a.name}? (redução por NH alto não é automática)`, 'Deduzir')) applyVital({ actorId: a.id }, 'fp', -cost, 'mágica ' + s.name); } }) }, icon('flask')), { actorId: a.id, kinds: ['magica'] }));
      if (tab === 'equip') {
        body.append(listEditor('Armas', a.weapons, [{ k: 'name', label: 'Arma' }, { k: 'skill', label: 'Perícia' }, { k: 'damage', label: 'Dano (GeB+1, 1d+2)' }, { k: 'type', label: 'Tipo', type: 'select', options: Object.keys(R.DAMAGE_TYPES), w: 70 }, { k: '_dmg', label: 'Dano final', calc: (w) => CH.weaponDamage(a, w, d) },
          { k: 'reach', label: 'Alc.', w: 50 }, { k: 'bonus', label: 'Bônus NH (qualidade)', type: 'number', w: 60 }, { k: '_atk', label: 'NH ataque', calc: (w) => { const n = CH.weaponNH(a, w, d); return n == null ? '—' : String(n); } }, { k: 'parry', label: 'Mod. aparar (0, -1, Não)', w: 60 }, { k: '_parry', label: 'Aparar fin.', calc: (w) => { const p = CH.parryFor(a, w, d); return p == null ? '—' : String(p); } }, { k: 'minST', label: 'ST mín', type: 'number', w: 60 }, { k: 'weight', label: 'kg', type: 'number', w: 60 }, { k: 'favorite', label: '★', type: 'checkbox' }],
          () => ({ id: uid('wp'), name: '', skill: '', damage: 'GeB', type: 'corte', parry: '0' }), onCh, 'Aparar = 3 + NH/2 (' + R.ref('cmb.parry') + '). Bônus de refino (Fenda) soma no dano final.', null, null, { actorId: a.id, kinds: ['arma'] }),
          listEditor('Armaduras', a.armor, [{ k: 'name', label: 'Peça' }, { k: 'dr', label: 'RD', type: 'number', w: 60 }, { k: 'locations', label: 'Locais (ids)', type: 'tags' }, { k: 'weight', label: 'kg', type: 'number', w: 60 }, { k: 'equipped', label: 'Vestida', type: 'checkbox' }, { k: 'notes', label: 'Notas' }],
            () => ({ id: uid('ar'), name: '', dr: 1, locations: ['tronco'], equipped: true }), onCh, 'Locais: ' + R.LOCATIONS.map(l => l.id).join(', '), null, null, { actorId: a.id, kinds: ['armadura'] }),
          listEditor('Inventário', a.items, [{ k: 'name', label: 'Item' }, { k: 'qty', label: 'Qtd', type: 'number', w: 60 }, { k: 'weight', label: 'kg/un', type: 'number', w: 70 }, { k: 'cost', label: '$', type: 'number', w: 70 }, { k: 'location', label: 'Onde', type: 'select', options: ['equipado', 'carregado', 'guardado'] }, { k: 'consumable', label: 'Consumível', type: 'checkbox' }, { k: 'notes', label: 'Notas' }],
            () => ({ id: uid('it'), name: '', qty: 1, weight: 0, location: 'carregado' }), onCh, null, null,
            (it) => it.consumable ? h('button.btn.sm', { onclick: async () => { if ((it.qty || 0) <= 0) return toast('Sem unidades.', 'warn'); it.qty -= 1; await save('Consumir ' + it.name); rerender(); } }, 'Usar 1') : null),
          h('div.panel', h('h3', 'Dinheiro'), h('div.row', h('b.big', TI.ui.money(a.money)), h('button.btn.sm', { onclick: () => TI.views.ledgerDialog && TI.views.ledgerDialog({ actorId: a.id }) }, 'Lançar entrada/saída'), h('a', { href: '#/forja' }, 'Carteira e histórico na Forja'))));
      }
      if (tab === 'manual') body.append(manual(a));
      if (tab === 'bio') body.append(h('div.panel', form([{ k: 'name', label: 'Nome' }, { k: 'player', label: 'Jogador' }, { k: 'race', label: 'Raça/modelo' }, { k: 'profession', label: 'Profissão' }, { k: 'origin', label: 'Origem' }, { k: 'age', label: 'Idade' }, { k: 'affiliation', label: 'Afiliação/guilda' }, { k: 'location', label: 'Localização atual' }, { k: 'tags', label: 'Tags', type: 'tags' },
        { k: 'visibility', label: 'Visibilidade', type: 'select', options: [['grupo', 'Grupo'], ['publico', 'Público'], ['mestre', 'Somente mestre']] }, { k: 'archived', label: 'Arquivado', type: 'checkbox' },
        { k: 'description', label: 'Aparência e descrição', type: 'textarea', wide: true }, { k: 'personality', label: 'Personalidade', type: 'textarea', wide: true }, { k: 'background', label: 'Histórico', type: 'textarea', wide: true }, { k: 'notesPublic', label: 'Notas públicas', type: 'textarea', wide: true },
        { k: 'notesPrivate', label: 'Notas privadas (não entram no pacote público)', type: 'textarea', wide: true }], a, onCh)),
        listEditor('Objetivos e missões pessoais', a.goals, [{ k: 'text', label: 'Objetivo' }, { k: 'status', label: 'Status', type: 'select', options: ['aberto', 'concluído', 'abandonado'] }], () => ({ id: uid('gl'), text: '', status: 'aberto' }), onCh),
        listEditor('Relações (aliados, inimigos, vínculos, reputação)', a.relations, [{ k: 'who', label: 'Quem / facção' }, { k: 'kind', label: 'Tipo', type: 'select', options: ['aliado', 'inimigo', 'contato', 'patrono', 'dependente', 'rival', 'vínculo', 'reputação'] }, { k: 'value', label: 'Nível/valor' }, { k: 'notes', label: 'Notas' }], () => ({ id: uid('rl'), who: '', kind: 'aliado' }), onCh, 'Reputação narrativa não altera pontos automaticamente.'));
      if (tab === 'evolucao') body.append(evolution(a, save, rerender),
        listEditor('Diário pessoal', a.journal, [{ k: 'date', label: 'Data (mundo)' }, { k: 'text', label: 'Anotação' }, { k: 'visibility', label: 'Visib.', type: 'select', options: ['privado', 'grupo'] }], () => ({ id: uid('jr'), date: c.worldDate || '', text: '', visibility: 'privado' }), onCh, 'Notas pessoais não viram cânone automaticamente.'));
    }
    drawTabs(); rerender();
    host.append(pageHead(a.name, `${TI.views.CAT[a.category]}${a.isTemplate ? ' · modelo reutilizável' : ''}${a.verification ? ' · ' + a.verification : ''}`, [
      h('button.btn', { onclick: () => go(routeFor(a)) }, '← Lista'),
      h('button.btn', { onclick: async () => {
        const f = await TI.ui.pickFile('.json'); if (!f) return;
        let obj; try { obj = JSON.parse(await f.text()); } catch (e) { toast('Importação recusada: o arquivo não é um JSON válido.', 'err'); return; }
        if (!obj || obj.format !== 'taverna-infinita-ficha' || !obj.actor || typeof obj.actor.name !== 'string') { toast('Importação recusada: arquivo não é uma ficha da Taverna Infinita.', 'err'); return; }
        if (!await TI.ui.confirmDlg('Substituir esta ficha?', (obj.partial ? 'Só os STATS (atributos, vantagens, perícias, técnicas, magias, armas) de ' + a.name + ' serão atualizados; dinheiro, itens, diário e o resto ficam como estão.' : 'Os dados de ' + a.name + ' serão trocados pelos do arquivo (' + obj.actor.name + '). Retrato, dono e campanha continuam os mesmos. Dá pra desfazer com Ctrl+Z.'), 'Sim, substituir', true)) return;
        TI.ui.closeModal();
        const src = { ...obj.actor }; for (const k of ['id', 'type', 'campaignId', 'category', 'playerId', 'visibility', 'portrait', 'imported', 'mine', 'createdAt', 'updatedAt', 'schemaVersion', 'secrets', 'notesPrivate']) delete src[k];
        for (const k of Object.keys(src)) if (Array.isArray(src[k])) src[k] = src[k].map(x => (x && typeof x === 'object' && !Array.isArray(x) && !x.id) ? { ...x, id: uid(k.slice(0, 2)) } : x);
        const base = obj.partial ? db.clone(a) : CH.blankCharacter(), keep = {}; for (const k of ['id', 'type', 'campaignId', 'category', 'playerId', 'visibility', 'portrait', 'imported', 'mine', 'createdAt', 'schemaVersion', 'notesPrivate', 'secrets']) if (a[k] !== undefined) keep[k] = a[k];
        const next = { ...base, ...src, ...keep, attrs: { ...base.attrs, ...(src.attrs || {}) }, buy: { ...base.buy, ...(src.buy || {}) } };
        for (const k of Object.keys(a)) delete a[k]; Object.assign(a, next);
        await save('Importar ficha de ' + a.name); rerender(); toast('Ficha importada nesta ficha.', 'ok');
      } }, 'Importar JSON nesta ficha'),
      h('button.btn', { onclick: () => window.print() }, icon('print'), 'Imprimir'),
      h('button.btn', { onclick: () => TI.ui.download(`ficha-${a.name.replace(/\W+/g, '_')}.json`, JSON.stringify({ format: 'taverna-infinita-ficha', version: 1, exportedAt: db.now(), actor: { ...a, notesPrivate: undefined, secrets: undefined } }, null, 1)) }, 'Exportar ficha'),
      onlinePlayer() ? null : h('button.btn', { onclick: async () => { const copy = { ...db.clone(a), id: uid('actor'), name: a.name + ' (cópia)', hpCur: null, fpCur: null, conditions: [], history: [{ at: db.now(), text: 'Duplicado de ' + a.name }] }; await db.tx('Duplicar ' + a.name, t => t.put(copy), { campaignId: c.id }); go(routeFor(copy) + '/' + copy.id); } }, 'Duplicar'),
      canDelete(a) ? h('button.btn.danger', { onclick: () => removeActor(a) }, 'Apagar personagem') : null]),
      h('div.sheet', sidePanel, h('div', tabsEl, body)));
    if (readOnly) {
      const lock = () => { host.querySelectorAll('input, select, textarea').forEach((e) => { e.disabled = true; }); host.querySelectorAll('button').forEach((b) => { if (b.closest('.tabs') || b.getAttribute('role') === 'tab' || ['← Lista', 'Imprimir', 'Exportar ficha'].includes(b.textContent.trim())) return; b.disabled = true; }); };
      new MutationObserver(lock).observe(host, { childList: true, subtree: true }); lock();
      host.prepend(h('div.panel', h('b', 'Somente leitura. '), 'Esta ficha é de outro jogador. Só o dono dela e o mestre podem alterá-la.'));
    }
    return host;
  }

  async function removeActor(a) {
    const c = campaign();
    const refs = db.all('encounter', c.id).filter(e => e.participants.some(p => p.actorId === a.id || p.templateId === a.id));
    await TI.ui.deleteRecord(a, { warn: refs.length ? `Está em ${refs.length} encontro(s).` : '', after: () => go(routeFor(a)) });
  }

  /** Editor de lista genérico (tabela compacta). */
  function listEditor(title, arr, cols, make, onCh, help, extraTop, rowAction, catalog) {
    const panel = h('div.panel', h('div.row.between', h('h3', title), h('div.row', catalog ? h('button.btn.sm.primary', { onclick: () => TI.views.catalogPicker(catalog.actorId, catalog.kinds) }, icon('book'), 'Do catálogo') : null, h('button.btn.sm', { onclick: async () => { arr.push(make()); await onCh(); } }, icon('plus'), 'Manual'))), help ? h('p.src', help) : null, extraTop || null);
    if (!arr.length) { panel.appendChild(h('p.muted', 'Nenhum registro.')); return panel; }
    const tbl = h('table.t.ed', h('tr.ed-h', h('th', ''), cols.map(c => h('th', c.label)), h('th', '')));
    arr.forEach((row, i) => {
      tbl.appendChild(h('tr', h('td.ed-del', h('button.btn.sm.danger', { 'aria-label': 'Apagar linha ' + (i + 1), onclick: async () => { const nm = row.name || row.text || row.label || 'esta linha'; if (!await TI.ui.confirmDlg('Apagar ' + nm + '?', 'A linha será removida da ficha.', 'Sim, apagar', true)) return; TI.ui.closeModal(); arr.splice(i, 1); await onCh(); } }, 'Apagar')), cols.map(col => {
        if (col.calc) return h('td.n', { 'data-label': col.label }, col.calc(row));
        let inp; const v = row[col.k];
        if (col.type === 'select') inp = h('select', (col.options || []).map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return h('option', { value: ov, selected: String(ov) === String(v ?? '') }, ol); }));
        else if (col.type === 'checkbox') inp = h('input', { type: 'checkbox', checked: !!v });
        else inp = h('input', { type: col.type === 'number' ? 'number' : 'text', value: col.type === 'tags' ? (v || []).join(', ') : (v ?? '') });
        if (col.w) inp.style.width = col.w + 'px';
        inp.setAttribute('aria-label', col.label);
        inp.addEventListener('change', async () => {
          let nv = col.type === 'checkbox' ? inp.checked : col.type === 'number' ? (inp.value === '' ? null : Number(inp.value)) : col.type === 'tags' ? inp.value.split(',').map(s => s.trim()).filter(Boolean) : inp.value;
          if (col.k === 'selfControl') nv = nv ? Number(nv) : null;
          if (col.type === 'number' && nv != null && Number.isNaN(nv)) { inp.classList.add('invalid'); return; }
          row[col.k] = nv; await onCh();
        });
        return h('td', { 'data-label': col.label }, inp);
      }), h('td', h('div.row', rowAction ? rowAction(row) : null))));
    });
    panel.appendChild(h('div.scroll-x', tbl)); return panel;
  }

  function raceSelector(a, onCh) {
    const F = TI.fenda; const box = h('div.stack', h('h4', 'Modelo racial (perfil Fenda)'));
    const sel = h('select', h('option', { value: '' }, '— sem modelo —'), F.RACES.map(r => h('option', { value: r.id, selected: a.raceTemplateId === r.id }, r.name)));
    const prev = h('div');
    const decisions = db.all('decision', campaign().id);
    const showPrev = () => {
      clear(prev); const r = F.RACES.find(x => x.id === sel.value); if (!r) return;
      const au = F.raceAudit(r); const dec = decisions.find(x => x.ruleId === 'fenda.races.' + r.id);
      const approved = dec && dec.status === 'decidida' && dec.approvedPoints != null ? Number(dec.approvedPoints) : null;
      prev.append(h('table.t', h('tr', h('th', 'Componente'), h('th', 'Pts')), r.components.map(cp => h('tr', h('td', cp.attr ? `${cp.attr} ${cp.value > 0 ? '+' : ''}${cp.value}` : `${cp.name} (${cp.kind})`), h('td.n', cp.points)))),
        h('p', `Declarado no PDF: ${au.declared == null ? 'não declarado' : au.declared} · Soma calculada: ${au.calculated} · `, au.status === 'confere' ? badge('confere', 'ok') : badge('divergência pendente', 'warn'), h('small.src', ` FENDA p.${r.page}`)),
        r.ambiguous ? h('p.alert.pend', r.ambiguous) : null,
        approved != null ? h('p.alert', `Decisão do mestre: usar ${approved} pontos.`) : au.status !== 'confere' ? h('p.alert.pend', 'Sem decisão registrada: o modelo pode ser aplicado como rascunho, mas a ficha não será declarada validada.') : null);
    };
    sel.onchange = showPrev; showPrev();
    box.append(h('div.row', sel, h('button.btn.sm', { onclick: async () => {
      const r = F.RACES.find(x => x.id === sel.value);
      if (!r) { Object.assign(a, CH.removeRace(a)); a.history.push({ at: db.now(), text: 'Modelo racial removido' }); await onCh(); return; }
      const au = F.raceAudit(r); const dec = decisions.find(x => x.ruleId === 'fenda.races.' + r.id);
      const approved = dec && dec.status === 'decidida' && dec.approvedPoints != null ? Number(dec.approvedPoints) : null;
      const pts = approved != null ? approved : (au.declared != null ? au.declared : au.calculated);
      if (!await TI.ui.confirmDlg('Aplicar ' + r.name, `Componentes vão para a camada racial (separada dos ajustes pessoais). Custo racial: ${pts} pontos. O modelo anterior é substituído, sem cobrança dupla.`, 'Aplicar')) return;
      Object.assign(a, CH.applyRace(a, { ...r, declared: pts }, pts)); a.raceStatus = (au.status === 'confere' || approved != null) ? 'ok' : 'pendente';
      a.history.push({ at: db.now(), text: `Modelo racial ${r.name} aplicado (${pts} pts; ${a.raceStatus})` }); await onCh();
    } }, 'Aplicar modelo')), prev);
    return box;
  }

  function evolution(a, save, rerender) {
    const c = campaign(); const pb = CH.pointBreakdown(a);
    return h('div.panel', h('h3', 'Evolução'), h('p', `Total ${a.pointsTotal} · gastos ${pb.total} · não gastos ${pb.unspent}`),
      h('div.row', h('button.btn', { onclick: async () => {
        const v = await TI.ui.promptDlg('Conceder pontos', 'Pontos de personagem ganhos (ex.: 3)', '');
        const n = Number(v); if (!v || !Number.isInteger(n)) return;
        const note = await TI.ui.promptDlg('Motivo', 'Motivo / sessão', c.activeSessionId ? (db.get(c.activeSessionId) || {}).title : '');
        a.pointsTotal += n; a.history.push({ at: db.now(), text: `+${n} pontos: ${note || ''}`, points: n, sessionId: c.activeSessionId || null }); await save(`Conceder ${n} pts a ${a.name}`); rerender();
      } }, 'Conceder pontos'), h('button.btn', { onclick: async () => { const snap = db.clone(a); delete snap.history; await db.tx('Snapshot de ' + a.name, t => t.create('snapshot', { campaignId: c.id, actorId: a.id, at: db.now(), sessionId: c.activeSessionId || null, data: snap, visibility: 'mestre' }), { campaignId: c.id }); toast('Snapshot salvo.', 'ok'); } }, 'Salvar snapshot da ficha')),
      h('h4', 'Histórico'), h('ul.log', (a.history || []).slice().reverse().map(e => h('li', h('time', TI.ui.fmtDate(e.at)), e.text))),
      h('h4', 'Snapshots'), h('ul.log', db.all('snapshot', c.id).filter(s => s.actorId === a.id).map(s => h('li', h('time', TI.ui.fmtDate(s.at)), `${s.data.pointsTotal} pts · PV ${s.data.hpCur ?? 'cheio'}`))));
  }

  /* ---------- Manual operacional dinâmico ---------- */
  function manual(a) {
    const d = CH.derived(a); const box = h('div.stack');
    const bestParry = Math.max(...(a.weapons || []).map(w => CH.parryFor(a, w, d) ?? -1), -1);
    const shieldS = (a.skills || []).find(s => /escudo/i.test(s.name)); const block = shieldS ? 3 + Math.floor((CH.skillLevel(a, shieldS, d) || 0) / 2) : null;
    box.append(h('div.parchment', h('h2', 'Como jogar com ' + a.name), h('p', 'Este manual é gerado da sua ficha. Em GURPS você joga 3 dados (3d6) e precisa tirar um valor ', h('b', 'menor ou igual'), ' ao seu nível de habilidade (NH). Quanto menor, melhor. 3–4 são sempre sucesso crítico; 17–18 sempre falham.'), h('p.src', R.ref('roll.crit'))));
    box.append(h('div.panel', h('h3', 'Seus números de bolso'),
      h('div.howto', h('b', `Esquiva ${d.Dodge}`), ` — role 3d ≤ ${d.Dodge} para escapar de um ataque. Já inclui carga (${d.enc.name}). ${d.notes.join(' ')}`),
      bestParry >= 0 ? (() => { const bw = (a.weapons || []).map(w => ({ w, b: CH.parryBreakdown(a, w, d) })).filter(x => x.b).sort((x, y) => y.b.total - x.b.total)[0]; const b = bw.b;
        return h('div.howto', h('b', `Aparar ${bestParry}`), ` — com ${bw.w.name}: 3 + ${b.half} (NH ${b.nh} ÷ 2)${b.mod ? ` ${b.mod > 0 ? '+' : '−'} ${Math.abs(b.mod)} (modificador da arma)` : ''}${b.cr ? ` + ${b.cr} (Reflexos em Combate)` : ''}${b.ext ? ` + ${b.ext} (Defesas Ampliadas)` : ''} = ${b.total}.`); })() : null,
      block ? h('div.howto', h('b', `Bloqueio ${block}`), ' — com escudo (3 + NH Escudo/2).') : null,
      h('div.howto', h('b', `Deslocamento ${d.Move} m/s`), ` — quanto você anda numa manobra Deslocamento. Passo em outras manobras.`),
      h('div.howto', h('b', `PV ${d.hpCur}/${d.HP} · PF ${d.fpCur}/${d.FP}`), ` — abaixo de ${Math.ceil(d.HP / 3)} PV você cambaleia (Desl. e Esquiva à metade). Em 0 PV ou menos, teste HT (${d.HT}) a cada turno para não desmaiar.`),
      h('div.howto', h('b', `Vontade ${d.Will} · Percepção ${d.Per}`), ' — testes de medo/resistência mental e de notar coisas.')));
    const atk = (a.weapons || []).map(w => { const nh = CH.weaponNH(a, w, d); return h('tr', h('td', w.name), h('td.n', nh ?? '—'), h('td', `${CH.weaponDamage(a, w, d)} ${w.type || ''}`), h('td', w.reach || ''), h('td', nh == null ? h('span.badge.warn', 'sem perícia vinculada') : h('button.btn.sm', { onclick: () => TI.ui.rollDialog({ label: `${a.name}: ${w.name}`, nh, actorId: a.id }) }, 'Atacar'))); });
    box.append(h('div.panel', h('h3', 'Atacar'), atk.length ? h('table.t', h('tr', h('th', 'Arma'), h('th', 'NH'), h('th', 'Dano'), h('th', 'Alcance'), h('th', '')), atk) : h('p.muted', 'Nenhuma arma cadastrada.'),
      h('p', 'Opções de manobra que mudam seu ataque:'), h('ul', R.MANEUVERS.filter(m => ['ataque', 'ataque_total', 'avancar_atacar', 'fintar', 'avaliar', 'defesa_total'].includes(m.id)).map(m => h('li', h('b', m.name), `: defesa ${m.defense}; movimento ${m.move}. ${m.note || ''}`))), h('p.src', R.ref('cmb.maneuvers'))));
    const sk = (a.skills || []).map(s => ({ s, nh: CH.skillLevel(a, s, d) })).filter(x => x.nh != null).sort((x, y) => y.nh - x.nh);
    box.append(h('div.panel', h('h3', 'Suas perícias, da mais forte à mais fraca'), sk.length ? h('table.t', h('tr', h('th', 'Perícia'), h('th', 'NH'), h('th', 'Chance'), h('th', '')), sk.map(({ s, nh }) => h('tr', h('td', s.name), h('td.n', nh), h('td.n', Math.round(TI.dice.successChance(nh) * 100) + '%'), h('td', h('button.btn.sm', { onclick: () => TI.ui.rollDialog({ label: s.name, nh, actorId: a.id }) }, 'Testar'))))) : h('p.muted', 'Sem perícias.')));
    const sc = (a.traits || []).filter(t => t.selfControl);
    if (sc.length) box.append(h('div.panel', h('h3', 'Desvantagens com autocontrole'), h('p', 'Quando a situação provocar a desvantagem, role 3d contra o número de autocontrole. Falhou: você cede.'), h('ul', sc.map(t => h('li', `${t.name} — autocontrole ${t.selfControl} (${Math.round(TI.dice.successChance(t.selfControl) * 100)}%)`)))));
    return box;
  }

  route('acoes', { title: 'Ações', render: () => {
    const mine = TI.views.actors('aventureiro').filter(a => !a.archived);
    if (!mine.length) return TI.ui.emptyState('Sem personagem', 'Crie sua ficha primeiro.', h('button.btn.primary', { onclick: () => go('aventureiros') }, 'Criar'));
    const pick = h('select', mine.map(a => h('option', { value: a.id }, a.name))); const out = h('div');
    const draw = () => { clear(out); out.appendChild(manual(db.get(pick.value))); };
    pick.onchange = draw; draw();
    return h('div.stack', pageHead('Ações do personagem', 'O que você pode fazer agora, calculado pela ficha.'), h('label.field', h('span', 'Personagem'), pick), out);
  } });

  Object.assign(TI.views, { actorCard, applyVital, sheet, listEditor, newCharacter, routeFor, addCondition, damageQuick, CONDITIONS });
})(typeof self !== 'undefined' ? self : globalThis);
