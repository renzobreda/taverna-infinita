/* Taverna Infinita — Perfil de campanha FENDA (regra_da_mesa). Fonte: GURPS FENDA, documento do mestre, 7 páginas.
 * Grafia e valores preservados do documento. Nada aqui se aplica a campanhas GURPS genéricas. */
(function (root) {
  'use strict';
  const SRC = (p) => ({ src: 'FENDA', page: String(p) });

  const PROFILE = {
    id: 'fenda', name: 'Fenda (Yrth / Fenris)', source: SRC(7),
    pointsStart: 118, disadvLimit: -40, quirkLimit: -5, startingMoney: 1500, costOfLiving: 600, costOfLivingNote: '$600,00/mês (Status 0)',
    maxSkill: 14, limitRef: 'FENDA p.7',
    originalText: 'Pontuação inicial: 118 pontos -40(Desvantagens) -5(Peculiaridades); Recursos inicias: $1500,00 para equipamentos e ferramentas; Custo de vida inicial: $600,00/mês.(Status 0). NH máximo: 14.'
  };

  const GUILDS = [
    { name: 'Guilda dos Alquimistas', description: 'Domina as poções e elixires vitais.' },
    { name: 'Guilda dos Mestres Ferreiros', description: 'Fornece armas e armaduras de qualidade inigualável.' },
    { name: 'Guilda dos Comerciantes', description: 'Controla o fluxo de riquezas.' },
    { name: 'Guilda dos Forjamagos', description: 'Produz artefatos raros que combinam magia e metal.' },
    { name: 'Guilda dos Aventureiros', description: 'Reúne mercenários e exploradores experientes; faz a ponte entre aventureiros e trabalhadores que não se arriscam a entrar na dungeon.' }
  ].map(g => ({ ...g, ...SRC(1) }));

  const P = (name, desc, danger, pay) => ({ name, desc, danger, pay });
  const PROFESSIONS = [
    { category: 'Exploradores e Combatentes', page: '2', items: [
      P('Aventureiro', 'Explora os andares da masmorra em busca de tesouros e informações', 'Alto', 'alta'),
      P('Mercenário', 'Combate e proteção de grupos de exploração', 'Alto', 'alta'),
      P('Rastreador', 'Especialista em mapear áreas e encontrar caminhos seguros', 'Médio-Alto', 'alta'),
      P('Caçador de Criaturas', 'Captura ou elimina monstros para coleta de recursos', 'Médio-Alto', 'alta'),
      P('Guarda da Cidade / Patrulheiro', 'Protege os arredores da cidade e a entrada da masmorra', 'Médio', 'média'),
      P('Cozinheiro de Batalha', 'Prepara alimentos rápidos, nutritivos e seguros para expedições', 'Médio', 'média'),
      P('Transportador de Pessoas ou Criaturas', 'Movimenta mercenários, aventureiros ou criaturas raras entre cidades e andares da masmorra com embarcações ou montarias próprias', 'Alto', 'média-alta')] },
    { category: 'Artesãos e Comerciantes', page: '2-3', items: [
      P('Ferreiro', 'Criação e manutenção de armas e armaduras', 'Baixo', 'média-baixa'),
      P('Mestre Ferreiro', 'Produz armas complexas ou aprimoradas', 'Baixo', 'média-muito alta'),
      P('Alquimista / Boticário', 'Produz poções e elixires', 'Baixo', 'alta'),
      P('Pedreiro / Construtor', 'Constrói casas, muros e estruturas', 'Baixo', 'média-baixa'),
      P('Carpinteiro', 'Fabrica ferramentas, móveis e reparos de madeira', 'Baixo', 'média-baixa'),
      P('Serralheiro / Metalúrgico', 'Trabalha em fechaduras, portões e peças metálicas', 'Baixo', 'média-baixa'),
      P('Comerciante / Mercador', 'Compra e vende suprimentos, equipamentos e recursos', 'Baixo', 'média-alta'),
      P('Costureiro / Tecelão', 'Produz roupas, uniformes e tecidos', 'Baixo', 'baixa')] },
    { category: 'Profissões de Apoio e Serviços', page: '3', items: [
      P('Cozinheiro / Mestre Cuca', 'Prepara refeições para moradores e aventureiros', 'Baixo', 'baixa'),
      P('Ferreiro de Ferramentas', 'Produz ferramentas usadas na exploração e mineração', 'Baixo', 'média-baixa'),
      P('Bardo / Mensageiro', 'Leva informações e entretém a cidade', 'Baixo', 'média-baixa'),
      P('Curandeiro / Herbalista', 'Trata ferimentos leves e doenças', 'Médio', 'alta'),
      P('Instrutor / Treinador', 'Treina habilidades de combate e sobrevivência', 'Médio', 'média-alta'),
      P('Pedagogo / Bibliotecário', 'Ensina e organiza conhecimento sobre a masmorra', 'Baixo', 'média')] },
    { category: 'Coletores', page: '3', items: [
      P('Minerador / Escavador', 'Extração de minérios e cristais', 'Médio-Alto', 'média'),
      P('Garimpeiro', 'Busca pedras preciosas e minerais raros', 'Médio-Alto', 'alta'),
      P('Caçador / Coletor de Criaturas', 'Captura ou caça monstros para obter recursos', 'Médio-Alto', 'média-alta'),
      P('Botânico / Herborista', 'Coleta plantas e elementos medicinais ou venenosos', 'Médio', 'média-baixa'),
      P('Pescador / Criador de Animais', 'Produz alimento para a cidade', 'Baixo', 'baixa'),
      P('Fazendeiro', 'Produz alimento para a cidade', 'Baixo', 'baixa')] },
    { category: 'Magia e Conhecimento', page: '4', items: [
      P('Estudioso de Masmorras / Cartógrafo', 'Criação de mapas e registros detalhados', 'Médio', 'alta'),
      P('Encantador', 'Aplica magia em armas, armaduras e objetos', 'Médio', 'alta-muito alta'),
      P('Alquimista Arcano', 'Pesquisa feitiços e artefatos mágicos', 'Alto', 'alta-muito alta'),
      P('Artífice / Engenheiro', 'Especialista na criação e aprimoramento de itens, dispositivos e mecanismos, podendo fabricar armadilhas, artefatos e engenhocas úteis para expedições', 'Médio', 'média-alta'),
      P('Jornalista / Cronista', 'Registra história e acontecimentos da cidade e masmorra', 'Baixo', 'média')] },
    { category: 'Submundo e Atividades Secretas', page: '4', items: [
      P('Vendedor de Informação', 'Coleta e comercializa segredos sobre monstros, rotas, armadilhas e tesouros', 'Médio', 'alta'),
      P('Espião / Infiltrado', 'Infiltra-se em organizações rivais, expedições ou entre os moradores, recolhendo informações sem ser descoberto', 'Alto', 'alta-muito alta'),
      P('Assassino / Matador de Aluguel', 'Executa alvos específicos dentro da cidade ou nos andares da masmorra', 'Muito Alto', 'alta-muito alta'),
      P('Traficante de Itens Raros', 'Compra, vende e contrabandeia armas, poções, artefatos mágicos ou recursos valiosos da masmorra', 'Alto', 'alta-muito alta'),
      P('Contrabandista de Pessoas ou Criaturas', 'Movimenta mercenários, aventureiros ou criaturas raras em operações clandestinas envolvendo trabalho forçado', 'Alto', 'alta-muito alta'),
      P('Batedor de Cofres / Ladrão', 'Especialista em arrombamentos e furtos discretos', 'Alto', 'alta'),
      P('Mercador de Substâncias Proibidas', 'Comercializa venenos, drogas ou elixires ilícitos, incluindo itens mágicos proibidos', 'Médio-Alto', 'alta')] }
  ];

  const A = (attr, value, points) => ({ attr, value, points });
  const T = (kind, name, points, notes) => ({ kind, name, points, notes });
  const RACES = [
    { id: 'humanos', name: 'Humanos', declared: 0, page: '5', components: [] },
    { id: 'anoes', name: 'Anões', declared: 13, page: '5', components: [A('ST', 1, 10), A('HT', 2, 20), A('Will', 1, 5), A('Speed', -0.75, -15),
      T('vantagem', 'Expectativa de vida ampliada 2', 4), T('vantagem', 'Visão Noturna 5', 5), T('vantagem', 'RD 1 (Pele resistente -40%)', 3), T('vantagem', 'Tolerância ao Álcool', 1),
      T('desvantagem', 'Cobiça', -15), T('desvantagem', 'Avareza', -5)] },
    { id: 'elfos', name: 'Elfos', declared: 24, page: '5', components: [A('ST', -1, -10), A('DX', 1, 20), A('Per', 1, 5),
      T('vantagem', 'Aparência (Atraente)', 4), T('vantagem', 'Aptidão Mágica 0', 5), T('vantagem', 'Idade Imutável', 15),
      T('desvantagem', 'Senso de dever (Com a natureza)', -15), T('desvantagem', 'Inveja', -10), T('peculiaridade', 'Não gostam de não elfos', -1)] },
    { id: 'halflings', name: 'Halflings', declared: -1, page: '5', components: [A('ST', -3, -30), A('HT', 1, 10), A('Per', 1, 5), A('Will', 1, 5),
      T('vantagem', 'Silêncio 3', 15), T('vantagem', 'Pés resistentes e peludos (característica customizada da fonte)', 1, 'RD1 (pele resistente) apenas nos pés; +2 na HT para resistir a dor na sola do pé; pouco frio nos pés.'),
      T('desvantagem', 'Timidez (Suave)', -5), T('peculiaridade', 'Não gostam de usar sapatos', -1), T('peculiaridade', 'Amante dos prazeres da vida', -1)] },
    { id: 'goblins', name: 'Goblins', declared: -1, page: '5', components: [A('ST', -2, -20), A('DX', 1, 20), T('vantagem', 'Visão Noturna 9', 9), T('desvantagem', 'Impulsividade', -10)] },
    { id: 'hobgoblins', name: 'Hobgoblins', declared: null, page: '5', ambiguous: 'O PDF registra apenas "Hobgoblins tem ST +2 [20]; HT+1 [10]; IQ -1 [-20]." Confirmar se é modelo próprio ou alteração sobre Goblin.',
      components: [A('ST', 2, 20), A('HT', 1, 10), A('IQ', -1, -20)] },
    { id: 'orcs', name: 'Orcs', declared: -15, page: '5', components: [A('IQ', -1, -20), A('HT', 2, 20), A('HP', 3, 6), T('vantagem', 'Audição aguçada 2', 4),
      T('desvantagem', 'Aparência (Sem atrativos)', -4), T('desvantagem', 'Estigma social (Bárbaro)', -10), T('desvantagem', 'Expectativa de vida reduzida 1', -10), T('peculiaridade', 'Não considera traição algo errado', -1)] },
    { id: 'tiefling', name: 'Tiefling', declared: 27, page: '5', components: [A('IQ', 1, 20), A('Per', -1, -5), A('Will', -1, -5),
      T('vantagem', 'Aptidão Mágica 0', 5), T('vantagem', 'Carisma', 5), T('vantagem', 'Visão Noturna 9', 9), T('vantagem', 'Golpeadores (Chifres, GdP +2 Perfuração, Alcance C)', 8),
      T('desvantagem', 'Estigma Social (Minoria Impura)', -10)] },
    { id: 'tabaxi', name: 'Tabaxi (Felinos)', declared: 24, page: '6', components: [A('ST', -1, -10), A('DX', 1, 20),
      T('vantagem', 'Audição aguçada 2', 4), T('vantagem', 'Dentes (Afiados)', 1), T('vantagem', 'Garras (Afiadas)', 5), T('vantagem', 'Paladar/Olfato Apurado 1', 2), T('vantagem', 'RD 1 (Pelo)', 5),
      T('vantagem', 'Reflexos em Combate', 15), T('vantagem', 'Tolerância à Temperatura 1', 1), T('desvantagem', 'Impulsividade', -10), T('desvantagem', 'Sonolento (metade do tempo)', -8),
      T('peculiaridade', 'Voz ronronante', -1), T('peculiaridade', 'Gostam de jogos', -1)] },
    { id: 'canis', name: 'Canis (Canídeos)', declared: 20, page: '6', components: [A('ST', 1, 10),
      T('vantagem', 'Dentes (Afiados)', 1), T('vantagem', 'Garras (Cegas)', 3), T('vantagem', 'Olfato Discriminatório', 15), T('vantagem', 'RD 1 (Pelo)', 5), T('vantagem', 'Tolerância à Temperatura 1', 1),
      T('desvantagem', 'Daltonismo', -10), T('desvantagem', 'Senso de Dever (Grupo)', -5)] },
    { id: 'pandala', name: 'Pandala (Ursídeos)', declared: 19, page: '6', components: [A('Will', 2, 10),
      T('vantagem', 'Dentes (Afiados)', 1), T('vantagem', 'Garras (Afiadas)', 5), T('vantagem', 'Paladar/Olfato Apurado 1', 2), T('vantagem', 'RD 1 (Pelo)', 5), T('vantagem', 'Tolerância à Temperatura 1', 1), T('vantagem', 'Flexibilidade', 5),
      T('desvantagem', 'Alcoolismo', -10)] },
    { id: 'velox', name: 'Velox (Reptilianos)', declared: -5, page: '6', components: [A('Move', 2, 10), A('IQ', -1, -20),
      T('vantagem', 'Dentes (Afiados)', 1), T('vantagem', 'Garras (Afiadas)', 5), T('vantagem', 'RD 1', 5), T('vantagem', 'Membrana Nictitante 2', 1), T('vantagem', 'Visão periférica', 15),
      T('desvantagem', 'Duro de ouvido', -10), T('desvantagem', 'Sangue Frio', -5), T('desvantagem', 'Estigma Social (Bárbaro)', -10)] },
    { id: 'homens_peixe', name: 'Homens-Peixe', declared: 21, page: '6', components: [A('ST', 3, 30),
      T('vantagem', 'Dentes (Afiados)', 1), T('vantagem', 'Anfíbio', 5), T('vantagem', 'Não Respira (Guelras)', 10), T('vantagem', 'Fala Subaquática', 5),
      T('desvantagem', 'Dependência (1L Água/Hora)', -20), T('desvantagem', 'Consumo Ampliado', -10)] }
  ];
  /** Soma literal dos custos impressos e comparação com o total declarado. */
  function raceAudit(r) {
    const calc = r.components.reduce((a, c) => a + c.points, 0);
    const status = r.ambiguous ? 'pendente' : (r.declared === calc ? 'confere' : 'pendente');
    return { id: r.id, name: r.name, declared: r.declared, calculated: calc, diff: r.declared == null ? null : r.declared - calc, status };
  }

  const REFINE = [
    { level: 1, metal: 'Elunium', bonus: 1, mult: 4, labor: [10, 50], nhMod: -3 },
    { level: 2, metal: 'Adamantium', bonus: 2, mult: 10, labor: [15, 40], nhMod: -5 },
    { level: 3, metal: 'Runita', bonus: 3, mult: 25, labor: [20, 35], nhMod: -7 },
    { level: 4, metal: 'Runita', bonus: 4, mult: 62.5, labor: [20, 30], nhMod: -9 },
    { level: 5, metal: 'Arcanium', bonus: 5, mult: 156.25, labor: [25, 30], nhMod: -10 }
  ];
  const QUALITY_MAX = { inferior: 0, comum: 2, boa: 2, excelente: 5 };

  /** Verifica se o item pode receber o próximo nível. */
  function canRefine(item) {
    const max = QUALITY_MAX[item.quality]; const next = (item.refineLevel || 0) + 1;
    if (max == null) return { ok: false, reason: 'Qualidade não informada.' };
    if (max === 0) return { ok: false, reason: 'Itens de qualidade inferior não podem ser refinados (FENDA p.7).' };
    if (item.destroyed) return { ok: false, reason: 'Item destruído.' };
    if (item.needsRepair) return { ok: false, reason: 'Item precisa de reparo antes de novo refino.' };
    if (next > max) return { ok: false, reason: `Qualidade ${item.quality} permite refino até +${max} (FENDA p.7).` };
    return { ok: true, next, row: REFINE[next - 1] };
  }

  /**
   * NH efetivo do ferreiro: NH + redutor da tabela (do nível alvo) + penalidade cumulativa de reaproveitamento de material.
   * Se o último refino foi sucesso crítico, o redutor usado é o do nível anterior (exemplo da p.7) — aplicado só para o nível seguinte.
   */
  function smithEffective(smithNH, item, targetLevel) {
    const row = REFINE[targetLevel - 1];
    let mod = row.nhMod; const notes = [`Redutor do nível +${targetLevel}: ${row.nhMod}`];
    if (item.critCarry && targetLevel >= 2) { mod = REFINE[targetLevel - 2].nhMod; notes.push(`Sucesso crítico anterior: mantém redutor ${mod} (FENDA p.7)`); }
    const reuse = item.reusePenalty || 0;
    if (reuse) notes.push(`Reaproveitamento de material: ${-reuse} cumulativo`);
    return { nh: smithNH + mod - reuse, notes };
  }

  /**
   * Interpreta o resultado de uma tentativa. Casos não previstos no PDF retornam outcome 'pendente' com motivo —
   * nunca completados automaticamente.
   */
  function refineOutcome(roll) {
    if (roll.result === 'falha_critica') return { outcome: 'destruido', text: 'Falha crítica: o item é destruído completamente.' };
    if (roll.result === 'sucesso_critico') return { outcome: 'sucesso_critico', text: 'Sucesso crítico: refinado; NH efetivo de refino não é reduzido no próximo nível.' };
    if (roll.success) return { outcome: 'sucesso', text: 'Sucesso: o item é refinado normalmente.' };
    const by = -roll.margin;
    if (by <= 2) return { outcome: 'falha_reaproveita', text: `Falha por ${by}: não refinado; material reutilizável com -1 adicional cumulativo.` };
    if (by > 4) return { outcome: 'perde_nivel', text: `Falha por ${by} (> 4): perde 1 nível de refino e precisa de reparos (1/4 do valor pago pelo nível perdido).` };
    return { outcome: 'pendente', text: `Falha por ${by}: o PDF não define falha por 3 ou 4 — decisão do mestre necessária.`, pendingRule: 'fenda.refine.margem34' };
  }

  /** Pendências registradas para o perfil (exibidas no painel de decisões). */
  const PENDING = [
    { id: 'fenda.points.budget', question: 'Interpretação do orçamento: 118 pontos com até -40 em desvantagens e -5 em peculiaridades — o total final é 118, ou 118 + desvantagens/peculiaridades?', source: 'FENDA p.7' },
    { id: 'fenda.maxskill.scope', question: 'NH máximo 14: aplica-se ao NH comprado, ao efetivo, só na criação, inclui magias e bônus raciais/temporários?', source: 'FENDA p.7' },
    { id: 'fenda.races.template_limits', question: 'Desvantagens/peculiaridades de modelos raciais contam nos limites -40/-5?', source: 'FENDA p.5-7' },
    { id: 'fenda.races.elfos', question: 'Elfos: total declarado 24, soma literal 13. Qual total vale?', source: 'FENDA p.5' },
    { id: 'fenda.races.tabaxi', question: 'Tabaxi: total declarado 24, soma literal 23. Qual total vale?', source: 'FENDA p.6' },
    { id: 'fenda.races.velox', question: 'Velox: total declarado -5, soma literal -8. Qual total vale?', source: 'FENDA p.6' },
    { id: 'fenda.races.hobgoblins', question: 'Hobgoblins: modelo próprio (ST+2, HT+1, IQ-1 = 10) ou alteração sobre Goblin?', source: 'FENDA p.5' },
    { id: 'fenda.refine.margem34', question: 'Refino: resultado de falha por 3 ou 4 não está definido.', source: 'FENDA p.7' },
    { id: 'fenda.refine.price', question: 'Fórmula de preço: "(Preço da arma base x qualidade) x (Novo nível de refino) - (Valor pago no último refino)" usa o multiplicador da tabela ou o número do nível? O que compõe "qualidade"?', source: 'FENDA p.7' },
    { id: 'fenda.refine.level0loss', question: 'Falha por mais de 4 num item +0 (ou +1): o que acontece? Consumo de material em cada resultado?', source: 'FENDA p.7' },
    { id: 'fenda.refine.precedence', question: 'Precedência entre crítico e margem; evolução da penalidade cumulativa; persistência do benefício do crítico.', source: 'FENDA p.7' }
  ];

  const CANON_BASE = [
    { title: 'A Fenda surge numa ilha próxima às Ring Islands, em Yrth', category: 'evento', text: 'Uma pequena ilha pouco habitada, próxima às Ring Islands, tornou-se foco de atenção após o surgimento de uma fenda profunda no solo.', page: '1' },
    { title: 'Descoberta de uma dimensão única sob a Fenda', category: 'conceito', text: 'Aventureiros desceram pela abertura e descobriram uma vastidão desconhecida: uma dimensão única, com rios subterrâneos, cavernas iluminadas por cristais e criaturas nunca vistas em Yrth.', page: '1' },
    { title: 'Formação da cidade de Fenris', category: 'lugar', text: 'Uma vila formou-se ao redor da entrada e deu origem à cidade conhecida como Fenris.', page: '1' },
    { title: 'A dungeon como coração de Fenris', category: 'lugar', text: 'Estruturas surgiram no interior da dungeon, com desafios, armadilhas e recompensas; ela permanece como o coração pulsante da cidade.', page: '1' },
    { title: 'Competição entre guildas em Fenris', category: 'organização', text: 'Cinco grandes guildas moldam a vida local; outras guildas menores, algumas nas sombras, competem por influência, contratos e acesso às riquezas da dungeon.', page: '1' }
  ];

  const api = { PROFILE, GUILDS, PROFESSIONS, RACES, raceAudit, REFINE, QUALITY_MAX, canRefine, smithEffective, refineOutcome, PENDING, CANON_BASE };
  root.TI = root.TI || {}; root.TI.fenda = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
