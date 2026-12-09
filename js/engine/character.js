/* Taverna Infinita — Cálculo de ficha GURPS 4e (puro). Valores derivados nunca são armazenados como fonte. */
(function (root) {
  'use strict';
  const rules = (root.TI && root.TI.rules) || require('./rules.js');

  function blankCharacter() {
    return {
      name: '', player: '', race: '', raceTemplateId: null, profession: '', origin: '', age: '', description: '', tags: [],
      portrait: null, // id de anexo
      attrs: { ST: 10, DX: 10, IQ: 10, HT: 10 },
      buy: { HP: 0, FP: 0, Will: 0, Per: 0, Speed: 0, Move: 0 }, // compras independentes (Speed em quartos)
      racial: { attrs: { ST: 0, DX: 0, IQ: 0, HT: 0 }, buy: { HP: 0, FP: 0, Will: 0, Per: 0, Speed: 0, Move: 0 }, traits: [] , points: 0 },
      sm: 0, tl: 3,
      traits: [], // {id,name,kind:'vantagem'|'desvantagem'|'peculiaridade'|'traço', points, level, selfControl, notes, active, src}
      skills: [], // {id,name,attr:'DX',diff:'M',points, bonus, spec, notes, src, favorite}
      techniques: [], // {id,name,skillRef,levelRel,points,notes}
      spells: [], // {id,name,college,diff,points,cost,time,duration,maintain,notes}
      weapons: [], // {id,name,skill,damage:'GeB+2'|'1d+2',type,reach,parry,minST,acc,range,notes,favorite}
      armor: [], // {id,name,dr,locations:[],weight,cost,equipped}
      items: [], // {id,name,qty,weight,cost,location:'equipado'|'carregado'|'guardado',consumable,notes}
      money: 0,
      pointsTotal: 150, pointsUnspent: 0,
      hpCur: null, fpCur: null, conditions: [], status: 'ativo', maneuver: null,
      history: [], journal: [], goals: [], relations: [], notesPublic: '', notesPrivate: ''
    };
  }

  /** Bônus de defesa ativa de traços verificados (Reflexos em Combate, MB p.82). */
  function defenseBonus(c) { const all = (c.traits || []).concat((c.racial && c.racial.traits) || []); return all.some(t => /^Reflexos em Combate/i.test(t.name || '')) ? 1 : 0; }
  /** Defesas Ampliadas (Aparo/Esquiva/Bloqueio) +1 por nível comprado (nível = 1 se não indicado). */
  function extraDefense(c, kind) { const re = kind === 'parry' ? /apar/i : kind === 'dodge' ? /esquiv/i : /bloq/i; return (c.traits || []).filter(t => /^Defesas Ampliadas/i.test(t.name || '') && re.test(t.name)).reduce((n, t) => n + (Number(t.level) > 0 ? Number(t.level) : 1), 0); }
  /** NH de ataque de uma arma = NH da perícia + bônus da arma (qualidade/empunhadura). */
  function weaponNH(c, w, d) { const s = (c.skills || []).find(x => x.name === w.skill) || (c.skills || []).find(x => String(x.name || '').trim().toLowerCase() === String(w.skill || '').trim().toLowerCase()); if (!s) return null; const l = skillLevel(c, s, d); return l == null ? null : l + (Number(w.bonus) || 0); }
  const sum = (a) => a.reduce((x, y) => x + (Number(y) || 0), 0);

  /** Atributos efetivos (pessoais + raciais). */
  function attrs(c) {
    const r = (c.racial && c.racial.attrs) || {};
    return { ST: c.attrs.ST + (r.ST || 0), DX: c.attrs.DX + (r.DX || 0), IQ: c.attrs.IQ + (r.IQ || 0), HT: c.attrs.HT + (r.HT || 0) };
  }
  const buyOf = (c, k) => (c.buy[k] || 0) + ((c.racial && c.racial.buy && c.racial.buy[k]) || 0);

  function derived(c) {
    const a = attrs(c);
    const HP = a.ST + buyOf(c, 'HP'), FP = a.HT + buyOf(c, 'FP');
    const Will = a.IQ + buyOf(c, 'Will'), Per = a.IQ + buyOf(c, 'Per');
    const Speed = (a.DX + a.HT) / 4 + 0.25 * buyOf(c, 'Speed');
    const BasicMove = Math.floor(Speed) + buyOf(c, 'Move');
    const bl = rules.basicLift(a.ST);
    const dmg = rules.stDamage(a.ST);
    const weight = carriedWeight(c);
    const enc = rules.encumbrance(weight, bl);
    const hpCur = c.hpCur == null ? HP : c.hpCur, fpCur = c.fpCur == null ? FP : c.fpCur;
    const defB = defenseBonus(c);
    let move = Math.floor(BasicMove * enc.move), dodge = Math.floor(Speed) + 3 + enc.dodge + defB + extraDefense(c, 'dodge');
    const notes = [];
    // MB p.419/426 — efeitos de PV/PF baixos (metade arredondada para cima)
    if (hpCur < HP / 3) { move = Math.ceil(move / 2); dodge = Math.ceil(dodge / 2); notes.push('PV < 1/3: Deslocamento e Esquiva à metade (' + rules.ref('hp.low') + ')'); }
    if (fpCur < FP / 3) { move = Math.ceil(move / 2); dodge = Math.ceil(dodge / 2); notes.push('PF < 1/3: Deslocamento, Esquiva e ST à metade (' + rules.ref('fp.low') + ')'); }
    const dr = drByLocation(c);
    return { ...a, HP, FP, Will, Per, Speed, BasicMove, Move: move, Dodge: dodge, BL: bl, thrust: dmg ? dmg.thrust : 'consultar', swing: dmg ? dmg.swing : 'consultar',
      weight, enc, hpCur, fpCur, dr, notes, refs: { speed: rules.ref('sec.speed'), bl: rules.ref('st.bl'), dmg: rules.ref('st.damage'), enc: rules.ref('enc.levels') } };
  }

  function carriedWeight(c) {
    let w = 0;
    for (const i of c.items || []) if (i.location !== 'guardado') w += (Number(i.weight) || 0) * (Number(i.qty) || 1);
    for (const ar of c.armor || []) if (ar.equipped) w += Number(ar.weight) || 0;
    for (const wp of c.weapons || []) if (wp.carried !== false) w += Number(wp.weight) || 0;
    return Math.round(w * 100) / 100;
  }

  function drByLocation(c) {
    const out = {};
    for (const l of rules.LOCATIONS) out[l.id] = 0;
    for (const ar of c.armor || []) {
      if (!ar.equipped) continue;
      const locs = ar.locations && ar.locations.length ? ar.locations : ['tronco'];
      for (const l of locs) if (out[l] !== undefined) out[l] += (Number(ar.dr) || 0) + (Number(ar.refineBonus) || 0);
    }
    return out;
  }

  /** NH de perícia: atributo efetivo + nível relativo + bônus. */
  function skillLevel(c, s, d) {
    d = d || derived(c);
    const base = s.attr === 'Per' ? d.Per : s.attr === 'Von' || s.attr === 'Will' ? d.Will : d[s.attr];
    if (base == null) return null;
    const rel = rules.skillRelative(Number(s.points) || 0, s.diff);
    if (rel == null) return s.defaultLevel != null ? Number(s.defaultLevel) : null; // sem pontos: só predefinido informado manualmente
    return base + rel + (Number(s.bonus) || 0);
  }

  function pointBreakdown(c) {
    const a = c.attrs, b = c.buy;
    const attrPts = (a.ST - 10) * 10 + (a.DX - 10) * 20 + (a.IQ - 10) * 20 + (a.HT - 10) * 10;
    const secPts = (b.HP || 0) * 2 + (b.FP || 0) * 3 + (b.Will || 0) * 5 + (b.Per || 0) * 5 + (b.Speed || 0) * 5 + (b.Move || 0) * 5;
    const adv = sum((c.traits || []).filter(t => t.kind === 'vantagem' || (t.kind === 'traço' && t.points > 0)).map(t => t.points));
    const disadv = sum((c.traits || []).filter(t => t.kind === 'desvantagem' || (t.kind === 'traço' && t.points < 0)).map(t => t.points));
    const quirks = sum((c.traits || []).filter(t => t.kind === 'peculiaridade').map(t => t.points));
    const skills = sum((c.skills || []).map(s => s.points)) + sum((c.techniques || []).map(t => t.points));
    const spells = sum((c.spells || []).map(s => s.points));
    const racial = c.racial ? Number(c.racial.points) || 0 : 0;
    const total = attrPts + secPts + adv + disadv + quirks + skills + spells + racial;
    return { attrPts, secPts, adv, disadv, quirks, skills, spells, racial, total, unspent: (Number(c.pointsTotal) || 0) - total };
  }

  /** Validação contra o perfil da campanha. Retorna lista de {level:'erro'|'aviso'|'pendente', msg, ref}. */
  function validate(c, profile) {
    const out = []; const pb = pointBreakdown(c); const d = derived(c);
    profile = profile || {};
    if (pb.unspent < 0) out.push({ level: 'erro', msg: `Pontos gastos (${pb.total}) excedem o total (${c.pointsTotal}).` });
    if (profile.disadvLimit != null && pb.disadv < profile.disadvLimit) out.push({ level: 'aviso', msg: `Desvantagens ${pb.disadv} além do limite ${profile.disadvLimit}.`, ref: profile.limitRef });
    if (profile.quirkLimit != null && pb.quirks < profile.quirkLimit) out.push({ level: 'aviso', msg: `Peculiaridades ${pb.quirks} além do limite ${profile.quirkLimit}.`, ref: profile.limitRef });
    if (profile.maxSkill != null) for (const s of c.skills || []) {
      const l = skillLevel(c, s, d);
      if (l != null && l > profile.maxSkill) out.push({ level: 'pendente', msg: `${s.name}: NH ${l} acima do NH máximo ${profile.maxSkill} — interpretação do limite pendente de decisão do mestre.`, ref: profile.limitRef });
    }
    for (const s of c.skills || []) if (s.points && !rules.VALID_SKILL_POINTS(Number(s.points))) out.push({ level: 'erro', msg: `${s.name}: ${s.points} pontos não corresponde à tabela (1, 2, 4, 8, 12…).`, ref: rules.ref('skill.cost') });
    for (const k of ['ST', 'DX', 'IQ', 'HT']) if (d[k] < 1) out.push({ level: 'erro', msg: `${k} efetiva menor que 1.` });
    if (c.raceStatus === 'pendente') out.push({ level: 'pendente', msg: 'Modelo racial com divergência pendente de aprovação — ficha não pode ser declarada validada.', ref: rules.ref('fenda.races') });
    const hpLimit = Math.round(d.ST * 0.3);
    if (Math.abs(buyOf(c, 'HP')) > hpLimit) out.push({ level: 'aviso', msg: `PV comprados (${buyOf(c, 'HP')}) excedem ±30% da ST (campanha realista).`, ref: rules.ref('sec.hp') });
    return out;
  }

  /** Estado de PV/PF segundo MB p.419/426. Alertas, não decisões. */
  function vitalState(c) {
    const d = derived(c); const hp = d.hpCur, HP = d.HP, fp = d.fpCur, FP = d.FP; const al = [];
    if (hp < HP / 3) al.push('Cambaleando (PV < 1/3)');
    if (hp <= 0) al.push(`Teste de HT${hp <= -HP ? (-Math.floor(-hp / HP)) : ''} a cada turno para não desmaiar`);
    for (let k = 1; k <= 4; k++) if (hp <= -k * HP) al.push(`Atingiu -${k}×PV: teste de HT para não morrer (uma vez por limiar)`);
    if (hp <= -5 * HP) al.push('-5×PV: morte automática (MB p.419) — confirmar');
    if (fp < FP / 3) al.push('Exausto (PF < 1/3)');
    if (fp <= 0) al.push('PF ≤ 0: gastar PF passa a custar PV; teste de Vontade para não desmaiar');
    if (fp <= -FP) al.push('-1×PF: inconsciente');
    return { alerts: al, ref: rules.ref('hp.low') };
  }

  /** Aplica modelo racial sem cobrar duas vezes: componentes vão para racial.*, pontos = total aprovado. */
  function applyRace(c, tpl, approvedPoints) {
    const r = { attrs: { ST: 0, DX: 0, IQ: 0, HT: 0 }, buy: { HP: 0, FP: 0, Will: 0, Per: 0, Speed: 0, Move: 0 }, traits: [], points: 0 };
    for (const comp of tpl.components) {
      if (comp.attr) {
        if (r.attrs[comp.attr] !== undefined) r.attrs[comp.attr] += comp.value;
        else if (comp.attr === 'Speed') r.buy.Speed += Math.round(comp.value / 0.25);
        else r.buy[comp.attr] += comp.value;
      } else r.traits.push({ name: comp.name, kind: comp.kind, points: comp.points, notes: comp.notes || '' });
    }
    r.points = approvedPoints != null ? approvedPoints : tpl.declared;
    return { ...c, race: tpl.name, raceTemplateId: tpl.id, racial: r };
  }
  function removeRace(c) { const b = blankCharacter(); return { ...c, race: '', raceTemplateId: null, racial: b.racial, raceStatus: null }; }

  /** Aparar = 3 + NH/2 (para baixo) + modificador da arma (campo "Aparar": 0, -1, +1, "Não") + bônus de traços (Reflexos em Combate +1). */
  function parryBreakdown(c, weapon, d) {
    const s = (c.skills || []).find(x => x.name === weapon.skill) || (c.skills || []).find(x => String(x.name || '').trim().toLowerCase() === String(weapon.skill || '').trim().toLowerCase());
    const raw = String(weapon.parry == null ? '' : weapon.parry).trim();
    if (!s || /^(n|no|não|nao|—|-)$/i.test(raw)) return null;
    const nh0 = skillLevel(c, s, d); if (nh0 == null) return null; const nh = nh0 + (Number(weapon.bonus) || 0);
    const m = raw.match(/^([+-]?\d+)/); let mod = m ? Number(m[1]) : 0; if (Math.abs(mod) > 3) mod = 0; // número grande = valor final digitado por engano; o site recalcula
    mod += Number(weapon.parryMod) || 0;
    const half = Math.floor(nh / 2), cr = defenseBonus(c), ext = extraDefense(c, 'parry');
    return { nh, half, mod, cr, ext, total: 3 + half + mod + cr + ext };
  }
  function parryFor(c, weapon, d) { const b = parryBreakdown(c, weapon, d); return b ? b.total : null; }

  /** Resolve expressão de dano de arma ("GeB+2", "GdP", "2d-1") para nd±m usando a ST. */
  function weaponDamage(c, weapon, d) {
    d = d || derived(c);
    const m = String(weapon.damage || '').replace(/\s/g, '').match(/^(GeB|GdP)([+-]\d+)?$/i);
    let expr = weapon.damage;
    if (m) {
      const base = m[1].toUpperCase() === 'GEB' ? d.swing : d.thrust;
      const p = (root.TI.dice || require('./dice.js')).parseDamage(base); if (!p) return weapon.damage;
      const mod = p.mod + (m[2] ? +m[2] : 0);
      expr = `${p.n}d${mod ? (mod > 0 ? '+' + mod : mod) : ''}`;
    }
    const bonus = Number(weapon.refineBonus) || 0;
    if (bonus) { const p = (root.TI.dice || require('./dice.js')).parseDamage(expr); if (p) { const mod = p.mod + bonus; expr = `${p.n}d${mod ? (mod > 0 ? '+' + mod : mod) : ''}`; } }
    return expr;
  }

  const api = { weaponNH, extraDefense, parryBreakdown, defenseBonus, blankCharacter, attrs, derived, carriedWeight, drByLocation, skillLevel, pointBreakdown, validate, vitalState, applyRace, removeRace, parryFor, weaponDamage };
  root.TI = root.TI || {}; root.TI.character = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
