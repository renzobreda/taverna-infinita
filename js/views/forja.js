/* Taverna Infinita — Arsenal e Forja: carteiras/tesouraria, inventários, lojas e Forja de refino (perfil Fenda). */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, pageHead, badge, form, modal, closeModal, clear, money } = TI.ui, db = TI.db, CH = TI.character, F = TI.fenda;
  const uid = db.uid;

  route('forja', { title: 'Arsenal e Forja', render: () => {
    const c = campaign(); const gm = isGM();
    const tab = TI.views._fgTab || (c.profile === 'fenda' && gm ? 'forja' : 'carteiras');
    const tabs = h('div.tabs', [['carteiras', 'Carteiras e tesouraria'], ['inventario', 'Inventários'], ['lojas', 'Lojas e serviços'], ['forja', 'Forja (refino)']].map(([k, l]) => h('button', { 'aria-selected': tab === k, onclick: () => { TI.views._fgTab = k; TI.views.render(); } }, l)));
    let body = tab === 'carteiras' ? wallets(c, gm) : tab === 'inventario' ? inventories(c) : tab === 'lojas' ? shops(c, gm) : forge(c, gm);
    // celular: tabelas viram cartões (rótulo do cabeçalho em cima de cada valor)
    body.querySelectorAll('table.t').forEach((tbl) => {
      const hr = tbl.querySelector('tr'), hs = hr && hr.querySelector('th') ? [...hr.children].map((x) => x.textContent.trim()) : [];
      if (!hs.length) return; tbl.classList.add('ed'); hr.classList.add('ed-h');
      tbl.querySelectorAll('tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (td.tagName === 'TD' && hs[i]) td.setAttribute('data-label', hs[i]); }));
    });
    return h('div.stack', pageHead(gm ? 'Arsenal e Forja' : 'Inventário', 'Dinheiro, equipamentos, comércio e refino com transações atômicas e desfazer.'), tabs, body);
  } });

  /* ---------- Carteiras ---------- */
  function wallets(c, gm) {
    const party = TI.views.actors('aventureiro').filter(a => !a.archived);
    const ledger = db.all('ledger', c.id).filter(l => gm || l.visibility !== 'mestre').sort((a, b) => a.at < b.at ? 1 : -1);
    const treasury = ledger.filter(l => l.treasury).reduce((s, l) => s + l.amount, 0);
    const inc = ledger.filter(l => l.amount > 0).reduce((s, l) => s + l.amount, 0), out = ledger.filter(l => l.amount < 0).reduce((s, l) => s + l.amount, 0);
    const vault = h('div.panel.vault', h('div.vault-ic', icon('chest')), h('div', h('h4', 'Tesouraria do grupo'), h('p.big.gold', money(treasury)),
      h('div.row', h('button.btn.sm', { onclick: () => ledgerDialog({ treasury: true }) }, 'Lançar'), h('button.btn.sm', { onclick: () => splitLoot(party) }, 'Dividir espólio'))));
    const purses = party.map(a => h('div.panel.purse', h('div.top', TI.views.portraitEl(a.portrait, null, a.name, a.category), h('div', h('h4', a.name), h('small', `Custo de vida: ${c.profile === 'fenda' ? F.PROFILE.costOfLivingNote + ' (inicial)' : 'definir na campanha'}`))),
      h('p.big.gold', money(a.money)), h('div.row', h('button.btn.sm', { onclick: () => ledgerDialog({ actorId: a.id }) }, 'Lançar'), h('button.btn.sm', { onclick: () => transferDialog(a) }, 'Transferir'))));
    const totals = ledger.length ? h('div.row.totals', h('span.chip.in', icon('plus'), ' Entradas ', money(inc)), h('span.chip.out', ' Saídas ', money(out))) : null;
    return h('div.stack', h('div.vault-grid', vault, purses),
      h('div.panel', h('h4', 'Histórico financeiro'), totals, ledger.length ? h('table.t', h('tr', ['Quando', 'Conta', 'Tipo', 'Valor', 'Nota', ''].map(x => h('th', x))), ledger.slice(0, 200).map(l => h('tr', h('td', TI.ui.fmtDate(l.at)), h('td', l.treasury ? 'Tesouraria' : (db.get(l.actorId) || {}).name || '—'), h('td', l.kind), h('td.n', { style: { color: l.amount < 0 ? 'var(--err)' : 'var(--ok)' } }, money(l.amount)), h('td', l.note || ''), h('td', gm ? h('button.btn.sm.danger', { onclick: () => TI.ui.deleteRecord({ ...l, name: 'este lançamento' }, { warn: 'Apagar o lançamento não devolve nem retira dinheiro do saldo.' }) }, 'Apagar') : null)))) : h('p.muted', 'Sem lançamentos.')));
  }
  /** Lançamento validado: nunca deixa a operação pela metade (saldo e histórico na mesma transação). */
  function ledgerDialog(target) {
    const c = campaign(); const amt = h('input', { type: 'number', step: '0.01' }); const kind = h('select', ['entrada', 'saída', 'compra', 'venda', 'custo de vida', 'adiantamento', 'dívida', 'recompensa', 'despesa'].map(k => h('option', k))); const note = h('input', { placeholder: 'Descrição' });
    modal('Lançamento financeiro', h('div.form-grid', h('label.field', h('span', 'Tipo'), kind), h('label.field', h('span', 'Valor ($)'), amt), h('label.field.wide', h('span', 'Nota'), note)), [h('button.btn.primary', { onclick: async () => {
      let v = Number(amt.value); if (!v || Number.isNaN(v)) return toast('Informe um valor.', 'warn');
      if (['saída', 'compra', 'custo de vida', 'despesa'].includes(kind.value)) v = -Math.abs(v); else if (['entrada', 'venda', 'recompensa', 'adiantamento'].includes(kind.value)) v = Math.abs(v);
      closeModal();
      await db.tx(`${kind.value} ${money(v)}`, t => {
        if (target.actorId) { const a = t.get(target.actorId); if ((a.money || 0) + v < 0 && !confirm('Saldo ficará negativo. Continuar?')) throw new Error('cancelado'); a.money = Math.round(((a.money || 0) + v) * 100) / 100; t.put(a); }
        t.create('ledger', { campaignId: c.id, actorId: target.actorId || null, treasury: !!target.treasury, amount: v, kind: kind.value, note: note.value, at: db.now(), sessionId: c.activeSessionId || null, visibility: 'grupo' });
      }, { campaignId: c.id }).catch(e => toast(e.message, 'warn'));
    } }, 'Lançar')]);
  }
  function transferDialog(from) {
    const c = campaign(); const to = h('select', TI.views.actors().filter(a => a.id !== from.id).map(a => h('option', { value: a.id }, a.name)).concat([h('option', { value: '__t' }, 'Tesouraria')])); const amt = h('input', { type: 'number', step: '0.01' });
    modal('Transferir de ' + from.name, h('div.form-grid', h('label.field', h('span', 'Para'), to), h('label.field', h('span', 'Valor'), amt)), [h('button.btn.primary', { onclick: async () => {
      const v = Math.abs(Number(amt.value) || 0); if (!v) return; const a = db.get(from.id); if ((a.money || 0) < v) return toast('Saldo insuficiente.', 'warn'); closeModal();
      await db.tx(`Transferência ${money(v)}`, t => { const x = t.get(from.id); x.money -= v; t.put(x); t.create('ledger', { campaignId: c.id, actorId: from.id, amount: -v, kind: 'transferência', note: 'para ' + (to.value === '__t' ? 'tesouraria' : (db.get(to.value) || {}).name), at: db.now(), visibility: 'grupo' });
        if (to.value === '__t') t.create('ledger', { campaignId: c.id, treasury: true, amount: v, kind: 'transferência', note: 'de ' + from.name, at: db.now(), visibility: 'grupo' }); else { const y = t.get(to.value); y.money = (y.money || 0) + v; t.put(y); t.create('ledger', { campaignId: c.id, actorId: y.id, amount: v, kind: 'transferência', note: 'de ' + from.name, at: db.now(), visibility: 'grupo' }); } }, { campaignId: c.id });
    } }, 'Transferir')]);
  }
  function splitLoot(party) {
    const c = campaign(); const total = h('input', { type: 'number' }); const rows = party.map(a => ({ a, inp: h('input', { type: 'number', value: 0, style: { width: '100px' } }) }));
    const even = () => { const v = Number(total.value) || 0; const each = Math.floor((v / party.length) * 100) / 100; rows.forEach(r => r.inp.value = each); };
    modal('Dividir espólio (manual)', h('div.stack', h('div.row', h('label.field', h('span', 'Total'), total), h('button.btn.sm', { onclick: even }, 'Sugerir partes iguais')), h('table.t', rows.map(r => h('tr', h('td', r.a.name), h('td', r.inp))))), [h('button.btn.primary', { onclick: async () => {
      const parts = rows.map(r => ({ a: r.a, v: Number(r.inp.value) || 0 })).filter(p => p.v); const sum = parts.reduce((s, p) => s + p.v, 0); if (Math.abs(sum - (Number(total.value) || 0)) > 0.01 && !await TI.ui.confirmDlg('Soma diferente', `As partes somam ${money(sum)}, diferente do total. Continuar?`, 'Continuar')) return; closeModal();
      await db.tx('Divisão de espólio', t => parts.forEach(p => { const x = t.get(p.a.id); x.money = (x.money || 0) + p.v; t.put(x); t.create('ledger', { campaignId: c.id, actorId: x.id, amount: p.v, kind: 'espólio', note: 'divisão', at: db.now(), visibility: 'grupo' }); }), { campaignId: c.id });
    } }, 'Distribuir')]);
  }

  function inventories(c) {
    const people = TI.views.actors().filter(a => (a.items || []).length || (a.weapons || []).length || (a.armor || []).length);
    const gaugeEl = (v, m, label) => { const R = 46, CIRC = 2 * Math.PI * R, arc = CIRC * .75, p = m ? Math.max(0, Math.min(1, v / m)) : 0, g = h('div.gauge', { 'aria-hidden': 'true' }); g.innerHTML = `<svg viewBox="0 0 120 120"><circle class="gt" cx="60" cy="60" r="${R}" stroke-dasharray="${arc} ${CIRC}" transform="rotate(135 60 60)"/><circle class="gv" cx="60" cy="60" r="${R}" style="stroke:${p > 1 ? 'var(--err)' : 'var(--brass)'}" stroke-dasharray="${arc * p} ${CIRC}" transform="rotate(135 60 60)"/></svg><div class="gtx"><b class="fr">${v}</b><span>/ ${m}</span><small>${label}</small></div>`; return g; };
    const row = (ic, name, meta, kg) => h('div.invrow', h('span.ico', icon(ic)), h('div', h('b', name), h('small', meta)), h('span.num.kg', kg + ' kg'));
    return h('div.stack', people.map(a => { const d = CH.derived(a);
      const rows = (a.weapons || []).map(w => row('sword', 'Arma: ' + w.name, `1 · arma · ${w.quality || '—'}${w.refineLevel ? ' +' + w.refineLevel : ''}${w.destroyed ? ' (destruída)' : w.needsRepair ? ' (precisa reparo)' : ''}`, w.weight || 0))
        .concat((a.armor || []).map(w => row('shield', 'Armadura: ' + w.name, `1 · ${w.equipped ? 'vestida' : 'guardada'} · ${w.quality || '—'}${w.refineLevel ? ' +' + w.refineLevel : ''}`, w.weight || 0)))
        .concat((a.items || []).map(i => row(i.consumable ? 'flask' : 'chest', i.name, `${i.qty} · ${i.location || '—'}${i.consumable ? ' · consumível' : ''}`, i.weight)));
      return h('div.panel.invpanel', h('div.invhead', TI.views.portraitEl(a.portrait, null, a.name, a.category), h('div.grow', h('h3', a.name), h('small', `Carga: ${d.weight} kg / BC ${d.BL} kg — ${d.enc.name}`)), gaugeEl(d.weight, d.BL, 'kg')), h('div.invlist', rows)); }));
  }

  /* ---------- Lojas ---------- */
  function shops(c, gm) {
    const list = db.all('shop', c.id).filter(s => gm || s.visibility !== 'mestre');
    return h('div.stack', gm ? h('button.btn.primary', { onclick: async () => { const n = await TI.ui.promptDlg('Nova loja/serviço', 'Nome', ''); if (!n) return; await db.tx('Nova loja', t => t.create('shop', { campaignId: c.id, name: n, ownerId: null, factionId: null, services: '', stock: [], visibility: 'grupo', priceNote: 'Preços e disponibilidade definidos pelo mestre (sem tabela canônica gerada).' }), { campaignId: c.id }); } }, icon('plus'), 'Nova loja/serviço') : null,
      list.length ? list.map(s => h('div.panel', h('div.row.between', h('h3', s.name), h('small', [(db.get(s.ownerId) || {}).name, (db.get(s.factionId) || {}).name].filter(Boolean).join(' · ')), gm ? h('button.btn.sm.danger', { onclick: () => TI.ui.deleteRecord(s) }, 'Apagar loja') : null), h('p.src', s.priceNote || ''),
        gm ? TI.views.listEditor('Estoque', s.stock, [{ k: 'name', label: 'Item' }, { k: 'price', label: '$', type: 'number', w: 80 }, { k: 'qty', label: 'Estoque', type: 'number', w: 70 }, { k: 'quality', label: 'Qualidade', type: 'select', options: ['comum', 'boa', 'excelente', 'inferior'] }, { k: 'weight', label: 'kg', type: 'number', w: 60 }, { k: 'availability', label: 'Disponibilidade/prazo' }],
          () => ({ id: uid('st'), name: '', price: 0, qty: 1, quality: 'comum' }), async () => { await db.tx('Estoque', t => t.put(s), { campaignId: c.id }); }, null, gm ? form([{ k: 'ownerId', label: 'Dono (NPC)', type: 'select', options: [['', '—']].concat(TI.views.actors('habitante').map(a => [a.id, a.name])) }, { k: 'factionId', label: 'Guilda', type: 'select', options: [['', '—']].concat(db.all('faction', c.id).map(f => [f.id, f.name])) }, { k: 'services', label: 'Serviços (reparo, alquimia, encomenda…)' }], s, async () => { await db.tx('Loja', t => t.put(s), { campaignId: c.id }); }) : null,
          (it) => h('button.btn.sm', { onclick: () => buy(s, it) }, 'Vender a…')) : h('table.t', s.stock.map(it => h('tr', h('td', it.name), h('td.n', money(it.price)), h('td', it.quality), h('td.n', it.qty)))))) : TI.ui.emptyState('Nenhuma loja', 'Associe lojas e serviços a NPCs e guildas.'));
  }
  function buy(s, it) {
    const c = campaign(); const buyer = h('select', TI.views.actors('aventureiro').map(a => h('option', { value: a.id }, `${a.name} (${money(a.money)})`))); const qty = h('input', { type: 'number', value: 1, min: 1 });
    modal('Vender ' + it.name, h('div.form-grid', h('label.field', h('span', 'Comprador'), buyer), h('label.field', h('span', 'Quantidade'), qty)), [h('button.btn.primary', { onclick: async () => {
      const n = Math.max(1, Number(qty.value) || 1); const cost = n * (Number(it.price) || 0); const a = db.get(buyer.value);
      if ((it.qty || 0) < n) return toast('Estoque insuficiente.', 'warn'); if ((a.money || 0) < cost) return toast(`Saldo insuficiente (${money(a.money)} < ${money(cost)}).`, 'warn'); closeModal();
      await db.tx(`Compra: ${n}× ${it.name}`, t => { const x = t.get(a.id); x.money -= cost; x.items = (x.items || []).concat({ id: uid('it'), name: it.name, qty: n, weight: it.weight || 0, cost: it.price, quality: it.quality, location: 'carregado' }); t.put(x); const sh = t.get(s.id); sh.stock.find(y => y.id === it.id).qty -= n; t.put(sh); t.create('ledger', { campaignId: c.id, actorId: a.id, amount: -cost, kind: 'compra', note: `${n}× ${it.name} (${s.name})`, at: db.now(), visibility: 'grupo' }); }, { campaignId: c.id });
    } }, 'Confirmar venda')]);
  }

  /* ---------- Forja de refino (somente perfil Fenda) ---------- */
  function forge(c, gm) {
    if (c.profile !== 'fenda') return h('div.panel', h('h3', 'Forja de refino indisponível nesta campanha'), h('p', 'O sistema de refino é regra da mesa do perfil Fenda (FENDA p.6–7) e não se aplica a campanhas GURPS genéricas. Crie uma campanha Fenda para usá-lo.'));
    const decs = Object.fromEntries(db.all('decision', c.id).map(d => [d.ruleId, d]));
    const table = h('div.panel', h('h3', 'Tabela de refino'), h('p.src', 'FENDA p.6–7. Armas: bônus de dano. Armaduras: bônus de RD. O bônus é o do nível atual (não cumulativo).'),
      h('table.t', h('tr', ['Nível', 'Metal', 'Bônus', 'Multiplicador', 'Mão de obra', 'Redutor de NH'].map(x => h('th', x))), F.REFINE.map(r => h('tr', h('td', '+' + r.level), h('td', r.metal), h('td', '+' + r.bonus), h('td', '×' + String(r.mult).replace('.', ',')), h('td', `${r.labor[0]}%–${r.labor[1]}%`), h('td', 'NH' + r.nhMod)))),
      h('p', 'Qualidade comum ou boa: até +2 · excelente: até +5 · inferior: não pode ser refinada.'),
      h('div.alerts', ['fenda.refine.margem34', 'fenda.refine.price', 'fenda.refine.level0loss', 'fenda.refine.precedence'].map(id => { const d = decs[id]; return h('div.alert' + (d && d.status === 'decidida' ? '' : '.pend'), (F.PENDING.find(p => p.id === id) || {}).question, ' — ', d && d.status === 'decidida' ? h('b', 'Decisão: ' + d.decision) : h('a', { href: '#/biblioteca/decisoes' }, 'pendente de decisão')); })));
    if (!gm) return h('div.stack', table);
    const owners = TI.views.actors().filter(a => (a.weapons || []).length || (a.armor || []).length);
    const attempts = db.all('refine', c.id).sort((a, b) => a.at < b.at ? 1 : -1);
    return h('div.stack', h('div.grid2', h('div.panel', h('h3', 'Nova tentativa de refino'), owners.length ? refineWizard(c, owners, decs) : h('p.muted', 'Cadastre armas/armaduras nas fichas (com qualidade e preço base).')), table),
      h('div.panel', h('h3', 'Histórico de fabricação e refino'), attempts.length ? h('table.t', h('tr', ['Quando', 'Item', 'Alvo', 'NH ef.', 'Rolagem', 'Resultado', 'Custo'].map(x => h('th', x))), attempts.map(a => h('tr', h('td', TI.ui.fmtDate(a.at)), h('td', a.itemName), h('td', '+' + a.target), h('td.n', a.effNH), h('td', a.roll ? `${a.roll.total} (${a.roll.margin >= 0 ? '+' : ''}${a.roll.margin})` : '—'), h('td', a.outcomeText), h('td.n', money(a.cost))))) : h('p.muted', 'Nenhuma tentativa.')));
  }

  function refineWizard(c, owners, decs) {
    const st = TI.views._rf || (TI.views._rf = { ownerId: owners[0].id, itemKey: '', smithId: '', smithNH: 12, price: '', ownOre: false, laborPct: null, payer: 'owner' });
    const owner = db.get(st.ownerId) || owners[0];
    const itemsList = (owner.weapons || []).map(w => ['w:' + w.id, 'Arma: ' + w.name, w]).concat((owner.armor || []).map(a => ['a:' + a.id, 'Armadura: ' + a.name, a]));
    const cur = itemsList.find(x => x[0] === st.itemKey) || itemsList[0]; if (cur) st.itemKey = cur[0];
    const item = cur && cur[2]; const isArmor = st.itemKey.startsWith('a:');
    const smiths = TI.views.actors().filter(a => (a.skills || []).some(s => /ferreir|armeir|forja/i.test(s.name)));
    const re = () => TI.views.render();
    const box = h('div.stack',
      h('div.form-grid', h('label.field', h('span', 'Dono'), h('select', { onchange: (e) => { st.ownerId = e.target.value; st.itemKey = ''; re(); } }, owners.map(a => h('option', { value: a.id, selected: a.id === owner.id }, a.name)))),
        h('label.field', h('span', 'Item'), h('select', { onchange: (e) => { st.itemKey = e.target.value; re(); } }, itemsList.map(x => h('option', { value: x[0], selected: x[0] === st.itemKey }, x[1]))))));
    if (!item) return box;
    const editItem = async (k, v) => { await db.tx('Item: ' + k, t => { const a = t.get(owner.id); const arr = isArmor ? a.armor : a.weapons; const it = arr.find(x => x.id === item.id); it[k] = v; t.put(a); }, { campaignId: c.id }); };
    box.append(h('div.form-grid',
      h('label.field', h('span', 'Qualidade'), h('select', { onchange: (e) => editItem('quality', e.target.value) }, h('option', { value: '' }, '—'), ['inferior', 'comum', 'boa', 'excelente'].map(q => h('option', { selected: item.quality === q }, q)))),
      h('label.field', h('span', 'Preço base ($)'), h('input', { type: 'number', value: item.basePrice ?? '', onchange: (e) => editItem('basePrice', Number(e.target.value)) })),
      h('div.field', h('span', 'Estado'), h('b', `+${item.refineLevel || 0}${item.destroyed ? ' · DESTRUÍDO' : item.needsRepair ? ' · precisa reparo' : ''}${item.critCarry ? ' · crítico anterior' : ''}${item.reusePenalty ? ' · reaproveitamento -' + item.reusePenalty : ''}`))));
    if (item.needsRepair && !item.destroyed) {
      const last = (item.refineHistory || []).filter(x => x.paid).slice(-1)[0]; const repair = last ? Math.round(last.paid / 4 * 100) / 100 : null;
      box.append(h('div.alert', `Reparo: 1/4 do valor pago pelo nível perdido${repair != null ? ' = ' + money(repair) : ' (valor pago não registrado — informe manualmente)'} — FENDA p.7.`), h('button.btn', { onclick: async () => {
        let v = repair; if (v == null) { const s = await TI.ui.promptDlg('Reparo', 'Custo do reparo ($)', ''); v = Number(s); if (!s) return; }
        if (!await TI.ui.confirmDlg('Reparar', `Pagar ${money(v)} e recuperar o nível +${(item.refineLevel || 0) + 1}?`, 'Reparar')) return;
        await db.tx('Reparo de ' + item.name, t => { const a = t.get(owner.id); const it = (isArmor ? a.armor : a.weapons).find(x => x.id === item.id); it.needsRepair = false; it.refineLevel = (it.refineLevel || 0) + 1; it.refineBonus = F.REFINE[it.refineLevel - 1].bonus; a.money = (a.money || 0) - v; t.put(a); t.create('ledger', { campaignId: c.id, actorId: a.id, amount: -v, kind: 'reparo', note: item.name, at: db.now(), visibility: 'grupo' }); t.create('refine', { campaignId: c.id, itemName: item.name, ownerId: a.id, target: it.refineLevel, effNH: '—', outcomeText: 'Reparo: nível recuperado', cost: v, at: db.now(), visibility: 'mestre' }); }, { campaignId: c.id });
      } }, 'Reparar'));
      return box;
    }
    const can = F.canRefine(item);
    if (!can.ok) { box.append(h('p.alert.err', can.reason)); return box; }
    const row = can.row;
    const smithSel = h('select', { onchange: (e) => { st.smithId = e.target.value; const s = db.get(st.smithId); if (s) { const sk = s.skills.find(x => /ferreir|armeir|forja/i.test(x.name)); st.smithNH = CH.skillLevel(s, sk) || st.smithNH; } re(); } }, h('option', { value: '' }, '— NH manual —'), smiths.map(s => h('option', { value: s.id, selected: s.id === st.smithId }, s.name)));
    const eff = F.smithEffective(Number(st.smithNH) || 0, item, can.next);
    const priceDec = decs['fenda.refine.price']; const formula = priceDec && priceDec.status === 'decidida' ? priceDec.formula : null;
    let autoPrice = null;
    if (formula && item.basePrice != null) { const qm = Number(priceDec.qualityMult && priceDec.qualityMult[item.quality]) || 1; const lastPaid = (item.refineHistory || []).filter(x => x.paid).slice(-1)[0]; const base = item.basePrice * qm * (formula === 'multiplicador' ? row.mult : can.next) - (lastPaid ? lastPaid.paid : 0); autoPrice = Math.max(0, Math.round(base * 100) / 100); }
    const price = st.price !== '' ? Number(st.price) : autoPrice;
    const laborPct = st.ownOre ? (st.laborPct ?? row.labor[0]) : null;
    const cost = price == null ? null : (st.ownOre ? Math.round(price * laborPct) / 100 : price);
    const payer = db.get(owner.id);
    box.append(h('div.form-grid', h('label.field', h('span', 'Mestre ferreiro'), smithSel), h('label.field', h('span', 'NH do ferreiro'), h('input', { type: 'number', value: st.smithNH, onchange: (e) => { st.smithNH = Number(e.target.value); re(); } })),
      h('label.field', h('span', `Preço do nível +${can.next} ($)`), h('input', { type: 'number', value: st.price !== '' ? st.price : (autoPrice ?? ''), placeholder: 'manual', onchange: (e) => { st.price = e.target.value; re(); } })),
      h('label.check', h('input', { type: 'checkbox', checked: st.ownOre, onchange: (e) => { st.ownOre = e.target.checked; re(); } }), 'Já possui o minério (paga só a mão de obra)'),
      st.ownOre ? h('label.field', h('span', `Mão de obra (${row.labor[0]}–${row.labor[1]}%)`), h('input', { type: 'number', min: row.labor[0], max: row.labor[1], value: laborPct, onchange: (e) => { const v = Number(e.target.value); if (v < row.labor[0] || v > row.labor[1]) { toast(`Fora da faixa ${row.labor[0]}–${row.labor[1]}%.`, 'warn'); return; } st.laborPct = v; re(); } })) : null),
      !formula ? h('p.alert.pend', 'Fórmula de preço não aprovada: informe o preço manualmente (decisão pendente em Biblioteca → Decisões).') : h('p.src', `Fórmula aprovada: preço base × qualidade × ${formula === 'multiplicador' ? 'multiplicador da tabela' : 'número do novo nível'} − valor pago no último refino.`),
      h('div.calc', [`Prévia (nada é alterado até confirmar):`, `Item: ${item.name} (${isArmor ? 'armadura → +RD' : 'arma → +dano'}) · ${item.quality} · +${item.refineLevel || 0} → +${can.next} (${row.metal}, bônus +${row.bonus})`, ...eff.notes, `NH efetivo do ferreiro: ${eff.nh} (chance ${Math.round(TI.dice.successChance(eff.nh) * 100)}%)`,
        `Custo: ${cost == null ? 'pendente (preço manual)' : money(cost)}${st.ownOre ? ` (${laborPct}% de ${money(price)})` : ''}`, `Saldo de ${payer.name}: ${money(payer.money)}${cost != null ? ' → ' + money((payer.money || 0) - cost) : ''}`].join('\n')),
      h('div.row', h('button.btn.primary', { disabled: cost == null, onclick: () => attempt(c, owner, item, isArmor, can, eff, cost) }, icon('dice'), 'Rolar tentativa'),
        h('input#rfdice', { placeholder: 'dados físicos', style: { width: '120px' } }), h('button.btn', { disabled: cost == null, onclick: () => { const ns = (document.getElementById('rfdice').value || '').trim().split(/[\s,+]+/).map(Number); const d = ns.length === 3 && ns.every(n => n >= 1 && n <= 6) ? ns : ns.length === 1 && ns[0] >= 3 && ns[0] <= 18 ? ns[0] : null; if (d == null) return toast('Dados inválidos.', 'warn'); attempt(c, owner, item, isArmor, can, eff, cost, d); } }, 'Usar dados físicos')));
    return box;
  }

  async function attempt(c, owner, item, isArmor, can, eff, cost, dice) {
    const roll = TI.dice.successRoll(eff.nh, dice); TI.ui.showRoll(roll, 'Refino'); await TI.ui.logRoll(roll, { label: `Refino de ${item.name} (+${can.next})` });
    let out = F.refineOutcome(roll);
    if (out.outcome === 'pendente' || (out.outcome === 'perde_nivel' && !(item.refineLevel > 0))) {
      const why = out.outcome === 'pendente' ? out.text : `Falha por mais de 4 em item +${item.refineLevel || 0}: o PDF não resolve perda abaixo do nível inicial.`;
      const sel = h('select', [['nada', 'Nada acontece (material reutilizável)'], ['reaproveita', 'Como falha por até 2'], ['perde_nivel', 'Como falha por mais de 4'], ['nada_consome', 'Falha e material consumido']].map(([v, l]) => h('option', { value: v }, l)));
      const note = h('input', { placeholder: 'Justificativa (registrada)' });
      modal('Decisão do mestre necessária', h('div.stack', h('p.alert.pend', why), h('label.field', h('span', 'Resolução manual'), sel), h('label.field', h('span', 'Justificativa'), note), h('p.src', 'Esta resolução vale só para esta tentativa e não altera a regra da mesa.')), [
        h('button.btn.primary', { onclick: async () => { closeModal(); const map = { nada: { outcome: 'manual_nada', text: 'Decisão manual: nada acontece' }, reaproveita: { outcome: 'falha_reaproveita', text: 'Decisão manual: como falha por até 2' }, perde_nivel: { outcome: 'perde_nivel', text: 'Decisão manual: perde um nível' }, nada_consome: { outcome: 'manual_consome', text: 'Decisão manual: material consumido' } }; const o = { ...map[sel.value] }; o.text += note.value ? ' — ' + note.value : ''; await confirmAttempt(c, owner, item, isArmor, can, eff, cost, roll, o); } }, 'Aplicar decisão')]);
      return;
    }
    modal('Resultado do refino', h('div.stack', h('p', h('b', TI.ui.rollText(roll))), h('p', out.text), h('p.src', 'Confirme para aplicar atomicamente: dinheiro, item, bônus equipado e histórico. Ctrl+Z desfaz.')), [
      h('button.btn', { onclick: closeModal }, 'Cancelar (nada aplicado)'), h('button.btn.primary', { onclick: async () => { closeModal(); await confirmAttempt(c, owner, item, isArmor, can, eff, cost, roll, out); } }, 'Confirmar')]);
  }
  async function confirmAttempt(c, owner, item, isArmor, can, eff, cost, roll, out) {
    await db.tx(`Refino ${item.name} → ${out.text}`, t => {
      const a = t.get(owner.id); const it = (isArmor ? a.armor : a.weapons).find(x => x.id === item.id);
      a.money = Math.round(((a.money || 0) - cost) * 100) / 100;
      it.refineHistory = (it.refineHistory || []);
      if (out.outcome === 'sucesso' || out.outcome === 'sucesso_critico') { it.refineLevel = can.next; it.refineBonus = F.REFINE[can.next - 1].bonus; it.critCarry = out.outcome === 'sucesso_critico'; it.reusePenalty = 0; it.refineHistory.push({ at: db.now(), level: can.next, paid: cost }); }
      else if (out.outcome === 'falha_reaproveita') { it.reusePenalty = (it.reusePenalty || 0) + 1; it.critCarry = false; }
      else if (out.outcome === 'perde_nivel') { if ((it.refineLevel || 0) > 0) { it.refineLevel -= 1; it.refineBonus = it.refineLevel ? F.REFINE[it.refineLevel - 1].bonus : 0; it.needsRepair = true; } it.critCarry = false; }
      else if (out.outcome === 'destruido') { it.destroyed = true; it.equipped = false; it.favorite = false; it.refineBonus = 0; it.name = it.name + ' (destruído)'; }
      else if (out.outcome === 'manual_consome') { it.reusePenalty = 0; }
      t.put(a);
      t.create('ledger', { campaignId: c.id, actorId: a.id, amount: -cost, kind: 'refino', note: `${item.name} → +${can.next}`, at: db.now(), visibility: 'grupo' });
      t.create('refine', { campaignId: c.id, ownerId: a.id, itemId: item.id, itemName: item.name, target: can.next, effNH: eff.nh, roll, outcome: out.outcome, outcomeText: out.text, cost, at: db.now(), ruleSource: 'FENDA p.6-7', visibility: 'mestre' });
      TI.views.logEvent(t, c, `Forja: ${item.name} (+${can.next}) — ${out.text}`, 'tecnico');
    }, { campaignId: c.id });
    TI.views._rf.price = '';
  }

  Object.assign(TI.views, { ledgerDialog });
})(typeof self !== 'undefined' ? self : globalThis);
