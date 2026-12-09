/* Taverna Infinita — núcleo de interface: DOM seguro (textContent), roteador, estado, diálogos, rolagens e sons. */
(function (root) {
  'use strict';
  const TI = root.TI;
  const db = TI.db;

  /** h('div.cls#id', {attrs}, ...children) — nunca usa innerHTML com conteúdo do usuário. */
  function h(sel, attrs, ...kids) {
    const m = sel.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
    const el = document.createElement((m && m[1]) || 'div');
    if (m && m[2]) for (const p of m[2].match(/[.#][\w-]+/g) || []) p[0] === '.' ? el.classList.add(p.slice(1)) : (el.id = p.slice(1));
    if (attrs != null && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className += ' ' + v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k === 'text') el.textContent = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    append(el, kids); return el;
  }
  function append(el, kids) { for (const k of kids.flat(Infinity)) { if (k == null || k === false) continue; el.appendChild(k instanceof Node ? k : document.createTextNode(String(k))); } return el; }
  const $ = (s, r) => (r || document).querySelector(s);
  const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  /** Ícones: referência ao sprite SVG local. */
  function icon(name, cls) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ic ' + (cls || '')); s.setAttribute('aria-hidden', 'true');
    const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#i-' + name); s.appendChild(u); return s;
  }

  /* ---------- Estado global ---------- */
  const prefs = (() => { try { return JSON.parse(localStorage.getItem('ti_prefs') || '{}'); } catch (e) { return {}; } })();
  const state = { campaignId: prefs.campaignId || null, mode: prefs.mode || 'mestre', sound: !!prefs.sound, compact: !!prefs.compact, fontScale: prefs.fontScale || 1, reduceMotion: !!prefs.reduceMotion, ambient: !!prefs.ambient, cardMode: prefs.cardMode || 'intermediario', volume: prefs.volume ?? 0.25, beginner: prefs.beginner ?? true };
  function savePrefs() { try { localStorage.setItem('ti_prefs', JSON.stringify({ campaignId: state.campaignId, mode: state.mode, sound: state.sound, compact: state.compact, fontScale: state.fontScale, reduceMotion: state.reduceMotion, ambient: state.ambient, cardMode: state.cardMode, volume: state.volume, beginner: state.beginner })); } catch (e) { /* preferências opcionais */ } }
  const campaign = () => state.campaignId ? db.get(state.campaignId) : null;
  const isGM = () => state.mode === 'mestre';
  const profile = () => { const c = campaign(); return c && c.profile === 'fenda' ? TI.fenda.PROFILE : null; };

  /* ---------- Toast e diálogos ---------- */
  function toast(msg, kind) {
    const host = $('#toasts'); if (!host) return;
    const t = h('div.toast' + (kind ? '.' + kind : ''), { role: 'status' }, msg); host.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3800); setTimeout(() => t.remove(), 4300);
  }
  let lastFocus = null;
  function modal(title, body, actions, opts = {}) {
    closeModal(); lastFocus = document.activeElement;
    const box = h('div.modal' + (opts.wide ? '.wide' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('header.modal-h', h('h2', title), h('button.btn-icon', { 'aria-label': 'Fechar', onclick: closeModal }, '×')),
      h('div.modal-b', body),
      actions && actions.length ? h('footer.modal-f', actions) : null);
    const ov = h('div.overlay#overlay', { onclick: (e) => { if (e.target.id === 'overlay') closeModal(); } }, box);
    ov.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); const cancel = [...box.querySelectorAll('.modal-f .btn')].find(b => /^(Cancelar|Fechar)/.test(b.textContent.trim())) || box.querySelector('.modal-h .btn-icon'); if (cancel) cancel.click(); else closeModal(); return; }
      if (e.key !== 'Tab') return;
      const fs = [...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null);
      if (!fs.length) return; const first = fs[0], last = fs[fs.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.body.appendChild(ov);
    const f = box.querySelector('input,select,textarea,button:not(.btn-icon)'); if (f) f.focus();
    return box;
  }
  function closeModal() { const o = $('#overlay'); if (o) o.remove(); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function confirmDlg(title, text, okLabel, danger) {
    return new Promise((res) => {
      modal(title, h('p', text), [h('button.btn', { onclick: () => { closeModal(); res(false); } }, 'Cancelar'),
        h('button.btn.' + (danger ? 'danger' : 'primary'), { onclick: () => { closeModal(); res(true); } }, okLabel || 'Confirmar')]);
    });
  }
  function promptDlg(title, label, value) {
    return new Promise((res) => {
      const inp = h('input', { value: value || '', 'aria-label': label });
      const ok = () => { const v = inp.value.trim(); closeModal(); res(v || null); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      modal(title, h('label.field', h('span', label), inp), [h('button.btn', { onclick: () => { closeModal(); res(null); } }, 'Cancelar'), h('button.btn.primary', { onclick: ok }, 'OK')]);
    });
  }

  /* ---------- Formulário genérico ---------- */
  /** fields: [{k,label,type:'text'|'number'|'textarea'|'select'|'checkbox'|'tags', options, min, max, step, help}] */
  function form(fields, data, onChange) {
    const wrap = h('div.form-grid');
    for (const f of fields) {
      const val = getPath(data, f.k);
      let inp;
      if (f.type === 'textarea') inp = h('textarea', { rows: f.rows || 3 }, val || '');
      else if (f.type === 'select') { inp = h('select', (f.options || []).map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: String(v) === String(val ?? '') }, l); })); }
      else if (f.type === 'checkbox') inp = h('input', { type: 'checkbox', checked: !!val });
      else inp = h('input', { type: f.type || 'text', value: f.type === 'tags' ? (val || []).join(', ') : (val ?? ''), min: f.min, max: f.max, step: f.step });
      const read = () => {
        if (f.type === 'checkbox') return inp.checked;
        if (f.type === 'number') { const n = inp.value === '' ? null : Number(inp.value); if (n != null && Number.isNaN(n)) return undefined; return n; }
        if (f.type === 'tags') return inp.value.split(',').map(s => s.trim()).filter(Boolean);
        return inp.value;
      };
      inp.addEventListener('change', () => { const v = read(); if (v === undefined) { inp.classList.add('invalid'); return; } inp.classList.remove('invalid'); setPath(data, f.k, v); onChange && onChange(f.k, v); });
      wrap.appendChild(h('label.field' + (f.wide ? '.wide' : '') + (f.type === 'checkbox' ? '.check' : ''), h('span', f.label), inp, f.help ? h('small', f.help) : null));
    }
    return wrap;
  }
  function getPath(o, p) { return p.split('.').reduce((a, k) => a == null ? a : a[k], o); }
  function setPath(o, p, v) { const ks = p.split('.'); let c = o; ks.slice(0, -1).forEach(k => { if (c[k] == null) c[k] = {}; c = c[k]; }); c[ks[ks.length - 1]] = v; }

  /* ---------- Rolagens registradas ---------- */
  async function logRoll(roll, meta = {}) {
    const c = campaign(); if (!c) return roll;
    await db.tx('Rolagem: ' + (meta.label || roll.type), (t) => t.create('roll', { campaignId: c.id, ...meta, roll, at: db.now(), sessionId: c.activeSessionId || null, visibility: meta.secret ? 'mestre' : (meta.visibility || 'grupo') }), { campaignId: c.id, undoable: false });
    sound('dice');
    broadcastPublic();
    return roll;
  }
  function rollText(r) {
    if (!r) return '';
    if (r.type === 'teste') return `${r.faces ? r.faces.join('+') + ' = ' : ''}${r.total} vs NH ${r.nh} → ${TI.dice.RESULT_LABEL[r.result]} (margem ${r.margin >= 0 ? '+' : ''}${r.margin})`;
    if (r.type === 'dano') return `${r.expr}: ${r.faces.join('+')}${r.mod ? (r.mod > 0 ? '+' : '') + r.mod : ''} = ${r.total}`;
    if (r.type === 'reacao') return `Reação: ${r.faces.join('+')}${r.mod ? (r.mod > 0 ? '+' : '') + r.mod : ''} = ${r.total} → ${r.result}`;
    if (r.type === 'disputa') return `Disputa: A ${r.a.total}/${r.a.nh} × B ${r.b.total}/${r.b.nh} → ${r.winner ? 'vence ' + r.winner + ' por ' + r.marginOfVictory : 'empate'}`;
    return JSON.stringify(r);
  }
  /** Diálogo de rolagem: digital ou dados físicos. */
  function rollDialog(opts) {
    // opts: {label, nh, mods:[{label,value}], onDone(roll, effNH), secret}
    const mods = (opts.mods || []).map(m => ({ ...m }));
    const nhIn = h('input', { type: 'number', value: opts.nh ?? 10, 'aria-label': 'NH base' });
    const modList = h('ul.mods');
    const extra = h('input', { type: 'number', value: 0, 'aria-label': 'Modificador manual' });
    const phys = h('input', { placeholder: 'ex.: 3 5 2 ou 10', 'aria-label': 'Resultado dos dados físicos' });
    const secret = h('input', { type: 'checkbox', checked: !!opts.secret });
    const eff = h('strong.big');
    const effNH = () => Number(nhIn.value || 0) + mods.filter(m => m.on !== false).reduce((a, m) => a + m.value, 0) + Number(extra.value || 0);
    const draw = () => {
      clear(modList);
      mods.forEach(m => modList.appendChild(h('li', h('label.check', h('input', { type: 'checkbox', checked: m.on !== false, onchange: (e) => { m.on = e.target.checked; draw(); } }), `${m.label} (${m.value >= 0 ? '+' : ''}${m.value})`))));
      eff.textContent = 'NH efetivo ' + effNH() + ' · chance ' + Math.round(TI.dice.successChance(effNH()) * 1000) / 10 + '%';
    };
    nhIn.oninput = draw; extra.oninput = draw; draw();
    const go = async (manual) => {
      let dice;
      if (manual) { const ns = phys.value.trim().split(/[\s,+]+/).map(Number).filter(n => !Number.isNaN(n)); if (ns.length === 3 && ns.every(n => n >= 1 && n <= 6)) dice = ns; else if (ns.length === 1 && ns[0] >= 3 && ns[0] <= 18) dice = ns[0]; else { toast('Informe 3 dados (1–6) ou um total de 3 a 18.', 'warn'); return; } }
      const r = TI.dice.successRoll(effNH(), dice);
      r.mods = mods.filter(m => m.on !== false).concat(Number(extra.value) ? [{ label: 'Manual', value: Number(extra.value) }] : []);
      closeModal();
      await logRoll(r, { label: opts.label, actorId: opts.actorId, secret: secret.checked });
      showRoll(r, opts.label);
      opts.onDone && opts.onDone(r, effNH());
    };
    modal('Teste: ' + (opts.label || ''), h('div.stack', h('label.field', h('span', 'NH base'), nhIn), modList, h('label.field', h('span', 'Modificador adicional'), extra), eff,
      h('label.field', h('span', 'Dados físicos (opcional)'), phys), h('label.check', secret, 'Teste secreto do mestre'), h('small.src', 'Regras: ' + TI.rules.ref('roll.crit'))),
      [h('button.btn', { onclick: () => go(true) }, 'Usar dados físicos'), h('button.btn.primary', { onclick: () => go(false) }, icon('dice'), ' Rolar 3d6')]);
  }
  const reduceMotion = () => state.reduceMotion || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function showRoll(r, label) {
    const host = $('#rollfx'); if (!host) { toast(rollText(r)); return; }
    clear(host);
    const cls = r.result ? r.result.replace('_', '-') : 'dano';
    host.appendChild(h('div.rollcard.' + cls, { role: 'status', 'aria-live': 'polite' },
      h('div.rc-label', label || ''),
      h('div.rc-dice', (r.faces || []).map(f => h('span.die', String(f)))),
      h('div.rc-total', String(r.total)), h('div.rc-res', r.result ? TI.dice.RESULT_LABEL[r.result] + ` (margem ${r.margin >= 0 ? '+' : ''}${r.margin})` : rollText(r))));
    /* Fase 07: dados rolam e pousam; o resultado já foi sorteado (nada aqui altera regras). Sem movimento se o usuário ou o sistema pedir. */
    if (!reduceMotion() && host.animate) {
      const dice = [...host.querySelectorAll('.die')], real = dice.map(d => d.textContent), tot = host.querySelector('.rc-total'), res = host.querySelector('.rc-res');
      dice.forEach((d, i) => { const iv = setInterval(() => { d.textContent = String(1 + Math.floor(Math.random() * 6)); }, 70); setTimeout(() => { clearInterval(iv); d.textContent = real[i]; }, 480 + i * 90);
        d.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-16px) rotate(200deg)' }, { transform: 'translateY(0) rotate(360deg)' }], { duration: 520 + i * 90, easing: 'cubic-bezier(.2,0,0,1)' }); });
      [tot, res].forEach(x => x && x.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 0, transform: 'scale(.7)', offset: .75 }, { opacity: 1, transform: 'scale(1)' }], { duration: 760, easing: 'cubic-bezier(.2,0,0,1)' }));
    }
    host.classList.add('show'); clearTimeout(host._t); host._t = setTimeout(() => host.classList.remove('show'), 4200);
  }

  /* ---------- Som (silencioso por padrão, sintetizado localmente — sem arquivos externos) ---------- */
  let actx = null;
  function sound(kind) {
    if (!state.sound) return;
    try {
      actx = actx || new (root.AudioContext || root.webkitAudioContext)();
      const t0 = actx.currentTime;
      const n = kind === 'dice' ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = kind === 'dice' ? 'triangle' : 'sine'; o.frequency.value = kind === 'dice' ? 300 + Math.random() * 500 : 520;
        g.gain.setValueAtTime(0.0001, t0 + i * 0.07); g.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.7 * state.volume), t0 + i * 0.07 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.07 + 0.12);
        o.connect(g).connect(actx.destination); o.start(t0 + i * 0.07); o.stop(t0 + i * 0.07 + 0.14);
      }
    } catch (e) { /* áudio opcional */ }
  }
  let ambient = null, ambientGain = null;
  function setVolume(v) { state.volume = v; savePrefs(); if (ambientGain) ambientGain.gain.value = v; }
  function toggleAmbient(on) {
    try {
      if (!on) { if (ambient) { ambient.stop(); ambient = null; } return; }
      actx = actx || new (root.AudioContext || root.webkitAudioContext)();
      const len = actx.sampleRate * 2, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3 * (Math.random() < 0.0008 ? 4 : 1); }
      const src = actx.createBufferSource(); src.buffer = buf; src.loop = true; const g = actx.createGain(); g.gain.value = Math.max(0, Math.min(1, state.volume)); ambientGain = g; src.connect(g).connect(actx.destination); src.start(); ambient = src;
    } catch (e) { /* opcional */ }
  }

  /* ---------- Exibição pública (BroadcastChannel, mesma origem) ---------- */
  const pubChan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('taverna_publico') : null;
  function broadcastPublic() { if (pubChan && TI.io && TI.io.publicSnapshot) { const c = campaign(); if (c) pubChan.postMessage({ kind: 'snapshot', data: TI.io.publicSnapshot(c.id, { live: true }) }); } }
  if (pubChan) pubChan.onmessage = (ev) => { if (ev.data && ev.data.kind === 'hello') broadcastPublic(); };

  /* ---------- Roteador ---------- */
  const routes = {};
  function route(name, def) { routes[name] = def; }
  function go(path) { location.hash = '#/' + path; }
  function current() { const p = location.hash.replace(/^#\/?/, '').split('/'); return { name: p[0] || 'entrada', args: p.slice(1).map(decodeURIComponent) }; }

  const fmtDate = (iso) => { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  const money = (v) => '$' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const VIS = { mestre: 'Somente mestre', grupo: 'Grupo', publico: 'Público', jogador: 'Jogador específico' };
  const badge = (txt, kind) => h('span.badge' + (kind ? '.' + kind : ''), txt);
  function visBadge(v) { const b = badge(VIS[v] || v, v === 'mestre' ? 'secret' : 'pub'); if (v === 'mestre') b.prepend(icon('lock')); return b; }
  function emptyState(title, text, action) { return h('div.empty', h('div.empty-art'), h('h3', title), h('p', text), action || null); }
  function pageHead(title, sub, actions) { return h('header.page-h', h('div', h('h1', title), sub ? h('p.sub', sub) : null), h('div.page-actions', actions || [])); }

  async function fileToBlobId(file, maxMB = 25) {
    if (file.size > maxMB * 1024 * 1024) { toast(`Arquivo maior que ${maxMB} MB.`, 'warn'); return null; }
    return db.putBlob(file, { name: file.name });
  }
  function pickFile(accept) { return new Promise((res) => { const i = h('input', { type: 'file', accept }); i.onchange = () => res(i.files[0] || null); i.click(); }); }
  function download(name, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /** Apagar com confirmação ("Tem certeza?"). Desfazível com Ctrl+Z. */
  async function deleteRecord(rec, opts = {}) {
    if (!rec || !rec.id || !root.TI.db.get(rec.id)) return false;
    const nome = rec.name || rec.title || 'este item';
    const ok = await confirmDlg('Apagar ' + nome + '?', (opts.warn ? opts.warn + ' ' : '') + 'Tem certeza? Você ainda pode desfazer logo em seguida com Ctrl+Z.', 'Sim, apagar', true);
    if (!ok) return false;
    closeModal();
    await root.TI.db.tx('Apagar ' + nome, t => { t.del(rec.id); if (opts.extra) opts.extra(t); }, { campaignId: rec.campaignId || state.campaignId });
    toast('Apagado: ' + nome + '. Ctrl+Z desfaz.', 'ok');
    if (opts.after) opts.after();
    return true;
  }
  const delBtn = (rec, opts = {}) => rec && rec.id && root.TI.db.get(rec.id) ? h('button.btn.danger', { onclick: () => deleteRecord(rec, opts) }, opts.label || 'Apagar') : null;
  root.TI.ui = { deleteRecord, delBtn, h, append, $, clear, icon, state, savePrefs, campaign, isGM, profile, toast, modal, closeModal, confirmDlg, promptDlg, form, getPath, setPath,
    logRoll, rollText, rollDialog, showRoll, sound, toggleAmbient, setVolume, broadcastPublic, route, routes, go, current, fmtDate, money, VIS, badge, visBadge, emptyState, pageHead,
    fileToBlobId, pickFile, download };
})(typeof self !== 'undefined' ? self : globalThis);
