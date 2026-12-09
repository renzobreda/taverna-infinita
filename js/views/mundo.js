/* Taverna Infinita — Quadro de Contratos (missões e expedições), Guildas e Facções (reputação, profissões de Fenda) e Grimório. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, pageHead, badge, form, modal, closeModal, clear } = TI.ui, db = TI.db, CH = TI.character;
  const uid = db.uid;

  /* ---------- Contratos ---------- */
  route('contratos', { title: 'Quadro de Contratos', render: () => {
    const c = campaign(); const gm = isGM();
    const tab = TI.views._qTab || 'contratos';
    const tabs = h('div.tabs', [['contratos', 'Contratos e missões'], ['expedicoes', 'Expedições']].map(([k, l]) => h('button', { 'aria-selected': tab === k, onclick: () => { TI.views._qTab = k; TI.views.render(); } }, l)));
    return h('div.stack', pageHead(gm ? 'Quadro de Contratos' : 'Missões', 'Contratante, objetivos, prazos, pistas e recompensas. Modelos vazios nunca viram acontecimentos da mesa.', gm ? [
      tab === 'contratos' ? h('button.btn', { onclick: () => newQuest(true) }, 'Modelo vazio (rascunho)') : null,
      h('button.btn.primary', { onclick: () => tab === 'contratos' ? newQuest(false) : newExpedition() }, icon('plus'), tab === 'contratos' ? 'Novo contrato' : 'Nova expedição')] : []), tabs,
      tab === 'contratos' ? questList(c, gm) : expeditions(c, gm));
  } });

  function questList(c, gm) {
    const qs = db.all('quest', c.id).filter(q => gm || q.visibility !== 'mestre');
    if (!qs.length) return TI.ui.emptyState('Nenhum contrato', 'Pregue o primeiro contrato no quadro.');
    return h('div.cards', qs.map(q => {
      const objs = (q.objectives || []).filter(o => gm || o.visibility !== 'mestre');
      return h('article.panel', h('div.row.between', h('h3', { style: { margin: 0 } }, q.title), h('div.row', badge(q.status, q.status === 'concluída' ? 'ok' : q.status === 'falhou' ? 'err' : ''), q.draft ? badge('rascunho não canônico', 'warn') : null, gm ? TI.ui.visBadge(q.visibility) : null)),
        h('small', [q.patron && 'Contratante: ' + q.patron, q.location && 'Local: ' + q.location, q.deadline && 'Prazo: ' + q.deadline].filter(Boolean).join(' · ')),
        q.danger ? h('p', h('b', 'Perigo: '), q.danger) : null, q.reward ? h('p', h('b', 'Recompensa: '), q.reward) : null,
        h('ul', objs.map(o => h('li', h('label.check', h('input', { type: 'checkbox', checked: o.done, disabled: !gm, onchange: async (e) => { await db.tx('Objetivo', t => { const x = t.get(q.id); x.objectives.find(y => y.id === o.id).done = e.target.checked; t.put(x); }, { campaignId: c.id }); } }), o.text, o.visibility === 'mestre' && gm ? ' (oculto)' : '')))),
        gm ? h('div.row', h('button.btn.sm', { onclick: () => editQuest(q) }, 'Editar'), h('button.btn.sm', { onclick: () => newExpedition(q) }, 'Iniciar expedição')) : null);
    }));
  }
  async function newQuest(draft) {
    const c = campaign(); const q = await db.tx('Novo contrato', t => t.create('quest', { campaignId: c.id, title: draft ? 'Modelo de contrato (coleta/proteção/investigação)' : 'Novo contrato', draft: !!draft, status: 'aberta', patron: '', patronId: null, group: '', location: '', mapId: null, danger: '', reward: '', payment: 0, deadline: '', prereq: '', objectives: [], clues: [], materials: '', consequences: '', factionId: null, visibility: 'mestre' }), { campaignId: c.id });
    editQuest(q);
  }
  function editQuest(q0) {
    const c = campaign(); const q = db.clone(q0);
    const npcs = TI.views.actors().filter(a => a.category !== 'aventureiro'); const facs = db.all('faction', c.id); const maps = db.all('map', c.id);
    const body = h('div.stack', form([{ k: 'title', label: 'Título', wide: true }, { k: 'status', label: 'Status', type: 'select', options: ['aberta', 'aceita', 'em andamento', 'concluída', 'falhou', 'cancelada'] }, { k: 'questType', label: 'Tipo', type: 'select', options: ['principal', 'secundária', 'pessoal', 'de guilda'] }, { k: 'visibility', label: 'Visibilidade', type: 'select', options: [['mestre', 'Somente mestre'], ['grupo', 'Grupo'], ['publico', 'Público']] },
      { k: 'patron', label: 'Contratante (texto)' }, { k: 'patronId', label: 'Contratante (NPC)', type: 'select', options: [['', '—']].concat(npcs.map(a => [a.id, a.name])) }, { k: 'factionId', label: 'Guilda/facção', type: 'select', options: [['', '—']].concat(facs.map(f => [f.id, f.name])) },
      { k: 'mapId', label: 'Mapa/andar', type: 'select', options: [['', '—']].concat(maps.map(m => [m.id, m.name])) }, { k: 'location', label: 'Local/andar (texto)' }, { k: 'deadline', label: 'Prazo (calendário ficcional)' }, { k: 'payment', label: 'Pagamento ($, se combinado)', type: 'number' },
      { k: 'danger', label: 'Perigo descrito' }, { k: 'reward', label: 'Recompensas (texto)', wide: true }, { k: 'prereq', label: 'Pré-requisitos', wide: true }, { k: 'materials', label: 'Materiais', wide: true }, { k: 'consequences', label: 'Consequências (manuais)', type: 'textarea', wide: true }, { k: 'draft', label: 'Rascunho/modelo (não canônico)', type: 'checkbox' }], q),
      TI.views.listEditor('Objetivos e subobjetivos', q.objectives, [{ k: 'text', label: 'Objetivo' }, { k: 'done', label: 'Feito', type: 'checkbox' }, { k: 'visibility', label: 'Visib.', type: 'select', options: ['grupo', 'mestre'] }], () => ({ id: uid('ob'), text: '', done: false, visibility: 'grupo' }), async () => { closeModal(); editQuest(q); }),
      TI.views.listEditor('Pistas', q.clues = q.clues || [], [{ k: 'text', label: 'Pista' }, { k: 'found', label: 'Encontrada', type: 'checkbox' }], () => ({ id: uid('cl'), text: '', found: false }), async () => { closeModal(); editQuest(q); }));
    modal('Contrato', body, [TI.ui.delBtn(q),
      h('button.btn.primary', { onclick: async () => { ['patronId', 'factionId', 'mapId'].forEach(k => { if (q[k] === '') q[k] = null; }); closeModal(); await db.tx('Salvar contrato ' + q.title, t => t.put(q), { campaignId: c.id }); } }, 'Salvar')], { wide: true });
  }

  function expeditions(c, gm) {
    const ex = db.all('expedition', c.id).filter(x => gm || x.visibility !== 'mestre');
    if (!ex.length) return TI.ui.emptyState('Nenhuma expedição', 'Planeje participantes, suprimentos, luz e tempo. Regras de viagem/sobrevivência só se ativadas e verificadas.');
    return h('div.stack', ex.map(x => h('article.panel', h('div.row.between', h('h3', { style: { margin: 0 } }, x.name), badge(x.status)),
      h('small', `Participantes: ${(x.members || []).map(id => (db.get(id) || {}).name).filter(Boolean).join(', ') || '—'} · Contrato: ${(db.get(x.questId) || {}).title || '—'}`),
      h('div.grid3', h('div', h('b', 'Tempo: '), x.time || '—'), h('div', h('b', 'Luz: '), x.light || '—'), h('div', h('b', 'Água/comida: '), x.food || '—')),
      gm ? TI.views.listEditor('Registro da expedição (descobertas, despesas, descanso, retorno)', x.entries, [{ k: 'when', label: 'Quando' }, { k: 'text', label: 'Descrição' }, { k: 'cost', label: 'Despesa $', type: 'number', w: 90 }, { k: 'loot', label: 'Materiais obtidos' }], () => ({ id: uid('xe'), when: c.worldDate || '', text: '', cost: 0, loot: '' }), async () => { await db.tx('Registro de expedição', t => t.put(x), { campaignId: c.id }); }) : null,
      gm ? h('div.row', h('button.btn.sm', { onclick: () => editExpedition(x) }, 'Editar'), h('button.btn.sm', { onclick: () => settleExpedition(x) }, 'Lançar despesas na tesouraria')) : null)));
  }
  async function newExpedition(q) { const c = campaign(); const x = await db.tx('Nova expedição', t => t.create('expedition', { campaignId: c.id, name: q ? 'Expedição: ' + q.title : 'Nova expedição', questId: q ? q.id : null, status: 'planejada', members: [], equipment: '', food: '', light: '', time: '', transport: '', entries: [], visibility: 'mestre' }), { campaignId: c.id }); TI.views._qTab = 'expedicoes'; editExpedition(x); }
  function editExpedition(x0) {
    const c = campaign(); const x = db.clone(x0); const party = TI.views.actors().filter(a => a.category !== 'criatura');
    modal('Expedição', h('div.stack', form([{ k: 'name', label: 'Nome', wide: true }, { k: 'status', label: 'Status', type: 'select', options: ['planejada', 'em curso', 'retornou', 'perdida'] }, { k: 'time', label: 'Tempo decorrido' }, { k: 'light', label: 'Luz' }, { k: 'food', label: 'Alimentação/água' }, { k: 'transport', label: 'Transporte' }, { k: 'equipment', label: 'Equipamento/consumíveis', type: 'textarea', wide: true }, { k: 'rest', label: 'Descanso/recuperação', type: 'textarea', wide: true }], x),
      h('div.field', h('span', 'Participantes'), h('div.chips', party.map(a => h('button.chip' + ((x.members || []).includes(a.id) ? '.on' : ''), { onclick: (e) => { x.members = (x.members || []).includes(a.id) ? x.members.filter(i => i !== a.id) : (x.members || []).concat(a.id); e.currentTarget.classList.toggle('on'); } }, a.name))))),
      [TI.ui.delBtn(x0), h('button.btn.primary', { onclick: async () => { closeModal(); await db.tx('Salvar expedição', t => t.put(x), { campaignId: c.id }); } }, 'Salvar')], { wide: true });
  }
  async function settleExpedition(x) {
    const c = campaign(); const total = (x.entries || []).filter(e => !e.settled).reduce((s, e) => s + (Number(e.cost) || 0), 0);
    if (!total) return toast('Sem despesas novas.', 'warn');
    if (!await TI.ui.confirmDlg('Lançar despesas', `Debitar ${TI.ui.money(total)} da tesouraria do grupo?`, 'Lançar')) return;
    await db.tx('Despesas da expedição', t => { const xx = t.get(x.id); xx.entries.forEach(e => { if (Number(e.cost)) e.settled = true; }); t.put(xx); t.create('ledger', { campaignId: c.id, actorId: null, treasury: true, amount: -total, kind: 'despesa', note: x.name, at: db.now(), visibility: 'grupo' }); }, { campaignId: c.id });
  }

  /* ---------- Guildas e Facções ---------- */
  route('faccoes', { title: 'Guildas e Facções', render: () => {
    const c = campaign(); const gm = isGM();
    const tab = TI.views._fTab || 'faccoes';
    const tabs = h('div.tabs', [['faccoes', 'Guildas e facções'], ...(c.profile === 'fenda' ? [['profissoes', 'Profissões de Fenda']] : [])].map(([k, l]) => h('button', { 'aria-selected': tab === k, onclick: () => { TI.views._fTab = k; TI.views.render(); } }, l)));
    return h('div.stack', pageHead(gm ? 'Guildas e Facções' : 'Relações', 'Membros, influência, reputação por personagem e grupo, alianças e rivalidades. Reputação narrativa não altera pontos.', gm && tab === 'faccoes' ? [h('button.btn.primary', { onclick: newFaction }, icon('plus'), 'Nova facção')] : []), tabs,
      tab === 'faccoes' ? factions(c, gm) : professions());
  } });
  function factions(c, gm) {
    const fs = db.all('faction', c.id).filter(f => gm || f.visibility !== 'mestre');
    if (!fs.length) return TI.ui.emptyState('Nenhuma facção', 'Crie guildas, ordens e grupos.');
    return h('div.cards', fs.map(f => h('article.panel', h('div.row.between', h('h3', { style: { margin: 0 } }, f.name), h('div.row', f.kind ? badge(f.kind) : null, f.source ? badge(f.source, 'pub') : null)),
      h('p', f.description || ''), f.canonStatus ? h('small', f.canonStatus) : null,
      h('div', h('b', 'Membros: '), (f.members || []).map(m => (db.get(m.actorId) || {}).name).filter(Boolean).join(', ') || '—'),
      (f.reputation || []).length ? h('div', h('b', 'Reputação: '), f.reputation.map(r => `${(db.get(r.actorId) || {}).name || r.who || 'grupo'}: ${r.value}`).join(' · ')) : null,
      gm ? h('button.btn.sm', { onclick: () => editFaction(f) }, 'Abrir') : null)));
  }
  async function newFaction() { const c = campaign(); const f = await db.tx('Nova facção', t => t.create('faction', { campaignId: c.id, name: 'Nova facção', kind: 'guilda', description: '', services: '', members: [], reputation: [], favors: [], resources: '', history: [], visibility: 'mestre' }), { campaignId: c.id }); editFaction(f); }
  function editFaction(f0) {
    const c = campaign(); const f = db.clone(f0); const people = TI.views.actors(); const facs = db.all('faction', c.id).filter(x => x.id !== f.id);
    const re = async () => { closeModal(); editFaction(f); };
    modal(f.name, h('div.stack', form([{ k: 'name', label: 'Nome' }, { k: 'kind', label: 'Tipo', type: 'select', options: ['guilda', 'ordem', 'governo', 'culto', 'bando', 'família', 'outro'] }, { k: 'visibility', label: 'Visibilidade', type: 'select', options: [['mestre', 'Somente mestre'], ['grupo', 'Grupo'], ['publico', 'Público']] },
      { k: 'description', label: 'Descrição', type: 'textarea', wide: true }, { k: 'services', label: 'Serviços/contratos', type: 'textarea', wide: true }, { k: 'resources', label: 'Recursos e locais', type: 'textarea', wide: true }, { k: 'gmNotes', label: 'Notas do mestre (privadas)', type: 'textarea', wide: true }], f),
      f.source ? h('p.src', `Fonte: ${f.source}. Use somente atribuições do PDF; líderes, sedes, símbolos e alianças são completados pelo mestre.`) : null,
      TI.views.listEditor('Membros', f.members, [{ k: 'actorId', label: 'Personagem', type: 'select', options: [['', '—']].concat(people.map(a => [a.id, a.name])) }, { k: 'rank', label: 'Posto' }, { k: 'since', label: 'Desde' }], () => ({ actorId: '', rank: '' }), re),
      TI.views.listEditor('Reputação (escala definida pelo mestre)', f.reputation, [{ k: 'actorId', label: 'Personagem (vazio = grupo)', type: 'select', options: [['', 'Grupo']].concat(people.filter(a => a.category === 'aventureiro').map(a => [a.id, a.name])) }, { k: 'value', label: 'Valor/nível' }, { k: 'reason', label: 'Motivo' }], () => ({ actorId: '', value: '0', reason: '' }), async () => { f.history = (f.history || []).concat({ at: db.now(), text: 'Reputação alterada' }); re(); }),
      TI.views.listEditor('Favores e dívidas', f.favors = f.favors || [], [{ k: 'who', label: 'Quem' }, { k: 'kind', label: 'Tipo', type: 'select', options: ['favor devido', 'favor a receber', 'dívida'] }, { k: 'text', label: 'Descrição' }], () => ({ who: '', kind: 'favor devido', text: '' }), re),
      TI.views.listEditor('Relações com outras facções', f.relations = f.relations || [], [{ k: 'factionId', label: 'Facção', type: 'select', options: facs.map(x => [x.id, x.name]) }, { k: 'kind', label: 'Relação', type: 'select', options: ['aliança', 'rivalidade', 'neutra', 'guerra', 'subordinada'] }, { k: 'notes', label: 'Notas' }], () => ({ factionId: facs[0] ? facs[0].id : '', kind: 'neutra' }), re),
      h('h4', 'Histórico'), h('ul.log', (f.history || []).map(x => h('li', h('time', TI.ui.fmtDate(x.at)), x.text)))), [
      TI.ui.delBtn(f0), h('button.btn.primary', { onclick: async () => { closeModal(); await db.tx('Salvar facção ' + f.name, t => t.put(f), { campaignId: c.id }); } }, 'Salvar')], { wide: true });
  }
  function professions() {
    const F = TI.fenda;
    return h('div.stack', h('p.src', 'FENDA p.2–4. Remuneração é qualitativa: não é convertida em salário numérico sem tabela aprovada. Profissões não são classes nem pacotes de pontos.'),
      F.PROFESSIONS.map(cat => h('div.panel', h('h3', cat.category), h('small.src', 'FENDA p.' + cat.page), h('table.t', h('tr', h('th', 'Profissão'), h('th', 'Descrição'), h('th', 'Perigo'), h('th', 'Remuneração')), cat.items.map(p => h('tr', h('td', h('b', p.name)), h('td', p.desc), h('td', p.danger), h('td', p.pay)))))));
  }

  /* ---------- Grimório ---------- */
  /* Grimório em livro: índice de magias à esquerda, página da magia à direita. Mesmos dados e mesma ação "Lançar" da tabela original. */
  const CHANCE3D6 = [0.5, 1.9, 4.6, 9.3, 16.2, 25.9, 37.5, 50.0, 62.5, 74.1, 83.8, 90.7, 95.4, 98.1, 99.5, 100];
  const chance3d6 = (nh) => nh == null ? null : nh < 3 ? 0 : nh >= 18 ? 100 : CHANCE3D6[nh - 3];
  const schoolIcon = (col) => /fogo/i.test(col || '') ? 'flame' : /luz|l\/t|lumin/i.test(col || '') ? 'star' : /movi|ar\b|vento|ener/i.test(col || '') ? 'bolt' : /conhec|mente|adivin/i.test(col || '') ? 'eye' : 'flask';
  const gems = (cost) => { const n = Math.min(8, Math.max(0, parseInt(cost, 10) || 0)); return h('span.gems', { 'aria-label': n ? n + ' PF' : 'sem custo registrado' }, n ? Array.from({ length: n }, () => h('i.gem')) : h('small', '—')); };
  function spellBook(a) {
    const gm = isGM(); void gm; const sels = TI.views._spSel = TI.views._spSel || {}; const idx = Math.min(sels[a.id] || 0, a.spells.length - 1), s = a.spells[idx];
    const nhOf = (sp) => CH.skillLevel(a, { ...sp, attr: sp.attr || 'IQ' }), nh = nhOf(s), ch = chance3d6(nh);
    const cast = () => TI.ui.rollDialog({ label: `${a.name}: ${s.name}`, nh: nh ?? 10, actorId: a.id, onDone: async () => { const cost = parseInt(s.cost, 10); if (cost && await TI.ui.confirmDlg('Gastar PF', `Deduzir ${cost} PF de ${a.name}?`, 'Deduzir')) TI.views.applyVital({ actorId: a.id }, 'fp', -cost, 'mágica ' + s.name); } });
    const list = h('div.sp-idx', a.spells.map((sp, i) => h('button.sp-i' + (i === idx ? '.sel' : ''), { type: 'button', 'aria-pressed': String(i === idx), onclick: () => { sels[a.id] = i; TI.views.render(); } },
      h('span.gl', icon(schoolIcon(sp.college))), h('span', h('b.t', sp.name), h('small', ' ' + (sp.college || 'sem escola'))), gems(sp.cost))));
    const stat = (k, v) => h('div', h('span.eyebrow', k), h('b.fr', v || '—'));
    const page = h('div.sp-pg', icon(schoolIcon(s.college), 'wm'), h('span.eyebrow', 'Escola · ' + (s.college || '—')), h('h3.t', s.name),
      s.notes ? h('p.sp-notes', h('span.eyebrow', 'Notas e fonte'), s.notes) : h('p.sp-notes.muted', 'Sem notas registradas. Registre custo, tempo e duração com a página da fonte.'),
      h('div.sp-stats', stat('Custo', s.cost), stat('Tempo', s.time), stat('Duração', s.duration), stat('Manutenção', s.maintain),
        h('div', h('span.eyebrow', 'NH ' + (nh ?? '—')), ch == null ? h('b.fr', '—') : [h('div.bar', h('i', { style: { width: ch + '%' } })), h('small.muted', ch + '% de sucesso')])),
      h('div.row', h('button.btn.primary', { onclick: cast }, icon('flask'), 'Lançar')));
    return h('section.panel.book-panel', h('div.row.between', h('h3', a.name), h('a', { href: '#/' + TI.views.routeFor(a) + '/' + a.id }, 'Ficha')), h('div.book', list, page));
  }
  route('grimorio', { title: 'Grimório', render: () => {
    const c = campaign(); const gm = isGM();
    const casters = TI.views.actors().filter(a => (a.spells || []).length);
    const items = db.all('magicitem', c.id).filter(i => gm || i.visibility !== 'mestre');
    return h('div.stack', pageHead('Grimório', 'Magias, poderes e itens mágicos registrados nas fichas. Automação apenas do custo em PF (transação); demais efeitos conforme o sistema de magia ativo e a fonte.', gm ? [h('button.btn.primary', { onclick: newItem }, icon('plus'), 'Item mágico')] : []),
      h('p.src', TI.rules.ref('magic.std') + ' · Livros no acervo: GURPS Magic/Magia 4e, Thaumatology (não processados integralmente — registre custo/tempo/duração com página).'),
      casters.length ? casters.map(spellBook) : TI.ui.emptyState('Nenhuma magia registrada', 'Adicione magias na aba "Magias e poderes" da ficha.'),
      h('div.panel', h('h3', 'Itens mágicos'), items.length ? h('table.t', h('tr', ['Item', 'Portador', 'Efeito', 'Energia/recarga', 'Fonte'].map(x => h('th', x))), items.map(i => h('tr', h('td', i.name), h('td', (db.get(i.holderId) || {}).name || '—'), h('td', i.effect), h('td', i.charges || ''), h('td.src', i.source || '')))) : h('p.muted', 'Nenhum.')));
  } });
  async function newItem() {
    const c = campaign(); const data = { name: '', holderId: '', effect: '', charges: '', source: '', visibility: 'mestre' };
    modal('Item mágico', form([{ k: 'name', label: 'Nome' }, { k: 'holderId', label: 'Portador', type: 'select', options: [['', '—']].concat(TI.views.actors().map(a => [a.id, a.name])) }, { k: 'effect', label: 'Efeito', type: 'textarea', wide: true }, { k: 'charges', label: 'Energia/recarga' }, { k: 'source', label: 'Fonte (livro p.)' }, { k: 'visibility', label: 'Visibilidade', type: 'select', options: [['mestre', 'Somente mestre'], ['grupo', 'Grupo']] }], data),
      [h('button.btn.primary', { onclick: async () => { if (!data.name) return; closeModal(); await db.tx('Item mágico', t => t.create('magicitem', { campaignId: c.id, ...data }), { campaignId: c.id }); } }, 'Salvar')]);
  }
})(typeof self !== 'undefined' ? self : globalThis);
