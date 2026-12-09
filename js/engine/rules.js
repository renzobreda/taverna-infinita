/* Taverna Infinita — Registro de regras GURPS 4e com fontes.
 * MB = GURPS 4ª Edição — Módulo Básico Edição de Luxo (PT-BR). Página impressa (= página B do original).
 * status: "verificada" (conferida no PDF local), "implementada-conferir" (implementada, conferência de página pendente),
 *         "manual" (sem automação), "regra_da_mesa" (perfil de campanha), "pendente" (aguarda decisão do mestre).
 */
(function (root) {
  'use strict';
  const SOURCES = {
    MB: { id: 'MB', title: 'GURPS 4ª Edição — Módulo Básico Edição de Luxo', lang: 'pt-BR', edition: '4e', kind: 'oficial' },
    MBC: { id: 'MBC', title: 'GURPS 4ª Edição — Módulo Básico Campanhas (PT-BR, digitalização sem camada de texto)', lang: 'pt-BR', edition: '4e', kind: 'oficial' },
    MA: { id: 'MA', title: 'GURPS Martial Arts / Artes Marciais 4e', lang: 'en/pt-BR', edition: '4e', kind: 'oficial' },
    MAG: { id: 'MAG', title: 'GURPS Magic / Magia 4e', lang: 'en/pt-BR', edition: '4e', kind: 'oficial' },
    BAN: { id: 'BAN', title: 'GURPS Banestorm 4e', lang: 'en', edition: '4e', kind: 'oficial' },
    FENDA: { id: 'FENDA', title: 'GURPS FENDA — documento do mestre (7 p.)', lang: 'pt-BR', edition: 'mesa', kind: 'regra_da_mesa' }
  };

  const R = (id, name, src, page, status, note) => ({ id, name, src, page, status, note: note || '' });
  const RULES = [
    R('attr.cost', 'Custo de atributos: ST/HT 10, DX/IQ 20 por nível', 'MB', '14-15', 'verificada'),
    R('sec.hp', 'PV = ST; ±2 pts por PV', 'MB', '16', 'verificada'),
    R('sec.fp', 'PF = HT; ±3 pts por PF', 'MB', '16', 'implementada-conferir'),
    R('sec.will', 'Vontade = IQ; ±5 pts por nível', 'MB', '16', 'implementada-conferir'),
    R('sec.per', 'Percepção = IQ; ±5 pts por nível', 'MB', '16', 'implementada-conferir'),
    R('sec.speed', 'Velocidade Básica = (DX+HT)/4, sem arredondar; ±5 pts por 0,25', 'MB', '17', 'verificada'),
    R('sec.move', 'Deslocamento Básico = Velocidade sem frações; ±5 pts por m/s', 'MB', '17', 'verificada'),
    R('sec.dodge', 'Esquiva = Velocidade Básica + 3 (sem frações), menos carga', 'MB', '17', 'verificada'),
    R('st.damage', 'Tabela de Dano (GdP/GeB) por ST', 'MB', '16', 'verificada'),
    R('st.bl', 'Base de Carga = ST×ST/10 kg; ≥5 kg arredonda ao inteiro mais próximo', 'MB', '15', 'verificada'),
    R('enc.levels', 'Níveis de carga 0–4: ×1/×2/×3/×6/×10 BC; Desl ×1/0,8/0,6/0,4/0,2; Esquiva 0/-1/-2/-3/-4', 'MB', '17', 'verificada'),
    R('skill.cost', 'Tabela de Custo de Perícias (F/M/D/MD) e NH relativo ao atributo', 'MB', '170', 'verificada'),
    R('roll.success', 'Teste de habilidade: 3d ≤ NH efetivo; 3–4 sempre sucesso; 17–18 sempre fracasso', 'MB', '343-348', 'implementada-conferir'),
    R('roll.crit', 'Sucesso crítico 3–4; 5 com NH≥15; 6 com NH≥16. Falha crítica 18; 17 com NH≤15; margem de falha ≥10', 'MB', '347-348', 'verificada'),
    R('roll.quick', 'Disputa Rápida: compara margens; empate = ninguém vence', 'MB', '348-349', 'verificada'),
    R('roll.regular', 'Disputa Regular: testes repetidos até um vencer e o outro falhar', 'MB', '349', 'implementada-conferir'),
    R('roll.reaction', 'Tabela de Reações (3d + modificadores)', 'MB', '560', 'verificada'),
    R('dmg.wound', 'Modificadores de ferimento: pa- ×0,5; qmd/cor/cont/fad/tox/pa ×1; corte/pa+ ×1,5; perf/pa++ ×2; mínimo 1 se penetrar', 'MB', '379', 'verificada'),
    R('dmg.min', 'Dano mínimo: rolagem de dano não fica abaixo de 1 (contusão pode ser 0)', 'MB', '378', 'implementada-conferir'),
    R('dmg.location', 'Localização de golpe (tabela 3d e penalidades)', 'MB', '398-400, 552', 'implementada-conferir'),
    R('hp.low', 'PV < 1/3: Desl e Esquiva à metade; ≤0: teste de HT para não desmaiar; -1×PV: teste de morte; -5×PV morte', 'MB', '419', 'verificada'),
    R('hp.shock', 'Choque: -1 por PV perdido (máx. -4) no próximo turno', 'MB', '419', 'verificada'),
    R('hp.major', 'Ferimento grave: lesão > PV/2 exige teste de HT contra atordoamento/queda', 'MB', '420', 'verificada'),
    R('fp.low', 'PF < 1/3: Desl, Esquiva e ST à metade; ≤0 gasto de PF passa a custar PV; -1×PF inconsciente', 'MB', '426', 'implementada-conferir'),
    R('cmb.maneuvers', 'Manobras: Aguardar, Apontar, Ataque, Ataque Total, Avaliar, Avançar e Atacar, Concentrar, Defesa Total, Deslocamento, Fazer Nada, Fintar, Mudança de Posição, Preparar', 'MB', '324, 363-366', 'verificada'),
    R('cmb.order', 'Ordem de ação por Velocidade Básica; desempate pela DX e depois sorteio/escolha do Mestre', 'MB', '363', 'implementada-conferir'),
    R('cmb.parry', 'Aparar = 3 + NH/2 (sem frações)', 'MB', '376', 'implementada-conferir'),
    R('cmb.block', 'Bloqueio = 3 + NH em Escudo/Capa/2', 'MB', '375', 'implementada-conferir'),
    R('cmb.alloutdef', 'Defesa Total: +2 numa defesa ativa (ou duas defesas)', 'MB', '366', 'implementada-conferir'),
    R('cmb.allout', 'Ataque Total: Determinado +4 NH; Forte +2 dano ou +1/dado; Duplo; Longo; sem defesa ativa', 'MB', '365', 'implementada-conferir'),
    R('cmb.moveatk', 'Avançar e Atacar: -4 NH (máx. 9) em corpo a corpo; não pode aparar/bloquear com a arma usada', 'MB', '365', 'implementada-conferir'),
    R('adv.combatreflexes', 'Reflexos em Combate: +1 em todas as defesas ativas', 'MB', '82', 'verificada'),
    R('cmb.posture', 'Posturas: Agachado ataque -2/alvo -2; Ajoelhado e Sentado -2/-2/-2; Rastejando e Deitado ataque -4, defesa -3, alvo -2', 'MB', '551', 'verificada'),
    R('cmb.retreat', 'Retirada: +3 Esquiva ou +1 Aparar/Bloqueio (+3 ao aparar com Boxe, Caratê, Judô ou esgrima)', 'MB', '377', 'verificada'),
    R('cmb.parryrepeat', 'Aparar de novo com a mesma arma/mão no turno: -4 cumulativo (-2 esgrima ou Treinado por um Mestre/Mestre de Armas; -1 ambos)', 'MB', '376', 'verificada'),
    R('cmb.httests', 'Testes de HT: ferimento grave (atordoamento/queda; falha por 5+ desmaio), consciência a cada turno com PV ≤ 0 (-1 por múltiplo de PV abaixo de 0), morte a cada múltiplo de -PV', 'MB', '419-420', 'verificada'),
    R('cmb.range', 'Modificadores de distância/velocidade', 'MB', '550', 'manual', 'Exibido para consulta; aplicação manual pelo Mestre.'),
    R('magic.std', 'Sistema de magia padrão: custo, tempo, manutenção, redução por NH', 'MB', '234-253', 'manual', 'Grimório registra dados; custo em PF aplicado como transação.'),
    R('fenda.points', 'Pontuação inicial 118; desvantagens -40; peculiaridades -5; $1.500; custo de vida $600/mês (Status 0); NH máximo 14', 'FENDA', '7', 'regra_da_mesa'),
    R('fenda.races', 'Modelos raciais de Fenda', 'FENDA', '5-6', 'regra_da_mesa'),
    R('fenda.refine', 'Sistema de refino (armas: dano; armaduras: RD)', 'FENDA', '6-7', 'regra_da_mesa'),
    R('fenda.professions', 'Profissões em seis categorias', 'FENDA', '2-4', 'regra_da_mesa'),
    R('fenda.guilds', 'Cinco guildas nomeadas', 'FENDA', '1', 'regra_da_mesa')
  ];
  const RULE_MAP = Object.fromEntries(RULES.map(r => [r.id, r]));
  const ref = (id) => { const r = RULE_MAP[id]; if (!r) return '?'; return `${SOURCES[r.src] ? r.src : r.src} p.${r.page}`; };

  /* Tabela de Dano — MB p.16 (conferida). */
  const DMG_TABLE = {
    1: ['1d-6', '1d-5'], 2: ['1d-6', '1d-5'], 3: ['1d-5', '1d-4'], 4: ['1d-5', '1d-4'], 5: ['1d-4', '1d-3'], 6: ['1d-4', '1d-3'],
    7: ['1d-3', '1d-2'], 8: ['1d-3', '1d-2'], 9: ['1d-2', '1d-1'], 10: ['1d-2', '1d'], 11: ['1d-1', '1d+1'], 12: ['1d-1', '1d+2'],
    13: ['1d', '2d-1'], 14: ['1d', '2d'], 15: ['1d+1', '2d+1'], 16: ['1d+1', '2d+2'], 17: ['1d+2', '3d-1'], 18: ['1d+2', '3d'],
    19: ['2d-1', '3d+1'], 20: ['2d-1', '3d+2'], 21: ['2d', '4d-1'], 22: ['2d', '4d'], 23: ['2d+1', '4d+1'], 24: ['2d+1', '4d+2'],
    25: ['2d+2', '5d-1'], 26: ['2d+2', '5d'], 27: ['3d-1', '5d+1'], 28: ['3d-1', '5d+1'], 29: ['3d', '5d+2'], 30: ['3d', '5d+2'],
    31: ['3d+1', '6d-1'], 32: ['3d+1', '6d-1'], 33: ['3d+2', '6d'], 34: ['3d+2', '6d'], 35: ['4d-1', '6d+1'], 36: ['4d-1', '6d+1'],
    37: ['4d', '6d+2'], 38: ['4d', '6d+2'], 39: ['4d+1', '7d-1'], 40: ['4d+1', '7d-1'], 45: ['5d', '7d+1'], 50: ['5d+2', '8d-1'],
    55: ['6d', '8d+1'], 60: ['7d-1', '9d'], 65: ['7d+1', '9d+2'], 70: ['8d', '10d'], 75: ['8d+2', '10d+2'], 80: ['9d', '11d'],
    85: ['9d+2', '11d+2'], 90: ['10d', '12d'], 95: ['10d+2', '12d+2'], 100: ['11d', '13d']
  };
  /** Retorna {thrust, swing} ou null quando a ST não está na tabela (sem interpolação arbitrária). */
  function stDamage(st) {
    st = Math.floor(st);
    if (st < 1) return null;
    const row = DMG_TABLE[st];
    if (!row) return null; // ST entre 41-44 etc.: tabela pula de 5 em 5 — exige consulta manual
    return { thrust: row[0], swing: row[1] };
  }

  /** Base de Carga em kg — MB p.15. */
  function basicLift(st) {
    const v = (st * st) / 10;
    return v >= 5 ? Math.round(v) : Math.round(v * 100) / 100;
  }

  const ENC = [
    { level: 0, name: 'Nenhuma', mult: 1, move: 1, dodge: 0 },
    { level: 1, name: 'Leve', mult: 2, move: 0.8, dodge: -1 },
    { level: 2, name: 'Média', mult: 3, move: 0.6, dodge: -2 },
    { level: 3, name: 'Pesada', mult: 6, move: 0.4, dodge: -3 },
    { level: 4, name: 'Muito Pesada', mult: 10, move: 0.2, dodge: -4 }
  ];
  /** Nível de carga a partir do peso (kg) e BC. Retorna nível 5 = acima do limite (não pode se mover). */
  function encumbrance(weightKg, bl) {
    for (const e of ENC) if (weightKg <= e.mult * bl + 1e-9) return e;
    return { level: 5, name: 'Acima do limite', mult: Infinity, move: 0, dodge: -99 };
  }

  const DIFF = { F: 0, M: 1, D: 2, MD: 3 };
  const DIFF_NAMES = { F: 'Fácil', M: 'Média', D: 'Difícil', MD: 'Muito Difícil' };
  /** Nível relativo comprado por pontos (Tabela de Custo de Perícias, MB p.170). pontos aceitos: 1,2,4,8,12,16... */
  function skillRelative(points, diff) {
    const d = DIFF[diff]; if (d === undefined) throw new Error('dificuldade inválida');
    if (points <= 0) return null;
    let step;
    if (points < 2) step = 0; else if (points < 4) step = 1; else if (points < 8) step = 2;
    else step = 3 + Math.floor((points - 8) / 4);
    return step - d;
  }
  /** Custo em pontos para alcançar nível relativo rel. */
  function skillCost(rel, diff) {
    const step = rel + DIFF[diff];
    if (step < 0) return 0;
    if (step === 0) return 1; if (step === 1) return 2; if (step === 2) return 4;
    return 8 + (step - 3) * 4;
  }
  const VALID_SKILL_POINTS = (p) => p === 1 || p === 2 || (p >= 4 && p % 4 === 0);

  const WOUND = { 'pa-': 0.5, qmd: 1, cor: 1, cont: 1, fad: 1, tox: 1, pa: 1, corte: 1.5, 'pa+': 1.5, perf: 2, 'pa++': 2 };
  const DAMAGE_TYPES = {
    cont: 'Contusão', corte: 'Corte', perf: 'Perfuração', 'pa-': 'Pouco perfurante', pa: 'Perfurante', 'pa+': 'Muito perfurante',
    'pa++': 'Extremamente perfurante', qmd: 'Queimadura', cor: 'Corrosão', fad: 'Fadiga', tox: 'Toxina'
  };

  /* Localizações — MB p.398-400 e tabela p.552 (status: implementada-conferir). Modificadores especiais simplificados
   * e exibidos como sugestão; o Mestre confirma antes de aplicar. */
  const LOCATIONS = [
    { id: 'tronco', name: 'Tronco', pen: 0, roll: [9, 10] },
    { id: 'cranio', name: 'Crânio', pen: -7, roll: [3, 4], note: 'RD +2 natural; ferimento ×4 (exceto tox); golpe pode atordoar' },
    { id: 'rosto', name: 'Rosto', pen: -5, roll: [5], note: 'Contusão/corte com potencial de atordoamento' },
    { id: 'pernaD', name: 'Perna direita', pen: -2, roll: [6, 7], note: 'Membro: lesão acima de PV/2 incapacita; perf/pa+/pa++ ×1' },
    { id: 'bracoD', name: 'Braço direito', pen: -2, roll: [8], note: 'Membro: lesão acima de PV/2 incapacita; perf/pa+/pa++ ×1' },
    { id: 'virilha', name: 'Virilha', pen: -3, roll: [11] },
    { id: 'bracoE', name: 'Braço esquerdo', pen: -2, roll: [12], note: 'Membro: lesão acima de PV/2 incapacita' },
    { id: 'pernaE', name: 'Perna esquerda', pen: -2, roll: [13, 14], note: 'Membro: lesão acima de PV/2 incapacita' },
    { id: 'mao', name: 'Mão', pen: -4, roll: [15], note: 'Extremidade: lesão acima de PV/3 incapacita' },
    { id: 'pe', name: 'Pé', pen: -4, roll: [16], note: 'Extremidade: lesão acima de PV/3 incapacita' },
    { id: 'pescoco', name: 'Pescoço', pen: -5, roll: [17, 18], note: 'cont/corr ×1,5; corte ×2' },
    { id: 'olhos', name: 'Olhos', pen: -9, roll: [], note: 'Apenas golpe dirigido' },
    { id: 'vitais', name: 'Órgãos vitais', pen: -3, roll: [], note: 'perf/pa ×3 — golpe dirigido' }
  ];
  function locationByRoll(total) { return LOCATIONS.find(l => l.roll.includes(total)) || LOCATIONS[0]; }

  const REACTION = [
    { max: 0, name: 'Desastrosa' }, { max: 3, name: 'Muito Ruim' }, { max: 6, name: 'Ruim' }, { max: 9, name: 'Fraca' },
    { max: 12, name: 'Neutra' }, { max: 15, name: 'Boa' }, { max: 18, name: 'Muito Boa' }, { max: Infinity, name: 'Excelente' }
  ];
  const reaction = (total) => REACTION.find(r => total <= r.max).name;

  const MANEUVERS = [
    { id: 'fazer_nada', name: 'Fazer Nada', defense: 'normal', move: 'nenhum', note: 'Atordoado/surpreso usam esta manobra.' },
    { id: 'deslocamento', name: 'Deslocamento', defense: 'normal', move: 'total' },
    { id: 'mudanca_posicao', name: 'Mudança de Posição', defense: 'normal', move: 'nenhum' },
    { id: 'preparar', name: 'Preparar', defense: 'normal', move: 'passo' },
    { id: 'apontar', name: 'Apontar', defense: 'normal (quebra a mira)', move: 'passo' },
    { id: 'avaliar', name: 'Avaliar', defense: 'normal', move: 'passo', note: '+1 NH por turno no próximo ataque contra o alvo (máx. +3).' },
    { id: 'concentrar', name: 'Concentrar', defense: 'normal (teste de Vontade-3 se ferido/defender)', move: 'passo' },
    { id: 'aguardar', name: 'Aguardar', defense: 'normal', move: 'conforme ação', note: 'Gatilho declarado; pode virar Ataque, Fintar, Ataque Total, Preparar.' },
    { id: 'ataque', name: 'Ataque', defense: 'normal', move: 'passo' },
    { id: 'fintar', name: 'Fintar', defense: 'normal', move: 'passo', note: 'Disputa Rápida de perícias; margem vira redutor na defesa do alvo.' },
    { id: 'ataque_total', name: 'Ataque Total', defense: 'nenhuma', move: 'metade adiante', note: 'Determinado +4 NH · Forte +2 dano/+1 por dado · Duplo · Longo.' },
    { id: 'avancar_atacar', name: 'Avançar e Atacar', defense: 'Esquiva/Bloqueio; sem Aparar com a arma', move: 'total', note: 'Corpo a corpo: NH-4, máx. 9.' },
    { id: 'defesa_total', name: 'Defesa Total', defense: '+2 numa defesa ou duas defesas', move: 'metade' }
  ];

  const POSTURES = [
    { id: 'empe', name: 'Em pé', atk: 0, def: 0, target: 0 }, { id: 'agachado', name: 'Agachado', atk: -2, def: 0, target: -2 },
    { id: 'ajoelhado', name: 'Ajoelhado', atk: -2, def: -2, target: -2 }, { id: 'rastejando', name: 'Rastejando', atk: -4, def: -3, target: -2 },
    { id: 'sentado', name: 'Sentado', atk: -2, def: -2, target: -2 }, { id: 'deitado', name: 'Deitado', atk: -4, def: -3, target: -2 }];
  /** Penalidade de aparos repetidos no mesmo turno (MB p.376). */
  function parryRepeatPenalty(parriesUsed, fencingOrMaster, both) { return -(both ? 1 : fencingOrMaster ? 2 : 4) * Math.max(0, parriesUsed); }
  const api = { POSTURES, parryRepeatPenalty, SOURCES, RULES, RULE_MAP, ref, DMG_TABLE, stDamage, basicLift, ENC, encumbrance, DIFF, DIFF_NAMES, skillRelative, skillCost,
    VALID_SKILL_POINTS, WOUND, DAMAGE_TYPES, LOCATIONS, locationByRoll, REACTION, reaction, MANEUVERS };
  root.TI = root.TI || {}; root.TI.rules = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
