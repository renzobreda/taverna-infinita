/* Taverna Infinita — Paleta de comandos (Ctrl+P ou /), histórico de acessos e ajuda contextual de Jan (modo iniciante). */
(function (root) {
  'use strict';
  const TI = root.TI, { h, campaign, isGM, go, modal, closeModal, clear, toast } = TI.ui, db = TI.db;
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const PAGES = [['salao', 'Salão'], ['mesa', 'Mesa do Mestre'], ['combate', 'Mesa de Combate'], ['aventureiros', 'Aventureiros / Minha ficha'], ['habitantes', 'Habitantes'], ['adversarios', 'Adversários'], ['bestiario', 'Bestiário'],
    ['atlas', 'Atlas'], ['cronicas', 'Crônicas'], ['diario', 'Diário de Sessões'], ['contratos', 'Quadro de Contratos'], ['faccoes', 'Guildas e Facções'], ['forja', 'Arsenal e Forja'], ['grimorio', 'Grimório'],
    ['biblioteca/catalogo', 'Biblioteca — Catálogo GURPS'], ['biblioteca/decisoes', 'Biblioteca — Decisões do mestre'], ['ferramentas', 'Dados e Ferramentas'], ['config', 'Arquivos e Configurações'], ['entrada', 'Entrada da taverna']];
  function commands() {
    const c = campaign(); const cmds = PAGES.map(([r, l]) => ({ label: 'Ir para: ' + l, run: () => go(r), kind: 'página' }));
    cmds.push({ label: 'Rolar 3d6', run: () => TI.ui.rollDialog({ label: 'Rolagem rápida', nh: 10 }), kind: 'ação' }, { label: 'Escudo do mestre', run: () => TI.views.shield(), kind: 'ação' },
      { label: 'Nota rápida', run: () => TI.views.quickNote(), kind: 'ação' }, { label: 'Próximo turno', run: () => TI.views.nextTurn(), kind: 'combate' }, { label: 'Desfazer', run: async () => { const r = await db.undo(c.id); toast(r.msg); }, kind: 'ação' },
      { label: 'Abrir tela pública (TV)', run: () => TI.views.openPublic(), kind: 'ação' }, { label: 'Backup completo', run: () => { go('config'); }, kind: 'arquivo' },
      { label: 'Novo personagem', run: () => TI.views.newCharacter(c, 'aventureiro'), kind: 'criar' }, { label: 'Novo NPC (habitante)', run: () => TI.views.newCharacter(c, 'habitante'), kind: 'criar' },
      { label: 'Novo adversário', run: () => TI.views.newCharacter(c, 'adversario'), kind: 'criar' }, { label: 'Nova criatura', run: () => TI.views.newCharacter(c, 'criatura'), kind: 'criar' },
      { label: 'Alternar modo compacto', run: () => { TI.ui.state.compact = !TI.ui.state.compact; TI.ui.savePrefs(); TI.views.render(); }, kind: 'preferência' },
      { label: 'Alternar modo iniciante (dicas de Jan)', run: () => { TI.ui.state.beginner = !TI.ui.state.beginner; TI.ui.savePrefs(); TI.views.render(); }, kind: 'preferência' });
    if (c) for (const a of TI.views.actors()) cmds.push({ label: 'Ficha: ' + a.name, run: () => go(TI.views.routeFor(a) + '/' + a.id), kind: TI.views.CAT[a.category] });
    if (c) for (const m of db.all('map', c.id).filter(x => isGM() || x.visibility !== 'mestre')) cmds.push({ label: 'Mapa: ' + m.name, run: () => go('atlas/' + m.id), kind: 'mapa' });
    if (c) for (const s of db.all('session', c.id)) cmds.push({ label: 'Sessão: ' + s.title, run: () => go('diario/' + s.id), kind: 'sessão' });
    return cmds;
  }
  function palette() {
    const inp = h('input', { type: 'search', placeholder: 'Digite um comando, ala, ficha, mapa ou sessão…', 'aria-label': 'Paleta de comandos' });
    const list = h('ul.palette'); let idx = 0, shown = [];
    const hist = recent();
    const draw = () => {
      const q = norm(inp.value).trim(); const all = commands();
      shown = q ? all.filter(c => q.split(/\s+/).every(t => norm(c.label).includes(t))).slice(0, 14) : hist.map(r => all.find(c => c.label === 'Ir para: ' + r.label || c.label === r.label)).filter(Boolean).concat(all.slice(0, 10)).slice(0, 14);
      idx = Math.min(idx, Math.max(0, shown.length - 1)); clear(list);
      shown.forEach((c, i) => list.appendChild(h('li' + (i === idx ? '.on' : ''), { onclick: () => run(c) }, h('span', c.label), h('small', c.kind))));
      if (!shown.length) list.appendChild(h('li', h('span.muted', 'Nenhum comando.')));
    };
    const run = (c) => { closeModal(); setTimeout(c.run, 30); };
    inp.addEventListener('input', () => { idx = 0; draw(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { idx = Math.min(shown.length - 1, idx + 1); draw(); e.preventDefault(); } if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); e.preventDefault(); } if (e.key === 'Enter' && shown[idx]) run(shown[idx]); });
    draw(); modal('Paleta de comandos', h('div.stack', inp, list, h('small.muted', '↑↓ escolher · Enter executar · Esc fechar · histórico recente aparece primeiro')));
  }
  /* histórico de acessos (local) */
  function recent() { try { return JSON.parse(localStorage.getItem('ti_hist') || '[]'); } catch (e) { return []; } }
  window.addEventListener('hashchange', () => {
    const r = TI.ui.current(); const page = PAGES.find(p => p[0] === r.name || p[0] === r.name + '/' + (r.args[0] || '')); if (!page) return;
    const hst = recent().filter(x => x.route !== page[0]); hst.unshift({ route: page[0], label: page[1], at: Date.now() }); try { localStorage.setItem('ti_hist', JSON.stringify(hst.slice(0, 8))); } catch (e) { /* opcional */ }
  });
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase(); const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') || (!typing && e.key === '/')) { e.preventDefault(); palette(); }
    if (!typing && e.key === '?') { e.preventDefault(); help(TI.ui.current().name, true); }
  });

  /* ajuda contextual — Jan como guia estático, sem IA */
  const HELP = {
    salao: 'Este é o Salão: o resumo da campanha. Alertas mostram combate ativo, cânone pendente e regras aguardando decisão.',
    mesa: 'Mesa do Mestre: use os cards à esquerda (modo Compacto para mesas cheias), selecione vários para ações em lote e alterne o centro entre cena, combate, mapa e registro. Ctrl+P abre a paleta.',
    combate: 'Inicie o encontro, escolha a manobra e use o assistente: alvo e arma vêm sugeridos. Testes de HT pendentes aparecem no topo. Ctrl+Z desfaz a transação inteira.',
    aventureiros: 'Use "Do catálogo" em cada aba da ficha para adicionar vantagens, perícias, mágicas, armas e armaduras do Módulo Básico com custo e página.',
    bestiario: '"Do catálogo (MB)" importa animais oficiais com página. Criaturas novas ficam como customizadas ou propostas até você validar.',
    atlas: 'Envie um mapa, ajuste a grade e use Revelar/Ocultar. "Gerar visão pública" cria uma imagem nova sem as áreas ocultas — só ela vai para a TV.',
    cronicas: 'Nada vira fato sozinho: canonize com justificativa, retifique com retcon e acompanhe consequências pendentes.',
    diario: 'Encerrar sessão abre a rotina de 10 passos, com resumo estruturado gerado dos registros (sem IA).',
    forja: 'Na Forja (perfil Fenda), a prévia não altera nada. Casos que o PDF não define pedem decisão manual registrada.',
    biblioteca: 'Catálogo pesquisável (tolerante a erros de digitação) e Decisões do mestre para as regras pendentes.'
  };
  function help(route, force) {
    const txt = HELP[route]; if (!txt) return null;
    const dismissed = (() => { try { return JSON.parse(localStorage.getItem('ti_help_off') || '[]'); } catch (e) { return []; } })();
    if (!force && (!TI.ui.state.beginner || dismissed.includes(route))) return null;
    const box = h('aside.jan-tip', { role: 'note' }, h('img', { src: 'assets/img/jan_v2.svg', alt: '' }), h('p', h('b', 'Jan: '), txt), h('button.btn-icon', { 'aria-label': 'Dispensar dica', onclick: () => { dismissed.push(route); try { localStorage.setItem('ti_help_off', JSON.stringify(dismissed)); } catch (e) { /* opcional */ } box.remove(); } }, '×'));
    if (force) { const m = document.getElementById('content'); if (m) m.prepend(box); }
    return box;
  }
  Object.assign(TI.views, { palette, help });
})(typeof self !== 'undefined' ? self : globalThis);
