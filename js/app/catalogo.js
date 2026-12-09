/* Taverna Infinita — Catálogo unificado (MB extraído + itens personalizados da campanha), busca tolerante e conversão para a ficha. */
(function (root) {
  'use strict';
  const TI = root.TI;
  const KINDS = { vantagem: 'Vantagem', desvantagem: 'Desvantagem', peculiaridade: 'Peculiaridade', pericia: 'Perícia', tecnica: 'Técnica', magica: 'Mágica', ampliacao: 'Ampliação', limitacao: 'Limitação', arma: 'Arma', armadura: 'Armadura', manobra: 'Manobra', condicao: 'Condição', modelo: 'Modelo racial', equipamento: 'Equipamento', criatura: 'Criatura' };
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let base = null;
  function load() {
    if (base) return base;
    const mb = (root.TI_CATALOGO_MB && root.TI_CATALOGO_MB.records) || [];
    const eq = root.TI_CATALOGO_EQUIP || { weapons: [], armor: [] };
    base = mb.slice();
    eq.weapons.forEach((w, i) => base.push({ ...w, id: 'mb-arma-' + i }));
    eq.armor.forEach((a, i) => base.push({ ...a, id: 'mb-armadura-' + i }));
    ((root.TI_CATALOGO_CRIATURAS && root.TI_CATALOGO_CRIATURAS.records) || []).forEach(r => base.push({ ...r, alt: (r.traits || []).join(' ') }));
    base.push({ id: 'mb-peculiaridade', kind: 'peculiaridade', name: 'Peculiaridade (definida pelo jogador)', cost: '-1', page: 162, src: 'MB', edition: '4e PT-BR (Ed. Luxo)', status: 'referência' });
    TI.rules.MANEUVERS.forEach(m => base.push({ id: 'manobra-' + m.id, kind: 'manobra', name: m.name, notes: `Defesa: ${m.defense}; movimento: ${m.move}. ${m.note || ''}`, page: '363-366', src: 'MB', status: 'regra verificada' }));
    (TI.views && TI.views.CONDITIONS || []).forEach(c => base.push({ id: 'cond-' + norm(c), kind: 'condicao', name: c, src: 'Taverna', status: 'rótulo de interface' }));
    if (TI.fenda) TI.fenda.RACES.forEach(r => base.push({ id: 'fenda-raca-' + r.id, kind: 'modelo', name: r.name, cost: String(r.declared ?? '—'), page: r.page, src: 'FENDA', status: TI.fenda.raceAudit(r).status === 'confere' ? 'regra da mesa' : 'pendente', profile: 'fenda' }));
    for (const r of base) r._n = norm(r.name + ' ' + (r.skill || '') + ' ' + (r.school || '') + ' ' + (r.alt || ''));
    return base;
  }
  function custom(campaignId) { return TI.db.all('catalogentry', campaignId).map(r => ({ ...r, kind: r.entryKind, src: 'Casa', status: 'regra da casa', _n: norm(r.name) })); }
  function all(campaignId) { return load().concat(campaignId ? custom(campaignId) : []); }

  function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; const m = []; for (let i = 0; i <= a.length; i++) m[i] = [i]; for (let j = 1; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length]; }
  /** Busca por tokens, sem acento; aceita 1 erro de digitação em palavras ≥ 4 letras (2 em ≥ 8). */
  function score(rec, q) {
    if (!q) return 1;
    const nn = norm(rec.name); let bonus = nn === q ? 20 : nn.startsWith(q) ? 8 : 0;
    const words = rec._n.split(/[^a-z0-9]+/).filter(Boolean); let s = 0;
    for (const t of q.split(/\s+/).filter(Boolean)) {
      if (rec._n.includes(t)) { s += (rec._n.startsWith(t) ? 3 : 2) + (nn.includes(t) ? 2 : 0); continue; }
      const tol = t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0;
      const nw = nn.split(/[^a-z0-9]+/).filter(Boolean); const fz = (w) => lev(w.slice(0, t.length + 1), t) <= tol || lev(w, t) <= tol;
      if (tol && nw.some(fz)) { s += 4; continue; }
      if (tol && words.some(fz)) { s += 1; continue; }
      return 0;
    }
    return s + bonus;
  }
  function search(campaignId, { q = '', kinds = null, src = '', costMin = null, costMax = null, favOnly = false, limit = 200 } = {}) {
    const nq = norm(q).trim(); const fav = favorites();
    const out = [];
    for (const r of all(campaignId)) {
      if (kinds && !kinds.includes(r.kind)) continue;
      if (src && r.src !== src) continue;
      if (favOnly && !fav.includes(r.id)) continue;
      if (costMin != null || costMax != null) { const c = parseCost(r.cost || r.value).base; if (c == null || (costMin != null && c < costMin) || (costMax != null && c > costMax)) continue; }
      const s = score(r, nq); if (s) out.push([s + (fav.includes(r.id) ? 1 : 0), r]);
    }
    return out.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name, 'pt-BR')).slice(0, limit).map(x => x[1]);
  }
  /** "5" → fixo 5; "5/nível" → 5 por nível; "-10*" → -10 com autocontrole 12; "5 + 10/nível"; "Variável" → manual. */
  function parseCost(c) {
    c = String(c || '').trim();
    let m = c.match(/^([+-]?\d+)\s*\+\s*(\d+)\/nível$/); if (m) return { base: +m[1], perLevel: +m[2], selfControl: false };
    m = c.match(/^([+-]?\d+)\/(nível|\w+)(\*)?$/); if (m) return { base: 0, perLevel: +m[1], unit: m[2], selfControl: !!m[3] };
    m = c.match(/^([+-]?\d+)(\*)?$/); if (m) return { base: +m[1], perLevel: 0, selfControl: !!m[2] };
    return { base: null, manual: true, text: c };
  }
  const ref = (r) => `${r.src}${r.page ? ' p.' + r.page : ''}`;

  /* favoritos e recentes (preferência local por navegador) */
  const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || '[]'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return []; } };
  const favorites = () => ls('ti_cat_fav');
  function toggleFav(id) { const f = favorites(); const i = f.indexOf(id); i >= 0 ? f.splice(i, 1) : f.unshift(id); ls('ti_cat_fav', f.slice(0, 200)); }
  const recent = () => ls('ti_cat_recent');
  function touch(id) { const r = recent().filter(x => x !== id); r.unshift(id); ls('ti_cat_recent', r.slice(0, 30)); }

  /* Verificações: pré-requisitos de mágicas (por nome) e incompatibilidades citadas no MB p.120 */
  const INCOMPAT = [['Audição Aguçada', 'Duro de Ouvido'], ['Curiosidade', 'Indiferente']];
  function check(ch, r) {
    const warn = []; const names = new Set([...(ch.traits || []), ...(ch.skills || []), ...(ch.spells || [])].map(x => norm(x.name)));
    if (names.has(norm(r.name))) warn.push('Já existe na ficha.');
    for (const [a, b] of INCOMPAT) { if (norm(r.name).startsWith(norm(a)) && [...names].some(n => n.startsWith(norm(b)))) warn.push(`Incompatível com ${b} (MB p.120).`); if (norm(r.name).startsWith(norm(b)) && [...names].some(n => n.startsWith(norm(a)))) warn.push(`Incompatível com ${a} (MB p.120).`); }
    if (r.kind === 'magica' && r.prereq) {
      const all = load().filter(x => x.kind === 'magica');
      const missing = all.filter(s => r.prereq.includes(s.name) && !names.has(norm(s.name))).map(s => s.name);
      if (missing.length) warn.push('Pré-requisitos de mágica ausentes: ' + missing.join(', ') + '.');
      if (/Aptidão Mágica/.test(r.prereq) && !(ch.traits || []).concat((ch.racial && ch.racial.traits) || []).some(t => /Aptidão Mágica/i.test(t.name))) warn.push('Exige Aptidão Mágica.');
      if (!/Aptidão Mágica/.test(r.prereq) && !(ch.traits || []).concat((ch.racial && ch.racial.traits) || []).some(t => /Aptidão Mágica/i.test(t.name))) warn.push('Sem Aptidão Mágica: confira o sistema de magia da campanha.');
    }
    if (r.kind === 'arma') { const st = parseInt((r.modes[0].st || '').replace(/\D/g, ''), 10); const d = TI.character.derived(ch); if (st && d.ST < st) warn.push(`ST ${d.ST} abaixo da ST mínima ${st} (penalidades: MB p.270).`); }
    return warn;
  }

  const LOC = { tronco: ['tronco'], virilha: ['virilha'], 'braços': ['bracoD', 'bracoE'], pernas: ['pernaD', 'pernaE'], 'mãos': ['mao'], 'pés': ['pe'], 'crânio': ['cranio'], 'cabeça': ['cranio', 'rosto'], rosto: ['rosto'], 'pescoço': ['pescoco'], corpo: ['tronco', 'virilha'], membros: ['bracoD', 'bracoE', 'pernaD', 'pernaE'], olhos: ['olhos'] };
  /** Converte registro de catálogo em elemento de ficha. opts: {level, points}. */
  function toSheet(r, opts = {}) {
    const id = TI.db.uid('cat'); const notes = `${ref(r)}${r.status && r.status !== 'extraída-tabela' ? ' · ' + r.status : ''}`;
    if (r.kind === 'vantagem' || r.kind === 'desvantagem' || r.kind === 'peculiaridade') {
      const pc = parseCost(r.cost); const lvl = Number(opts.level) || (pc.perLevel ? 1 : null);
      let points = pc.manual ? Number(opts.points) || 0 : (pc.base || 0) + (pc.perLevel || 0) * (lvl || 0);
      if (pc.manual && opts.points == null) points = 0;
      return { section: 'traits', item: { id, name: r.name, kind: r.kind === 'peculiaridade' ? 'peculiaridade' : r.kind, level: lvl, points, selfControl: pc.selfControl ? 12 : null, active: 'passivo', notes: notes + (pc.manual ? ' · custo ' + r.cost + ' (definir)' : ''), catalogId: r.id }, manual: !!pc.manual };
    }
    if (r.kind === 'pericia') return { section: 'skills', item: { id, name: r.name, attr: r.attr === 'Will' ? 'Will' : r.attr, diff: r.diff === 'Varia' ? 'M' : r.diff, points: Number(opts.points) || 1, notes: notes + ` · predef. ${r.default}${r.needsSpec ? ' · exige especialização' : ''}`, catalogId: r.id }, manual: r.diff === 'Varia' };
    if (r.kind === 'tecnica') return { section: 'techniques', item: { id, name: r.name, skillRef: '', levelRel: 0, points: Number(opts.points) || 1, notes: notes + ` · ${r.diff} · predef. ${r.default}`, catalogId: r.id } };
    if (r.kind === 'magica') return { section: 'spells', item: { id, name: r.name, college: r.school, attr: 'IQ', diff: r.diff, points: Number(opts.points) || 1, cost: r.cost, time: r.castTime, duration: r.duration, maintain: r.maintain, notes: `${notes} · ${r.spellClass}${r.prereq ? ' · pré-req.: ' + r.prereq : ''}`, catalogId: r.id } };
    if (r.kind === 'arma') {
      const mi = Number(opts.mode) || 0; const md = r.modes[mi] || r.modes[0]; const [dmg, type] = md.damage.split(' ');
      const parry = (md.parry || '').replace(/D$/, ''); return { section: 'weapons', item: { id, name: r.name + (r.modes.length > 1 ? ` (${md.damage})` : ''), skill: skillName(r.skill), damage: dmg, type: type || 'cont', reach: md.reach, parry: parry === 'Não' ? 'Não' : parry, minST: parseInt(md.st, 10) || null, weight: parseFloat(String(r.weight).replace(',', '.')) || 0, basePrice: parseFloat(String(r.cost).replace(/[$.]/g, '').replace(',', '.')) || null, quality: 'comum', notes: `${notes}${md.parry.endsWith('D') ? ' · desbalanceada' : ''} ${r.notes || ''}`.trim(), catalogId: r.id } };
    }
    if (r.kind === 'armadura') {
      const locs = []; for (const p of r.locations.split(/,\s*/)) (LOC[p.trim()] || []).forEach(l => { if (!locs.includes(l)) locs.push(l); });
      return { section: 'armor', item: { id, name: r.name, dr: parseInt(r.dr, 10) || 0, locations: locs.length ? locs : ['tronco'], weight: parseFloat(String(r.weight).replace(',', '.')) || 0, basePrice: parseFloat(String(r.cost).replace(/[$.]/g, '').replace(',', '.')) || null, equipped: true, quality: 'comum', notes: `${notes} · RD ${r.dr}${/\*/.test(r.dr) ? ' (flexível)' : ''}`, catalogId: r.id } };
    }
    return null;
  }
  function skillName(s) { const sk = load().find(x => x.kind === 'pericia' && norm(x.name) === norm(s)); return sk ? sk.name : s; }

  root.TI.catalog = { KINDS, load, all, search, parseCost, ref, favorites, toggleFav, recent, touch, check, toSheet, norm, custom };
})(typeof self !== 'undefined' ? self : globalThis);
