/* Taverna Infinita — Dados e Ferramentas: rolador 3d6/nd6, disputas, reação, probabilidades, carga, unidades, tempo e listas sorteáveis. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, route, pageHead, badge, modal, closeModal, clear } = TI.ui, db = TI.db, R = TI.rules, D = TI.dice;

  route('ferramentas', { title: 'Dados e Ferramentas', render: () => {
    const c = campaign();
    const out = h('div.calc', 'Resultados aparecem aqui.');
    const show = (r, label) => { out.textContent = (label ? label + ': ' : '') + TI.ui.rollText(r); TI.ui.showRoll(r, label); if (c) TI.ui.logRoll(r, { label }); };
    const nh = h('input', { type: 'number', value: 10, style: { width: '80px' } }); const phys = h('input', { placeholder: 'dados físicos', style: { width: '120px' } });
    const dmg = h('input', { value: '2d+1', 'aria-label': 'Dano (dados)', style: { width: '90px' } }); const dmgPhys = h('input', { placeholder: 'ex.: 3 5', style: { width: '100px' } });
    const nhA = h('input', { type: 'number', value: 12, style: { width: '70px' } }), nhB = h('input', { type: 'number', value: 11, style: { width: '70px' } });
    const rmod = h('input', { type: 'number', value: 0, style: { width: '70px' } });
    const parsePhys = (v) => { const ns = v.trim().split(/[\s,+]+/).map(Number).filter(n => !Number.isNaN(n)); if (ns.length === 3 && ns.every(n => n >= 1 && n <= 6)) return ns; if (ns.length === 1 && ns[0] >= 3 && ns[0] <= 18) return ns[0]; return undefined; };
    const prob = h('table.t', h('tr', h('th', 'NH'), h('th', 'Sucesso'), h('th', 'Crítico'), h('th', 'Falha crítica')), Array.from({ length: 16 }, (_, i) => i + 3).map(n => { const d = D.distribution3d6(); let cs = 0, cf = 0; for (let t = 3; t <= 18; t++) { const r = D.successRoll(n, t); if (r.result === 'sucesso_critico') cs += d[t]; if (r.result === 'falha_critica') cf += d[t]; } return h('tr', h('td.n', n), h('td.n', (D.successChance(n) * 100).toFixed(1) + '%'), h('td.n', (cs / 2.16).toFixed(1) + '%'), h('td.n', (cf / 2.16).toFixed(1) + '%')); }));
    const st = h('input', { type: 'number', value: 10, style: { width: '70px' } }); const wt = h('input', { type: 'number', value: 15, style: { width: '80px' } }); const encOut = h('div.calc');
    const encCalc = () => { const bl = R.basicLift(Number(st.value)); const e = R.encumbrance(Number(wt.value), bl); const dm = R.stDamage(Number(st.value)); encOut.textContent = `BC ${bl} kg · ${wt.value} kg = carga ${e.level} (${e.name}) · Desl ×${e.move} · Esquiva ${e.dodge}\nDano: ${dm ? dm.thrust + ' / ' + dm.swing : 'consultar tabela (ST fora das linhas)'} — ${R.ref('st.bl')} · ${R.ref('enc.levels')}`; };
    st.oninput = wt.oninput = encCalc; encCalc();
    const unitIn = h('input', { type: 'number', value: 1, 'aria-label': 'Valor a converter', style: { width: '90px' } }); const unitSel = h('select', [['m-yd', 'metros → jardas'], ['yd-m', 'jardas → metros'], ['kg-lb', 'kg → lb'], ['lb-kg', 'lb → kg'], ['km-mi', 'km → milhas'], ['mi-km', 'milhas → km']].map(([v, l]) => h('option', { value: v }, l))); const unitOut = h('b');
    const F = { 'm-yd': 1.0936, 'yd-m': 0.9144, 'kg-lb': 2.2046, 'lb-kg': 0.4536, 'km-mi': 0.6214, 'mi-km': 1.6093 };
    const unitCalc = () => { unitOut.textContent = (Number(unitIn.value) * F[unitSel.value]).toFixed(2); }; unitIn.oninput = unitSel.onchange = unitCalc; unitCalc();
    const secs = h('input', { type: 'number', value: 60, 'aria-label': 'Segundos', style: { width: '90px' } }); const timeOut = h('b'); const tCalc = () => { const s = Number(secs.value) || 0; timeOut.textContent = `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min ${s % 60} s (${s} turnos de combate)`; }; secs.oninput = tCalc; tCalc();

    return h('div.stack', pageHead('Dados e Ferramentas', 'Rolagens locais (crypto.getRandomValues, sem viés) ou registro de dados físicos. Sem IA; sorteios são rascunhos.'),
      h('div.grid2',
        h('div.panel', h('h3', 'Teste de habilidade (3d6)'), h('div.row', h('label.field', h('span', 'NH efetivo'), nh), h('button.btn.primary', { onclick: () => show(D.successRoll(Number(nh.value)), 'Teste NH ' + nh.value) }, icon('dice'), 'Rolar'), phys, h('button.btn', { onclick: () => { const d = parsePhys(phys.value); if (d === undefined) return toast('3 dados (1–6) ou total 3–18.', 'warn'); show(D.successRoll(Number(nh.value), d), 'Teste (físico)'); } }, 'Físico')), h('p.src', R.ref('roll.crit'))),
        h('div.panel', h('h3', 'Dano (nd6±m)'), h('div.row', dmg, h('button.btn.primary', { onclick: () => { try { show(D.rollDamage(dmg.value), 'Dano ' + dmg.value); } catch (e) { toast(e.message, 'warn'); } } }, icon('dice'), 'Rolar dano'), dmgPhys, h('button.btn', { onclick: () => { try { show(D.rollDamage(dmg.value, { dice: dmgPhys.value.trim().split(/[\s,+]+/).map(Number) }), 'Dano (físico)'); } catch (e) { toast(e.message, 'warn'); } } }, 'Físico')), h('p.src', 'Dano não é teste contra NH. ' + R.ref('dmg.min'))),
        h('div.panel', h('h3', 'Disputa rápida'), h('div.row', h('label.field', h('span', 'NH A'), nhA), h('label.field', h('span', 'NH B'), nhB), h('button.btn.primary', { onclick: () => { const r = D.quickContest(Number(nhA.value), Number(nhB.value)); out.textContent = TI.ui.rollText(r); if (c) TI.ui.logRoll(r, { label: 'Disputa rápida' }); } }, 'Rolar disputa')), h('p.src', R.ref('roll.quick'))),
        h('div.panel', h('h3', 'Teste de reação'), h('div.row', h('label.field', h('span', 'Modificador'), rmod), h('button.btn.primary', { onclick: () => { const r = D.reactionRoll(Number(rmod.value)); out.textContent = TI.ui.rollText(r); if (c) TI.ui.logRoll(r, { label: 'Reação' }); } }, 'Rolar reação')), h('p.src', R.ref('roll.reaction')))),
      out,
      h('div.grid2', h('div.panel', h('h3', 'Probabilidades exatas (216 combinações)'), prob),
        h('div.stack', h('div.panel', h('h3', 'Carga e dano por ST'), h('div.row', h('label.field', h('span', 'ST'), st), h('label.field', h('span', 'Peso (kg)'), wt)), encOut),
          h('div.panel', h('h3', 'Conversão de unidades'), h('div.row', unitIn, unitSel, '=', unitOut)),
          h('div.panel', h('h3', 'Tempo ficcional'), h('div.row', h('label.field', h('span', 'Segundos'), secs), timeOut)),
          c ? lists(c) : null)));
  } });

  /** Listas/tabelas editáveis para sorteio local (nomes, clima, rumores…). Resultado = rascunho não canônico. */
  function lists(c) {
    const tables = db.all('rtable', c.id).filter(t => t.kind === 'lista');
    return h('div.panel', h('div.row.between', h('h3', 'Listas sorteáveis'), h('button.btn.sm', { onclick: async () => { const n = await TI.ui.promptDlg('Nova lista', 'Nome (ex.: Nomes de anões, Clima, Rumores da taverna)', ''); if (!n) return; await db.tx('Nova lista', t => t.create('rtable', { campaignId: c.id, kind: 'lista', name: n, items: [], visibility: 'mestre' }), { campaignId: c.id }); } }, '+ Lista')),
      tables.length ? tables.map(tb => h('div.row', h('b', tb.name), h('small', `${tb.items.length} itens`), h('button.btn.sm', { onclick: () => { if (!tb.items.length) return toast('Lista vazia.', 'warn'); const a = new Uint32Array(1); crypto.getRandomValues(a); toast(`${tb.name}: ${tb.items[a[0] % tb.items.length]} (rascunho)`, 'ok'); } }, 'Sortear'),
        h('button.btn.sm', { onclick: async () => { const v = await TI.ui.promptDlg('Editar ' + tb.name, 'Itens separados por ponto e vírgula', tb.items.join('; ')); if (v == null) return; await db.tx('Editar lista', t => { const x = t.get(tb.id); x.items = v.split(';').map(s => s.trim()).filter(Boolean); t.put(x); }, { campaignId: c.id }); } }, 'Editar'), h('button.btn.sm.danger', { onclick: () => TI.ui.deleteRecord(tb) }, 'Apagar'))) : h('p.muted', 'Crie listas com conteúdo seu; nada é gerado por IA.'));
  }
})(typeof self !== 'undefined' ? self : globalThis);
