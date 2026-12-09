/* Taverna Infinita — Interface do catálogo: seletor para fichas e consulta na Biblioteca. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, modal, closeModal, clear, badge } = TI.ui, db = TI.db, CAT = TI.catalog, CH = TI.character;

  /** Lista pesquisável. opts: {kinds, actor, onPick(rec, opts), readOnly} */
  function browser(opts = {}) {
    const c = campaign();
    const st = TI.views._catSt || (TI.views._catSt = { q: '', kind: '', src: '', cmin: '', cmax: '', fav: false });
    if (opts.kinds && st.kind && !opts.kinds.includes(st.kind)) st.kind = '';
    const q = h('input', { type: 'search', value: st.q, placeholder: 'Buscar no catálogo (tolerante a erros: "reflexo", "espda larga", "bola fogo")…', 'aria-label': 'Buscar no catálogo' });
    const kinds = opts.kinds || Object.keys(CAT.KINDS);
    const kSel = h('select', { 'aria-label': 'Categoria' }, h('option', { value: '' }, 'Todas as categorias'), kinds.map(k => h('option', { value: k, selected: st.kind === k }, CAT.KINDS[k])));
    const sSel = h('select', { 'aria-label': 'Livro' }, [['', 'Todas as fontes'], ['MB', 'Módulo Básico'], ['FENDA', 'Fenda (mesa)'], ['Casa', 'Regras da casa']].map(([v, l]) => h('option', { value: v, selected: st.src === v }, l)));
    const cmin = h('input', { type: 'number', value: st.cmin, placeholder: 'custo mín', style: { width: '90px' }, 'aria-label': 'Custo mínimo' });
    const cmax = h('input', { type: 'number', value: st.cmax, placeholder: 'custo máx', style: { width: '90px' }, 'aria-label': 'Custo máximo' });
    const fav = h('input', { type: 'checkbox', checked: st.fav });
    const list = h('div.catlist'); const info = h('small.muted');
    const draw = () => {
      Object.assign(st, { q: q.value, kind: kSel.value, src: sSel.value, cmin: cmin.value, cmax: cmax.value, fav: fav.checked });
      const res = CAT.search(c && c.id, { q: st.q, kinds: st.kind ? [st.kind] : kinds, src: st.src, costMin: st.cmin === '' ? null : Number(st.cmin), costMax: st.cmax === '' ? null : Number(st.cmax), favOnly: st.fav, limit: 150 });
      const rec = !st.q && !st.fav ? CAT.recent().map(id => CAT.all(c && c.id).find(r => r.id === id)).filter(r => r && kinds.includes(r.kind)).slice(0, 8) : [];
      clear(list); info.textContent = `${res.length >= 150 ? '150+' : res.length} resultados`;
      if (rec.length) list.appendChild(h('div.cat-sec', 'Usados recentemente'));
      rec.concat(rec.length ? [null] : []).concat(res).forEach(r => { if (r === null) { list.appendChild(h('div.cat-sec', 'Resultados')); return; } list.appendChild(row(r, opts, draw)); });
      if (!res.length) list.appendChild(h('p.muted', 'Nada encontrado. Crie um elemento personalizado se for regra da casa.'));
    };
    let tmr; q.oninput = () => { clearTimeout(tmr); tmr = setTimeout(draw, 120); };
    [kSel, sSel, cmin, cmax, fav].forEach(e => e.onchange = draw);
    setTimeout(draw, 0);
    return h('div.stack', h('div.row', q), h('div.row', kSel, sSel, cmin, cmax, h('label.check', fav, 'Só favoritos'), info,
      isGM() && c ? h('button.btn.sm', { onclick: () => customEntry(draw) }, icon('plus'), 'Personalizado (casa)') : null), list,
      h('p.src', 'Dados tabulares das Listas de Características (MB p.297–306) e das tabelas de equipamento (MB p.271–274, 283–284). Descrições: consulte a página indicada.'));
  }
  function row(r, opts, redraw) {
    const favs = CAT.favorites(); const a = opts.actor;
    const warn = a ? CAT.check(a, r) : [];
    const meta = [CAT.KINDS[r.kind], r.cost ? 'custo ' + r.cost : '', r.value ? r.value : '', r.attr ? `${r.attr === 'Will' ? 'Von' : r.attr}/${r.diff}` : '', r.default && r.kind !== 'tecnica' ? 'predef. ' + r.default : '',
      r.kind === 'tecnica' ? `${r.diff} · ${r.default}` : '', r.school ? `${r.school} · ${r.castTime} · custo ${r.cost}` : '', r.modes ? r.modes.map(m => `${m.damage} alc ${m.reach} ap ${m.parry} ST ${m.st}`).join(' | ') + ` · ${r.cost} · ${r.weight} kg` : '',
      r.locations ? `${r.locations} · RD ${r.dr} · ${r.cost} · ${r.weight} kg` : '', r.notes && r.kind === 'manobra' ? r.notes : ''].filter(Boolean).join(' · ');
    const lvl = h('input', { type: 'number', placeholder: 'nível', style: { width: '64px' }, 'aria-label': 'Nível' });
    const pts = h('input', { type: 'number', placeholder: 'pts', style: { width: '64px' }, 'aria-label': 'Pontos' });
    const pc = CAT.parseCost(r.cost);
    const needLvl = ['vantagem', 'desvantagem'].includes(r.kind) && pc.perLevel; const needPts = (['vantagem', 'desvantagem'].includes(r.kind) && pc.manual) || ['pericia', 'tecnica', 'magica'].includes(r.kind);
    const modeSel = r.modes && r.modes.length > 1 ? h('select', { style: { width: 'auto' }, 'aria-label': 'Modo' }, r.modes.map((m, i) => h('option', { value: i }, m.damage))) : null;
    return h('div.catrow', h('div.grow', h('b', r.name), ' ', badge(CAT.ref(r), r.src === 'Casa' ? 'warn' : 'pub'), r.status && !['extraída-tabela'].includes(r.status) ? ' ' : null, r.status && !['extraída-tabela'].includes(r.status) ? badge(r.status, /pendente/.test(r.status) ? 'warn' : '') : null,
      h('div', h('small', meta)), warn.map(w => h('div.alert', w))),
      h('div.row', h('button.btn-icon', { 'aria-label': favs.includes(r.id) ? 'Remover dos favoritos' : 'Favoritar', title: 'Favorito', onclick: () => { CAT.toggleFav(r.id); redraw(); } }, favs.includes(r.id) ? '★' : '☆'),
        opts.onPick && CAT.toSheet(r) ? [needLvl ? lvl : null, needPts ? pts : null, modeSel, h('button.btn.sm.primary', { onclick: () => { CAT.touch(r.id); opts.onPick(r, { level: lvl.value, points: pts.value === '' ? undefined : pts.value, mode: modeSel ? modeSel.value : 0 }); } }, 'Adicionar')] : null));
  }
  function customEntry(done) {
    const c = campaign(); const data = { name: '', entryKind: 'vantagem', cost: '', attr: 'DX', diff: 'M', page: '', srcText: 'Regra da casa', notes: '' };
    modal('Elemento personalizado (regra da casa)', h('div.stack', TI.ui.form([{ k: 'name', label: 'Nome' }, { k: 'entryKind', label: 'Categoria', type: 'select', options: ['vantagem', 'desvantagem', 'peculiaridade', 'pericia', 'tecnica', 'magica'] }, { k: 'cost', label: 'Custo (ex.: 5, 5/nível, -10*)' },
      { k: 'attr', label: 'Atributo (perícia)', type: 'select', options: ['ST', 'DX', 'IQ', 'HT', 'Per', 'Will'] }, { k: 'diff', label: 'Dificuldade', type: 'select', options: ['F', 'M', 'D', 'MD'] }, { k: 'srcText', label: 'Fonte/justificativa' }, { k: 'page', label: 'Página (se houver)' }, { k: 'notes', label: 'Notas', wide: true }], data),
      h('p.src', 'Fica marcado como "regra da casa", separado dos dados oficiais.')), [h('button.btn.primary', { onclick: async () => { if (!data.name.trim()) return toast('Nome obrigatório.', 'warn'); closeModal(); await db.tx('Catálogo: personalizado ' + data.name, t => t.create('catalogentry', { campaignId: c.id, ...data, default: '—', visibility: 'grupo' }), { campaignId: c.id }); done && done(); } }, 'Salvar')]);
  }

  /** Seletor modal para a ficha: adiciona ao ator e informa pontos restantes. */
  function picker(actorId, kinds) {
    const c = campaign();
    const onPick = async (r, o) => {
      const a = db.get(actorId); const conv = CAT.toSheet(r, o); if (!conv) return;
      const warn = CAT.check(a, r);
      a[conv.section] = (a[conv.section] || []).concat(conv.item);
      const pb = CH.pointBreakdown(a);
      await db.tx(`Catálogo: ${r.name} → ${a.name}`, t => t.put(a), { campaignId: c.id });
      toast(`${r.name} adicionado (${CAT.ref(r)}). Pontos não gastos: ${pb.unspent}.${conv.manual ? ' Custo variável: ajuste na ficha.' : ''}${warn.length ? ' Atenção: ' + warn.join(' ') : ''}`, warn.length || conv.manual ? 'warn' : 'ok');
    };
    modal('Catálogo GURPS', browser({ kinds, actor: db.get(actorId), onPick }), [h('button.btn', { onclick: TI.ui.closeModal }, 'Concluir')], { wide: true });
  }

  Object.assign(TI.views, { catalogBrowser: browser, catalogPicker: picker });
})(typeof self !== 'undefined' ? self : globalThis);
