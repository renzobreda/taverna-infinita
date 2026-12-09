/* Taverna Infinita — Persistência local (IndexedDB) com cache em memória, transações auditadas e desfazer/refazer.
 * Stores: records (entidades), blobs (anexos binários). Toda escrita confirmada é gravada imediatamente. */
(function (root) {
  'use strict';
  const DB_NAME = 'taverna_infinita', DB_VER = 1, SCHEMA = 1;
  const cache = new Map();
  let idb = null, listeners = [], saveState = 'ok', lastError = null, memoryOnly = false;
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('taverna_infinita_sync') : null;

  const uid = (p) => (p || 'id') + '-' + (root.crypto && root.crypto.randomUUID ? root.crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2)));
  const now = () => new Date().toISOString();
  const clone = (o) => o == null ? o : JSON.parse(JSON.stringify(o));
  function emit(kind, detail) { for (const l of listeners) try { l(kind, detail); } catch (e) { console.error(e); } }
  function setSave(s, err) { saveState = s; lastError = err || null; emit('save', { state: s, error: err }); }

  function open() {
    return new Promise((resolve) => {
      if (!root.indexedDB) { memoryOnly = true; setSave('erro', 'IndexedDB indisponível: dados NÃO serão persistidos.'); return resolve(); }
      const rq = root.indexedDB.open(DB_NAME, DB_VER);
      rq.onupgradeneeded = () => {
        const d = rq.result;
        if (!d.objectStoreNames.contains('records')) { const s = d.createObjectStore('records', { keyPath: 'id' }); s.createIndex('type', 'type'); s.createIndex('campaignId', 'campaignId'); }
        if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs', { keyPath: 'id' });
      };
      rq.onerror = () => { memoryOnly = true; setSave('erro', 'Falha ao abrir IndexedDB: ' + (rq.error && rq.error.message)); resolve(); };
      rq.onsuccess = () => {
        idb = rq.result;
        const t = idb.transaction('records', 'readonly').objectStore('records').getAll();
        t.onsuccess = () => { for (const r of t.result) cache.set(r.id, r); resolve(); };
        t.onerror = () => { setSave('erro', 'Falha ao ler registros'); resolve(); };
      };
    });
  }

  function writeMany(puts, dels) {
    if (memoryOnly || !idb) return Promise.resolve();
    setSave('salvando');
    return new Promise((resolve, reject) => {
      let tx;
      try { tx = idb.transaction('records', 'readwrite'); } catch (e) { setSave('erro', e.message); return reject(e); }
      const st = tx.objectStore('records');
      for (const r of puts) st.put(r);
      for (const id of dels) st.delete(id);
      tx.oncomplete = () => { setSave('ok'); if (bc) bc.postMessage({ kind: 'changed', ids: puts.map(r => r.id).concat(dels) }); resolve(); };
      tx.onerror = tx.onabort = () => { const err = tx.error ? tx.error.name + ': ' + tx.error.message : 'erro desconhecido'; setSave('erro', 'Falha de gravação (' + err + '). Faça um backup.'); reject(tx.error); };
    });
  }

  const get = (id) => clone(cache.get(id));
  const raw = (id) => cache.get(id);
  function all(type, campaignId) {
    const out = [];
    for (const r of cache.values()) if ((!type || r.type === type) && (campaignId === undefined || r.campaignId === campaignId)) out.push(r);
    return out.map(clone);
  }

  function stamp(rec) {
    const prev = cache.get(rec.id);
    rec.schemaVersion = SCHEMA; rec.createdAt = (prev && prev.createdAt) || rec.createdAt || now(); rec.updatedAt = now();
    return rec;
  }

  /**
   * Transação auditada. fn(t) recebe {get, put, del, create}; ao final grava tudo atomicamente e registra AuditEvent
   * com estados anteriores para desfazer. opts: {label, campaignId, undoable=true, sessionId, visibility}
   */
  async function tx(label, fn, opts = {}) {
    const before = new Map(); const puts = new Map(); const dels = new Set();
    const t = {
      get: (id) => puts.has(id) ? clone(puts.get(id)) : dels.has(id) ? null : get(id),
      put: (rec) => { if (!rec.id) throw new Error('registro sem id'); if (!before.has(rec.id)) before.set(rec.id, clone(cache.get(rec.id)) || null); dels.delete(rec.id); puts.set(rec.id, stamp(clone(rec))); return rec; },
      create: (type, data) => { const rec = { ...data, id: uid(type), type }; delete rec.createdAt; delete rec.updatedAt; t.put(rec); return rec; },
      del: (id) => { if (!before.has(id)) before.set(id, clone(cache.get(id)) || null); puts.delete(id); dels.add(id); }
    };
    const result = await fn(t);
    if (!puts.size && !dels.size) return result;
    const audit = opts.undoable === false ? null : {
      id: uid('audit'), type: 'audit', campaignId: opts.campaignId || null, label, at: now(), sessionId: opts.sessionId || null,
      before: Object.fromEntries(before), after: Object.fromEntries([...before.keys()].map(k => [k, puts.has(k) ? puts.get(k) : null])), undone: false, visibility: 'mestre'
    };
    for (const [id, r] of puts) cache.set(id, r);
    for (const id of dels) cache.delete(id);
    const allPuts = [...puts.values()];
    if (audit) { stamp(audit); cache.set(audit.id, audit); allPuts.push(audit); }
    try { await writeMany(allPuts, [...dels]); } catch (e) { emit('error', e); }
    emit('change', { label, ids: [...before.keys()] });
    return result;
  }

  function audits(campaignId) { return all('audit', campaignId).sort((a, b) => a.at < b.at ? 1 : -1); }
  /** Desfaz a última transação não desfeita da campanha. Verifica dependências: se o registro mudou depois, avisa. */
  async function undo(campaignId) {
    const list = audits(campaignId).filter(a => !a.undone);
    const a = list[0]; if (!a) return { ok: false, msg: 'Nada a desfazer.' };
    const conflicts = Object.keys(a.after).filter(id => { const cur = cache.get(id); const aft = a.after[id]; return aft && cur && cur.updatedAt !== aft.updatedAt; });
    if (conflicts.length) return { ok: false, msg: 'Registros alterados depois desta ação; desfaça as ações mais recentes primeiro.' };
    const puts = [], dels = [];
    for (const id in a.before) { const b = a.before[id]; if (b) { const r = clone(b); r.updatedAt = now(); cache.set(id, r); puts.push(r); } else { cache.delete(id); dels.push(id); } }
    const au = cache.get(a.id); au.undone = true; au.undoneAt = now(); puts.push(au);
    await writeMany(puts, dels).catch(e => emit('error', e));
    emit('change', { label: 'desfazer: ' + a.label });
    return { ok: true, msg: 'Desfeito: ' + a.label };
  }
  async function redo(campaignId) {
    const a = audits(campaignId).filter(x => x.undone).sort((x, y) => (x.undoneAt < y.undoneAt ? 1 : -1))[0];
    if (!a) return { ok: false, msg: 'Nada a refazer.' };
    const puts = [], dels = [];
    for (const id in a.after) { const v = a.after[id]; if (v) { const r = clone(v); r.updatedAt = now(); cache.set(id, r); puts.push(r); a.after[id] = clone(r); } else { cache.delete(id); dels.push(id); } }
    const au = cache.get(a.id); au.undone = false; au.after = a.after; puts.push(au);
    await writeMany(puts, dels).catch(e => emit('error', e));
    emit('change', { label: 'refazer: ' + a.label });
    return { ok: true, msg: 'Refeito: ' + a.label };
  }

  /* Blobs (anexos, retratos, mapas) */
  function putBlob(blob, meta) {
    const rec = { id: uid('blob'), blob, name: meta.name || 'arquivo', mime: blob.type || meta.mime || 'application/octet-stream', size: blob.size, createdAt: now() };
    if (memoryOnly || !idb) { blobMem.set(rec.id, rec); return Promise.resolve(rec.id); }
    return new Promise((res, rej) => { const t = idb.transaction('blobs', 'readwrite'); t.objectStore('blobs').put(rec); t.oncomplete = () => res(rec.id); t.onerror = () => { setSave('erro', 'Falha ao gravar anexo (quota?)'); rej(t.error); }; });
  }
  const blobMem = new Map(); const urlCache = new Map();
  function getBlob(id) {
    if (!id) return Promise.resolve(null);
    if (memoryOnly || !idb) return Promise.resolve(blobMem.get(id) || null);
    return new Promise((res) => { const t = idb.transaction('blobs', 'readonly').objectStore('blobs').get(id); t.onsuccess = () => res(t.result || null); t.onerror = () => res(null); });
  }
  async function blobURL(id) {
    if (urlCache.has(id)) return urlCache.get(id);
    const r = await getBlob(id); if (!r) return null;
    const u = URL.createObjectURL(r.blob); urlCache.set(id, u); return u;
  }
  function allBlobs() {
    if (memoryOnly || !idb) return Promise.resolve([...blobMem.values()]);
    return new Promise((res) => { const t = idb.transaction('blobs', 'readonly').objectStore('blobs').getAll(); t.onsuccess = () => res(t.result); t.onerror = () => res([]); });
  }
  function putBlobRaw(rec) {
    if (memoryOnly || !idb) { blobMem.set(rec.id, rec); return Promise.resolve(); }
    return new Promise((res, rej) => { const t = idb.transaction('blobs', 'readwrite'); t.objectStore('blobs').put(rec); t.oncomplete = res; t.onerror = () => rej(t.error); });
  }
  function delBlob(id) {
    if (memoryOnly || !idb) { blobMem.delete(id); return Promise.resolve(); }
    return new Promise((res) => { const t = idb.transaction('blobs', 'readwrite'); t.objectStore('blobs').delete(id); t.oncomplete = res; t.onerror = res; });
  }

  /** Substitui registros em lote (importação/restauração) sem auditoria de undo, com backup prévio feito pelo chamador. */
  async function bulkReplace(records, deleteIds) {
    for (const id of deleteIds || []) cache.delete(id);
    for (const r of records) cache.set(r.id, r);
    await writeMany(records, deleteIds || []);
    emit('change', { label: 'importação' });
  }

  async function estimate() { try { return navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (e) { return null; } }
  async function persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } }

  if (bc) bc.onmessage = async (ev) => {
    if (!ev.data || ev.data.kind !== 'changed' || !idb) return;
    const t = idb.transaction('records', 'readonly').objectStore('records');
    for (const id of ev.data.ids) { const g = t.get(id); g.onsuccess = () => { if (g.result) cache.set(id, g.result); else cache.delete(id); }; }
    t.transaction.oncomplete = () => emit('change', { label: 'outra aba', remote: true });
  };

  root.TI = root.TI || {};
  root.TI.db = { open, get, raw, all, tx, undo, redo, audits, putBlob, getBlob, blobURL, allBlobs, putBlobRaw, delBlob, bulkReplace, estimate, persist, uid, now, clone,
    on: (fn) => listeners.push(fn), get saveState() { return saveState; }, get lastError() { return lastError; }, get memoryOnly() { return memoryOnly; }, SCHEMA };
})(typeof self !== 'undefined' ? self : globalThis);
