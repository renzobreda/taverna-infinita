/* Taverna Infinita — Habitantes, Adversários e Bestiário: três rotas independentes sobre o mesmo serviço de atores. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, pageHead, badge, form, modal, closeModal, clear } = TI.ui, db = TI.db, CH = TI.character;

  const CFG = {
    habitante: { route: 'habitantes', title: 'Habitantes', sub: 'NPCs sociais: comerciantes, aliados, autoridades, contatos e membros de guildas.', icon: 'people',
      fields: [{ k: 'profession', label: 'Profissão' }, { k: 'affiliation', label: 'Guilda/facção' }, { k: 'residence', label: 'Residência' }, { k: 'disposition', label: 'Relação com o grupo', type: 'select', options: ['neutro', 'aliado', 'amigável', 'desconfiado', 'hostil', 'inimigo'] },
        { k: 'availability', label: 'Disponibilidade' }, { k: 'services', label: 'Serviços', wide: true }, { k: 'motivation', label: 'Motivação', type: 'textarea', wide: true }, { k: 'goals', label: 'Objetivos', type: 'textarea', wide: true },
        { k: 'appearance', label: 'Aparência', type: 'textarea' }, { k: 'voice', label: 'Voz / jeito de falar', type: 'textarea' }, { k: 'reputationText', label: 'Reputação', type: 'textarea' }, { k: 'secrets', label: 'Segredos (somente mestre)', type: 'textarea', wide: true, gm: true }],
      filters: ['disposition', 'affiliation', 'residence'] },
    adversario: { route: 'adversarios', title: 'Adversários', sub: 'Oponentes individuais e grupos hostis. Modelos geram instâncias independentes em combate.', icon: 'skull',
      fields: [{ k: 'role', label: 'Papel' }, { k: 'group', label: 'Grupo hostil' }, { k: 'objective', label: 'Objetivo' }, { k: 'morale', label: 'Moral/reação' }, { k: 'isTemplate', label: 'Modelo reutilizável', type: 'checkbox' },
        { k: 'tactics', label: 'Comportamento/tática anotada (mestre)', type: 'textarea', wide: true, gm: true }, { k: 'loot', label: 'Recompensa/saque (manual)', type: 'textarea', wide: true }, { k: 'variants', label: 'Variantes', type: 'textarea', wide: true }],
      filters: ['group', 'role'] },
    criatura: { route: 'bestiario', title: 'Bestiário', sub: 'Espécies, variantes e chefes reutilizáveis. Status separa oficial (com fonte), customizada e proposta.', icon: 'paw',
      fields: [{ k: 'species', label: 'Espécie' }, { k: 'variant', label: 'Variante' }, { k: 'habitat', label: 'Habitat / bioma' }, { k: 'dungeonLevel', label: 'Andar/nível de dungeon' }, { k: 'size', label: 'Porte' }, { k: 'diet', label: 'Dieta' }, { k: 'locomotion', label: 'Locomoção' }, { k: 'senses', label: 'Sentidos' },
        { k: 'verification', label: 'Status', type: 'select', options: [['customizada', 'Customizada'], ['proposta', 'Proposta (não validada)'], ['oficial', 'Oficial (exige fonte e página)']] }, { k: 'sourceRef', label: 'Fonte (livro, página)' }, { k: 'isBoss', label: 'Chefe', type: 'checkbox' }, { k: 'isTemplate', label: 'Modelo reutilizável', type: 'checkbox' },
        { k: 'behavior', label: 'Comportamento', type: 'textarea', wide: true }, { k: 'specialAbilities', label: 'Habilidades especiais', type: 'textarea', wide: true }, { k: 'materials', label: 'Materiais/saque', type: 'textarea', wide: true }],
      filters: ['habitat', 'verification', 'dungeonLevel', 'creatureType', 'sizeClass', 'iqClass', 'sourceBook'] }
  };

  for (const cat of Object.keys(CFG)) {
    const cfg = CFG[cat];
    route(cfg.route, { title: cfg.title, render: (args) => args[0] ? detail(cat, args[0]) : list(cat, args) });
  }

  function list(cat) {
    const cfg = CFG[cat]; const c = campaign(); const gm = isGM();
    const all = TI.views.actors(cat);
    const st = { q: '', f: {} };
    const grid = h('div.cards');
    const draw = () => {
      clear(grid);
      const l = all.filter(a => (!st.q || JSON.stringify([a.name, a.tags, a.profession, a.species, a.habitat, a.group, a.affiliation, a.location, a.race, (a.traits || []).map(t => t.name)]).toLowerCase().includes(st.q)) && Object.entries(st.f).every(([k, v]) => !v || String(a[k] || '') === v));
      if (!l.length) grid.appendChild(TI.ui.emptyState(`Nenhum registro em ${cfg.title}`, cat === 'criatura' ? 'Fenda não traz fichas de criaturas: crie espécies como customizadas/propostas ou cadastre fichas de livros com fonte e página.' : 'Crie o primeiro registro.'));
      for (const a of l) {
        const d = CH.derived(a);
        grid.appendChild(h('article.ccard', h('div.top', TI.views.portraitEl(a.portrait, null, a.name, a.category), h('div.grow', h('a.nm', { href: `#/${cfg.route}/${a.id}` }, a.name),
          h('div.meta', [a.profession, a.species, a.variant, a.group, a.role, a.affiliation].filter(Boolean).join(' · '))), a.verification ? badge(a.verification, a.verification === 'oficial' ? 'ok' : a.verification === 'proposta' ? 'warn' : '') : null, a.visibility === 'mestre' ? TI.ui.visBadge('mestre') : null),
          cat === 'habitante' ? h('div.row', badge(a.disposition || 'neutro', a.disposition === 'hostil' || a.disposition === 'inimigo' ? 'err' : a.disposition === 'aliado' ? 'ok' : ''), a.residence ? h('small', a.residence) : null) : null,
          h('div.statline', ['ST', 'DX', 'IQ', 'HT'].map(k => h('span', k, h('b', d[k]))), h('span', 'PV', h('b', d.HP)), h('span', 'Esq', h('b', d.Dodge))),
          gm ? h('div.row', h('button.btn.sm', { onclick: () => addToEncounter(a) }, icon('sword'), 'Ao encontro'), h('button.btn.sm.primary', { onclick: () => go(`${cfg.route}/${a.id}`) }, 'Editar'), isGM() ? h('button.btn.sm.danger', { title: 'Apagar', 'aria-label': 'Apagar ' + a.name, onclick: () => TI.ui.deleteRecord(a) }, 'Apagar') : null, h('button.btn.sm', { onclick: () => duplicate(a) }, 'Duplicar'), cat === 'criatura' ? h('button.btn.sm', { onclick: () => threat([a]) }, 'Comparar') : null) : null));
      }
    };
    const filterSel = (k) => { const vals = [...new Set(all.map(a => a[k]).filter(Boolean))]; if (!vals.length) return null; return h('select', { style: { width: 'auto' }, 'aria-label': 'Filtro ' + k, onchange: (e) => { st.f[k] = e.target.value; draw(); } }, h('option', { value: '' }, k + ': todos'), vals.map(v => h('option', { value: v }, v))); };
    draw();
    return h('div.stack', pageHead(cfg.title, cfg.sub, gm ? [
      cat === 'criatura' ? h('button.btn.primary', { onclick: creatureCatalog }, icon('book'), 'Do catálogo (MB)') : null,
      cat === 'criatura' ? h('button.btn', { onclick: randomTables }, icon('dice'), 'Encontros aleatórios') : null,
      cat !== 'habitante' ? h('button.btn', { onclick: () => threat(all) }, 'Avaliar ameaça') : null,
      h('button.btn', { onclick: () => importJSON(cat) }, 'Importar JSON'),
      h('button.btn', { onclick: () => TI.ui.download(`${cfg.route}.json`, JSON.stringify({ format: 'taverna-infinita-atores', version: 1, category: cat, actors: all.map(a => ({ ...a, portrait: null })) }, null, 1)) }, 'Exportar modelos'),
      h('button.btn.primary', { onclick: () => TI.views.newCharacter(c, cat) }, icon('plus'), 'Novo')] : []),
      h('div.row', h('input', { type: 'search', placeholder: 'Pesquisar nome, tags, ambiente, raça, guilda, capacidades…', style: { maxWidth: '380px' }, oninput: (e) => { st.q = e.target.value.toLowerCase(); draw(); } }), cfg.filters.map(filterSel)),
      cat === 'criatura' && c.profile === 'fenda' ? h('p.alert.pend', 'Perfil Fenda: o documento menciona criaturas desconhecidas na dungeon, mas não define espécies nem fichas. Nada aqui é canônico até aprovação do mestre.') : null,
      grid);
  }

  function detail(cat, id) {
    const a = db.get(id); if (!a) return TI.ui.emptyState('Não encontrado', '');
    const cfg = CFG[cat]; const c = campaign(); const gm = isGM();
    const sheetEl = TI.views.sheet(id);
    const fields = cfg.fields.filter(f => gm || !f.gm);
    const extra = h('div.panel', h('h3', cfg.title.replace(/s$/, '') + ' — dados de campanha'),
      form(fields, a, async (k, v) => {
        if (k === 'verification' && v === 'oficial' && !a.sourceRef) { toast('Status "oficial" exige fonte e página. Preencha a fonte primeiro.', 'warn'); a.verification = 'customizada'; }
        await db.tx('Editar ' + a.name, t => t.put(a), { campaignId: c.id });
      }),
      cat === 'habitante' ? h('p.src', 'Mudar a relação (ex.: aliado → hostil) mantém o mesmo ID e histórico; para combatê-lo, use “Ao encontro”.') : null,
      h('div.row', gm ? h('button.btn.sm', { onclick: () => addToEncounter(a) }, icon('sword'), 'Adicionar ao encontro') : null,
        gm && cat === 'habitante' ? h('button.btn.sm', { onclick: async () => { await db.tx(a.name + ' passa a Adversário', t => { const x = t.get(a.id); x.category = 'adversario'; x.disposition = 'hostil'; t.put(x); }, { campaignId: c.id }); go('adversarios/' + a.id); } }, 'Mover para Adversários (mesmo ID)') : null),
      h('h4', 'Histórico de encontros'), h('ul.log', db.all('encounter', c.id).filter(e => e.participants.some(p => p.actorId === a.id || p.templateId === a.id)).map(e => h('li', e.name, ' ', badge(e.status)))));
    sheetEl.insertBefore(extra, sheetEl.children[1]);
    return sheetEl;
  }

  /** Converte ficha de animal do MB em modelo de criatura (dados da ficha; ataques definidos pelo mestre). */
  function fromCatalog(r, c) {
    const base = CH.blankCharacter(); const mv = parseInt(r.Move, 10);
    const a = { ...base, name: r.name, campaignId: c.id, category: 'criatura', isTemplate: true, visibility: 'mestre', verification: 'oficial', sourceRef: `MB p.${r.page}`, sourceBook: 'MB', species: r.name,
      attrs: { ST: r.ST, DX: r.DX, IQ: r.IQ, HT: r.HT }, sm: parseInt(r.SM, 10) || 0, sizeClass: 'MT ' + (r.SM || '0'), iqClass: r.IQ <= 5 ? 'animal (IQ ≤ 5)' : 'sapiente', size: r.weight || '',
      creatureType: (r.traits || []).find(t => /Animal|Doméstico|Selvagem|Monstro/i.test(t)) || 'criatura',
      buy: { HP: 0, FP: 0, Will: r.Will - r.IQ, Per: r.Per - r.IQ, Speed: Math.round((r.Speed - (r.DX + r.HT) / 4) / 0.25), Move: Number.isFinite(mv) ? mv - Math.floor(r.Speed) : 0 },
      traits: (r.traits || []).map(t => ({ id: db.uid('tr'), name: t, kind: 'traço', points: 0, active: 'passivo', notes: `MB p.${r.page} (custo não listado na ficha)` })),
      skills: (r.skills || []).map(s => ({ id: db.uid('sk'), name: s.name, attr: 'DX', diff: 'M', points: 0, defaultLevel: s.nh, notes: `NH ${s.nh} da ficha (MB p.${r.page})` })),
      specialAbilities: Number.isFinite(mv) ? '' : 'Deslocamento: ' + r.Move, behavior: '', materials: '', history: [{ at: db.now(), text: `Importado do catálogo: MB p.${r.page}` }],
      notesPrivate: 'Ataques naturais (dentes, garras, cascos) e dano: defina conforme a ficha/regra do livro.' };
    const d = CH.derived(a); a.checkDodge = d.Dodge === r.Dodge ? 'confere' : `ficha ${r.Dodge}, calculada ${d.Dodge}`; return a;
  }
  function creatureCatalog() {
    const c = campaign(); const list = ((root.TI_CATALOGO_CRIATURAS || {}).records) || [];
    const body = h('div.stack', h('p.src', 'Fichas de Animais do Módulo Básico (p.455–461): atributos, secundárias, MT, peso, características e NH. As criaturas entram como modelos oficiais com página; o mestre completa ataques e materiais. Nada entra no cânone de Fenda.'),
      h('div.catlist', list.map(r => h('div.catrow', h('div.grow', h('b', r.name), ' ', badge('MB p.' + r.page, 'pub'), h('div', h('small', `ST ${r.ST} DX ${r.DX} IQ ${r.IQ} HT ${r.HT} · Vel ${r.Speed} · Esq ${r.Dodge} · Desl ${r.Move} · MT ${r.SM} · ${r.weight || ''}`)), h('div', h('small', (r.traits || []).join('; ')))),
        h('button.btn.sm.primary', { onclick: async () => { const a = fromCatalog(r, c); await db.tx('Bestiário: importar ' + r.name, t => t.put({ ...a, id: db.uid('actor'), type: 'actor' }), { campaignId: c.id }); toast(`${r.name} adicionado ao Bestiário (Esquiva ${a.checkDodge}).`, 'ok'); } }, 'Importar')))));
    modal('Catálogo de criaturas', body, [h('button.btn', { onclick: closeModal }, 'Concluir')], { wide: true });
  }
  async function duplicate(a) {
    const c = campaign(); const copy = { ...db.clone(a), id: db.uid('actor'), name: a.name + ' (variante)', hpCur: null, fpCur: null, conditions: [], history: [{ at: db.now(), text: 'Duplicado de ' + a.name }] };
    await db.tx('Duplicar ' + a.name, t => t.put(copy), { campaignId: c.id }); toast('Cópia criada; o original não foi alterado.', 'ok');
  }

  /** Adiciona ao encontro ativo (cria um se não houver). Modelos geram N instâncias com PV/PF próprios. */
  async function addToEncounter(a, qty) {
    const c = campaign();
    if (qty == null) {
      if (a.isTemplate || a.category === 'criatura' || a.category === 'adversario') { const v = await TI.ui.promptDlg('Quantidade', `Quantas instâncias de ${a.name}?`, '1'); qty = Math.max(1, Math.min(50, Number(v) || 0)); if (!v) return; }
      else qty = 1;
    }
    await db.tx(`Adicionar ${qty}× ${a.name} ao encontro`, (t) => {
      let e = c.activeEncounterId ? t.get(c.activeEncounterId) : null;
      if (!e) { e = t.create('encounter', { campaignId: c.id, name: 'Encontro ' + new Date().toLocaleDateString('pt-BR'), status: 'preparando', round: 0, turnIndex: 0, order: [], participants: [], effects: [], log: [], mapId: null, visibility: 'mestre' }); const cc = t.get(c.id); cc.activeEncounterId = e.id; t.put(cc); }
      TI.views.pushParticipants(e, a, qty); t.put(e);
    }, { campaignId: c.id });
    toast(`${qty}× ${a.name} no encontro.`, 'ok');
  }

  async function importJSON(cat) {
    const f = await TI.ui.pickFile('.json'); if (!f) return; const c = campaign();
    let obj; try { obj = JSON.parse(await f.text()); } catch (e) { return toast('JSON inválido.', 'err'); }
    const arr = Array.isArray(obj) ? obj : obj.actors; if (!Array.isArray(arr)) return toast('Esperado: lista de atores ou {actors:[...]}.', 'err');
    const ok = [], bad = [];
    for (const x of arr) { if (x && typeof x.name === 'string' && x.name.trim()) { const base = CH.blankCharacter(); ok.push({ ...base, ...x, attrs: { ...base.attrs, ...(x.attrs || {}) }, buy: { ...base.buy, ...(x.buy || {}) }, id: db.uid('actor'), campaignId: c.id, category: cat, portrait: null, verification: x.verification === 'oficial' && !x.sourceRef ? 'proposta' : (x.verification || 'proposta') }); } else bad.push(x); }
    if (!await TI.ui.confirmDlg('Importar', `${ok.length} registro(s) válido(s), ${bad.length} rejeitado(s). Importar como novos registros?`, 'Importar')) return;
    await db.tx(`Importar ${ok.length} em ${CFG[cat].title}`, t => ok.forEach(r => t.put(r)), { campaignId: c.id });
  }

  /** Comparação de ameaça — informa características, não calcula "nível de desafio". */
  function threat(list) {
    const rows = list.map(a => { const d = CH.derived(a); const w = (a.weapons || [])[0]; const s = w && (a.skills || []).find(x => x.name === w.skill); return { a, d, atk: s ? CH.skillLevel(a, s, d) : '—', dmg: w ? CH.weaponDamage(a, w, d) + ' ' + (w.type || '') : '—' }; });
    modal('Comparação de ameaça', h('div.stack', h('p.src', 'GURPS não tem “nível de desafio”. Compare características e classifique manualmente.'),
      h('div.scroll-x', h('table.t', h('tr', ['Nome', 'PV', 'Esquiva', 'NH ataque', 'Dano', 'RD tronco', 'Vel.', 'Classificação do mestre'].map(x => h('th', x))),
        rows.map(r => h('tr', h('td', r.a.name), h('td.n', r.d.HP), h('td.n', r.d.Dodge), h('td.n', r.atk), h('td', r.dmg), h('td.n', r.d.dr.tronco), h('td.n', r.d.Speed),
          h('td', h('select', { onchange: async (e) => { await db.tx('Classificar ameaça', t => { const x = t.get(r.a.id); x.threat = e.target.value; t.put(x); }, { campaignId: campaign().id }); } }, ['', 'trivial', 'menor', 'comparável', 'perigosa', 'mortal'].map(v => h('option', { selected: r.a.threat === v }, v))))))))), [], { wide: true });
  }

  /** Tabelas de encontros aleatórios configuráveis; resultado sempre RASCUNHO. */
  function randomTables() {
    const c = campaign(); const tables = db.all('rtable', c.id).filter(t => t.kind === 'encontro');
    const body = h('div.stack');
    const draw = () => {
      clear(body);
      body.appendChild(h('p.src', 'Pesos, ambiente, horário e profundidade definidos pelo mestre. O resultado é um rascunho; nada vira cânone nem encontro sem confirmação.'));
      for (const tb of db.all('rtable', c.id).filter(t => t.kind === 'encontro')) {
        body.appendChild(h('div.panel', h('div.row.between', h('h4', tb.name + (tb.env ? ' · ' + tb.env : '') + (tb.depth ? ' · ' + tb.depth : '')), h('div.row',
          h('button.btn.sm', { onclick: async () => {
            const total = tb.entries.reduce((s, e) => s + (Number(e.weight) || 0), 0); if (!total) return toast('Tabela vazia.', 'warn');
            const arr = new Uint32Array(1); crypto.getRandomValues(arr); let r = arr[0] % total; const pick = tb.entries.find(e => (r -= (Number(e.weight) || 0)) < 0);
            const actor = pick.actorId ? db.get(pick.actorId) : null;
            modal('Sorteio (rascunho)', h('div.stack', h('p', h('b', pick.label || (actor && actor.name) || '—'), pick.qty ? ` × ${pick.qty}` : ''), h('p.alert.pend', 'Rascunho não canônico.')),
              [actor ? h('button.btn.primary', { onclick: async () => { closeModal(); const q = String(pick.qty || '1').trim(); const n = TI.dice.parseDamage(q) ? TI.dice.rollDamage(q).total : (parseInt(q, 10) || 1); await addToEncounter(actor, Math.max(1, n)); } }, 'Levar ao encontro') : null, h('button.btn', { onclick: closeModal }, 'Descartar')]);
          } }, icon('dice'), 'Sortear'), h('button.btn.sm', { onclick: async () => { await db.tx('Remover tabela', t => t.del(tb.id), { campaignId: c.id }); draw(); } }, '×'))),
          TI.views.listEditor('Entradas', tb.entries, [{ k: 'label', label: 'Resultado' }, { k: 'actorId', label: 'Modelo', type: 'select', options: [['', '—']].concat(TI.views.actors().filter(a => a.category !== 'aventureiro').map(a => [a.id, a.name])) }, { k: 'qty', label: 'Qtd (n ou nd)', w: 80 }, { k: 'weight', label: 'Peso', type: 'number', w: 60 }],
            () => ({ id: db.uid('re'), label: '', weight: 1, qty: 1 }), async () => { await db.tx('Editar tabela', t => t.put(tb), { campaignId: c.id }); draw(); })));
      }
    };
    draw();
    modal('Encontros aleatórios', body, [h('button.btn.primary', { onclick: async () => { const n = await TI.ui.promptDlg('Nova tabela', 'Nome (ex.: Patrulha do 1º andar — noite)', ''); if (!n) return; await db.tx('Nova tabela', t => t.create('rtable', { campaignId: c.id, kind: 'encontro', name: n, env: '', depth: '', entries: [], visibility: 'mestre' }), { campaignId: c.id }); draw(); } }, 'Nova tabela')], { wide: true });
  }

  Object.assign(TI.views, { addToEncounter, threat });
})(typeof self !== 'undefined' ? self : globalThis);
