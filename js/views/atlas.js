/* Taverna Infinita — Atlas: biblioteca de mapas hierárquica, marcadores, grid hex/quadrado, tokens, regiões, névoa, régua
 * e imagem pública derivada (névoa aplicada nos pixels; o original nunca vai para o pacote público). */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, campaign, isGM, toast, go, route, pageHead, badge, form, modal, closeModal, clear } = TI.ui, db = TI.db;
  const uid = db.uid;
  const KINDS = ['mundo', 'região', 'cidade', 'prédio', 'dungeon', 'andar', 'encontro'];
  const MCATS = ['local', 'cidade', 'guilda', 'loja', 'dungeon', 'perigo', 'rumor', 'NPC', 'missão', 'entrada/saída', 'nota privada'];
  const SQ3 = Math.sqrt(3);

  /* ---------- geometria hex (pointy-top, coordenadas axiais) ---------- */
  function pixelToHex(x, y, size) { const q = (SQ3 / 3 * x - 1 / 3 * y) / size, r = (2 / 3 * y) / size; return hexRound(q, r); }
  function hexToPixel(q, r, size) { return { x: size * SQ3 * (q + r / 2), y: size * 1.5 * r }; }
  function hexRound(q, r) { let s = -q - r; let rq = Math.round(q), rr = Math.round(r), rs = Math.round(s); const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s); if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs; return { q: rq, r: rr }; }
  const hexDist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;

  /**
   * Componente de mapa em canvas. opts: {map, encounter, onSave(map), readOnly, publicView}
   * Coordenadas de marcadores normalizadas (0–1); tokens e névoa em pixels da imagem.
   */
  function MapCanvas(map, opts = {}) {
    const gm = isGM() && !opts.publicView;
    const wrap = h('div.mapwrap'); const cv = h('canvas', { tabindex: 0, 'aria-label': 'Mapa ' + map.name + '. Use a barra de ferramentas; setas movem a vista, + e − aplicam zoom.' }); const info = h('div.mapinfo', ''); wrap.append(cv, info);
    const ctx = cv.getContext('2d');
    const st = { img: null, iw: 1600, ih: 1000, zoom: 1, ox: 0, oy: 0, tool: 'pan', drag: null, measure: null, selToken: null, regionPts: [] };
    const grid = map.grid || (map.grid = { type: 'hex', size: 40, ox: 0, oy: 0, meters: 1 });
    map.markers = map.markers || []; map.tokens = map.tokens || []; map.regions = map.regions || []; map.fog = map.fog || { enabled: false, revealed: [] };

    async function load() {
      if (map.imageId) { const u = await db.blobURL(map.imageId); if (u) { const im = new Image(); im.onload = () => { st.img = im; st.iw = im.naturalWidth; st.ih = im.naturalHeight; restoreOrFit(); draw(); }; im.src = u; return; } }
      restoreOrFit(); draw();
    }
    const VIEW = (TI.views._mapView = TI.views._mapView || {});
    function restoreOrFit() { const v = VIEW[map.id]; const r = wrap.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio; if (v) { st.zoom = v.zoom; st.ox = v.ox; st.oy = v.oy; } else fit(); }
    function fit() { const r = wrap.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio; st.zoom = Math.min(cv.width / st.iw, cv.height / st.ih) * .95; st.ox = (cv.width - st.iw * st.zoom) / 2; st.oy = (cv.height - st.ih * st.zoom) / 2; }
    const toImg = (ev) => { const r = cv.getBoundingClientRect(); const x = (ev.clientX - r.left) * devicePixelRatio, y = (ev.clientY - r.top) * devicePixelRatio; return { x: (x - st.ox) / st.zoom, y: (y - st.oy) / st.zoom }; };
    const gridOrigin = (p) => ({ x: p.x - (grid.ox || 0), y: p.y - (grid.oy || 0) });

    function drawScene(c2, scale, forPublic) {
      // fundo
      if (st.img) c2.drawImage(st.img, 0, 0, st.iw, st.ih);
      else { c2.fillStyle = '#2a2018'; c2.fillRect(0, 0, st.iw, st.ih); c2.fillStyle = '#b8a88c'; c2.font = '28px Georgia'; c2.fillText('Sem imagem: envie um mapa (PNG/JPG/WebP) ou use apenas a grade.', 40, 60); }
      // regiões
      for (const rg of map.regions) { if (forPublic && rg.visibility === 'mestre') continue; if (!gm && rg.visibility === 'mestre') continue; c2.beginPath(); rg.pts.forEach((p, i) => i ? c2.lineTo(p.x, p.y) : c2.moveTo(p.x, p.y)); c2.closePath(); c2.fillStyle = rg.color || 'rgba(138,74,71,.28)'; c2.fill(); c2.strokeStyle = 'rgba(234,200,137,.8)'; c2.lineWidth = 2 / scale; c2.stroke(); if (rg.label) { c2.fillStyle = '#f4e9d4'; c2.font = `${14 / scale}px Georgia`; c2.fillText(rg.label, rg.pts[0].x, rg.pts[0].y); } }
      // grade
      if (grid.type !== 'none') {
        c2.save(); c2.translate(grid.ox || 0, grid.oy || 0); c2.strokeStyle = 'rgba(234,200,137,.28)'; c2.lineWidth = 1 / scale; const s = grid.size;
        if (grid.type === 'hex') { const w = SQ3 * s; for (let r = -1; r * 1.5 * s < st.ih + s; r++) for (let q = -Math.ceil(r / 2) - 1; ; q++) { const p = hexToPixel(q, r, s); if (p.x > st.iw + w) break; c2.beginPath(); for (let k = 0; k < 6; k++) { const ang = Math.PI / 180 * (60 * k - 30); const x = p.x + s * Math.cos(ang), y = p.y + s * Math.sin(ang); k ? c2.lineTo(x, y) : c2.moveTo(x, y); } c2.closePath(); c2.stroke(); } }
        else { c2.beginPath(); for (let x = 0; x <= st.iw; x += s) { c2.moveTo(x, 0); c2.lineTo(x, st.ih); } for (let y = 0; y <= st.ih; y += s) { c2.moveTo(0, y); c2.lineTo(st.iw, y); } c2.stroke(); }
        c2.restore();
      }
      // névoa
      if (map.fog.enabled) {
        c2.save(); c2.beginPath(); c2.rect(0, 0, st.iw, st.ih); for (const rv of map.fog.revealed) { c2.moveTo(rv.x + rv.r, rv.y); c2.arc(rv.x, rv.y, rv.r, 0, Math.PI * 2, true); }
        c2.fillStyle = forPublic || !gm ? '#000' : 'rgba(0,0,0,.55)'; c2.fill('evenodd'); c2.restore();
      }
      // marcadores
      for (const m of map.markers) {
        if ((forPublic || !gm) && (m.visibility === 'mestre' || m.discovered === false)) continue;
        const x = m.x * st.iw, y = m.y * st.ih; if (forPublic && map.fog.enabled && !revealedAt(x, y)) continue;
        c2.beginPath(); c2.arc(x, y, 9 / scale, 0, Math.PI * 2); c2.fillStyle = m.visibility === 'mestre' ? '#8a4a47' : m.status === 'rumor' ? '#6b808a' : '#d6a35b'; c2.fill(); c2.lineWidth = 2 / scale; c2.strokeStyle = '#1d140c'; c2.stroke();
        c2.fillStyle = '#f4e9d4'; c2.font = `${13 / scale}px Georgia`; c2.strokeStyle = 'rgba(0,0,0,.8)'; c2.lineWidth = 3 / scale; c2.strokeText(m.name, x + 12 / scale, y + 4 / scale); c2.fillText(m.name, x + 12 / scale, y + 4 / scale);
      }
      // tokens
      for (const t of map.tokens) {
        if ((forPublic || !gm) && t.hidden) continue; if (forPublic && map.fog.enabled && !revealedAt(t.x, t.y)) continue;
        const r = (grid.size || 40) * .8 * (t.scale || 1);
        c2.beginPath(); c2.arc(t.x, t.y, r, 0, Math.PI * 2); c2.fillStyle = t.color || '#743d3b'; c2.fill(); c2.lineWidth = (st.selToken === t.id ? 4 : 2) / scale; c2.strokeStyle = st.selToken === t.id ? '#eac889' : '#f4e9d4'; c2.stroke();
        if (t.facing != null) { const a = t.facing * Math.PI / 3 - Math.PI / 2; c2.beginPath(); c2.moveTo(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r); c2.lineTo(t.x + Math.cos(a) * (r + 10), t.y + Math.sin(a) * (r + 10)); c2.stroke(); }
        c2.fillStyle = '#fff'; c2.font = `bold ${Math.max(10, r * .7)}px Segoe UI`; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText((t.label || '?').slice(0, 2).toUpperCase(), t.x, t.y); c2.textAlign = 'left'; c2.textBaseline = 'alphabetic';
        if (!forPublic && t.participantId && opts.encounter) { const p = opts.encounter.participants.find(x => x.id === t.participantId); if (p && (gm || p.showHP)) { const L = TI.views.live(opts.encounter, p); c2.fillStyle = '#000a'; c2.fillRect(t.x - r, t.y + r + 2, r * 2, 5); c2.fillStyle = '#c0614f'; c2.fillRect(t.x - r, t.y + r + 2, r * 2 * Math.max(0, Math.min(1, L.hp / L.hpMax)), 5); } }
      }
    }
    const revealedAt = (x, y) => map.fog.revealed.some(rv => (x - rv.x) ** 2 + (y - rv.y) ** 2 <= rv.r * rv.r);
    function draw() {
      VIEW[map.id] = { zoom: st.zoom, ox: st.ox, oy: st.oy };
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0e0a08'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.setTransform(st.zoom, 0, 0, st.zoom, st.ox, st.oy); drawScene(ctx, st.zoom, opts.publicView);
      if (st.measure) { const { a, b } = st.measure; ctx.strokeStyle = '#eac889'; ctx.lineWidth = 3 / st.zoom; ctx.setLineDash([8 / st.zoom, 6 / st.zoom]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]); }
      if (st.regionPts.length) { ctx.strokeStyle = '#eac889'; ctx.lineWidth = 2 / st.zoom; ctx.beginPath(); st.regionPts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); }
    }
    function measureText(a, b) {
      const px = Math.hypot(b.x - a.x, b.y - a.y);
      if (grid.type === 'hex') { const ha = pixelToHex(gridOrigin(a).x, gridOrigin(a).y, grid.size), hb = pixelToHex(gridOrigin(b).x, gridOrigin(b).y, grid.size); const n = hexDist(ha, hb); return `${n} hex × ${grid.meters || 1} m = ${n * (grid.meters || 1)} m (medida geométrica; alcance legal, linha de visão e cobertura são decididos pelo mestre)`; }
      if (grid.type === 'square') { const n = Math.round(px / grid.size); return `${n} quadrados × ${grid.meters || 1} m ≈ ${n * (grid.meters || 1)} m`; }
      return `${Math.round(px)} px (defina escala na grade)`;
    }
    const hitToken = (p) => map.tokens.slice().reverse().find(t => (gm || !t.hidden) && Math.hypot(t.x - p.x, t.y - p.y) <= (grid.size || 40) * .8 * (t.scale || 1));
    const hitMarker = (p) => map.markers.find(m => (gm || (m.visibility !== 'mestre' && m.discovered !== false)) && Math.hypot(m.x * st.iw - p.x, m.y * st.ih - p.y) <= 12 / st.zoom);
    const snap = (p) => { if (grid.type === 'hex') { const hx = pixelToHex(gridOrigin(p).x, gridOrigin(p).y, grid.size); const c = hexToPixel(hx.q, hx.r, grid.size); return { x: c.x + (grid.ox || 0), y: c.y + (grid.oy || 0), hex: hx }; } if (grid.type === 'square') { const s = grid.size; return { x: Math.floor((p.x - (grid.ox || 0)) / s) * s + s / 2 + (grid.ox || 0), y: Math.floor((p.y - (grid.oy || 0)) / s) * s + s / 2 + (grid.oy || 0) }; } return p; };

    cv.addEventListener('pointerdown', (ev) => {
      cv.setPointerCapture(ev.pointerId); const p = toImg(ev);
      if (st.tool === 'pan' || ev.button === 1) { const tk = gm || opts.allowPlayerMove ? hitToken(p) : null; if (tk && !opts.readOnly) { st.drag = { kind: 'token', t: tk, start: { x: tk.x, y: tk.y } }; st.selToken = tk.id; if (opts.onSelectToken) opts.onSelectToken(tk); } else { const mk = hitMarker(p); if (mk) { openMarker(mk); return; } st.drag = { kind: 'pan', x: ev.clientX, y: ev.clientY, ox: st.ox, oy: st.oy }; } }
      else if (st.tool === 'measure') st.measure = { a: snap(p), b: snap(p) };
      else if (st.tool === 'reveal' || st.tool === 'hide') { st.drag = { kind: st.tool, p }; }
      else if (st.tool === 'marker' && gm) addMarker(p);
      else if (st.tool === 'region' && gm) { st.regionPts.push(p); draw(); }
      else if (st.tool === 'token' && gm) addToken(snap(p));
    });
    cv.addEventListener('pointermove', (ev) => {
      const p = toImg(ev);
      if (st.drag && st.drag.kind === 'pan') { st.ox = st.drag.ox + (ev.clientX - st.drag.x) * devicePixelRatio; st.oy = st.drag.oy + (ev.clientY - st.drag.y) * devicePixelRatio; draw(); }
      else if (st.drag && st.drag.kind === 'token') { st.drag.t.x = p.x; st.drag.t.y = p.y; draw(); }
      else if (st.measure && ev.buttons) { st.measure.b = snap(p); info.textContent = measureText(st.measure.a, st.measure.b); draw(); }
      else { const hx = grid.type === 'hex' ? pixelToHex(gridOrigin(p).x, gridOrigin(p).y, grid.size) : null; info.textContent = `x ${Math.round(p.x)} · y ${Math.round(p.y)}${hx ? ` · hex (${hx.q}, ${hx.r})` : ''} · zoom ${Math.round(st.zoom * 100)}%`; }
    });
    cv.addEventListener('pointerup', async (ev) => {
      const d = st.drag; st.drag = null; const p = toImg(ev);
      if (d && d.kind === 'token') { const s = snap(p); d.t.x = s.x; d.t.y = s.y; if (Math.hypot(d.start.x - s.x, d.start.y - s.y) > 1) { const dist = measureText(d.start, s); await persist(`Mover token ${d.t.label}`, `${d.t.label} moveu: ${dist}`); } draw(); }
      if (d && (d.kind === 'reveal' || d.kind === 'hide')) { const r = Math.max(grid.size || 40, Math.hypot(p.x - d.p.x, p.y - d.p.y)); if (d.kind === 'reveal') map.fog.revealed.push({ x: d.p.x, y: d.p.y, r }); else map.fog.revealed = map.fog.revealed.filter(rv => Math.hypot(rv.x - d.p.x, rv.y - d.p.y) > r); map.fog.enabled = true; await persist(d.kind === 'reveal' ? 'Revelar área' : 'Ocultar área'); draw(); }
      if (st.measure && st.tool === 'measure') info.textContent = measureText(st.measure.a, st.measure.b);
    });
    cv.addEventListener('dblclick', async () => { if (st.tool === 'region' && st.regionPts.length > 2) { const label = await TI.ui.promptDlg('Região', 'Nome (zona perigosa, área mágica, obstáculo…)', ''); map.regions.push({ id: uid('rg'), pts: st.regionPts.slice(), label: label || '', visibility: 'mestre', color: 'rgba(138,74,71,.3)' }); st.regionPts = []; await persist('Criar região'); draw(); } });
    cv.addEventListener('wheel', (ev) => { ev.preventDefault(); const r = cv.getBoundingClientRect(); const mx = (ev.clientX - r.left) * devicePixelRatio, my = (ev.clientY - r.top) * devicePixelRatio; const f = ev.deltaY < 0 ? 1.15 : 1 / 1.15; st.ox = mx - (mx - st.ox) * f; st.oy = my - (my - st.oy) * f; st.zoom *= f; draw(); }, { passive: false });
    cv.addEventListener('keydown', (ev) => { const k = ev.key; if (k === '+' || k === '=') st.zoom *= 1.15; else if (k === '-') st.zoom /= 1.15; else if (k === 'ArrowLeft') st.ox += 40; else if (k === 'ArrowRight') st.ox -= 40; else if (k === 'ArrowUp') st.oy += 40; else if (k === 'ArrowDown') st.oy -= 40; else return; ev.preventDefault(); draw(); });

    async function persist(label, logText) {
      if (opts.readOnly) return;
      const cc = campaign(); const copy = db.clone(map);
      await db.tx(label, (t) => { t.put(copy); if (logText) TI.views.logEvent(t, cc, logText, 'tecnico'); }, { campaignId: cc.id });
      Object.assign(map, db.get(map.id));
    }
    async function addMarker(p) {
      const name = await TI.ui.promptDlg('Novo marcador', 'Nome do local', ''); if (!name) return;
      map.markers.push({ id: uid('mk'), x: p.x / st.iw, y: p.y / st.ih, name, category: 'local', status: 'confirmado', visibility: 'mestre', discovered: false, description: '', links: [], history: [{ at: db.now(), text: 'criado' }] });
      await persist('Criar marcador ' + name); draw(); openMarker(map.markers[map.markers.length - 1]);
    }
    async function addToken(p) {
      const label = await TI.ui.promptDlg('Novo token', 'Rótulo (objeto, obstáculo, criatura…)', ''); if (!label) return;
      map.tokens.push({ id: uid('tk'), x: p.x, y: p.y, label, color: '#52646d', hidden: false, facing: null, scale: 1 }); await persist('Criar token'); draw();
    }
    function openMarker(m) {
      const cc = campaign();
      const linkables = db.all(undefined, cc.id).filter(r => ['actor', 'quest', 'faction', 'canon', 'map', 'session', 'encounter'].includes(r.type) && r.id !== map.id && (gm || r.visibility !== 'mestre'));
      const links = (m.links || []).map(id => db.get(id)).filter(Boolean);
      const childMap = links.find(l => l.type === 'map');
      if (!gm) { modal(m.name, h('div.stack', h('p', m.publicDescription || m.description || ''), badge(m.status === 'rumor' ? 'rumor' : 'confirmado'), childMap ? h('button.btn', { onclick: () => { closeModal(); go('atlas/' + childMap.id); } }, 'Abrir mapa: ' + childMap.name) : null)); return; }
      const data = db.clone(m);
      const linkSel = h('select', h('option', { value: '' }, '— vincular entidade —'), linkables.map(r => h('option', { value: r.id }, `${r.type}: ${r.name || r.title}`)));
      modal('Marcador: ' + m.name, h('div.stack', form([{ k: 'name', label: 'Nome' }, { k: 'category', label: 'Categoria', type: 'select', options: MCATS }, { k: 'status', label: 'Status', type: 'select', options: ['confirmado', 'rumor', 'anotação privada'] },
        { k: 'visibility', label: 'Visibilidade', type: 'select', options: [['mestre', 'Somente mestre'], ['grupo', 'Grupo'], ['publico', 'Público']] }, { k: 'discovered', label: 'Descoberto pelos jogadores', type: 'checkbox' }, { k: 'tags', label: 'Tags', type: 'tags' },
        { k: 'description', label: 'Descrição (mestre)', type: 'textarea', wide: true }, { k: 'publicDescription', label: 'Descrição pública', type: 'textarea', wide: true }], data),
        h('h4', 'Vínculos'), h('ul.log', links.map(l => h('li.row.between', h('a', { href: '#/' + linkRoute(l), onclick: closeModal }, `${l.type}: ${l.name || l.title}`), h('button.btn-icon', { onclick: async () => { m.links = m.links.filter(x => x !== l.id); await persist('Desvincular'); closeModal(); openMarker(m); } }, '×')))),
        h('div.row', linkSel, h('button.btn.sm', { onclick: async () => { if (!linkSel.value) return; m.links = (m.links || []).concat(linkSel.value); await persist('Vincular marcador'); closeModal(); openMarker(m); } }, 'Vincular')),
        h('h4', 'Histórico'), h('ul.log', (m.history || []).map(x => h('li', h('time', TI.ui.fmtDate(x.at)), x.text)))), [
        h('button.btn.danger', { onclick: async () => { map.markers = map.markers.filter(x => x.id !== m.id); await persist('Remover marcador'); closeModal(); draw(); } }, 'Remover'),
        childMap ? h('button.btn', { onclick: () => { closeModal(); go('atlas/' + childMap.id); } }, 'Abrir ' + childMap.name) : null,
        h('button.btn.primary', { onclick: async () => { Object.assign(m, data); m.history = (m.history || []).concat({ at: db.now(), text: 'editado' }); await persist('Editar marcador'); closeModal(); draw(); } }, 'Salvar')], { wide: true });
    }

    /** Gera imagem pública derivada: névoa opaca aplicada nos pixels, sem marcadores/tokens ocultos. */
    function publicImage() {
      const off = document.createElement('canvas'); const scale = Math.min(1, 2000 / Math.max(st.iw, st.ih)); off.width = Math.round(st.iw * scale); off.height = Math.round(st.ih * scale);
      const c2 = off.getContext('2d'); c2.scale(scale, scale); drawScene(c2, scale, true); return off.toDataURL('image/jpeg', 0.85);
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { const r = wrap.getBoundingClientRect(); if (Math.abs(cv.width - r.width * devicePixelRatio) > 2) { restoreOrFit(); draw(); } }) : null;
    setTimeout(() => { load(); if (ro) ro.observe(wrap); }, 0);
    return { el: wrap, setTool: (t) => { st.tool = t; st.measure = null; st.regionPts = []; cv.classList.toggle('tool', t !== 'pan'); draw(); }, redraw: draw, fit: () => { fit(); draw(); }, publicImage, persist, selectToken: (id) => { st.selToken = id; draw(); }, state: st };
  }
  const linkRoute = (r) => r.type === 'actor' ? TI.views.routeFor(r) + '/' + r.id : r.type === 'map' ? 'atlas/' + r.id : r.type === 'quest' ? 'contratos' : r.type === 'faction' ? 'faccoes' : r.type === 'canon' ? 'cronicas' : r.type === 'session' ? 'diario/' + r.id : 'combate';

  function toolbar(mc, map, gm) {
    const tools = [['pan', 'Mover/selecionar'], ['measure', 'Régua']].concat(gm ? [['marker', 'Marcador'], ['token', 'Token'], ['region', 'Região (duplo clique fecha)'], ['reveal', 'Revelar (arraste)'], ['hide', 'Ocultar (arraste)']] : []);
    const bar = h('div.maptools', { role: 'toolbar', 'aria-label': 'Ferramentas do mapa' });
    const btns = tools.map(([k, l]) => h('button.btn.sm', { 'aria-pressed': k === 'pan', onclick: (e) => { btns.forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); mc.setTool(k); } }, l));
    bar.append(...btns, h('button.btn.sm', { onclick: () => mc.fit() }, 'Ajustar'));
    if (gm) bar.append(
      h('button.btn.sm', { onclick: () => gridDialog(map, mc) }, 'Grade/escala'),
      h('button.btn.sm', { onclick: async () => { map.fog.enabled = !map.fog.enabled; await mc.persist(map.fog.enabled ? 'Névoa ligada' : 'Névoa desligada'); mc.redraw(); } }, 'Névoa ' + (map.fog && map.fog.enabled ? 'on' : 'off')),
      h('button.btn.sm', { onclick: async () => { map.publicImage = mc.publicImage(); map.publicImageAt = db.now(); await mc.persist('Gerar imagem pública do mapa'); toast('Imagem pública derivada gerada (áreas ocultas removidas dos pixels).', 'ok'); } }, icon('eye'), 'Gerar visão pública'),
      h('button.btn.sm', { onclick: async () => { const cc = campaign(); await db.tx('Mapa na exibição pública', t => { const x = t.get(cc.id); x.publicMapId = map.id; t.put(x); }, { campaignId: cc.id }); TI.ui.broadcastPublic(); toast(map.publicImage ? 'Mapa enviado à exibição pública.' : 'Gere a visão pública primeiro.', map.publicImage ? 'ok' : 'warn'); } }, icon('tv'), 'Exibir'));
    return bar;
  }
  function gridDialog(map, mc) {
    const g = map.grid;
    modal('Grade e escala', h('div.stack', form([{ k: 'type', label: 'Tipo', type: 'select', options: [['hex', 'Hexagonal (GURPS)'], ['square', 'Quadrada'], ['none', 'Sem grade']] }, { k: 'size', label: 'Tamanho (px, raio do hex)', type: 'number' }, { k: 'ox', label: 'Origem X', type: 'number' }, { k: 'oy', label: 'Origem Y', type: 'number' }, { k: 'meters', label: 'Metros por hex/quadrado', type: 'number', step: '0.5' }], g),
      h('p.src', 'Combate tático GURPS usa hexágonos de 1 metro (MB p.384). Pan/zoom não alteram coordenadas.')), [h('button.btn.primary', { onclick: async () => { closeModal(); await mc.persist('Ajustar grade'); mc.redraw(); } }, 'Aplicar')]);
  }

  /* ---------- Rotas ---------- */
  route('atlas', { title: 'Atlas', render: (args) => {
    const cc = campaign(); const gm = isGM();
    const maps = db.all('map', cc.id).filter(m => gm || m.visibility !== 'mestre');
    if (args[0]) {
      const m = db.get(args[0]); if (!m) return TI.ui.emptyState('Mapa não encontrado', '');
      if (!gm && m.visibility === 'mestre') return TI.ui.emptyState('Mapa não revelado', '');
      const mc = MapCanvas(m, {});
      const parent = m.parentId ? db.get(m.parentId) : null; const kids = maps.filter(x => x.parentId === m.id);
      return h('div.stack', pageHead(m.name, `${m.kind}${m.level != null ? ' · nível ' + m.level : ''}${parent ? ' · dentro de ' + parent.name : ''}`, [
        parent ? h('button.btn', { onclick: () => go('atlas/' + parent.id) }, '↑ ' + parent.name) : h('button.btn', { onclick: () => go('atlas') }, '← Biblioteca'),
        gm ? h('button.btn', { onclick: () => mapSettings(m) }, 'Propriedades') : null, gm ? h('button.btn', { onclick: () => uploadImage(m) }, 'Trocar imagem') : null]),
        toolbar(mc, m, gm), mc.el,
        h('div.grid2', h('div.panel', h('h4', 'Marcadores'), h('ul.log', (m.markers || []).filter(k => gm || (k.visibility !== 'mestre' && k.discovered !== false)).map(k => h('li', h('b', k.name), ' ', badge(k.category), ' ', k.status === 'rumor' ? badge('rumor', 'pub') : null, k.visibility === 'mestre' ? TI.ui.visBadge('mestre') : null)))),
          h('div.panel', h('h4', 'Submapas e andares'), kids.length ? h('ul.log', kids.sort((a, b) => (a.level ?? 0) - (b.level ?? 0)).map(k => h('li', h('a', { href: '#/atlas/' + k.id }, k.name), ' ', badge(k.kind)))) : h('p.muted', 'Nenhum.'), gm ? h('button.btn.sm', { onclick: () => newMap(m.id) }, icon('plus'), 'Novo submapa/andar') : null)),
        m.notes ? h('div.panel', h('h4', 'Notas'), h('p', m.notes)) : null);
    }
    const roots = maps.filter(m => !m.parentId);
    const tree = (list, depth) => h('ul.log', list.map(m => h('li', { style: { marginLeft: depth * 16 + 'px' } }, h('a', { href: '#/atlas/' + m.id }, m.name), ' ', badge(m.kind), m.visibility === 'mestre' ? TI.ui.visBadge('mestre') : null, m.publicImage ? badge('visão pública pronta', 'ok') : null, tree(maps.filter(x => x.parentId === m.id), depth + 1))));
    return h('div.stack', pageHead(gm ? 'Atlas' : 'Atlas Revelado', 'Mapas do mundo, regiões, cidades, dungeons e andares. Imagens ficam neste navegador; nada é carregado da internet.', gm ? [h('button.btn.primary', { onclick: () => newMap(null) }, icon('plus'), 'Novo mapa')] : []),
      maps.length ? h('div.atlas-grid', roots.map(m => { const kids = maps.filter(x => x.parentId === m.id); return h('article.panel.maptile', h('div.maptile-h', h('span.ico', icon('map')), h('div', h('a.nm', { href: '#/atlas/' + m.id }, m.name), h('div', badge(m.kind), ' ', m.visibility === 'mestre' ? TI.ui.visBadge('mestre') : null, m.publicImage ? badge('visão pública pronta', 'ok') : null))), kids.length ? h('small.muted', kids.length + (kids.length === 1 ? ' submapa' : ' submapas')) : null, kids.length ? tree(kids, 0) : null); })) : TI.ui.emptyState('Nenhum mapa', 'Envie a imagem de um mapa (PNG, JPG, WebP).', gm ? h('button.btn.primary', { onclick: () => newMap(null) }, 'Novo mapa') : null));
  } });

  async function uploadImage(m) {
    const f = await TI.ui.pickFile('image/png,image/jpeg,image/webp'); if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast('Formatos aceitos: PNG, JPG, WebP (SVG não é aceito por segurança).', 'warn');
    const id = await TI.ui.fileToBlobId(f, 40); if (!id) return;
    await db.tx('Imagem do mapa', t => { const x = t.get(m.id); x.imageId = id; x.publicImage = null; t.put(x); }, { campaignId: campaign().id });
  }
  async function newMap(parentId) {
    const cc = campaign(); const name = await TI.ui.promptDlg('Novo mapa', 'Nome', ''); if (!name) return;
    const m = await db.tx('Novo mapa ' + name, t => t.create('map', { campaignId: cc.id, name, kind: parentId ? 'andar' : 'região', parentId, level: null, imageId: null, visibility: 'mestre', markers: [], tokens: [], regions: [], fog: { enabled: false, revealed: [] }, grid: { type: 'hex', size: 40, ox: 0, oy: 0, meters: 1 } }), { campaignId: cc.id });
    go('atlas/' + m.id); setTimeout(() => uploadImage(m), 200);
  }
  function mapSettings(m) {
    const data = db.clone(m); const maps = db.all('map', campaign().id).filter(x => x.id !== m.id);
    modal('Propriedades do mapa', form([{ k: 'name', label: 'Nome' }, { k: 'kind', label: 'Tipo', type: 'select', options: KINDS }, { k: 'level', label: 'Nível/andar', type: 'number' }, { k: 'parentId', label: 'Mapa pai', type: 'select', options: [['', '—']].concat(maps.map(x => [x.id, x.name])) },
      { k: 'visibility', label: 'Visibilidade', type: 'select', options: [['mestre', 'Somente mestre'], ['grupo', 'Grupo'], ['publico', 'Público']] }, { k: 'notes', label: 'Notas / descrição do andar', type: 'textarea', wide: true }], data), [
      h('button.btn.danger', { onclick: async () => { if (!await TI.ui.confirmDlg('Excluir mapa', 'Excluir este mapa? (Ctrl+Z desfaz)', 'Excluir', true)) return; closeModal(); await db.tx('Excluir mapa', t => t.del(m.id), { campaignId: campaign().id }); go('atlas'); } }, 'Excluir'),
      h('button.btn.primary', { onclick: async () => { if (data.parentId === '') data.parentId = null; closeModal(); await db.tx('Propriedades do mapa', t => t.put(data), { campaignId: campaign().id }); } }, 'Salvar')], { wide: true });
  }

  /** Mapa tático do encontro: tokens vinculados aos participantes; operação sem mapa mantém paridade mecânica. */
  function tacticalMap(e) {
    const cc = campaign(); const gm = isGM();
    if (!e.mapId) {
      const maps = db.all('map', cc.id);
      return h('div.panel', h('h4', 'Mapa tático (opcional)'), h('p.muted', 'O combate funciona sem mapa. Para usar hexágonos e tokens, vincule ou crie um mapa de encontro.'),
        gm ? h('div.row', h('select#tmap', h('option', { value: '' }, '— escolher mapa —'), maps.map(m => h('option', { value: m.id }, m.name))), h('button.btn.sm', { onclick: async () => { const id = document.getElementById('tmap').value; if (!id) return; await linkMap(e, id); } }, 'Vincular'),
          h('button.btn.sm', { onclick: async () => { const m = await db.tx('Mapa de encontro', t => t.create('map', { campaignId: cc.id, name: 'Tático — ' + e.name, kind: 'encontro', parentId: null, visibility: 'mestre', markers: [], tokens: [], regions: [], fog: { enabled: false, revealed: [] }, grid: { type: 'hex', size: 40, ox: 0, oy: 0, meters: 1 } }), { campaignId: cc.id }); await linkMap(e, m.id); } }, 'Criar mapa em branco (hex)')) : null);
    }
    const m = db.get(e.mapId); if (!m) return null;
    // garante um token por participante ativo
    const mc = MapCanvas(m, { encounter: e, onSelectToken: (t) => { if (t.participantId) { TI.views._selPart = t.participantId; TI.views._res = null; setTimeout(TI.views.render, 50); } } });
    const missing = e.participants.filter(p => !['morto', 'retirado'].includes(p.status) && !(m.tokens || []).some(t => t.participantId === p.id));
    if (missing.length && gm) setTimeout(async () => {
      const x = db.get(m.id); let i = 0;
      for (const p of missing) { x.tokens.push({ id: uid('tk'), participantId: p.id, x: 80 + (i % 8) * 90, y: 80 + Math.floor(i / 8) * 90, label: p.alias || p.name, color: p.side === 'aliado' ? '#586548' : p.side === 'hostil' ? '#743d3b' : '#52646d', hidden: !!p.hidden, facing: 0 }); i++; }
      await db.tx('Tokens do encontro', t => t.put(x), { campaignId: cc.id, undoable: false });
    }, 30);
    if (TI.views._selPart) mc.selectToken((m.tokens.find(t => t.participantId === TI.views._selPart) || {}).id);
    return h('div.panel', h('div.row.between', h('h4', 'Mapa tático — ' + m.name), gm ? h('button.btn.sm', { onclick: () => linkMap(e, null) }, 'Desvincular') : null), toolbar(mc, m, gm), mc.el, h('p.src', 'Arraste tokens para mover (registra distância). Seleção sincronizada com a ordem de ação. Movimento permitido por manobra é decidido pelo mestre.'));
  }
  async function linkMap(e, mapId) { await db.tx(mapId ? 'Vincular mapa ao encontro' : 'Desvincular mapa', t => { const x = t.get(e.id); x.mapId = mapId; t.put(x); }, { campaignId: campaign().id }); }

  Object.assign(TI.views, { MapCanvas, tacticalMap, hexDist, pixelToHex, hexToPixel });
})(typeof self !== 'undefined' ? self : globalThis);
