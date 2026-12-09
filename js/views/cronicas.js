/* Taverna Infinita — Crônicas: cânone com status de verdade × aprovação × visibilidade, revisões/retcon, linha do tempo,
 * fontes/anexos (nunca viram fato sozinhos), relações e fila de conflitos. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, pageHead, badge, form, modal, closeModal, clear } = TI.ui, db = TI.db;
  const uid = db.uid;
  const TRUTH = [['fato', 'Fato confirmado'], ['rumor', 'Rumor'], ['hipotese', 'Hipótese'], ['proposta', 'Proposta'], ['segredo', 'Segredo do mestre'], ['contestado', 'Contestado'], ['retificado', 'Retificado/substituído'], ['rascunho', 'Rascunho'], ['nota', 'Nota privada']];
  const CATS = ['evento', 'pessoa', 'organização', 'lugar', 'artefato', 'conceito', 'relato', 'descoberta', 'rumor', 'arco narrativo', 'mistério', 'profecia', 'promessa', 'dívida', 'documento', 'revelação', 'desaparecido/morto'];
  const LAYERS = [['cenario', 'Cânone geral do cenário publicado'], ['canone_fenda', 'Cânone de Fenda (documento do mestre)'], ['mesa', 'Eventos da mesa'], ['rascunho', 'Rascunho']];
  const tLabel = (k) => (TRUTH.find(x => x[0] === k) || [k, k])[1];

  route('cronicas', { title: 'Crônicas', render: (args) => {
    const c = campaign(); const gm = isGM();
    let tab = TI.views._cronTab || 'entradas';
    const tabs = h('div.tabs', [['entradas', 'Enciclopédia'], ['linha', 'Linha do tempo'], ['arcos', 'Arcos e mistérios'], ['fila', 'Fila de revisão'], ['consequencias', 'Consequências'], ['fontes', 'Fontes e anexos'], ['relacoes', 'Relações']].filter(([k]) => gm || ['entradas', 'linha', 'arcos', 'relacoes'].includes(k))
      .map(([k, l]) => h('button', { 'aria-selected': tab === k, onclick: () => { TI.views._cronTab = k; TI.views.render(); } }, l)));
    let body;
    if (tab === 'entradas') body = entries(c, gm);
    if (tab === 'linha') body = timeline(c, gm);
    if (tab === 'fila') body = queue(c);
    if (tab === 'fontes') body = sources(c);
    if (tab === 'relacoes') body = relations(c, gm);
    if (tab === 'arcos') body = arcs(c, gm);
    if (tab === 'consequencias') body = consequences(c);
    return h('div.stack', pageHead(gm ? 'Crônicas' : 'Crônicas Públicas', 'Status de verdade é independente da visibilidade e da aprovação. O sistema nunca inventa nem altera o cânone sozinho.', gm ? [h('button.btn.primary', { onclick: () => editEntry(null) }, icon('plus'), 'Nova entrada')] : []), tabs, body);
  } });

  function visibleEntries(c, gm) { return db.all('canon', c.id).filter(e => gm || (e.approval === 'aprovado' && e.visibility !== 'mestre' && e.truth !== 'segredo')); }

  function entries(c, gm) {
    const st = TI.views._cronF || (TI.views._cronF = { q: '', truth: '', approval: '', layer: '' });
    const out = h('div.stack');
    const draw = () => {
      clear(out);
      const l = visibleEntries(c, gm).filter(e => (!st.q || JSON.stringify([e.title, e.text, e.tags]).toLowerCase().includes(st.q)) && (!st.truth || e.truth === st.truth) && (!st.approval || e.approval === st.approval) && (!st.layer || e.layer === st.layer))
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
      if (!l.length) out.appendChild(TI.ui.emptyState('Nada por aqui', gm ? 'Crie entradas, importe fontes ou revise candidatos de sessão.' : 'O mestre ainda não publicou crônicas.'));
      l.forEach(e => out.appendChild(card(e, gm)));
    };
    const sel = (k, opts, label) => h('select', { style: { width: 'auto' }, 'aria-label': label, onchange: (ev) => { st[k] = ev.target.value; draw(); } }, h('option', { value: '' }, label + ': todos'), opts.map(([v, l]) => h('option', { value: v, selected: st[k] === v }, l)));
    draw();
    return h('div.stack', h('div.row', h('input', { type: 'search', placeholder: 'Buscar título, texto, tags…', value: st.q, style: { maxWidth: '320px' }, oninput: (ev) => { st.q = ev.target.value.toLowerCase(); draw(); } }),
      sel('truth', TRUTH, 'Verdade'), gm ? sel('approval', [['pendente', 'Pendente'], ['aprovado', 'Aprovado'], ['rejeitado', 'Rejeitado']], 'Aprovação') : null, sel('layer', LAYERS, 'Camada')), out);
  }

  function card(e, gm) {
    const ents = (e.entityRefs || []).map(id => db.get(id)).filter(x => x && (gm || x.visibility !== 'mestre'));
    return h('article.panel', h('div.row.between', h('h3', { style: { margin: 0 } }, e.title), h('div.row', badge(tLabel(e.truth), e.truth === 'fato' ? 'ok' : e.truth === 'segredo' ? 'secret' : e.truth === 'retificado' ? 'err' : 'warn'),
      gm ? badge(e.approval, e.approval === 'aprovado' ? 'ok' : e.approval === 'rejeitado' ? 'err' : 'warn') : null, gm ? TI.ui.visBadge(e.visibility) : null, badge((LAYERS.find(x => x[0] === e.layer) || [, e.layer || ''])[1]))),
      h('p', e.text), e.worldDate ? h('small', 'Data do mundo: ' + e.worldDate + (e.worldDatePrecision ? ` (${e.worldDatePrecision})` : '')) : h('small', 'Data do mundo desconhecida'),
      (e.sourceRefs || []).length ? h('p.src', (e.sourceRefs || []).map(s => `${s.doc}${s.page ? ' p.' + s.page : ''}${s.excerpt ? ' — “' + s.excerpt.slice(0, 80) + '”' : ''}`).join(' · ')) : (gm ? h('p.alert.pend', 'Sem fonte registrada.') : null),
      ents.length ? h('div.chips', ents.map(x => h('a.chip', { href: '#/' + (x.type === 'actor' ? TI.views.routeFor(x) + '/' + x.id : x.type === 'map' ? 'atlas/' + x.id : x.type === 'faction' ? 'faccoes' : 'contratos') }, x.name || x.title))) : null,
      gm && e.supersededBy ? h('p.alert', 'Substituída por revisão mais nova.') : null,
      gm ? h('div.row', e.approval !== 'aprovado' ? h('button.btn.sm.primary', { onclick: () => canonize(e) }, 'Canonizar (aprovar)') : null, h('button.btn.sm', { onclick: () => editEntry(e) }, 'Editar'), h('button.btn.sm', { onclick: () => retcon(e) }, 'Retificar (retcon)'), h('button.btn.sm', { onclick: () => history(e) }, `Histórico (${(e.revisions || []).length})`),
        e.approval === 'pendente' ? h('button.btn.sm', { onclick: () => setField(e, 'approval', 'rejeitado', 'Rejeitar entrada') }, 'Rejeitar') : null) : null);
  }
  async function setField(e, k, v, label) { await db.tx(label, t => { const x = t.get(e.id); x.revisions = (x.revisions || []).concat({ at: db.now(), field: k, from: x[k], to: v, reason: label }); x[k] = v; t.put(x); }, { campaignId: campaign().id }); }
  async function canonize(e) {
    if (!(e.sourceRefs || []).length && !await TI.ui.confirmDlg('Sem fonte', 'Esta entrada não tem fonte registrada. Canonizar mesmo assim?', 'Canonizar')) return;
    const reason = await TI.ui.promptDlg('Canonizar', 'Justificativa / decisão do mestre', 'Aprovado pelo mestre'); if (reason == null) return;
    await db.tx('Canonizar: ' + e.title, t => { const x = t.get(e.id); x.revisions = (x.revisions || []).concat({ at: db.now(), field: 'approval', from: x.approval, to: 'aprovado', reason }); x.approval = 'aprovado'; x.approvedAt = db.now(); t.put(x); }, { campaignId: campaign().id });
    toast('Canonizado. Consequências (missões, reputação, itens) são aplicadas manualmente nas respectivas alas.', 'ok');
  }

  function editEntry(e) {
    const c = campaign(); const isNew = !e;
    const data = e ? db.clone(e) : { campaignId: c.id, title: '', text: '', category: 'evento', truth: 'rascunho', approval: 'pendente', visibility: 'mestre', layer: 'mesa', worldDate: '', worldDatePrecision: '', sessionId: c.activeSessionId || null, sourceRefs: [], entityRefs: [], tags: [], revisions: [], visibleTo: [] };
    const srcList = h('div'); const drawSrc = () => { clear(srcList); data.sourceRefs.forEach((s, i) => srcList.appendChild(h('div.row', h('span', `${s.doc} ${s.page ? 'p.' + s.page : ''}`), h('button.btn-icon', { onclick: () => { data.sourceRefs.splice(i, 1); drawSrc(); } }, '×')))); };
    drawSrc();
    const docs = db.all('source', c.id);
    const srcDoc = h('select', h('option', { value: '' }, '— documento —'), docs.map(d => h('option', { value: d.title }, d.title)), h('option', { value: '__livre' }, 'Outro (texto livre)'));
    const srcFree = h('input', { placeholder: 'Documento/sessão' }); const srcPage = h('input', { placeholder: 'Página/trecho', style: { width: '110px' } }); const srcEx = h('input', { placeholder: 'Trecho (opcional)' });
    const ents = db.all(undefined, c.id).filter(r => ['actor', 'faction', 'quest', 'map', 'location'].includes(r.type));
    const entSel = h('select', { multiple: true, size: 6, 'aria-label': 'Entidades envolvidas' }, ents.map(r => h('option', { value: r.id, selected: data.entityRefs.includes(r.id) }, `${r.type}: ${r.name || r.title}`)));
    const party = TI.views.actors('aventureiro');
    modal(isNew ? 'Nova entrada' : 'Editar entrada', h('div.stack',
      form([{ k: 'title', label: 'Título', wide: true }, { k: 'category', label: 'Categoria', type: 'select', options: CATS }, { k: 'truth', label: 'Status de verdade', type: 'select', options: TRUTH }, { k: 'approval', label: 'Aprovação', type: 'select', options: ['pendente', 'aprovado', 'rejeitado'] },
        { k: 'visibility', label: 'Visibilidade', type: 'select', options: [['mestre', 'Somente mestre'], ['grupo', 'Grupo'], ['jogador', 'Jogador específico'], ['publico', 'Público exportável']] }, { k: 'layer', label: 'Camada de cânone', type: 'select', options: LAYERS },
        { k: 'worldDate', label: 'Data do mundo (vazio = desconhecida)' }, { k: 'worldDatePrecision', label: 'Precisão', type: 'select', options: ['', 'exata', 'aproximada', 'década', 'era', 'desconhecida'] }, { k: 'discoveredAt', label: 'Ordem de descoberta (sessão/data)' }, { k: 'tags', label: 'Tags', type: 'tags' },
        { k: 'text', label: 'Texto (resumo original)', type: 'textarea', rows: 5, wide: true }, { k: 'charKnowledge', label: 'O que os personagens sabem (separado do fato do mundo)', type: 'textarea', wide: true }, { k: 'changeReason', label: 'Motivo da alteração', wide: true }], data),
      h('div.field', h('span', 'Visível para (quando "jogador específico")'), h('div.chips', party.map(a => h('button.chip' + ((data.visibleTo || []).includes(a.id) ? '.on' : ''), { onclick: (ev) => { data.visibleTo = (data.visibleTo || []).includes(a.id) ? data.visibleTo.filter(x => x !== a.id) : (data.visibleTo || []).concat(a.id); ev.currentTarget.classList.toggle('on'); } }, a.name)))),
      h('h4', 'Fontes'), srcList, h('div.row', srcDoc, srcFree, srcPage, srcEx, h('button.btn.sm', { onclick: () => { const doc = srcDoc.value === '__livre' || !srcDoc.value ? srcFree.value : srcDoc.value; if (!doc) return; data.sourceRefs.push({ doc, page: srcPage.value, excerpt: srcEx.value }); srcFree.value = srcPage.value = srcEx.value = ''; drawSrc(); } }, '+ Fonte')),
      h('label.field', h('span', 'Entidades envolvidas (Ctrl+clique para várias)'), entSel)), [
      h('button.btn.primary', { onclick: async () => {
        if (!data.title.trim()) return toast('Título obrigatório.', 'warn');
        data.entityRefs = [...entSel.selectedOptions].map(o => o.value);
        if (data.truth === 'segredo' && data.visibility !== 'mestre') { data.visibility = 'mestre'; toast('Segredo do mestre fica com visibilidade "somente mestre".', 'warn'); }
        closeModal();
        await db.tx((isNew ? 'Nova entrada: ' : 'Editar entrada: ') + data.title, t => {
          if (isNew) t.create('canon', data);
          else { const prev = t.get(e.id); data.revisions = (prev.revisions || []).concat({ at: db.now(), snapshot: { title: prev.title, text: prev.text, truth: prev.truth, visibility: prev.visibility, approval: prev.approval }, reason: data.changeReason || 'edição' }); data.changeReason = ''; t.put(data); }
        }, { campaignId: c.id });
      } }, 'Salvar'), TI.ui.delBtn(e)], { wide: true });
  }
  /** Retcon explícito: nova revisão; a antiga fica marcada como retificada (evidência preservada). */
  async function retcon(e) {
    const c = campaign(); const text = await TI.ui.promptDlg('Retificar', 'Novo texto canônico (a versão antiga fica preservada como retificada)', e.text); if (!text) return;
    const reason = await TI.ui.promptDlg('Retificar', 'Motivo do retcon', ''); if (reason == null) return;
    await db.tx('Retcon: ' + e.title, t => {
      const old = t.get(e.id); const n = t.create('canon', { ...db.clone(old), id: undefined, text, supersedes: old.id, revisions: [{ at: db.now(), reason: 'retcon: ' + reason, from: old.id }], approval: 'aprovado' });
      old.truth = 'retificado'; old.supersededBy = n.id; old.revisions = (old.revisions || []).concat({ at: db.now(), field: 'truth', from: 'fato', to: 'retificado', reason }); t.put(old);
    }, { campaignId: c.id });
  }
  function history(e) {
    const prev = e.supersedes ? db.get(e.supersedes) : null;
    modal('Histórico: ' + e.title, h('div.stack', prev ? h('div.panel', h('h4', 'Versão anterior (retificada)'), h('p', prev.text), h('h4', 'Diferença'), h('div.calc', `− ${prev.text}\n+ ${e.text}`)) : null,
      h('ul.log', (e.revisions || []).slice().reverse().map(r => h('li', h('time', TI.ui.fmtDate(r.at)), r.field ? `${r.field}: ${r.from} → ${r.to}` : 'revisão', r.reason ? ' — ' + r.reason : '', r.snapshot ? h('div', h('small', `antes: “${(r.snapshot.text || '').slice(0, 140)}” [${r.snapshot.truth}/${r.snapshot.visibility}]`)) : null)))), [], { wide: true });
  }

  function timeline(c, gm) {
    const mode = TI.views._tlMode || 'mundo';
    const l = visibleEntries(c, gm).filter(e => e.truth !== 'retificado' || gm);
    const sessions = Object.fromEntries(db.all('session', c.id).map(s => [s.id, s]));
    let groups;
    if (mode === 'mundo') { const known = l.filter(e => e.worldDate).sort((a, b) => String(a.worldDate).localeCompare(String(b.worldDate), 'pt-BR', { numeric: true })); groups = [['Com data do mundo', known], ['Data desconhecida (não inventamos datas para ordenar)', l.filter(e => !e.worldDate)]]; }
    else if (mode === 'sessao') groups = Object.values(sessions).sort((a, b) => (a.number || 0) - (b.number || 0)).map(s => [s.title, l.filter(e => e.sessionId === s.id)]).concat([['Sem sessão', l.filter(e => !e.sessionId)]]);
    else if (mode === 'descoberta') groups = [['Por ordem de descoberta', l.slice().sort((a, b) => String(a.discoveredAt || '~').localeCompare(String(b.discoveredAt || '~'), 'pt-BR', { numeric: true }))]];
    else groups = [['Por data de registro', l.slice().sort((a, b) => a.createdAt < b.createdAt ? -1 : 1)]];
    return h('div.stack', h('div.chips', [['mundo', 'Data do mundo'], ['sessao', 'Ordem de sessão'], ['descoberta', 'Ordem de descoberta'], ['registro', 'Data de registro']].map(([k, lb]) => h('button.chip' + (mode === k ? '.on' : ''), { onclick: () => { TI.views._tlMode = k; TI.views.render(); } }, lb))),
      groups.filter(g => g[1].length).map(([title, items]) => h('div.panel', h('h4', title), h('ul.log', items.map(e => h('li', h('b', e.worldDate || '—'), ' · ', e.title, ' ', badge(tLabel(e.truth))))))));
  }

  function queue(c) {
    const pend = db.all('canon', c.id).filter(e => e.approval === 'pendente');
    const conflicts = []; const byTitle = {};
    for (const e of db.all('canon', c.id).filter(x => x.truth !== 'retificado')) { const k = e.title.trim().toLowerCase(); (byTitle[k] = byTitle[k] || []).push(e); }
    for (const k in byTitle) if (byTitle[k].length > 1 && new Set(byTitle[k].map(e => e.text)).size > 1) conflicts.push(byTitle[k]);
    const contested = db.all('canon', c.id).filter(e => e.truth === 'contestado');
    return h('div.stack', h('div.panel', h('h4', `Pendentes de aprovação (${pend.length})`), pend.length ? pend.map(e => card(e, true)) : h('p.muted', 'Nada pendente.')),
      h('div.panel', h('h4', `Conflitos e contestações (${conflicts.length + contested.length})`), h('p.src', 'Versões conflitantes são mantidas lado a lado; o mestre decide qual é canônica. Nada é resolvido por inferência.'),
        conflicts.map(g => h('div.grid2', g.map(e => card(e, true)))), contested.map(e => card(e, true))));
  }

  function sources(c) {
    const list = db.all('source', c.id);
    return h('div.stack', h('div.panel', h('h4', 'Importar fonte'), h('p', 'TXT, MD, JSON, PDF, imagens e DOCX são guardados como anexos locais. TXT/MD têm o texto pesquisável; PDF/DOCX/imagens ficam como anexo com metadados — selecione trechos e crie entradas manualmente. Nenhum anexo vira fato automaticamente.'),
      h('div.row', h('button.btn.primary', { onclick: () => importSource(c) }, icon('plus'), 'Importar arquivo'), h('button.btn', { onclick: () => importCanonJSON(c) }, 'Importar lote JSON revisado'))),
      list.length ? h('div.panel', h('table.t', h('tr', ['Título', 'Arquivo', 'Tamanho', 'Visibilidade', 'Etiquetas', ''].map(x => h('th', x))), list.map(s => h('tr', h('td', s.title), h('td', s.fileName), h('td.n', Math.round(s.size / 1024) + ' KB'), h('td', TI.ui.visBadge(s.visibility)), h('td', (s.tags || []).join(', ')),
        h('td', h('div.row', h('button.btn.sm', { onclick: () => openSource(s) }, 'Abrir'), h('button.btn.sm', { onclick: () => { TI.views._srcPrefill = s; editEntryFrom(s); } }, 'Criar entrada'))))))) : TI.ui.emptyState('Sem fontes', 'Importe o enredo, relatos, mapas ou documentos da campanha.'));
  }
  async function importSource(c) {
    const f = await TI.ui.pickFile('.txt,.md,.json,.pdf,.png,.jpg,.jpeg,.webp,.docx'); if (!f) return;
    const okType = /\.(txt|md|json|pdf|png|jpe?g|webp|docx)$/i.test(f.name); if (!okType) return toast('Tipo não aceito.', 'warn');
    const dup = db.all('source', c.id).find(s => s.fileName === f.name && s.size === f.size);
    if (dup && !await TI.ui.confirmDlg('Possível duplicata', `Já existe "${dup.title}" com o mesmo nome e tamanho. Importar mesmo assim?`, 'Importar')) return;
    let text = ''; if (/\.(txt|md|json)$/i.test(f.name)) text = (await f.text()).slice(0, 500000);
    const title = await TI.ui.promptDlg('Fonte', 'Título da fonte', f.name.replace(/\.[^.]+$/, '')); if (!title) return;
    const vis = await TI.ui.confirmDlg('Visibilidade', 'Esta fonte é segredo do mestre? (OK = somente mestre; Cancelar = grupo)', 'Somente mestre');
    const id = await TI.ui.fileToBlobId(f, 60); if (!id) return;
    await db.tx('Importar fonte ' + title, t => t.create('source', { campaignId: c.id, title, fileName: f.name, mime: f.type, size: f.size, blobId: id, text, visibility: vis ? 'mestre' : 'grupo', tags: [], importedAt: db.now(), author: '', context: '' }), { campaignId: c.id });
    toast('Fonte guardada como anexo. Crie entradas a partir dela quando decidir.', 'ok');
  }
  async function openSource(s) {
    const u = await db.blobURL(s.blobId);
    const q = h('input', { type: 'search', placeholder: 'Buscar no texto' }); const res = h('div.calc', { style: { maxHeight: '40vh', overflow: 'auto' } }, s.text ? s.text.slice(0, 20000) : 'Sem texto extraído (PDF/DOCX/imagem): abra o anexo e registre trechos manualmente.');
    q.oninput = () => { const k = q.value.toLowerCase(); if (!k || !s.text) return; const hits = []; let i = s.text.toLowerCase().indexOf(k); while (i >= 0 && hits.length < 30) { hits.push('…' + s.text.slice(Math.max(0, i - 80), i + 120).replace(/\s+/g, ' ') + '…'); i = s.text.toLowerCase().indexOf(k, i + 1); } res.textContent = hits.join('\n\n') || 'Nada encontrado.'; };
    modal(s.title, h('div.stack', h('p', h('a', { href: u, target: '_blank', rel: 'noopener', download: s.fileName }, 'Abrir/baixar anexo: ' + s.fileName), h('small', ' (aberto como arquivo local; scripts não são executados)')), s.text ? q : null, res), [], { wide: true });
  }
  function editEntryFrom(s) { editEntry(null); setTimeout(() => { const t = document.querySelector('.modal input'); if (t) { t.value = ''; } }, 0); toast('Preencha a entrada e adicione a fonte "' + s.title + '" com a página/trecho.', 'ok'); }
  async function importCanonJSON(c) {
    const f = await TI.ui.pickFile('.json'); if (!f) return; let arr; try { arr = JSON.parse(await f.text()); } catch (e) { return toast('JSON inválido.', 'err'); }
    if (!Array.isArray(arr)) arr = arr.entries; if (!Array.isArray(arr)) return toast('Esperado lista de entradas.', 'err');
    const ok = arr.filter(x => x && typeof x.title === 'string' && typeof x.text === 'string'); const bad = arr.length - ok.length;
    if (!await TI.ui.confirmDlg('Prévia da importação', `${ok.length} entrada(s) válida(s), ${bad} rejeitada(s). Todas entram como PENDENTES.`, 'Importar')) return;
    await db.tx(`Importar ${ok.length} entradas`, t => ok.forEach(x => t.create('canon', { campaignId: c.id, title: x.title, text: x.text, category: CATS.includes(x.category) ? x.category : 'evento', truth: TRUTH.some(tr => tr[0] === x.truth) ? x.truth : 'rascunho', approval: 'pendente', visibility: 'mestre', layer: 'mesa', worldDate: x.worldDate || null, sourceRefs: Array.isArray(x.sourceRefs) ? x.sourceRefs : [], entityRefs: [], revisions: [] })), { campaignId: c.id });
  }

  function arcs(c, gm) {
    const groups = ['arco narrativo', 'mistério', 'profecia', 'promessa', 'dívida', 'revelação', 'desaparecido/morto'];
    const l = visibleEntries(c, gm);
    const quests = db.all('quest', c.id).filter(q => gm || q.visibility !== 'mestre');
    return h('div.stack', h('p.src', 'Organize a campanha longa: crie entradas nestas categorias na Enciclopédia. Missões principais e secundárias aparecem abaixo.'),
      h('div.cards', groups.map(g => { const items = l.filter(e => e.category === g); return h('div.panel', h('h4', g + ` (${items.length})`), items.length ? h('ul.log', items.map(e => h('li', e.title, ' ', badge(tLabel(e.truth))))) : h('p.muted', 'Nada registrado.'), gm ? h('button.btn.sm', { onclick: () => { editEntry(null); setTimeout(() => { const s = [...document.querySelectorAll('.modal select')][0]; if (s) { s.value = g; s.dispatchEvent(new Event('change')); } }, 50); } }, '+ ' + g) : null); })),
      h('div.panel', h('h4', 'Missões'), h('table.t', h('tr', h('th', 'Missão'), h('th', 'Tipo'), h('th', 'Status')), quests.map(q => h('tr', h('td', q.title), h('td', q.questType || 'secundária'), h('td', badge(q.status)))))));
  }
  function consequences(c) {
    const list = db.all('consequence', c.id).sort((a, b) => a.at < b.at ? 1 : -1);
    return h('div.stack', h('p.src', 'Consequências registradas no encerramento de sessões. O sistema não as aplica sozinho: resolva na ala certa (missões, reputação, itens, fichas) e marque aqui.'),
      list.length ? h('table.t', h('tr', ['Quando', 'Sessão', 'Consequência', 'Status', ''].map(x => h('th', x))), list.map(q => h('tr', h('td', TI.ui.fmtDate(q.at)), h('td', (db.get(q.sessionId) || {}).title || '—'), h('td', q.text), h('td', badge(q.status, q.status === 'aplicada' ? 'ok' : 'warn')),
        h('td', h('div.row', q.status !== 'aplicada' ? h('button.btn.sm', { onclick: async () => { await db.tx('Consequência aplicada', t => { const x = t.get(q.id); x.status = 'aplicada'; x.appliedAt = db.now(); t.put(x); }, { campaignId: c.id }); } }, 'Marcar aplicada') : null,
          h('button.btn.sm', { onclick: async () => { await db.tx('Consequência descartada', t => { const x = t.get(q.id); x.status = 'descartada'; t.put(x); }, { campaignId: c.id }); } }, 'Descartar')))))) : TI.ui.emptyState('Sem consequências pendentes', 'Elas surgem no encerramento das sessões.'));
  }
  /** Mapa visual de relações (SVG em círculo), equivalente à lista acessível abaixo. */
  function relationMap(rels, name, gm) {
    const ids = [...new Set(rels.flatMap(r => [r.from, r.to]))]; if (!ids.length) return null;
    const W = 720, H = 420, cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 60; const pos = {};
    ids.forEach((id, i) => { const a = (i / ids.length) * Math.PI * 2 - Math.PI / 2; pos[id] = [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
    const NS = 'http://www.w3.org/2000/svg'; const el = (t, at, txt) => { const e = document.createElementNS(NS, t); for (const k in at) e.setAttribute(k, at[k]); if (txt) e.textContent = txt; return e; };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Mapa de relações', class: 'relmap' });
    const COL = { aliado: '#8fb07a', inimigo: '#e07a6f', rival: '#e2b55c', membro: '#b58a48', dívida: '#d6a35b', vínculo: '#bcd2dc' };
    for (const r of rels) { const [x1, y1] = pos[r.from], [x2, y2] = pos[r.to]; svg.appendChild(el('line', { x1, y1, x2, y2, stroke: COL[r.kind] || '#8d7c62', 'stroke-width': 2, 'stroke-dasharray': r.visibility === 'mestre' ? '6 4' : '' })); svg.appendChild(el('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 4, fill: '#b8a88c', 'font-size': 11, 'text-anchor': 'middle' }, r.kind)); }
    for (const id of ids) { const [x, y] = pos[id]; svg.appendChild(el('circle', { cx: x, cy: y, r: 8, fill: '#241b15', stroke: '#eac889', 'stroke-width': 2 })); svg.appendChild(el('text', { x, y: y + 22, fill: '#f4e9d4', 'font-size': 12, 'text-anchor': 'middle', 'font-family': 'Georgia' }, name(id))); }
    return h('div.panel', h('h4', 'Mapa de relações'), svg, h('small', 'Linhas tracejadas: visíveis só ao mestre. Cores por tipo; a lista abaixo traz o mesmo conteúdo.'));
  }
  function relations(c, gm) {
    const rels = db.all('relation', c.id).filter(r => gm || r.visibility !== 'mestre');
    const name = (id) => { const r = db.get(id); return r ? (r.name || r.title) : '(removido)'; };
    const ents = db.all(undefined, c.id).filter(r => ['actor', 'faction', 'location', 'quest'].includes(r.type) && (gm || r.visibility !== 'mestre'));
    const from = h('select', ents.map(e => h('option', { value: e.id }, e.name || e.title))), to = h('select', ents.map(e => h('option', { value: e.id }, e.name || e.title)));
    const kind = h('select', ['aliado', 'inimigo', 'membro', 'rumor', 'vínculo', 'rival', 'dívida', 'patrono'].map(k => h('option', k))); const vis = h('select', h('option', { value: 'mestre' }, 'Somente mestre'), h('option', { value: 'grupo' }, 'Grupo'));
    const by = {}; rels.forEach(r => { (by[r.from] = by[r.from] || []).push(r); });
    return h('div.stack', relationMap(rels, name, gm), gm ? h('div.panel', h('h4', 'Nova relação'), h('div.row', from, kind, to, vis, h('input#relLbl', { placeholder: 'Rótulo/validade', style: { maxWidth: '200px' } }), h('button.btn.sm', { onclick: async () => { if (from.value === to.value) return; await db.tx('Nova relação', t => t.create('relation', { campaignId: c.id, from: from.value, to: to.value, kind: kind.value, label: document.getElementById('relLbl').value, visibility: vis.value, status: 'ativa', origin: 'mestre' }), { campaignId: c.id }); } }, 'Adicionar'))) : null,
      h('div.panel', h('h4', 'Relações (lista acessível; equivalente ao grafo)'), rels.length ? h('table.t', h('tr', ['De', 'Tipo', 'Para', 'Rótulo', 'Visib.', ''].map(x => h('th', x))), rels.map(r => h('tr', h('td', name(r.from)), h('td', r.kind), h('td', name(r.to)), h('td', r.label || ''), h('td', TI.ui.visBadge(r.visibility)), h('td', gm ? h('button.btn-icon', { onclick: async () => { await db.tx('Remover relação', t => t.del(r.id), { campaignId: c.id }); } }, '×') : null)))) : h('p.muted', 'Nenhuma relação.')),
      h('div.panel', h('h4', 'Backlinks por entidade'), h('ul.log', Object.keys(by).map(id => h('li', h('b', name(id)), ': ', by[id].map(r => `${r.kind} → ${name(r.to)}`).join('; '))))));
  }

  Object.assign(TI.views, { editCanon: editEntry });
})(typeof self !== 'undefined' ? self : globalThis);
