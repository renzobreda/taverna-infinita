/* Taverna Infinita — Nova campanha (seletor de perfil), Salão (painel da campanha) e configuração da campanha. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, state, campaign, isGM, toast, go, route, pageHead, badge, form, modal, closeModal } = TI.ui, db = TI.db;

  route('novacampanha', { title: 'Nova campanha', render: () => {
    const data = { name: '', profile: 'gurps', setting: '', tl: 3, pointsStart: 150, disadvLimit: -75, startingMoney: 1000 };
    const F = TI.fenda.PROFILE;
    const box = h('div.stack');
    const prof = h('div.cards',
      h('label.panel', h('h3', h('input', { type: 'radio', name: 'prof', checked: true, onchange: () => { data.profile = 'gurps'; draw(); } }), ' GURPS 4e genérico'), h('p.muted', 'Regras do Módulo Básico. Pontos, limite de desvantagens e moeda configuráveis. Sem regras de mesa de terceiros.')),
      h('label.panel', h('h3', h('input', { type: 'radio', name: 'prof', onchange: () => { data.profile = 'fenda'; draw(); } }), ' Campanha Fenda'), h('p.muted', 'Yrth · Fenris · a Fenda. Cria guildas, raças, profissões, Forja/refino e regras da mesa a partir do documento do mestre (FENDA, 7 p.). Pontos pendentes vão para o painel de decisões.')));
    const fields = h('div');
    function draw() {
      TI.ui.clear(fields);
      if (data.profile === 'fenda') fields.appendChild(h('div.panel', h('h4', 'Valores declarados — FENDA p.7 (editáveis depois, preservando o texto original)'),
        h('p', `Pontuação ${F.pointsStart} · Desvantagens ${F.disadvLimit} · Peculiaridades ${F.quirkLimit} · Recursos $${F.startingMoney} · Custo de vida ${F.costOfLivingNote} · NH máximo ${F.maxSkill}`),
        h('blockquote.src', F.originalText), h('p.alert.pend', 'A interpretação do orçamento e do NH máximo fica pendente de decisão do mestre (Biblioteca → Decisões).')));
      else fields.appendChild(form([{ k: 'pointsStart', label: 'Pontos iniciais', type: 'number' }, { k: 'disadvLimit', label: 'Limite de desvantagens', type: 'number' }, { k: 'startingMoney', label: 'Dinheiro inicial ($)', type: 'number' }, { k: 'tl', label: 'NT', type: 'number' }], data));
    }
    draw();
    box.append(pageHead('Nova campanha', 'Escolha o perfil de regras. Regras de Fenda nunca se aplicam a campanhas genéricas.'),
      h('div.panel', form([{ k: 'name', label: 'Nome da campanha', wide: true }, { k: 'setting', label: 'Cenário', wide: true }], data)), prof, fields,
      h('div.row', h('button.btn', { onclick: () => go('entrada') }, 'Voltar'), h('button.btn.primary', { onclick: async () => {
        if (!data.name.trim()) { toast('Dê um nome à campanha.', 'warn'); return; }
        const c = await TI.io.createCampaign(data); state.campaignId = c.id; state.mode = 'mestre'; TI.ui.savePrefs(); toast('Campanha criada.', 'ok'); go('salao');
      } }, icon('plus'), 'Criar campanha')));
    return box;
  } });

  route('salao', { title: 'Salão', render: () => {
    const c = campaign(); const gm = isGM();
    const sessions = db.all('session', c.id).sort((a, b) => (b.number || 0) - (a.number || 0));
    const party = TI.views.actors('aventureiro').filter(a => !a.archived);
    const enc = c.activeEncounterId ? db.get(c.activeEncounterId) : null;
    const quests = db.all('quest', c.id).filter(q => q.status !== 'concluída' && q.status !== 'falhou' && (gm || q.visibility !== 'mestre'));
    const pendingCanon = db.all('canon', c.id).filter(e => e.approval === 'pendente');
    const decisions = db.all('decision', c.id).filter(d => d.status === 'pendente');
    const ch = TI.character;
    return h('div.stack',
      pageHead('Salão — ' + c.name, (c.setting || 'Campanha GURPS 4e') + (c.demo ? ' · DEMONSTRAÇÃO (dados fictícios)' : ''),
        gm ? [h('button.btn', { onclick: () => campaignSettings(c) }, icon('gear'), 'Configurar campanha'), h('button.btn.primary', { onclick: () => go('mesa') }, icon('table'), 'Abrir Mesa do Mestre')] : [h('button.btn.primary', { onclick: () => go('aventureiros') }, icon('person'), 'Minha ficha')]),
      h('div.salao', h('div.salao-main', h('div.panel', h('div.row.between', h('h3', 'O grupo'), h('a', { href: '#/aventureiros' }, 'Todos os aventureiros')),
        party.length ? h('div.cards', party.map(a => { const d = ch.derived(a); return h('div.ccard', h('div.top', TI.views.portraitEl(a.portrait, null, a.name, a.category), h('div', h('a.nm', { href: '#/aventureiros/' + a.id }, a.name), h('div.meta', [a.race, a.profession, a.player].filter(Boolean).join(' · ')))),
          h('div.bars', meterSmall('PV', d.hpCur, d.HP), meterSmall('PF', d.fpCur, d.FP, 'fp'))); })) : TI.ui.emptyState('Nenhum aventureiro', 'Crie o primeiro personagem do grupo.', h('button.btn.primary', { onclick: () => go('aventureiros') }, 'Criar personagem'))),
        h('div.panel', h('h3', 'Contratos abertos'), quests.length ? h('ul.log', quests.map(q => h('li', h('a', { href: '#/contratos' }, q.title), ' ', badge(q.status)))) : h('p.muted', 'Nenhum contrato aberto.'))), h('div.salao-side', h('div.stack',
        h('div.panel', h('h4', 'Sessões'), sessions.length ? h('ul.log', sessions.slice(0, 4).map(s => h('li', h('a', { href: '#/diario/' + s.id }, s.title), ' ', badge(s.status, s.status === 'em andamento' ? 'ok' : ''), s.worldDate ? h('small', ' · ' + s.worldDate) : null))) : h('p.muted', 'Nenhuma sessão registrada.'), gm ? h('button.btn.sm', { onclick: () => go('diario') }, 'Preparar sessão') : null),
        h('div.panel', h('h4', 'Tempo ficcional'), h('p.big', c.worldDate || 'Data do mundo não definida'), h('small', 'Relógio de combate: ' + ((c.clock && c.clock.seconds) || 0) + ' s'), gm ? h('div', h('button.btn.sm', { onclick: async () => { const v = await TI.ui.promptDlg('Data do mundo', 'Data/horário ficcional (texto livre, não usa o relógio do computador)', c.worldDate); if (v != null) await db.tx('Data ficcional', t => { const x = t.get(c.id); x.worldDate = v; t.put(x); }, { campaignId: c.id }); TI.views.render(); } }, 'Alterar data')) : null),
        h('div.panel', h('h4', 'Alertas'),
          enc ? h('p.alert', 'Combate em andamento: ', h('a', { href: '#/combate' }, enc.name), ` (volta ${enc.round})`) : null,
          gm && pendingCanon.length ? h('p.alert.pend', `${pendingCanon.length} entrada(s) aguardando canonização — `, h('a', { href: '#/cronicas' }, 'revisar')) : null,
          gm && decisions.length ? h('p.alert.pend', `${decisions.length} regra(s) pendente(s) de decisão do mestre — `, h('a', { href: '#/biblioteca/decisoes' }, 'decidir')) : null,
          db.saveState === 'erro' ? h('p.alert.err', 'Falha de gravação: ' + db.lastError) : null,
          !enc && !(gm && (pendingCanon.length || decisions.length)) ? h('p.muted', 'Nada pendente.') : null)))));
  } });

  function meterSmall(label, cur, max, cls) {
    const pct = Math.max(0, Math.min(100, (cur / max) * 100)), R = 46, CIRC = 2 * Math.PI * R, arc = CIRC * .75, col = cur < 0 || cur / max < 1 / 3 ? 'var(--err)' : cls === 'fp' ? 'var(--amber)' : 'var(--ok)';
    const g = h('div.gauge', { 'aria-hidden': 'true' }); g.innerHTML = `<svg viewBox="0 0 120 120"><circle class="gt" cx="60" cy="60" r="${R}" stroke-dasharray="${arc} ${CIRC}" transform="rotate(135 60 60)"/><circle class="gv" cx="60" cy="60" r="${R}" style="stroke:${col}" stroke-dasharray="${arc * (cur < 0 ? 0 : pct / 100)} ${CIRC}" transform="rotate(135 60 60)"/></svg><div class="gtx"><b class="fr">${cur}</b><span>/ ${max}</span><small>${label}</small></div>`;
    return h('div.meter' + (cls ? '.' + cls : '') + (cur < 0 ? '.neg' : ''), g, h('div.lbl', h('span', label), h('b', `${cur}/${max}`)), h('div.track', h('div.fill', { style: { width: (cur < 0 ? 100 : pct) + '%' } })));
  }

  function campaignSettings(c) {
    const data = db.get(c.id);
    const body = h('div.stack',
      form([{ k: 'name', label: 'Nome', wide: true }, { k: 'setting', label: 'Cenário', wide: true }, { k: 'tl', label: 'NT', type: 'number' }, { k: 'pointsStart', label: 'Pontos iniciais', type: 'number' }, { k: 'disadvLimit', label: 'Limite de desvantagens', type: 'number' }, { k: 'quirkLimit', label: 'Limite de peculiaridades', type: 'number' },
        { k: 'startingMoney', label: 'Dinheiro inicial', type: 'number' }, { k: 'currency', label: 'Moeda' }, { k: 'maxSkill', label: 'NH máximo (vazio = sem limite)', type: 'number' }, { k: 'books', label: 'Livros permitidos (siglas)', type: 'tags' },
        { k: 'optionalRules.hitLocation', label: 'Localização de golpe', type: 'checkbox' }, { k: 'optionalRules.shockAndMajor', label: 'Choque e ferimento grave', type: 'checkbox' }, { k: 'optionalRules.flexibleArmor', label: 'Trauma por impacto (armadura flexível)', type: 'checkbox' },
        { k: 'houseRules', label: 'Regras da mesa (texto livre, precedência registrada)', type: 'textarea', wide: true }], data),
      c.profile === 'fenda' ? h('p.src', 'Perfil Fenda: valores originais preservados em ' + TI.fenda.PROFILE.limitRef + '. Alterar aqui registra uma personalização desta campanha.') : null);
    modal('Configurar campanha', body, [
      h('button.btn.danger', { onclick: () => deleteCampaign(c) }, 'Apagar campanha'),
      h('button.btn', { onclick: async () => { await duplicateCampaign(c); closeModal(); } }, 'Duplicar campanha'),
      h('button.btn.danger', { onclick: async () => { if (await TI.ui.confirmDlg('Arquivar campanha', 'A campanha some da entrada, mas os dados continuam guardados e exportáveis.', 'Arquivar')) { await db.tx('Arquivar campanha', t => { const x = t.get(c.id); x.archived = true; t.put(x); }, { campaignId: c.id }); state.campaignId = null; TI.ui.savePrefs(); go('entrada'); } } }, 'Arquivar'),
      h('button.btn.primary', { onclick: async () => { await db.tx('Configurar campanha', t => t.put(data), { campaignId: c.id }); closeModal(); toast('Campanha atualizada.', 'ok'); TI.views.render(); } }, 'Salvar')], { wide: true });
  }

  async function deleteCampaign(c) {
    const v = await TI.ui.promptDlg('Apagar a campanha "' + c.name + '"?', 'Isto apaga a campanha e TUDO dela (fichas, sessões, mapas, crônicas) e NÃO pode ser desfeito. Faça um backup antes. Digite APAGAR para confirmar.', '');
    if (v == null || v.trim().toUpperCase() !== 'APAGAR') { if (v != null) toast('Nada foi apagado (precisa digitar APAGAR).'); return; }
    closeModal(); const ids = db.all().filter(r => r.id === c.id || r.campaignId === c.id).map(r => r.id);
    await db.bulkReplace([], ids);
    TI.ui.state.campaignId = null; TI.ui.savePrefs(); toast('Campanha apagada.', 'ok'); TI.ui.go('entrada');
  }
  async function duplicateCampaign(c) {
    const recs = db.all(undefined, c.id).filter(r => r.type !== 'audit' && r.type !== 'roll' && r.type !== 'logentry');
    const map = new Map(); const nc = db.uid('campaign'); map.set(c.id, nc);
    for (const r of recs) if (r.id !== c.id) map.set(r.id, db.uid(r.type));
    let s = JSON.stringify(recs); for (const [o, n] of map) s = s.split(o).join(n);
    const out = JSON.parse(s); const camp = out.find(r => r.id === nc); camp.name += ' (cópia)'; camp.activeEncounterId = null; camp.activeSessionId = null;
    await db.tx('Duplicar campanha', t => out.forEach(r => t.put(r)), { campaignId: nc });
    toast('Campanha duplicada (sem logs nem rolagens).', 'ok');
  }

  Object.assign(TI.views, { meterSmall, campaignSettings });
})(typeof self !== 'undefined' ? self : globalThis);
