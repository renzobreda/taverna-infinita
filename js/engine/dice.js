/* Taverna Infinita — Dados GURPS (3d6 e nd6±m). RNG sem viés (crypto) e injetável para testes. */
(function (root) {
  'use strict';
  const rules = (root.TI && root.TI.rules) || (typeof require !== 'undefined' ? require('./rules.js') : null);

  function cryptoD6() {
    const c = (root.crypto || (typeof require !== 'undefined' ? require('crypto').webcrypto : null));
    const buf = new Uint8Array(1);
    for (;;) { c.getRandomValues(buf); if (buf[0] < 252) return (buf[0] % 6) + 1; } // rejeição: 252 = 6×42, sem viés
  }
  let d6 = cryptoD6;
  /** Injeta sequência determinística (testes) ou null para voltar ao crypto. */
  function setRng(fnOrSeq) {
    if (!fnOrSeq) { d6 = cryptoD6; return; }
    if (Array.isArray(fnOrSeq)) { const seq = fnOrSeq.slice(); d6 = () => { if (!seq.length) throw new Error('sequência esgotada'); return seq.shift(); }; return; }
    d6 = fnOrSeq;
  }
  const rollDice = (n) => Array.from({ length: n }, () => d6());

  /** Teste de habilidade contra NH efetivo. dice opcional = resultado físico [a,b,c] ou total. MB p.343-348 */
  function successRoll(nh, dice) {
    let faces = null, total;
    if (Array.isArray(dice)) { faces = dice.slice(); total = faces.reduce((a, b) => a + b, 0); }
    else if (typeof dice === 'number') total = dice;
    else { faces = rollDice(3); total = faces[0] + faces[1] + faces[2]; }
    if (total < 3 || total > 18) throw new Error('total de 3d fora de 3–18');
    const critS = total <= 4 || (total === 5 && nh >= 15) || (total === 6 && nh >= 16);
    const critF = total === 18 || (total === 17 && nh <= 15) || (total - nh >= 10);
    let success;
    if (total <= 4) success = true; else if (total >= 17) success = false; else success = total <= nh;
    const margin = nh - total;
    const result = critS ? 'sucesso_critico' : critF ? 'falha_critica' : success ? 'sucesso' : 'falha';
    return { type: 'teste', nh, faces, total, margin, success, critical: critS || critF, result, manual: dice !== undefined, ref: rules.ref('roll.crit') };
  }
  const RESULT_LABEL = { sucesso_critico: 'Sucesso crítico', sucesso: 'Sucesso', falha: 'Falha', falha_critica: 'Falha crítica' };

  /** Analisa "2d+1", "1d-2", "3d", "2d×2"? (apenas nd±m). */
  function parseDamage(expr) {
    const m = String(expr).replace(/\s/g, '').toLowerCase().match(/^(\d+)d6?([+-]\d+)?$/);
    if (!m) return null;
    return { n: +m[1], mod: m[2] ? +m[2] : 0 };
  }
  /** Rolagem de dano: soma nd6+m; mínimo 1 (0 para contusão). MB p.378. */
  function rollDamage(expr, opts = {}) {
    const p = parseDamage(expr); if (!p) throw new Error('expressão de dano inválida: ' + expr);
    const faces = opts.dice ? opts.dice.slice() : rollDice(p.n);
    if (faces.length !== p.n) throw new Error('quantidade de dados não confere');
    const raw = faces.reduce((a, b) => a + b, 0) + p.mod;
    const min = opts.type === 'cont' ? 0 : 1;
    return { type: 'dano', expr, faces, mod: p.mod, raw, total: Math.max(min, raw), ref: rules.ref('dmg.min') };
  }

  /** Disputa Rápida — MB p.348-349. */
  function quickContest(nhA, nhB, diceA, diceB) {
    const a = successRoll(nhA, diceA), b = successRoll(nhB, diceB);
    const mA = a.success ? a.margin : a.margin, mB = b.success ? b.margin : b.margin;
    let winner = null;
    if (a.success && !b.success) winner = 'A'; else if (b.success && !a.success) winner = 'B';
    else if (mA > mB) winner = 'A'; else if (mB > mA) winner = 'B';
    return { type: 'disputa', a, b, winner, marginOfVictory: winner ? Math.abs(mA - mB) : 0, ref: rules.ref('roll.quick') };
  }
  /** Teste de reação 3d + modificador — MB p.560. */
  function reactionRoll(mod = 0, dice) {
    const faces = Array.isArray(dice) ? dice : rollDice(3);
    const total = faces.reduce((a, b) => a + b, 0) + mod;
    return { type: 'reacao', faces, mod, total, result: rules.reaction(total), ref: rules.ref('roll.reaction') };
  }
  /** Distribuição exata de 3d6 (216 combinações). */
  function distribution3d6() { const d = {}; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) d[a + b + c] = (d[a + b + c] || 0) + 1; return d; }
  /** Probabilidade exata de sucesso (inclui críticos automáticos). */
  function successChance(nh) {
    let ok = 0; const d = distribution3d6();
    for (let t = 3; t <= 18; t++) if (successRoll(nh, t).success) ok += d[t];
    return ok / 216;
  }

  const api = { setRng, rollDice, successRoll, RESULT_LABEL, parseDamage, rollDamage, quickContest, reactionRoll, distribution3d6, successChance };
  root.TI = root.TI || {}; root.TI.dice = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
