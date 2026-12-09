/* Taverna Infinita — Campanha demonstrativa completa "A Última Lanterna" (100% fictícia, separada, perfil GURPS genérico).
 * Usa somente o catálogo do Módulo Básico para custos/páginas. Nada aqui pertence ao cânone de Fenda. */
(function (root) {
  'use strict';
  const TI = root.TI, db = TI.db, CH = TI.character, CAT = TI.catalog;
  const DEMO_VERSION = 2;
  const find = (kind, name) => CAT.load().find(r => r.kind === kind && CAT.norm(r.name) === CAT.norm(name));
  function add(a, kind, name, opts) { const r = find(kind, name); if (!r) return; const conv = CAT.toSheet(r, opts || {}); a[conv.section] = (a[conv.section] || []).concat(conv.item); return conv.item; }

  /** Mapa demonstrativo desenhado localmente (canvas → PNG), sem arte de terceiros. */
  function drawMap() {
    return new Promise((res) => {
      const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1000; const g = cv.getContext('2d');
      const grd = g.createRadialGradient(800, 500, 100, 800, 500, 900); grd.addColorStop(0, '#e4d1a6'); grd.addColorStop(1, '#a88b5a'); g.fillStyle = grd; g.fillRect(0, 0, 1600, 1000);
      for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(90,60,30,${Math.random() * .05})`; g.fillRect(Math.random() * 1600, Math.random() * 1000, 2, 2); }
      g.strokeStyle = '#4f6f8f'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, 300); g.bezierCurveTo(400, 380, 700, 200, 900, 520); g.bezierCurveTo(1100, 820, 1400, 760, 1640, 900); g.stroke();
      g.strokeStyle = '#7a5a34'; g.lineWidth = 8; g.setLineDash([22, 14]); g.beginPath(); g.moveTo(120, 980); g.bezierCurveTo(500, 700, 760, 650, 930, 520); g.bezierCurveTo(1100, 400, 1300, 260, 1560, 120); g.stroke(); g.setLineDash([]);
      const tree = (x, y) => { g.fillStyle = '#4c5a3a'; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); g.fillStyle = '#3b2a1a'; g.fillRect(x - 2, y + 10, 4, 10); };
      for (let i = 0; i < 160; i++) { const x = 1000 + Math.random() * 560, y = 300 + Math.random() * 380; tree(x, y); }
      for (let i = 0; i < 70; i++) tree(80 + Math.random() * 420, 500 + Math.random() * 380);
      g.fillStyle = '#5b4632'; g.strokeStyle = '#2b1d12'; g.lineWidth = 4; g.fillRect(890, 470, 60, 60); g.strokeRect(890, 470, 60, 60);
      g.beginPath(); g.moveTo(880, 470); g.lineTo(920, 430); g.lineTo(960, 470); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#2b1d12'; g.font = 'italic 34px Georgia'; g.fillText('Vau Cinzento', 960, 600); g.font = '26px Georgia'; g.fillText('Mata dos Corvos', 1180, 280); g.fillText('Estrada Velha', 300, 820);
      g.strokeStyle = '#2b1d12'; g.lineWidth = 3; g.beginPath(); g.arc(1480, 860, 60, 0, 7); g.stroke(); g.font = 'bold 28px Georgia'; g.fillText('N', 1470, 790);
      cv.toBlob(b => res(b), 'image/png');
    });
  }

  async function seedDemo() {
    const existing = db.all('campaign').find(c => c.demo);
    if (existing) return existing;
    const c = await TI.io.createCampaign({ name: 'A Última Lanterna (DEMO)', setting: 'Estrada do Vau Cinzento — cenário fictício de demonstração', profile: 'gurps', pointsStart: 150, demo: true });
    const mapBlob = await drawMap(); const mapId = mapBlob ? await db.putBlob(mapBlob, { name: 'mapa-demo-vau.png' }) : null;
    const pc = (name, player, prof, attrs, build, money) => { const a = CH.blankCharacter(); Object.assign(a, { name: name + ' (DEMO)', player, profession: prof, pointsTotal: 150, attrs, money }); build(a); return a; };
    const party = [
      pc('Ilsa Vaurenne', 'Jogadora A', 'Batedora', { ST: 10, DX: 13, IQ: 11, HT: 11 }, a => { add(a, 'vantagem', 'Reflexos em Combate'); add(a, 'desvantagem', 'Curiosidade'); add(a, 'pericia', 'Espadas Curtas', { points: 8 }); add(a, 'pericia', 'Furtividade', { points: 4 }); add(a, 'pericia', 'Observação', { points: 2 }); add(a, 'arma', 'Espada Curta'); add(a, 'armadura', 'Armadura de Couro'); a.skills[0].favorite = true; a.weapons[0].favorite = true; a.items.push({ id: db.uid('it'), name: 'Lanterna', qty: 1, weight: 1, location: 'carregado' }, { id: db.uid('it'), name: 'Ração de viagem', qty: 4, weight: 0.5, location: 'carregado', consumable: true }); }, 120),
      pc('Bertrand do Escudo', 'Jogador B', 'Guarda', { ST: 13, DX: 11, IQ: 10, HT: 12 }, a => { add(a, 'vantagem', 'Duro de Matar', { level: 1 }); add(a, 'desvantagem', 'Senso do Dever'); add(a, 'pericia', 'Espadas de Lâmina Larga', { points: 8 }); add(a, 'pericia', 'Escudo', { points: 4 }); add(a, 'arma', 'Espada Larga'); add(a, 'armadura', 'Cota de Malha Longa'); a.weapons[0].favorite = true; a.skills[0].favorite = true; }, 80),
      pc('Mira Tessaly', 'Jogadora C', 'Aprendiz de magia', { ST: 9, DX: 11, IQ: 13, HT: 10 }, a => { add(a, 'vantagem', 'Aptidão Mágica', { level: 1, points: 15 }); add(a, 'magica', 'Luz'); add(a, 'magica', 'Criar Fogo'); add(a, 'magica', 'Bola de Fogo'); add(a, 'pericia', 'Faca', { points: 1 }); add(a, 'arma', 'Adaga'); a.spells.forEach(s => s.points = 2); }, 60),
      pc('Doran Alto-Pé', 'Jogador D', 'Mercador', { ST: 10, DX: 12, IQ: 12, HT: 10 }, a => { add(a, 'vantagem', 'Carisma', { level: 1 }); add(a, 'desvantagem', 'Avareza'); add(a, 'pericia', 'Lábia', { points: 4 }); add(a, 'pericia', 'Comércio', { points: 4 }); add(a, 'pericia', 'Faca', { points: 2 }); add(a, 'arma', 'Faca'); }, 300)
    ];
    const lobo = ((root.TI_CATALOGO_CRIATURAS || {}).records || []).find(r => r.name === 'Lobo Cinzento');
    await db.tx('Semear demonstração completa', (t) => {
      const ids = party.map(a => t.create('actor', { ...a, campaignId: c.id, category: 'aventureiro', status: 'ativo', visibility: 'grupo', demo: true, history: [{ at: db.now(), text: 'Criado com 150 pontos (DEMO)' }, { at: db.now(), text: '+2 pontos: sessão 1 (exemplo de evolução)', points: 2 }] }).id);
      t.put({ ...t.get(ids[0]), pointsTotal: 152 });
      const bram = CH.blankCharacter(); Object.assign(bram, { name: 'Bram, o barqueiro (DEMO)', profession: 'Barqueiro' });
      const npc1 = t.create('actor', { ...bram, campaignId: c.id, category: 'habitante', disposition: 'aliado', motivation: 'Manter o vau aberto', voice: 'Fala devagar, cheio de ditados', residence: 'Vau Cinzento', secrets: 'SEGREDO_TESTE_NAO_EXPORTAR — deve dinheiro a contrabandistas (exemplo)', status: 'ativo', visibility: 'grupo', demo: true });
      const sela = CH.blankCharacter(); Object.assign(sela, { name: 'Sela Ferro-Velho (DEMO)', profession: 'Ferreira' });
      const npc2 = t.create('actor', { ...sela, campaignId: c.id, category: 'habitante', disposition: 'neutro', services: 'Reparos, venda de armas simples', residence: 'Vau Cinzento', status: 'ativo', visibility: 'grupo', demo: true });
      const ban = CH.blankCharacter(); Object.assign(ban, { name: 'Salteador da estrada (DEMO)', attrs: { ST: 11, DX: 11, IQ: 9, HT: 11 } }); add(ban, 'pericia', 'Maça/Machado', { points: 4 }); add(ban, 'arma', 'Machadinha'); add(ban, 'armadura', 'Armadura de Couro');
      const adv = t.create('actor', { ...ban, campaignId: c.id, category: 'adversario', isTemplate: true, role: 'Emboscador', group: 'Bando do Vau', tactics: 'Ataca em grupo; foge com metade dos PV.', verification: 'customizada', visibility: 'mestre', demo: true });
      const chief = CH.blankCharacter(); Object.assign(chief, { name: 'Ganrik, chefe do bando (DEMO)', attrs: { ST: 13, DX: 12, IQ: 10, HT: 12 } }); add(chief, 'pericia', 'Espadas de Lâmina Larga', { points: 8 }); add(chief, 'arma', 'Espada Larga'); add(chief, 'armadura', 'Cota de Malha Longa'); add(chief, 'vantagem', 'Reflexos em Combate');
      const boss = t.create('actor', { ...chief, campaignId: c.id, category: 'adversario', isTemplate: false, role: 'Chefe', group: 'Bando do Vau', verification: 'customizada', visibility: 'mestre', demo: true });
      let wolf = null;
      if (lobo) { const w = CH.blankCharacter(); Object.assign(w, { name: 'Lobo Cinzento', attrs: { ST: lobo.ST, DX: lobo.DX, IQ: lobo.IQ, HT: lobo.HT }, buy: { ...w.buy, Will: lobo.Will - lobo.IQ, Per: lobo.Per - lobo.IQ, Speed: Math.round((lobo.Speed - (lobo.DX + lobo.HT) / 4) / 0.25), Move: (parseInt(lobo.Move, 10) || 0) - Math.floor(lobo.Speed) }, traits: lobo.traits.map(n => ({ id: db.uid('tr'), name: n, kind: 'traço', points: 0, notes: 'MB p.' + lobo.page })), skills: lobo.skills.map(s => ({ id: db.uid('sk'), name: s.name, attr: 'DX', diff: 'M', points: 0, defaultLevel: s.nh })) });
        wolf = t.create('actor', { ...w, campaignId: c.id, category: 'criatura', isTemplate: true, species: 'Lobo', habitat: 'Mata dos Corvos', verification: 'oficial', sourceRef: 'MB p.' + lobo.page, sourceBook: 'MB', visibility: 'mestre', demo: true }); }
      const g1 = t.create('faction', { campaignId: c.id, name: 'Irmandade da Lanterna (DEMO)', kind: 'ordem', description: 'Guardiões fictícios das lanternas da estrada.', members: [{ actorId: npc1.id, rank: 'zelador' }], reputation: [{ actorId: '', value: '+1', reason: 'ajudaram no vau' }], favors: [], history: [], visibility: 'grupo', demo: true });
      t.create('faction', { campaignId: c.id, name: 'Bando do Vau (DEMO)', kind: 'bando', description: 'Salteadores fictícios.', members: [{ actorId: boss.id, rank: 'chefe' }], reputation: [{ actorId: '', value: '-2', reason: 'emboscada' }], favors: [], history: [], relations: [{ factionId: g1.id, kind: 'rivalidade' }], visibility: 'grupo', demo: true });
      const m = t.create('map', { campaignId: c.id, name: 'Vau Cinzento (DEMO)', kind: 'região', parentId: null, imageId: mapId, visibility: 'grupo', grid: { type: 'hex', size: 40, ox: 0, oy: 0, meters: 1 }, fog: { enabled: false, revealed: [] }, regions: [], tokens: [],
        markers: [{ id: db.uid('mk'), x: .57, y: .5, name: 'Torre da lanterna', category: 'local', status: 'confirmado', visibility: 'grupo', discovered: true, links: [npc1.id] }, { id: db.uid('mk'), x: .82, y: .35, name: 'Covil dos lobos', category: 'perigo', status: 'rumor', visibility: 'grupo', discovered: true, links: [] }, { id: db.uid('mk'), x: .3, y: .8, name: 'Acampamento do bando', category: 'perigo', status: 'confirmado', visibility: 'mestre', discovered: false, links: [boss.id] }], demo: true });
      const q1 = t.create('quest', { campaignId: c.id, title: 'Reacender a última lanterna (DEMO)', questType: 'principal', patron: 'Bram, o barqueiro', patronId: npc1.id, factionId: g1.id, mapId: m.id, status: 'em andamento', reward: '$80 e passagem gratuita', payment: 80, objectives: [{ id: db.uid('ob'), text: 'Chegar à torre do vau', done: true, visibility: 'grupo' }, { id: db.uid('ob'), text: 'Descobrir quem apagou a lanterna', done: false, visibility: 'grupo' }, { id: db.uid('ob'), text: 'O bando foi pago por alguém da cidade', done: false, visibility: 'mestre' }], clues: [{ id: db.uid('cl'), text: 'Óleo derramado na escada', found: true }], visibility: 'grupo', demo: true });
      t.create('quest', { campaignId: c.id, title: 'Peles de lobo para Sela (DEMO)', questType: 'secundária', patron: 'Sela Ferro-Velho', patronId: npc2.id, status: 'aberta', reward: '$15 por pele', objectives: [{ id: db.uid('ob'), text: 'Trazer 3 peles', done: false, visibility: 'grupo' }], visibility: 'grupo', demo: true });
      t.create('canon', { campaignId: c.id, title: 'A lanterna do vau apagou-se há três noites (DEMO)', text: 'Exemplo não canônico de demonstração.', category: 'evento', truth: 'fato', approval: 'aprovado', visibility: 'grupo', layer: 'mesa', worldDate: 'Dia 1', sourceRefs: [{ doc: 'Sessão 1 (demo)', page: '' }], revisions: [], entityRefs: [npc1.id], demo: true });
      t.create('canon', { campaignId: c.id, title: 'Dizem que um espectro guarda a torre (DEMO)', text: 'Rumor de demonstração.', category: 'rumor', truth: 'rumor', approval: 'aprovado', visibility: 'grupo', layer: 'mesa', sourceRefs: [], revisions: [], demo: true });
      t.create('canon', { campaignId: c.id, title: 'Quem pagou o bando? (DEMO)', text: 'Mistério em aberto (exemplo).', category: 'mistério', truth: 'segredo', approval: 'aprovado', visibility: 'mestre', layer: 'mesa', sourceRefs: [], revisions: [], demo: true });
      t.create('relation', { campaignId: c.id, from: boss.id, to: npc1.id, kind: 'inimigo', label: 'cobra dívida', visibility: 'mestre', status: 'ativa', demo: true });
      t.create('session', { campaignId: c.id, title: 'Sessão 1 — A estrada molhada (DEMO)', number: 1, status: 'concluída', worldDate: 'Dia 1, ao entardecer', attendance: ids, publicSummary: 'O grupo chegou ao Vau Cinzento, conheceu Bram e subiu à torre apagada.', scenes: [{ id: db.uid('sc'), title: 'Chegada ao vau', status: 'resolvida' }], notes: [{ id: db.uid('nt'), at: db.now(), text: 'Ilsa achou óleo derramado na escada.', visibility: 'grupo' }], clues: [], visibility: 'grupo', demo: true });
      t.create('session', { campaignId: c.id, title: 'Sessão 2 — Uivos na mata (DEMO)', number: 2, status: 'planejada', worldDate: 'Dia 2', objectives: 'Seguir o rastro até o acampamento.', prep: 'Encontro preparado: lobos na Mata dos Corvos.', scenes: [{ id: db.uid('sc'), title: 'Rastro na lama', status: 'planejada', readAloud: 'Pegadas fundas somem entre as árvores…', gmNotes: 'Percepção-2 para ver as pegadas de botas.' }, { id: db.uid('sc'), title: 'Lobos', status: 'planejada' }], notes: [], clues: [], visibility: 'grupo', demo: true });
      const enc = t.create('encounter', { campaignId: c.id, name: 'Emboscada na Estrada Velha (DEMO)', status: 'preparando', round: 0, turnIndex: 0, order: [], participants: [], effects: [], mapId: null, visibility: 'mestre', demo: true });
      const ex = t.get(enc.id); for (const id of ids) TI.views.pushParticipants(ex, t.get(id), 1); TI.views.pushParticipants(ex, t.get(adv.id), 3); TI.views.pushParticipants(ex, t.get(boss.id), 1); if (wolf) TI.views.pushParticipants(ex, t.get(wolf.id), 2); t.put(ex);
      const cc = t.get(c.id); cc.activeEncounterId = enc.id; cc.worldDate = 'Dia 2, manhã'; cc.demoVersion = DEMO_VERSION; t.put(cc);
      t.create('shop', { campaignId: c.id, name: 'Forja de Sela (DEMO)', ownerId: npc2.id, factionId: null, services: 'Reparos', stock: [{ id: db.uid('st'), name: 'Adaga', price: 20, qty: 3, quality: 'comum', weight: 0.125 }, { id: db.uid('st'), name: 'Escudo pequeno', price: 40, qty: 1, quality: 'comum', weight: 4 }], visibility: 'grupo', priceNote: 'Preços de exemplo definidos pelo mestre da demo.', demo: true });
      t.create('ledger', { campaignId: c.id, actorId: ids[3], amount: -20, kind: 'compra', note: 'Adaga (exemplo de comércio)', at: db.now(), visibility: 'grupo', demo: true });
      t.create('rtable', { campaignId: c.id, kind: 'lista', name: 'Rumores do vau (DEMO)', items: ['Luzes na mata à meia-noite', 'O barqueiro joga dados com estranhos', 'Um lobo branco foi visto'], visibility: 'mestre', demo: true });
    }, { campaignId: c.id, undoable: false });
    return db.get(c.id);
  }
  TI.io.seedDemo = seedDemo; TI.io.DEMO_VERSION = DEMO_VERSION;
})(typeof self !== 'undefined' ? self : globalThis);
