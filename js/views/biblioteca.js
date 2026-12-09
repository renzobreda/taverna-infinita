/* Taverna Infinita — Biblioteca: consulta de regras com fonte, acervo inventariado, cobertura, regras da mesa e decisões do mestre. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, pageHead, badge, form, modal, closeModal, clear } = TI.ui, db = TI.db, R = TI.rules;
  const STATUS_BADGE = { verificada: 'ok', 'implementada-conferir': 'warn', manual: '', regra_da_mesa: 'pub', pendente: 'err' };

  route('biblioteca', { title: 'Biblioteca', render: (args) => {
    const c = campaign(); const gm = isGM();
    const tab = args[0] || TI.views._libTab || 'consulta';
    const tabs = h('div.tabs', [['consulta', 'Consulta rápida'], ['catalogo', 'Catálogo'], ['acervo', 'Acervo e cobertura'], ['mesa', 'Regras da mesa'], ...(c && gm ? [['decisoes', 'Decisões do mestre']] : [])]
      .map(([k, l]) => h('button', { 'aria-selected': tab === k, onclick: () => { TI.views._libTab = k; go('biblioteca/' + k); } }, l)));
    const body = tab === 'catalogo' ? TI.views.catalogBrowser({}) : tab === 'consulta' ? consulta() : tab === 'acervo' ? acervo() : tab === 'mesa' ? mesa(c) : decisions(c);
    return h('div.stack', pageHead('Biblioteca', 'Referências por livro e página. Os PDFs ficam fora do site; nada é reproduzido integralmente.', c ? [] : [h('button.btn', { onclick: () => go('entrada') }, '← Entrada')]), tabs, body);
  } });

  function consulta() {
    const q = h('input', { type: 'search', placeholder: 'Buscar regra (ex.: crítico, carga, aparar, refino)…', style: { maxWidth: '420px' } });
    const out = h('div');
    const draw = () => { clear(out); const k = q.value.toLowerCase(); const l = R.RULES.filter(r => !k || (r.name + r.id + r.note).toLowerCase().includes(k));
      out.appendChild(h('table.t', h('tr', ['Regra', 'Fonte', 'Página', 'Status', 'Observação'].map(x => h('th', x))), l.map(r => h('tr', h('td', r.name), h('td', (R.SOURCES[r.src] || {}).title || r.src), h('td', r.page), h('td', badge(r.status, STATUS_BADGE[r.status])), h('td', h('small', r.note)))))); };
    q.oninput = draw; draw();
    return h('div.stack', h('div.panel', h('p', badge('verificada', 'ok'), ' conferida no PDF local · ', badge('implementada-conferir', 'warn'), ' automatizada, página a reconferir · ', badge('manual'), ' sem automação · ', badge('regra_da_mesa', 'pub'), ' perfil de campanha'),
      h('p.src', 'Fonte principal: GURPS 4ª Edição — Módulo Básico Edição de Luxo (PT-BR); a paginação impressa coincide com a do Basic Set original (B).')), q, out);
  }

  function acervo() {
    const inv = root.TI_ACERVO || { books: [] };
    return h('div.stack', h('div.panel', h('h3', `Acervo inventariado (${inv.books.length} arquivos)`), h('p.src', `Gerado em ${inv.generatedAt || '—'} a partir de 01_LIVROS_GURPS/00_ORIGINAIS (somente leitura). Hash SHA-256 e manifesto completo em 01_LIVROS_GURPS/01_INVENTARIO/manifest.json.`),
      h('div.scroll-x', h('table.t', h('tr', ['Título', 'Edição/idioma', 'Páginas', 'Texto', 'Uso no sistema', 'Cobertura'].map(x => h('th', x))), inv.books.map(b => h('tr', h('td', b.title), h('td', b.edition), h('td.n', b.pages ?? '—'), h('td', b.textLayer === false ? badge('sem camada de texto', 'warn') : b.textLayer ? 'sim' : '—'), h('td', h('small', b.use)), h('td', badge(b.coverage, b.coverage === 'parcial verificada' ? 'ok' : b.coverage === 'inventariado' ? '' : 'warn'))))))),
      h('div.panel', h('h3', 'Matriz de cobertura por módulo'), h('table.t', h('tr', ['Módulo', 'Situação', 'Fonte'].map(x => h('th', x))), (inv.modules || []).map(m => h('tr', h('td', m.name), h('td', badge(m.status, /automatizad/.test(m.status) ? 'ok' : /não impl/.test(m.status) ? 'err' : /parcial|mestre/.test(m.status) ? 'warn' : '')), h('td.src', m.src))))));
  }

  function mesa(c) {
    if (!c) return TI.ui.emptyState('Sem campanha', 'Abra uma campanha para ver as regras da mesa.');
    const F = TI.fenda;
    return h('div.stack', h('div.panel', h('h3', 'Regras da mesa desta campanha'), c.houseRules ? h('p', c.houseRules) : h('p.muted', 'Nenhuma regra da mesa registrada (edite em Salão → Configurar campanha).')),
      c.profile === 'fenda' ? h('div.panel', h('h3', 'Perfil Fenda (regra_da_mesa)'), h('blockquote.src', F.PROFILE.originalText), h('p', 'Raças, profissões, guildas e sistema de refino estão em Aventureiros (modelo racial), Guildas e Facções e Arsenal e Forja.'),
        h('h4', 'Auditoria dos modelos raciais (FENDA p.5–6)'), h('table.t', h('tr', ['Modelo', 'Declarado', 'Soma impressa', 'Diferença', 'Status'].map(x => h('th', x))), F.RACES.map(r => { const a = F.raceAudit(r); return h('tr', h('td', r.name), h('td.n', a.declared ?? '—'), h('td.n', a.calculated), h('td.n', a.diff ?? '—'), h('td', badge(a.status, a.status === 'confere' ? 'ok' : 'warn'))); })),
        h('p.src', 'Os totais calculados são somas aritméticas dos números impressos, não correções. Orcs: soma impressa -15, igual ao declarado (o adendo 02 foi corrigido; o PDF do mestre está intacto).')) : h('p.muted', 'Campanha GURPS genérica: nenhuma regra de Fenda ativa.'));
  }

  function decisions(c) {
    const list = db.all('decision', c.id).sort((a, b) => (a.status === 'pendente' ? -1 : 1));
    return h('div.stack', h('div.row', h('button.btn.primary', { onclick: () => editDecision(null) }, icon('plus'), 'Registrar pergunta/decisão'), h('button.btn', { onclick: () => TI.ui.download('decisoes-de-regra.json', JSON.stringify(list, null, 1)) }, 'Exportar decisões')),
      h('p.src', 'Novas decisões não reprocessam o histórico silenciosamente. Decisões de teste não sobrescrevem regras reais: registre o escopo.'),
      list.length ? list.map(d => h('div.panel', h('div.row.between', h('h4', d.ruleId || 'pergunta'), badge(d.status, d.status === 'decidida' ? 'ok' : 'warn')), h('p', d.question), h('p.src', d.source || ''),
        d.status === 'decidida' ? h('p', h('b', 'Decisão: '), d.decision, h('small', ` · escopo ${d.scope} · ${TI.ui.fmtDate(d.decidedAt)}`)) : null, d.impact ? h('p', h('small', 'Impacto: ' + d.impact)) : null,
        h('button.btn.sm', { onclick: () => editDecision(d) }, d.status === 'decidida' ? 'Revisar' : 'Decidir'), h('button.btn.sm.danger', { onclick: () => TI.ui.deleteRecord({ ...d, name: d.ruleId || 'esta decisão' }) }, 'Apagar'))) : TI.ui.emptyState('Sem decisões', ''));
  }
  function editDecision(d0) {
    const c = campaign(); const d = d0 ? db.clone(d0) : { campaignId: c.id, ruleId: '', question: '', source: '', status: 'pendente', decision: '', scope: 'campanha', interpretation: '', impact: '', visibility: 'mestre' };
    const extra = [];
    if (d.ruleId && d.ruleId.startsWith('fenda.races.') && !['fenda.races.template_limits'].includes(d.ruleId)) extra.push({ k: 'approvedPoints', label: 'Total de pontos aprovado para o modelo', type: 'number' });
    if (d.ruleId === 'fenda.refine.price') extra.push({ k: 'formula', label: 'Interpretação da fórmula', type: 'select', options: [['', '—'], ['multiplicador', 'Usa o multiplicador da tabela (×4, ×10…)'], ['nivel', 'Usa o número do novo nível (1, 2…)']] }, { k: 'qualityMult.comum', label: 'Fator "qualidade" — comum', type: 'number', step: '0.1' }, { k: 'qualityMult.boa', label: 'Fator — boa', type: 'number', step: '0.1' }, { k: 'qualityMult.excelente', label: 'Fator — excelente', type: 'number', step: '0.1' }, { k: 'example', label: 'Exemplo de cálculo aprovado', wide: true });
    modal('Decisão de regra', h('div.stack', form([{ k: 'ruleId', label: 'Identificador' }, { k: 'status', label: 'Status', type: 'select', options: ['pendente', 'decidida'] }, { k: 'scope', label: 'Escopo', type: 'select', options: ['sessão', 'campanha', 'perfil', 'teste'] },
      { k: 'question', label: 'Pergunta', type: 'textarea', wide: true }, { k: 'source', label: 'Fontes', wide: true }, { k: 'interpretation', label: 'Interpretações consideradas', type: 'textarea', wide: true }, { k: 'decision', label: 'Decisão do mestre', type: 'textarea', wide: true }, { k: 'impact', label: 'Impacto', wide: true }].concat(extra), d)), [
      h('button.btn.primary', { onclick: async () => { if (d.status === 'decidida' && !d.decision.trim()) return toast('Descreva a decisão.', 'warn'); if (d.status === 'decidida' && !d.decidedAt) d.decidedAt = db.now(); closeModal(); await db.tx('Decisão de regra ' + (d.ruleId || ''), t => d0 ? t.put(d) : t.create('decision', d), { campaignId: c.id }); } }, 'Salvar')], { wide: true });
  }
})(typeof self !== 'undefined' ? self : globalThis);
