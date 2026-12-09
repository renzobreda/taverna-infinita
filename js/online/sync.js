/* Taverna Infinita online — contas, convite e sincronização com o Supabase (REST puro, sem biblioteca externa).
 * Mestre: envia registros completos (tabela só dele) e uma visão filtrada por jogador.
 * Jogador: recebe a visão e devolve apenas a própria ficha e rolagens, que o app do mestre valida. */
(function (root) {
  'use strict';
  const TI = root.TI, db = TI.db, cfg = root.TI_ONLINE || {};
  const INTERVAL = 4000;
  const SKIP = ['audit', 'snapshot']; // históricos locais: grandes e sem uso na nuvem
  const PROTECTED = ['id', 'type', 'campaignId', 'category', 'visibility', 'visibleTo', 'playerId', 'publicDescription', 'showStats', 'notesPrivate', 'gmNotes', 'secrets', 'secret', 'privateNotes', 'tactics', 'hiddenStats', 'createdAt', 'updatedAt', 'schemaVersion', 'imported', 'mine'];
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let session = load('ti_session', null);
  let links = load('ti_links', {}); // campanha local -> {remote, role}
  let status = '', busy = false;

  const enabled = () => !!(cfg.url && cfg.key);
  async function call(path, { method = 'GET', body, headers = {}, auth = true } = {}) {
    if (auth) await refresh();
    const r = await fetch(cfg.url + path, { method, headers: { apikey: cfg.key, 'Content-Type': 'application/json', ...(auth && session ? { Authorization: 'Bearer ' + session.access_token } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); const json = text ? JSON.parse(text) : null;
    if (!r.ok) throw new Error((json && (json.msg || json.message || json.error_description)) || 'Erro ' + r.status);
    return json;
  }
  const upsert = (table, rows, keys) => call(`/rest/v1/${table}?on_conflict=${keys}`, { method: 'POST', body: rows, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });

  /* ---------- Conta ---------- */
  function keep(s) { session = s && s.access_token ? { access_token: s.access_token, refresh_token: s.refresh_token, expires: Date.now() + (s.expires_in || 3600) * 1000, user: { id: s.user.id, email: s.user.email, nick: (s.user.user_metadata || {}).nick || '' } } : null; save('ti_session', session); }
  async function refresh() {
    if (!session || session.expires - Date.now() > 60000) return;
    try { keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token }, auth: false })); }
    catch (e) { if (/token/i.test(e.message)) keep(null); throw e; }
  }
  async function signIn(email, password) { keep(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, auth: false })); }
  async function signUp(email, password, nick) {
    const s = await call('/auth/v1/signup', { method: 'POST', body: { email, password, data: { nick } }, auth: false });
    if (!s.access_token) throw new Error('Conta criada. Confirme pelo e-mail recebido e depois entre.');
    keep(s);
  }
  function signOut() { keep(null); }
  async function setNick(nick) { await call('/auth/v1/user', { method: 'PUT', body: { data: { nick } } }); session.user.nick = nick; save('ti_session', session); }

  /* ---------- Campanhas ---------- */
  const link = (localId) => { const l = links[localId]; return l && session && l.user === session.user.id ? l : null; };
  function setLink(localId, remote, role) { links[localId] = { remote, role, user: session.user.id, sent: {}, views: {} }; save('ti_links', links); }
  async function publish(localId, key) {
    if (String(key || '').trim().length < 6) throw new Error('A palavra-chave precisa de pelo menos 6 caracteres.');
    const c = db.get(localId);
    const [row] = await call('/rest/v1/campaigns?on_conflict=owner,local_id', { method: 'POST', body: { local_id: localId, name: c.name }, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } });
    await setKey(row.id, key);
    setLink(localId, row.id, 'mestre'); await tick(localId);
    return row;
  }
  const mine = () => call('/rest/v1/campaigns?select=*'); // a permissão do banco já limita a criador e co-mestres
  const setKey = (remote, key) => call('/rest/v1/rpc/definir_chave_mestre', { method: 'POST', body: { campanha: remote, chave: key } });
  const coMasters = (remote) => call('/rest/v1/co_masters?select=*&campaign_id=eq.' + remote);
  async function joinAsMaster(code, key) {
    const remote = await call('/rest/v1/rpc/entrar_como_mestre', { method: 'POST', body: { codigo: code, chave: key, nome: session.user.nick } });
    const row = (await mine()).find(x => x.id === remote);
    const local = db.get(row.local_id);
    if (local && local.imported === 'online') throw new Error('Este navegador já abriu esta mesa como jogador. Use outro navegador ou perfil para mestrar.');
    await openAsMaster(row);
    return row;
  }
  const tables = () => call('/rest/v1/rpc/minhas_mesas', { method: 'POST', body: {} });
  const members = (remote) => call('/rest/v1/members?select=*&campaign_id=eq.' + remote);
  const assign = (remote, userId, actorId) => call(`/rest/v1/members?campaign_id=eq.${remote}&user_id=eq.${userId}`, { method: 'PATCH', body: { actor_id: actorId || null } });
  async function openAsMaster(row) { setLink(row.local_id, row.id, 'mestre'); await tick(row.local_id); }
  async function join(code, name) {
    const remote = await call('/rest/v1/rpc/entrar_campanha', { method: 'POST', body: { codigo: code, nome: name } });
    const m = (await tables()).find(x => x.campaign_id === remote);
    openAsPlayer(m);
  }
  function openAsPlayer(m) {
    const local = db.get(m.local_id);
    // Nunca sobrescreve uma campanha própria que esteja neste navegador.
    if (local && local.imported !== 'online') throw new Error('Este navegador já tem a campanha completa (do mestre). Use outro navegador ou perfil para entrar como jogador.');
    setLink(m.local_id, m.campaign_id, 'jogador'); links[m.local_id].actorId = m.actor_id; save('ti_links', links);
  }

  /* ---------- Visão do jogador ---------- */
  function viewFor(localId, member) {
    const snap = TI.io.publicSnapshot(localId, { playerId: member.user_id });
    const camp = db.get(localId);
    for (const r of snap.records) {
      if (r.type === 'campaign') for (const k of ['tl', 'pointsStart', 'disadvLimit', 'quirkLimit', 'startingMoney', 'currency', 'maxSkill', 'books', 'optionalRules', 'clock']) r[k] = camp[k];
      if (r.type === 'actor') { if (member.actor_id === r.id) r.mine = true; else delete r.mine; } // 'mine' vazava para a ficha do mestre e apontava a ficha errada para outros jogadores
    }
    delete snap.exportedAt;
    return snap;
  }

  /* ---------- Ciclo do mestre ---------- */
  async function tickMaster(localId, l) {
    // 1) traz o que for mais novo na nuvem (outro aparelho do mestre)
    const remote = await call(`/rest/v1/master_records?select=id,updated_at&campaign_id=eq.${l.remote}`);
    const stale = remote.filter(x => { const loc = db.raw(x.id); return loc ? (loc.updatedAt || '') < x.updated_at : !l.sent[x.id]; }).map(x => x.id);
    for (let i = 0; i < stale.length; i += 80) {
      const rows = await call(`/rest/v1/master_records?select=*&campaign_id=eq.${l.remote}&id=in.(${stale.slice(i, i + 80).map(encodeURIComponent).join(',')})`);
      const puts = rows.filter(x => x.data).map(x => x.data), dels = rows.filter(x => !x.data && db.raw(x.id)).map(x => x.id);
      for (const x of rows) l.sent[x.id] = x.updated_at;
      if (puts.length || dels.length) await db.bulkReplace(puts, dels);
    }
    // 2) aplica propostas dos jogadores, só no que cada um pode mexer
    const mem = await members(l.remote);
    // 2a) jogador que entrou e ainda não tem ficha: cria um aventureiro em branco e atribui
    l.auto = l.auto || {};
    l.renamed = l.renamed || {};
    for (const m of mem) { // fichas criadas antes com o nome da conta: troca uma única vez pelo nome genérico
      const id = l.auto[m.user_id], cur = id && db.get(id);
      if (cur && !l.renamed[id] && cur.name === m.name) await db.tx('Nome genérico para ' + m.name, t => t.put({ ...cur, name: 'Novo aventureiro' }), { campaignId: localId });
      if (id) l.renamed[id] = 1;
    }
    for (const m of mem) {
      if (m.actor_id) continue;
      let a = l.auto[m.user_id] && db.get(l.auto[m.user_id]);
      if (!a) {
        const base = TI.character.blankCharacter();
        a = await db.tx(`${m.name} entrou na mesa`, t => t.create('actor', { ...base, name: 'Novo aventureiro', player: m.name || '', campaignId: localId, category: 'aventureiro', status: 'ativo', visibility: 'grupo', playerId: m.user_id }), { campaignId: localId });
        l.auto[m.user_id] = a.id; save('ti_links', links);
      }
      await assign(l.remote, m.user_id, a.id); m.actor_id = a.id;
    }
    const props = await call(`/rest/v1/proposals?select=*&campaign_id=eq.${l.remote}`);
    l.applied = l.applied || {};
    for (const p of props) {
      const key = p.user_id + '/' + p.record_id; if ((l.applied[key] || '') >= p.updated_at) continue;
      const m = mem.find(x => x.user_id === p.user_id), cur = db.get(p.record_id), d = p.data;
      if (m && d.type === 'actor' && cur && cur.campaignId === localId && cur.category === 'aventureiro' && m.actor_id !== cur.id) { continue; } // ficha ainda não atribuída a este jogador: mantém a proposta pendente
      if (m && d.type === 'actor' && cur && cur.campaignId === localId && cur.category === 'aventureiro' && m.actor_id === cur.id) {
        const patch = { ...d }; for (const k of PROTECTED) delete patch[k];
        const hidden = (cur.journal || []).filter(j => j.visibility === 'privado');
        if (patch.journal) patch.journal = hidden.concat(patch.journal.filter(j => !hidden.some(h => h.id === j.id)));
        await db.tx(`${m.name} alterou a ficha`, t => t.put({ ...cur, ...patch }), { campaignId: localId });
      } else if (m && d.type === 'roll' && !cur && String(p.record_id).startsWith('roll-')) {
        await db.bulkReplace([{ id: p.record_id, type: 'roll', campaignId: localId, label: `${m.name}: ${d.label || 'rolagem'}`, roll: d.roll, at: d.at, visibility: 'grupo', updatedAt: p.updated_at }], []);
      }
      l.applied[key] = p.updated_at;
    }
    // 3) envia mudanças e apagamentos
    const local = db.all(undefined, localId).filter(r => !SKIP.includes(r.type));
    const rows = local.filter(r => l.sent[r.id] !== r.updatedAt).map(r => ({ campaign_id: l.remote, id: r.id, data: r, updated_at: r.updatedAt || db.now() }));
    const alive = new Set(local.map(r => r.id));
    for (const id in l.sent) if (!alive.has(id) && l.sent[id] !== 'apagado') rows.push({ campaign_id: l.remote, id, data: null, updated_at: db.now() });
    for (let i = 0; i < rows.length; i += 100) await upsert('master_records', rows.slice(i, i + 100), 'campaign_id,id');
    for (const r of rows) l.sent[r.id] = r.data ? r.updated_at : 'apagado';
    // 4) atualiza a visão de cada jogador quando ela muda
    for (const m of mem) {
      const snapshot = viewFor(localId, m); snapshot.ack = l.applied[m.user_id + '/' + m.actor_id] || ''; const sig = await TI.io.checksum(JSON.stringify(snapshot));
      if (l.views[m.user_id] === sig) continue;
      await upsert('player_views', [{ campaign_id: l.remote, user_id: m.user_id, snapshot, updated_at: db.now() }], 'campaign_id,user_id');
      l.views[m.user_id] = sig;
    }
  }

  /* ---------- Ciclo do jogador ---------- */
  /* ---------- Mescla: fichas locais do jogador entram na ficha atribuída a ele ---------- */
  const LISTS = [['traits', 'tr'], ['skills', 'sk'], ['techniques', 'tq'], ['spells', 'sp'], ['weapons', 'wp'], ['armor', 'ar'], ['items', 'it'], ['goals', 'gl'], ['relations', 'rl'], ['journal', 'jr']];
  const keyOf = (x) => String((x && (x.name || x.text || x.who)) || '').trim().toLowerCase();
  async function blobToPortrait(id) {
    try {
      const r = await db.getBlob(id); if (!r || !r.blob) return null;
      const url = URL.createObjectURL(r.blob); const img = new Image();
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url });
      const o = document.createElement('canvas'); o.width = o.height = 320; const s = Math.max(320 / img.naturalWidth, 320 / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;
      const c = o.getContext('2d'); c.fillStyle = '#222'; c.fillRect(0, 0, 320, 320); c.drawImage(img, (320 - w) / 2, (320 - h) / 2, w, h); URL.revokeObjectURL(url);
      return o.toDataURL('image/jpeg', 0.85);
    } catch (e) { return null; }
  }
  function mergeActor(t, old, base) {
    if ((!t.name || t.name === 'Novo aventureiro') && old.name) t.name = old.name;
    for (const k of ['player', 'race', 'profession', 'origin', 'age', 'description', 'personality', 'background', 'notesPublic']) if (!t[k] && old[k]) t[k] = old[k];
    if (old.attrs && ['ST', 'DX', 'IQ', 'HT'].every(k => (t.attrs || {})[k] === 10)) t.attrs = { ...base.attrs, ...old.attrs };
    if (old.buy && Object.values(t.buy || {}).every(v => !v)) t.buy = { ...base.buy, ...old.buy };
    if (old.pointsTotal && t.pointsTotal === base.pointsTotal) t.pointsTotal = old.pointsTotal;
    if (!t.money && old.money) t.money = old.money;
    t.tags = Array.from(new Set([...(t.tags || []), ...(old.tags || [])]));
    for (const [k, pre] of LISTS) {
      const have = new Set((t[k] || []).map(keyOf)); t[k] = t[k] || [];
      for (const it of (old[k] || [])) { const key = keyOf(it); if (key && have.has(key)) continue; have.add(key); t[k].push({ ...db.clone(it), id: db.uid(pre) }); }
    }
    t.history = (t.history || []).concat({ at: db.now(), text: `Ficha local “${old.name || 'sem nome'}” mesclada nesta ficha` });
  }
  async function mergeLocalExtras(localId, l) {
    const target = l.actorId && db.get(l.actorId); if (!target || !l.actorSig) return false;
    // As fichas locais ficam no navegador de quem as criou, então são desta pessoa. Nunca entram fichas que vieram da mesa (imported === 'online'), de outras categorias ou já mescladas.
    const score = (a) => LISTS.reduce((n, [k]) => n + ((a[k] || []).length), 0) + (a.name && a.name !== 'Novo aventureiro' ? 1 : 0);
    const extras = db.all('actor', localId).filter(a => (!a.category || a.category === 'aventureiro') && a.imported !== 'online' && !a.mergedInto && a.id !== target.id && !a.archived)
      .sort((x, y) => score(y) - score(x) || String(y.updatedAt || '').localeCompare(String(x.updatedAt || ''))); // a mais completa (e mais recente) manda no nome e nos campos vazios
    if (!extras.length) return false;
    return applyMerge(localId, db.clone(target), extras);
  }
  async function applyMerge(localId, t, extras) {
    const base = TI.character.blankCharacter();
    for (const old of extras) { mergeActor(t, old, base); if (!t.portrait && old.portrait) t.portrait = /^data:image\//.test(old.portrait) ? old.portrait : await blobToPortrait(old.portrait); }
    const stamp = db.now();
    await db.tx('Mesclar fichas locais na ficha da mesa', tx => { tx.put(t); for (const old of extras) tx.put({ ...old, archived: true, mergedInto: t.id, mergedAt: stamp }); }, { campaignId: localId });
    if (TI.ui && TI.ui.toast) TI.ui.toast('Suas fichas salvas neste navegador foram mescladas na sua ficha da mesa.', 'ok');
    return true;
  }
  /** Manual: o jogador escolhe fichas soltas deste navegador (de qualquer campanha local) para trazer para a ficha dele na mesa. */
  async function mergeFrom(localId, ids) {
    const l = link(localId); if (!l || l.role !== 'jogador') throw new Error('Entre na mesa como jogador primeiro.');
    const target = l.actorId && db.get(l.actorId); if (!target) throw new Error('Sua ficha da mesa ainda não chegou. Aguarde alguns segundos e tente de novo.');
    const extras = ids.map(id => db.get(id)).filter(a => a && a.imported !== 'online' && !a.mergedInto && a.id !== target.id);
    if (!extras.length) throw new Error('Essa ficha não está mais disponível.');
    await applyMerge(localId, db.clone(target), extras);
    await tick(localId); return extras.length;
  }

  const content = (r) => { const c = { ...r }; for (const k of ['updatedAt', 'createdAt', 'schemaVersion', 'imported', 'campaignId', 'mine', 'visibility']) delete c[k]; return JSON.stringify(c); };
  async function tickPlayer(localId, l) {
    // 1) envia a própria ficha (se mudou desde o que foi recebido) e rolagens novas
    const out = [];
    await mergeLocalExtras(localId, l);
    const actor = l.actorId && db.get(l.actorId);
    if (actor && l.actorSig && content(actor) !== l.actorSig) out.push(actor);
    for (const r of db.all('roll', localId)) if (!r.imported && !l.sent[r.id] && r.visibility !== 'mestre') out.push(r);
    const sentAt = db.now();
    if (out.length) await upsert('proposals', out.map(r => ({ campaign_id: l.remote, user_id: session.user.id, record_id: r.id, data: r, updated_at: sentAt })), 'campaign_id,user_id,record_id');
    for (const r of out) { if (r.type === 'roll') l.sent[r.id] = 1; else l.actorSig = content(r); }
    if (out.some(r => r.type === 'actor')) { l.pending = sentAt; return; } // espera o mestre confirmar
    // 2) recebe a visão filtrada
    const [view] = await call(`/rest/v1/player_views?select=snapshot,updated_at&campaign_id=eq.${l.remote}&user_id=eq.${session.user.id}`);
    if (!view) { status = 'Aguardando o mestre abrir a mesa…'; return; }
    if (view.updated_at === l.seen) return;
    // Ficha enviada e ainda não confirmada pelo mestre: não sobrescreve.
    const waiting = !!(l.pending && (view.snapshot.ack || '') < l.pending);
    const stamp = db.now();
    const recs = view.snapshot.records.filter(r => r.type !== 'encounter' && !(waiting && r.mine)).map(r => ({ ...r, campaignId: localId, visibility: 'grupo', imported: 'online', schemaVersion: db.SCHEMA, updatedAt: stamp }));
    const mineNow = recs.find(r => r.mine); if (!waiting) l.actorId = mineNow ? mineNow.id : null;
    if (mineNow) { const old = db.get(mineNow.id); const priv = ((old && old.journal) || []).filter(j => j.visibility === 'privado'); if (priv.length) mineNow.journal = (mineNow.journal || []).concat(priv); }
    const ids = new Set(recs.map(r => r.id)); if (waiting && l.actorId) ids.add(l.actorId);
    await db.bulkReplace(recs, db.all(undefined, localId).filter(r => r.imported === 'online' && !ids.has(r.id)).map(r => r.id));
    if (waiting) { l.seen = view.updated_at; l.encounter = view.snapshot.records.find(r => r.type === 'encounter') || null; return; }
    l.actorSig = mineNow ? content(db.get(mineNow.id)) : null; l.seen = view.updated_at; l.pending = '';
    l.encounter = view.snapshot.records.find(r => r.type === 'encounter') || null;
  }

  async function tick(only) {
    if (busy || !enabled() || !session) return;
    busy = true;
    try {
      const ids = only ? [only] : Object.keys(links).filter(k => link(k) && db.get(k));
      for (const id of ids) {
        const l = link(id); if (!l) continue;
        try {
          if (l.role === 'mestre') await tickMaster(id, l); else { if (id === TI.ui.state.campaignId) TI.ui.state.mode = 'jogador'; await tickPlayer(id, l); }
          save('ti_links', links); status = status.startsWith('Aguardando') ? status : 'Sincronizado';
        } catch (e) { status = 'Sem sincronizar: ' + e.message; console.warn(e); }
      }
    } catch (e) { status = 'Sem sincronizar: ' + e.message; console.warn(e); }
    finally { busy = false; }
  }
  if (enabled()) { setInterval(() => tick(), INTERVAL); document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); }); window.addEventListener('online', () => tick()); }

  TI.online = { _merge: mergeLocalExtras, mergeFrom, enabled, signIn, signUp, signOut, setNick, setKey, coMasters, joinAsMaster, publish, mine, tables, members, assign, openAsMaster, openAsPlayer, join, link, tick,
    get user() { return session && session.user; }, get status() { return status; } };
})(typeof self !== 'undefined' ? self : globalThis);
