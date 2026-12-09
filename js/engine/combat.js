/* Taverna Infinita — Combate GURPS 4e (puro): ordem de ação, resolução de dano, choque, ferimento grave. */
(function (root) {
  'use strict';
  const rules = (root.TI && root.TI.rules) || require('./rules.js');

  /** Ordem por Velocidade Básica desc, desempate por DX desc; empate restante mantém `tieBreak` (sorteio/mestre). MB p.363 */
  function turnOrder(parts) {
    return parts.slice().sort((a, b) => (b.speed - a.speed) || (b.dx - a.dx) || ((a.tieBreak || 0) - (b.tieBreak || 0)));
  }
  /** Detecta empates não resolvidos por Velocidade+DX. */
  function unresolvedTies(parts) {
    const seen = {}; const ties = [];
    for (const p of parts) { const k = p.speed + '|' + p.dx; (seen[k] = seen[k] || []).push(p); }
    for (const k in seen) if (seen[k].length > 1) ties.push(seen[k].map(p => p.id));
    return ties;
  }

  /**
   * Resolve dano: básico − RD (× divisor) → penetrante × modificador de ferimento (por local) → lesão (mín. 1 se penetrou).
   * Retorna memória de cálculo. Lesão em membro é limitada ao necessário para incapacitar (MB p.420/398-400).
   */
  function resolveDamage({ basic, type, dr = 0, location = 'tronco', armorDivisor = 1, hpMax, flexibleArmor = false }) {
    const steps = [];
    let effDR = dr;
    if (location === 'cranio') { effDR += 2; steps.push('Crânio: +2 RD natural'); }
    if (armorDivisor && armorDivisor !== 1) {
      effDR = armorDivisor < 1 ? effDR * Math.round(1 / armorDivisor) : Math.floor(effDR / armorDivisor);
      steps.push(`Divisor de armadura (${armorDivisor}): RD efetiva ${effDR}`);
    }
    const pen = Math.max(0, basic - effDR);
    steps.push(`Dano básico ${basic} − RD ${effDR} = ${pen} penetrante`);
    let mult = rules.WOUND[type]; if (mult == null) mult = 1;
    // Modificadores por local (MB p.398-400) — status implementada-conferir
    if (location === 'cranio' && type !== 'tox') mult = 4;
    if (location === 'vitais' && (type === 'perf' || type.startsWith('pa'))) mult = 3;
    if (location === 'pescoco') { if (type === 'corte') mult = 2; else if (type === 'cont' || type === 'cor') mult = 1.5; }
    if (['bracoD', 'bracoE', 'pernaD', 'pernaE', 'mao', 'pe'].includes(location) && (type === 'perf' || type === 'pa+' || type === 'pa++')) mult = 1;
    steps.push(`Modificador de ferimento ×${mult} (${rules.DAMAGE_TYPES[type] || type}, ${location})`);
    let injury = pen > 0 ? Math.max(1, Math.floor(pen * mult)) : 0;
    let blunt = 0;
    if (pen === 0 && flexibleArmor && basic > 0) {
      const stopped = Math.min(basic, effDR);
      blunt = Math.floor(stopped / (type === 'cont' ? 5 : 10));
      if (blunt) steps.push(`Trauma por impacto (armadura flexível): ${blunt} PV, sem modificador (MB p.379)`);
      injury = blunt;
    }
    let crippled = false;
    if (hpMax && injury > 0) {
      const limb = ['bracoD', 'bracoE', 'pernaD', 'pernaE'].includes(location), ext = ['mao', 'pe'].includes(location);
      if (limb || ext) {
        const thr = limb ? hpMax / 2 : hpMax / 3;
        if (injury > thr) { const cap = Math.floor(thr) + 1; if (injury > cap) { steps.push(`Membro: lesão limitada a ${cap} (mínimo para incapacitar)`); injury = cap; } crippled = true; }
      }
    }
    steps.push(`Lesão final: ${injury} PV`);
    const major = hpMax ? injury > hpMax / 2 : false;
    return { basic, type, dr: effDR, penetrating: pen, mult, injury, crippled, major, steps, refs: [rules.ref('dmg.wound'), rules.ref('dmg.location'), rules.ref('hp.major')] };
  }

  /** Penalidade de choque: -1 por PV (ou por HP/10 se PV≥20, implementada-conferir), máx. -4. MB p.419 */
  function shockPenalty(injury, hpMax) {
    if (injury <= 0) return 0;
    const per = hpMax >= 20 ? Math.floor(hpMax / 10) : 1;
    return -Math.min(4, Math.floor(injury / per));
  }

  /** Alertas pós-lesão: limiares cruzados entre hpBefore e hpAfter. */
  function thresholdsCrossed(hpBefore, hpAfter, hpMax) {
    const al = [];
    if (hpBefore >= hpMax / 3 && hpAfter < hpMax / 3) al.push('Caiu abaixo de 1/3 dos PV: Deslocamento e Esquiva à metade.');
    if (hpBefore > 0 && hpAfter <= 0) al.push('PV ≤ 0: teste de HT no início do próximo turno para não desmaiar.');
    for (let k = 1; k <= 5; k++) if (hpBefore > -k * hpMax && hpAfter <= -k * hpMax) al.push(k < 5 ? `Atingiu -${k}×PV: teste de HT imediato para não morrer.` : 'Atingiu -5×PV: morte automática (confirmar).');
    return al;
  }

  /** Defesas ativas disponíveis por manobra (MB p.365-366). */
  function defensesFor(maneuverId) {
    if (maneuverId === 'ataque_total') return { allowed: false, note: 'Ataque Total: nenhuma defesa ativa.' };
    if (maneuverId === 'avancar_atacar') return { allowed: true, noParryWithWeapon: true, note: 'Sem Aparar com a arma usada.' };
    if (maneuverId === 'defesa_total') return { allowed: true, bonus: 2, note: 'Defesa Total: +2 na defesa escolhida.' };
    return { allowed: true };
  }

  /** Ajusta NH para manobra. */
  function maneuverSkillMod(maneuverId, opt) {
    if (maneuverId === 'ataque_total' && opt === 'determinado') return { mod: 4, note: 'Ataque Total (Determinado) +4' };
    if (maneuverId === 'avancar_atacar') return { mod: -4, cap: 9, note: 'Avançar e Atacar −4 (máx. 9)' };
    return { mod: 0 };
  }

  /** Expira efeitos: unidade 'turno' decresce quando o ator inicia o turno. */
  function tickEffects(effects, actorId) {
    const kept = [], expired = [];
    for (const e of effects) {
      if (e.unit === 'turno' && e.targetId === actorId) { const r = { ...e, remaining: e.remaining - 1 }; (r.remaining <= 0 ? expired : kept).push(r); }
      else kept.push(e);
    }
    return { kept, expired };
  }

  const api = { turnOrder, unresolvedTies, resolveDamage, shockPenalty, thresholdsCrossed, defensesFor, maneuverSkillMod, tickEffects };
  root.TI = root.TI || {}; root.TI.combat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
