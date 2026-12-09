/* Taverna Infinita — Backup completo, exportação pública filtrada, importação validada, sementes (demo / Fenda). */
(function (root) {
  'use strict';
  const TI = root.TI, db = TI.db;
  const FORMAT = 'taverna-infinita-backup', PUBLIC_FORMAT = 'taverna-infinita-publico', VERSION = 1;
  const SECRET_FIELDS = ['notesPrivate', 'gmNotes', 'secrets', 'secret', 'privateNotes', 'tactics', 'hiddenStats'];

  function blobToDataURL(b) { return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); }); }
  async function dataURLToBlob(u) { const r = await fetch(u); return r.blob(); }
  async function checksum(str) {
    try { if (root.crypto && crypto.subtle) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)); return 'sha256:' + [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''); } } catch (e) { /* contexto não seguro */ }
    let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return 'fnv1a:' + h.toString(16);
  }

  /** Coleta IDs de blobs referenciados em registros. */
  function blobRefs(records) { const s = new Set(); const walk = (o) => { if (!o || typeof o !== 'object') return; for (const k in o) { const v = o[k]; if (typeof v === 'string' && v.startsWith('blob-')) s.add(v); else walk(v); } }; records.forEach(walk); return s; }

  /** Backup completo (contém segredos). campaignId opcional para uma única campanha. */
  async function fullBackup(campaignId) {
    let records = db.all();
    if (campaignId) records = records.filter(r => r.id === campaignId || r.campaignId === campaignId);
    const refs = blobRefs(records); const blobs = [];
    for (const b of await db.allBlobs()) if (refs.has(b.id)) blobs.push({ id: b.id, name: b.name, mime: b.mime, size: b.size, data: await blobToDataURL(b.blob) });
    const payload = { records, blobs };
    const body = JSON.stringify(payload);
    return { format: FORMAT, version: VERSION, schemaVersion: db.SCHEMA, exportedAt: db.now(), scope: campaignId ? 'campanha' : 'tudo', containsSecrets: true,
      manifest: { records: records.length, blobs: blobs.length, types: countTypes(records) }, checksum: await checksum(body), payload };
  }
  const countTypes = (rs) => rs.reduce((a, r) => (a[r.type] = (a[r.type] || 0) + 1, a), {});

  const visibleTo = (r, playerId) => r.visibility === 'publico' || r.visibility === 'grupo' || (r.visibility === 'jogador' && playerId && (r.visibleTo || []).includes(playerId));
  function stripSecrets(o) { const c = db.clone(o); for (const f of SECRET_FIELDS) delete c[f]; return c; }

  /**
   * Snapshot público: elimina fisicamente o que não é visível. playerId restringe a um jogador.
   * Mapas: só entram com imagem pública derivada (névoa já aplicada) e marcadores/tokens visíveis.
   */
  function publicSnapshot(campaignId, opts = {}) {
    const camp = db.get(campaignId); if (!camp) return null;
    const pid = opts.playerId || null; const out = [];
    const c = stripSecrets(camp); delete c.activeEncounterId; c.rulesPending = undefined; out.push({ id: c.id, type: 'campaign', name: c.name, setting: c.setting, profile: c.profile, sceneName: c.sceneName || '', worldDate: c.worldDate || '', publicNote: c.publicNote || '' });
    for (const r of db.all(undefined, campaignId)) {
      if (r.type === 'audit' || r.type === 'decision' || r.type === 'source' && !visibleTo(r, pid)) continue;
      if (r.type === 'roll') { if (r.visibility !== 'mestre') out.push({ id: r.id, type: 'roll', label: r.label, roll: r.roll, at: r.at }); continue; }
      if (r.type === 'actor') {
        if (r.category === 'aventureiro') { if (!pid || r.playerId === pid || r.visibility !== 'mestre') out.push(publicActor(r, true)); continue; }
        if (visibleTo(r, pid)) out.push(publicActor(r, false)); continue;
      }
      if (r.type === 'canon') {
        if (r.approval !== 'aprovado' || !visibleTo(r, pid) || r.truth === 'segredo') continue;
        out.push({ id: r.id, type: 'canon', title: r.title, text: r.text, category: r.category, truth: r.truth === 'rumor' ? 'rumor' : r.truth === 'hipotese' ? 'hipótese' : 'conhecido', worldDate: r.worldDate || null, sessionId: null });
        continue;
      }
      if (r.type === 'map') { const m = publicMap(r, pid); if (m) out.push(m); continue; }
      if (r.type === 'encounter') { if (r.status === 'ativo' && opts.live) out.push(publicEncounter(r)); continue; }
      if (r.type === 'quest' || r.type === 'faction' || r.type === 'session' || r.type === 'note' || r.type === 'location') {
        if (!visibleTo(r, pid)) continue;
        const s = stripSecrets(r);
        if (r.type === 'session') { out.push({ id: r.id, type: 'session', title: r.title, number: r.number, status: r.status, realDate: r.realDate, worldDate: r.worldDate, visibility: 'grupo', scenes: [], notes: [] }); continue; }
        if (Array.isArray(s.objectives)) s.objectives = s.objectives.filter(o => o.visibility !== 'mestre');
        if (s.members) s.members = s.members.filter(m => { const a = db.raw(m.actorId); return a && visibleTo(a, pid); });
        if (s.scenes) delete s.scenes; if (s.gmSummary) delete s.gmSummary; delete s.relations;
        out.push(s); continue;
      }
    }
    // Relações: só se a própria relação e ambos os extremos forem visíveis
    const ids = new Set(out.map(r => r.id));
    for (const rel of db.all('relation', campaignId)) if (visibleTo(rel, pid) && ids.has(rel.from) && ids.has(rel.to)) out.push({ id: rel.id, type: 'relation', from: rel.from, to: rel.to, kind: rel.kind, label: rel.label });
    return { format: PUBLIC_FORMAT, version: VERSION, exportedAt: db.now(), campaignId, playerId: pid, records: out };
  }
  function publicActor(a, isPC) {
    const base = { id: a.id, type: 'actor', category: a.category, name: a.name, portrait: a.publicPortrait === false ? null : a.portrait, status: a.status, description: a.publicDescription || (isPC ? a.description : ''), profession: a.profession, race: a.race };
    if (isPC) { const c = stripSecrets(a); return { ...c, journal: (c.journal || []).filter(j => j.visibility !== 'privado'), notesPrivate: undefined }; }
    if (a.showStats) { base.hpCur = a.hpCur; }
    return base;
  }
  function publicEncounter(e) {
    return { id: e.id, type: 'encounter', name: e.name, round: e.round, turnIndex: e.turnIndex, status: e.status,
      participants: e.participants.filter(p => !p.hidden).map(p => ({ id: p.id, name: p.alias || p.name, side: p.side, isPC: p.isPC, hpLabel: p.isPC || p.showHP ? `${p.hpCur}/${p.hpMax}` : woundLabel(p), conditions: (p.conditions || []).filter(c => !c.secret).map(c => c.name), maneuver: p.maneuver, current: e.order && e.order[e.turnIndex] === p.id })) };
  }
  function woundLabel(p) { const r = p.hpCur / p.hpMax; return r >= 1 ? 'ileso' : r > 0.66 ? 'ferido' : r > 0.33 ? 'muito ferido' : r > 0 ? 'cambaleando' : 'caído'; }
  function publicMap(m, pid) {
    if (!visibleTo(m, pid) || !m.publicImage) return null; // sem derivado seguro, o mapa não é exportado
    return { id: m.id, type: 'map', name: m.name, kind: m.kind, publicImage: m.publicImage, grid: m.grid,
      markers: (m.markers || []).filter(k => visibleTo(k, pid) && k.discovered !== false).map(k => ({ id: k.id, x: k.x, y: k.y, name: k.name, category: k.category, status: k.status === 'rumor' ? 'rumor' : 'confirmado', description: k.publicDescription || '' })),
      tokens: (m.tokens || []).filter(t => !t.hidden).map(t => ({ id: t.id, x: t.x, y: t.y, label: t.label, color: t.color })) };
  }

  /** Valida estrutura de arquivo importado. */
  function validateBackup(obj) {
    const errs = [];
    if (!obj || typeof obj !== 'object') return ['Arquivo não é JSON de objeto.'];
    if (obj.format !== FORMAT && obj.format !== PUBLIC_FORMAT) errs.push('Formato desconhecido.');
    if (obj.format === FORMAT) {
      if (typeof obj.version !== 'number' || obj.version > VERSION) errs.push(`Versão ${obj.version} não suportada (máx. ${VERSION}).`);
      if (!obj.payload || !Array.isArray(obj.payload.records)) errs.push('payload.records ausente.');
      else for (const r of obj.payload.records) { if (!r || typeof r.id !== 'string' || typeof r.type !== 'string') { errs.push('Registro inválido (sem id/type).'); break; } }
    }
    if (obj.format === PUBLIC_FORMAT && !Array.isArray(obj.records)) errs.push('records ausente.');
    return errs;
  }
  async function verifyChecksum(obj) { if (obj.format !== FORMAT || !obj.checksum) return null; const c = await checksum(JSON.stringify(obj.payload)); if (obj.checksum.split(':')[0] !== c.split(':')[0]) return null; return c === obj.checksum; }

  /** Restaura. mode: 'replace' (substitui IDs existentes da mesma campanha) | 'merge' (mantém registros locais mais novos). */
  async function restore(obj, mode) {
    const recs = obj.payload.records; const now = new Map(db.all().map(r => [r.id, r]));
    let toWrite = recs;
    if (mode === 'merge') toWrite = recs.filter(r => { const l = now.get(r.id); return !l || (l.updatedAt || '') <= (r.updatedAt || ''); });
    for (const b of obj.payload.blobs || []) { const blob = await dataURLToBlob(b.data); await db.putBlobRaw({ id: b.id, blob, name: b.name, mime: b.mime, size: blob.size, createdAt: db.now() }); }
    let dels = [];
    if (mode === 'replace') { const camps = new Set(recs.filter(r => r.type === 'campaign').map(r => r.id)); dels = db.all().filter(r => camps.has(r.campaignId) && !recs.find(x => x.id === r.id)).map(r => r.id); }
    await db.bulkReplace(toWrite, dels);
    return { written: toWrite.length, deleted: dels.length };
  }
  /** Importa pacote público como campanha somente-leitura de jogador. */
  async function importPublic(obj) {
    const recs = obj.records.map(r => ({ ...r, campaignId: r.type === 'campaign' ? undefined : obj.campaignId, imported: 'publico', schemaVersion: db.SCHEMA, updatedAt: db.now() }));
    const camp = recs.find(r => r.type === 'campaign'); if (camp) { camp.readOnlyPublic = true; camp.name = camp.name + ' (pacote público)'; }
    await db.bulkReplace(recs, []);
    return { written: recs.length };
  }

  /* ---------- Sementes ---------- */
  async function createCampaign(data) {
    const isF = data.profile === 'fenda'; const F = TI.fenda;
    return db.tx('Criar campanha ' + data.name, (t) => {
      const c = t.create('campaign', { name: data.name, setting: data.setting || (isF ? 'Yrth — Fenris e a Fenda' : ''), profile: isF ? 'fenda' : 'gurps', tl: data.tl ?? 3,
        pointsStart: isF ? F.PROFILE.pointsStart : (data.pointsStart ?? 150), disadvLimit: isF ? F.PROFILE.disadvLimit : (data.disadvLimit ?? -75), quirkLimit: isF ? F.PROFILE.quirkLimit : -5,
        startingMoney: isF ? F.PROFILE.startingMoney : (data.startingMoney ?? 1000), currency: '$', maxSkill: isF ? F.PROFILE.maxSkill : null, books: data.books || ['MB'],
        optionalRules: { hitLocation: true, shockAndMajor: true, flexibleArmor: false }, worldDate: '', clock: { day: 1, seconds: 0, label: '' }, archived: false, demo: !!data.demo, visibility: 'mestre' });
      c.campaignId = c.id; t.put(c);
      if (isF) {
        for (const g of F.GUILDS) t.create('faction', { campaignId: c.id, name: g.name, description: g.description, source: `FENDA p.${g.page}`, kind: 'guilda', visibility: 'grupo', members: [], reputation: [], history: [], canonStatus: 'cânone-base (pendente de revisão do mestre)' });
        for (const e of F.CANON_BASE) t.create('canon', { campaignId: c.id, title: e.title, text: e.text, category: e.category, truth: 'fato', approval: 'pendente', visibility: 'grupo', layer: 'canone_fenda', sourceRefs: [{ doc: 'GURPS FENDA (PDF do mestre)', page: e.page }], revisions: [], worldDate: null, entityRefs: [] });
        for (const p of F.PENDING) t.create('decision', { campaignId: c.id, ruleId: p.id, question: p.question, source: p.source, status: 'pendente', decision: '', scope: 'campanha', visibility: 'mestre' });
        t.create('map', { campaignId: c.id, name: 'Yrth (estrutura — anexe o mapa real)', kind: 'mundo', parentId: null, imageId: null, visibility: 'grupo', markers: [], tokens: [], regions: [], grid: { type: 'none', size: 50 }, notes: 'Hierarquia inicial do perfil Fenda: Yrth → ilha próxima às Ring Islands → Fenris → entrada da Fenda. Sem geografia precisa na fonte.' });
      }
      return c;
    }, { campaignId: null });
  }

  /** Demo 100% fictícia "A Última Lanterna" — separada, marcada demo, sem Fenda. */
  async function seedDemo() {
    const existing = db.all('campaign').find(c => c.demo); if (existing) return existing;
    const c = await createCampaign({ name: 'A Última Lanterna (DEMO)', setting: 'Estrada do Vau Cinzento — cenário fictício de demonstração', profile: 'gurps', pointsStart: 100, demo: true });
    const ch = TI.character;
    await db.tx('Semear demo', (t) => {
      const pc = ch.blankCharacter(); Object.assign(pc, { name: 'Ilsa Vaurenne (DEMO)', player: 'Jogador de exemplo', profession: 'Batedora', pointsTotal: 100, attrs: { ST: 10, DX: 12, IQ: 11, HT: 11 },
        skills: [{ id: db.uid('sk'), name: 'Espada Curta', attr: 'DX', diff: 'M', points: 4, favorite: true }, { id: db.uid('sk'), name: 'Furtividade', attr: 'DX', diff: 'M', points: 2 }, { id: db.uid('sk'), name: 'Observação', attr: 'Per', diff: 'M', points: 2 }, { id: db.uid('sk'), name: 'Escudo', attr: 'DX', diff: 'F', points: 1 }],
        traits: [{ id: db.uid('tr'), name: 'Reflexos em Combate', kind: 'vantagem', points: 15, active: 'passivo', notes: 'MB p.43' }, { id: db.uid('tr'), name: 'Curiosidade (12)', kind: 'desvantagem', points: -5, selfControl: 12, notes: 'MB p.129' }, { id: db.uid('tr'), name: 'Assobia quando nervosa', kind: 'peculiaridade', points: -1 }],
        weapons: [{ id: db.uid('wp'), name: 'Espada curta', skill: 'Espada Curta', damage: 'GeB', type: 'corte', reach: '1', parry: '0', minST: 8, weight: 1, favorite: true }],
        armor: [{ id: db.uid('ar'), name: 'Armadura de couro', dr: 2, locations: ['tronco', 'virilha', 'bracoD', 'bracoE', 'pernaD', 'pernaE'], weight: 5, equipped: true }],
        items: [{ id: db.uid('it'), name: 'Lanterna', qty: 1, weight: 1, location: 'carregado' }, { id: db.uid('it'), name: 'Ração de viagem', qty: 3, weight: 0.5, location: 'carregado', consumable: true }], money: 120 });
      t.create('actor', { ...pc, campaignId: c.id, category: 'aventureiro', status: 'ativo', visibility: 'grupo', demo: true });
      const npc = ch.blankCharacter(); Object.assign(npc, { name: 'Bram, o barqueiro (DEMO)', profession: 'Barqueiro', description: 'Personagem fictício de demonstração.' });
      t.create('actor', { ...npc, campaignId: c.id, category: 'habitante', disposition: 'aliado', motivation: 'Manter o vau aberto', voice: 'Fala devagar, cheio de ditados', secrets: 'SEGREDO_TESTE_NAO_EXPORTAR — deve dinheiro a contrabandistas (exemplo)', status: 'ativo', visibility: 'grupo', demo: true });
      const bandit = ch.blankCharacter(); Object.assign(bandit, { name: 'Salteador da estrada (DEMO)', attrs: { ST: 11, DX: 11, IQ: 9, HT: 11 }, skills: [{ id: db.uid('sk'), name: 'Machado/Maça', attr: 'DX', diff: 'M', points: 4 }], weapons: [{ id: db.uid('wp'), name: 'Machadinha', skill: 'Machado/Maça', damage: 'GeB', type: 'corte', reach: '1', parry: '0' }], armor: [{ id: db.uid('ar'), name: 'Couro leve', dr: 1, locations: ['tronco'], equipped: true, weight: 4 }] });
      t.create('actor', { ...bandit, campaignId: c.id, category: 'adversario', isTemplate: true, role: 'Emboscador', group: 'Bando do Vau', tactics: 'Ataca em grupo; foge com metade dos PV.', verification: 'customizada', visibility: 'mestre', demo: true });
      t.create('quest', { campaignId: c.id, title: 'Reacender a última lanterna (DEMO)', patron: 'Bram, o barqueiro', status: 'aberta', reward: '$80 e passagem gratuita', objectives: [{ id: db.uid('ob'), text: 'Chegar à torre do vau', done: false, visibility: 'grupo' }, { id: db.uid('ob'), text: 'Descobrir quem apagou a lanterna', done: false, visibility: 'mestre' }], visibility: 'grupo', demo: true });
      t.create('canon', { campaignId: c.id, title: 'A lanterna do vau apagou-se há três noites (DEMO)', text: 'Exemplo não canônico de demonstração.', category: 'evento', truth: 'fato', approval: 'aprovado', visibility: 'grupo', layer: 'mesa', sourceRefs: [{ doc: 'demo', page: '' }], revisions: [], demo: true });
      t.create('canon', { campaignId: c.id, title: 'Dizem que um espectro guarda a torre (DEMO)', text: 'Rumor de demonstração.', category: 'rumor', truth: 'rumor', approval: 'pendente', visibility: 'grupo', layer: 'mesa', sourceRefs: [], revisions: [], demo: true });
      t.create('session', { campaignId: c.id, title: 'Sessão 1 — A estrada molhada (DEMO)', number: 1, status: 'planejada', realDate: '', worldDate: 'Dia 1, ao entardecer', objectives: 'Apresentar o vau e Bram.', scenes: [{ id: db.uid('sc'), title: 'Chegada ao vau', status: 'planejada', readAloud: 'A chuva fina apaga as pegadas na estrada…', gmNotes: 'Bram pede ajuda.' }], notes: [], visibility: 'grupo', demo: true });
    }, { campaignId: c.id, undoable: false });
    return c;
  }

  root.TI.io = { FORMAT, PUBLIC_FORMAT, VERSION, fullBackup, publicSnapshot, validateBackup, verifyChecksum, restore, importPublic, createCampaign, seedDemo, woundLabel, checksum };
})(typeof self !== 'undefined' ? self : globalThis);
