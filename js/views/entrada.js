/* Taverna Infinita — Entrada imersiva (Salão da Taverna, Jan como anfitrião estático) e Exibição Pública. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, state, toast, go, clear } = TI.ui, db = TI.db;

  const GREETINGS = [
    'Entre, viajante. A lareira está acesa e há lugar à mesa. Diga-me: vem contar histórias ou vivê-las?',
    'Os dados descansam no balcão, as crônicas na estante. Escolha sua porta.',
    'Toda campanha começa com uma cadeira puxada e um copo cheio. Sente-se.'
  ];

  function entrada() {
    const camps = db.all('campaign').filter(c => !c.archived).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    const last = camps.find(c => c.id === state.campaignId) || camps[0];
    const greet = GREETINGS[new Date().getDate() % GREETINGS.length];
    const open = (c, mode, path) => { state.campaignId = c.id; if (mode) state.mode = mode; TI.ui.savePrefs(); go(path || 'salao'); };
    const pickCamp = (mode) => {
      if (!camps.length) { toast('Ainda não há campanhas. Crie uma ou abra a demonstração.', 'warn'); go('novacampanha'); return; }
      if (camps.length === 1) return open(camps[0], mode, mode === 'jogador' ? 'aventureiros' : 'mesa');
      TI.ui.modal('Escolha a campanha', h('div.recent-list', camps.map(c => h('button.recent-item', { onclick: () => { TI.ui.closeModal(); open(c, mode, mode === 'jogador' ? 'aventureiros' : 'mesa'); } }, h('span', c.name), TI.ui.badge(c.profile === 'fenda' ? 'Fenda' : c.demo ? 'Demo' : 'GURPS 4e')))));
    };
    const importBackup = async () => { const f = await TI.ui.pickFile('.json,application/json'); if (f) TI.views.importFlow(f); };

    return h('section.entry', { 'aria-label': 'Entrada da Taverna Infinita' },
      h('div.entry-bg', { role: 'img', 'aria-label': 'Interior da taverna à luz da lareira' }), h('div.entry-glow'), h('div.dust'),
      h('div.entry-inner',
        h('div',
          h('div.brand', h('img', { src: 'assets/icons/emblema.svg', alt: 'Emblema: arco, chama e dado de seis faces' }), h('div.wordmark', h('b', 'TAVERNA INFINITA'), h('i', 'GURPS 4ª edição · ferramenta de mesa independente'))),
          h('p.lede', 'Uma taverna entre todos os mundos, onde campanhas começam, histórias são lembradas e os dados decidem o destino.'),
          h('div.host', h('img', { src: 'assets/img/jan_v2.svg', alt: 'Jan, o Mestre da Taverna' }), h('div.speech', greet, h('small', 'Jan, o Mestre da Taverna — anfitrião desta casa (sem IA: um guia, não um narrador)'))),
          h('div.cta-grid',
            last ? h('button.cta.primary', { onclick: () => open(last, null, 'salao') }, icon('flame'), h('span', 'Continuar campanha', h('small', last.name))) : h('button.cta.primary', { onclick: () => go('novacampanha') }, icon('plus'), h('span', 'Nova campanha', h('small', 'GURPS 4e genérico ou perfil Fenda'))),
            h('button.cta', { onclick: () => pickCamp('mestre') }, icon('table'), h('span', 'Entrar como mestre', h('small', 'Mesa, combate, crônicas'))),
            h('button.cta', { onclick: () => pickCamp('jogador') }, icon('person'), h('span', 'Entrar como jogador', h('small', 'Ficha, ações, diário'))),
            last ? h('button.cta', { onclick: () => go('novacampanha') }, icon('plus'), h('span', 'Nova campanha', h('small', 'GURPS 4e ou Fenda'))) : null,
            h('button.cta', { onclick: async () => { const c = await TI.io.seedDemo(); open(c, 'mestre', 'salao'); toast('Demonstração aberta — dados fictícios, separados das campanhas reais.', 'ok'); } }, icon('star'), h('span', 'Abrir demonstração', h('small', '“A Última Lanterna” (fictícia)'))),
            h('button.cta', { onclick: () => go('online') }, icon('key'), h('span', 'Jogar online', h('small', 'Conta, convite e nuvem'))),
            h('button.cta', { onclick: importBackup }, icon('chest'), h('span', 'Importar backup', h('small', 'Restaurar ou trazer de outro PC')))),
          camps.length ? h('div.recent', h('h4', 'Campanhas desta taverna'), h('div.recent-list', camps.slice(0, 6).map(c => h('button.recent-item', { onclick: () => open(c, null, 'salao') }, h('span', c.name), h('span.row', c.demo ? TI.ui.badge('DEMO') : null, TI.ui.badge(c.profile === 'fenda' ? 'Fenda' : 'GURPS 4e', c.profile === 'fenda' ? 'warn' : 'pub'), h('small', TI.ui.fmtDate(c.updatedAt))))))) : null,
          h('p.sig', 'Dados guardados apenas neste navegador e nesta origem. Faça backups em Arquivos e Configurações. ', h('a', { href: '#/biblioteca' }, 'Biblioteca de regras'), ' · ', h('a', { href: '#/ferramentas' }, 'Dados')))));
  }

  /* Exibição pública para TV/segundo monitor: recebe somente snapshot público via BroadcastChannel. */
  function publico() {
    const wrap = h('section.public', h('h1', 'Taverna Infinita'), h('p.muted', { style: { textAlign: 'center' } }, 'Aguardando a mesa do mestre… (mesma máquina e navegador)'));
    const draw = (snap) => {
      clear(wrap);
      if (!snap) { wrap.appendChild(h('h1', 'Taverna Infinita')); return; }
      const camp = snap.records.find(r => r.type === 'campaign');
      const enc = snap.records.find(r => r.type === 'encounter');
      const rolls = snap.records.filter(r => r.type === 'roll').sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 5);
      const map = snap.records.find(r => r.type === 'map' && r.publicImage && r.id === (camp && camp.publicMapId)) || null;
      wrap.append(h('h1', camp ? (camp.sceneName || camp.name) : 'Taverna Infinita'), camp && camp.worldDate ? h('p.muted', { style: { textAlign: 'center' } }, camp.worldDate) : null);
      const grid = h('div.grid2');
      if (enc) grid.appendChild(h('div.panel', h('h2', `${enc.name} — volta ${enc.round || 1}`), h('ol.order', enc.participants.map(p => h('li.' + (p.side === 'aliado' ? 'ally' : p.side === 'hostil' ? 'foe' : 'neutral') + (p.current ? '.cur' : ''), h('span.pos', ''), h('span', p.name, p.conditions.length ? h('small', ' · ' + p.conditions.join(', ')) : null), h('span.hp', p.hpLabel))))));
      grid.appendChild(h('div.panel', h('h2', 'Rolagens'), rolls.length ? h('ul.log', rolls.map(r => h('li.pub', h('b', r.label || ''), ' ', TI.ui.rollText(r.roll)))) : h('p.muted', 'Nenhuma rolagem pública.')));
      wrap.appendChild(grid);
      if (map) wrap.appendChild(h('div.panel', h('h2', map.name), h('img', { src: map.publicImage, alt: 'Mapa revelado', style: { maxWidth: '100%' } })));
    };
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('taverna_publico');
      ch.onmessage = (ev) => { if (ev.data && ev.data.kind === 'snapshot') draw(ev.data.data); };
      ch.postMessage({ kind: 'hello' });
    } else wrap.appendChild(h('p', 'Este navegador não suporta BroadcastChannel. Use a exportação pública em Arquivos.'));
    return wrap;
  }

  Object.assign(TI.views, { entrada, publico });
})(typeof self !== 'undefined' ? self : globalThis);
