/* Taverna Infinita — Trilha sonora do mestre.
 * Músicas e ambientes gerados no próprio aparelho (Web Audio): sem arquivos, sem internet, sem direitos autorais.
 * Toca só no computador de quem apertou; não é enviada aos jogadores. */
(function (root) {
  'use strict';
  const TI = root.TI, { h } = TI.ui;
  const AC = root.AudioContext || root.webkitAudioContext;
  const m = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  let ctx = null, master = null, rev = null, analyser = null, cur = null;
  let vol = (() => { const v = parseFloat(localStorage.getItem('ti_trilha_vol')); return Number.isFinite(v) ? v : 0.5; })();

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new AC(); master = ctx.createGain(); master.gain.value = vol;
    const comp = ctx.createDynamicsCompressor(); analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    master.connect(comp); comp.connect(analyser); comp.connect(ctx.destination);
    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const cv = ctx.createConvolver(); cv.buffer = buf; const rg = ctx.createGain(); rg.gain.value = 0.6; cv.connect(rg); rg.connect(master); rev = cv;
  }

  let noiseBuf = null;
  function noiseBuffer() {
    if (noiseBuf) return noiseBuf;
    const len = ctx.sampleRate * 4; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate); const d = noiseBuf.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    return noiseBuf;
  }

  /** Kit entregue a cada cena: tudo que a cena cria é encerrado quando ela sai. */
  function kit() {
    const out = ctx.createGain(); out.gain.value = 0; out.connect(master);
    const timers = [], nodes = []; let dead = false;
    const A = {
      out, rnd, pick, m,
      track(n) { nodes.push(n); return n; },
      every(ms, fn) { const go = () => { if (dead) return; try { fn(); } catch (e) { /* cena segue */ } timers.push(setTimeout(go, typeof ms === 'function' ? ms() : ms)); }; timers.push(setTimeout(go, 50)); },
      tone(f, dur, o = {}) {
        if (dead) return; const t = ctx.currentTime + (o.when || 0), osc = ctx.createOscillator(), g = ctx.createGain(), att = o.attack == null ? 0.01 : o.attack, rel = o.rel == null ? dur : o.rel;
        osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t); if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t + dur); if (o.detune) osc.detune.value = o.detune;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.g == null ? 0.1 : o.g, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + rel);
        osc.connect(g); let tail = g; if (o.lp) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; g.connect(f2); tail = f2; }
        tail.connect(out); if (o.rev) { const s = ctx.createGain(); s.gain.value = o.rev; tail.connect(s); s.connect(rev); }
        osc.start(t); osc.stop(t + att + rel + 0.1);
      },
      drone(f, o = {}) {
        const osc = ctx.createOscillator(), g = ctx.createGain(); osc.type = o.type || 'sine'; osc.frequency.value = f; if (o.detune) osc.detune.value = o.detune; g.gain.value = o.g == null ? 0.05 : o.g;
        let tail = osc; if (o.lp) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; osc.connect(f2); tail = f2; }
        tail.connect(g); g.connect(out); if (o.rev) { const s = ctx.createGain(); s.gain.value = o.rev; g.connect(s); s.connect(rev); }
        if (o.lfo) A.lfo(g.gain, o.lfo[0], o.lfo[1]); osc.start(); A.track(osc); return g;
      },
      lfo(param, rate, depth) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = rate; d.gain.value = depth; l.connect(d); d.connect(param); l.start(); A.track(l); },
      noise(type, freq, q, g, lfo) {
        const s = ctx.createBufferSource(); s.buffer = noiseBuffer(); s.loop = true; s.loopStart = Math.random() * 2;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7; const gn = ctx.createGain(); gn.gain.value = g;
        s.connect(f); f.connect(gn); gn.connect(out); s.start(); A.track(s); if (lfo) A.lfo(gn.gain, lfo[0], lfo[1]); return { gain: gn, filter: f };
      },
      burst(type, freq, q, dur, g, o = {}) { // rajada curta de ruído (estalo, trovão, caixa, onda)
        if (dead) return; const t = ctx.currentTime + (o.when || 0), s = ctx.createBufferSource(); s.buffer = noiseBuffer(); s.loopStart = 0;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7; const gn = ctx.createGain(); const att = o.attack || 0.005;
        gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(g, t + att); gn.gain.exponentialRampToValueAtTime(0.0001, t + att + dur);
        s.connect(f); f.connect(gn); gn.connect(out); if (o.rev) { const r = ctx.createGain(); r.gain.value = o.rev; gn.connect(r); r.connect(rev); } s.start(t, Math.random() * 2); s.stop(t + att + dur + 0.1);
      },
      stop() { dead = true; timers.forEach(clearTimeout); nodes.forEach((n) => { try { n.stop(); } catch (e) { /* já parado */ } }); setTimeout(() => { try { out.disconnect(); } catch (e) { /* ok */ } }, 200); }
    };
    return A;
  }

  const pluck = (A, f, g = 0.11, rv = 0.3) => { A.tone(f, 0.9, { type: 'triangle', g, attack: 0.004, rev: rv, lp: 2600 }); A.tone(f * 2, 0.4, { type: 'sine', g: g * 0.35, attack: 0.004 }); };
  const bell = (A, f, g = 0.07) => { A.tone(f, 2.6, { type: 'sine', g, attack: 0.01, rev: 0.7 }); A.tone(f * 2.76, 1.2, { type: 'sine', g: g * 0.3, attack: 0.01, rev: 0.7 }); };
  const pad = (A, n, g = 0.035, lp = 900) => [-6, 0, 6].forEach((d) => A.drone(m(n), { type: 'sawtooth', g, detune: d, lp, lfo: [rnd(0.05, 0.12), g * 0.5], rev: 0.5 }));
  const pent = [0, 2, 4, 7, 9], minor = [0, 2, 3, 5, 7, 8, 10], dorian = [0, 2, 3, 5, 7, 9, 10], mixo = [0, 2, 4, 5, 7, 9, 10];

  /** As situações. */
  const SCENES = [
    { id: 'taverna', nome: 'Taverna animada', desc: 'Alaúde alegre e murmúrio de fregueses', cena: (A) => {
      A.drone(m(38), { type: 'triangle', g: 0.04, lp: 400 }); A.noise('bandpass', 520, 0.8, 0.05, [0.35, 0.02]); A.noise('bandpass', 900, 1.2, 0.02, [0.2, 0.01]);
      A.every(() => rnd(260, 700), () => { const base = 62 + pick(mixo) + (Math.random() < 0.25 ? 12 : 0); pluck(A, m(base)); if (Math.random() < 0.35) pluck(A, m(base + pick([4, 7])), 0.07); });
      A.every(2400, () => { pluck(A, m(50), 0.12); pluck(A, m(57), 0.08); }); } },
    { id: 'estrada', nome: 'Viagem pela estrada', desc: 'Cordas calmas, vento suave', cena: (A) => {
      pad(A, 45, 0.03, 700); A.noise('lowpass', 500, 0.5, 0.05, [0.07, 0.03]);
      A.every(() => rnd(1100, 2200), () => bell(A, m(69 + pick(pent) + pick([0, 0, 12])), 0.05));
      A.every(4200, () => pluck(A, m(57 + pick([0, 7, 12])), 0.1, 0.5)); } },
    { id: 'floresta', nome: 'Floresta', desc: 'Vento nas folhas, pássaros, grilos', cena: (A) => {
      A.noise('bandpass', 1400, 0.6, 0.045, [0.12, 0.02]); A.drone(m(43), { type: 'sine', g: 0.03, lfo: [0.08, 0.01] });
      A.every(() => rnd(900, 3200), () => { const f = rnd(2200, 4200); for (let i = 0; i < Math.floor(rnd(2, 5)); i++) A.tone(f, 0.12, { type: 'sine', g: 0.035, glide: f * rnd(1.15, 1.5), when: i * 0.16, rev: 0.4, rel: 0.12 }); });
      A.every(() => rnd(200, 500), () => A.tone(4800, 0.05, { type: 'square', g: 0.006, rel: 0.05 })); } },
    { id: 'masmorra', nome: 'Masmorra / caverna', desc: 'Drone grave, gotas e ecos', cena: (A) => {
      A.drone(m(26), { type: 'sawtooth', g: 0.05, lp: 160, lfo: [0.06, 0.02], rev: 0.4 }); A.drone(m(33), { type: 'sine', g: 0.04, detune: 7 }); A.noise('lowpass', 220, 0.5, 0.04, [0.05, 0.02]);
      A.every(() => rnd(1400, 4200), () => A.tone(rnd(900, 1500), 0.25, { type: 'sine', g: 0.09, glide: 500, attack: 0.002, rev: 1.2, rel: 0.25 }));
      A.every(() => rnd(9000, 17000), () => A.burst('lowpass', 120, 0.5, 2.5, 0.25, { attack: 0.8, rev: 0.6 })); } },
    { id: 'combate', nome: 'Combate', desc: 'Percussão pesada e ostinato tenso', cena: (A) => {
      let st = 0; const bass = [38, 38, 41, 38, 38, 43, 41, 36];
      A.every(210, () => { const s = st++ % 16;
        if (s % 4 === 0) A.tone(120, 0.22, { type: 'sine', g: 0.3, glide: 40, attack: 0.002, rel: 0.2 });
        if (s % 8 === 4) A.burst('highpass', 1800, 0.7, 0.14, 0.13, { rev: 0.2 });
        if (s % 2 === 1) A.burst('highpass', 6500, 0.7, 0.04, 0.035);
        if (s % 2 === 0) A.tone(m(bass[(s / 2) % 8]), 0.2, { type: 'sawtooth', g: 0.08, attack: 0.005, rel: 0.18, lp: 700 });
        if (s === 0) A.tone(m(62), 1.6, { type: 'sawtooth', g: 0.035, attack: 0.3, rev: 0.5, lp: 900 }); }); } },
    { id: 'tensao', nome: 'Tensão / suspense', desc: 'Dissonância crescente e batimentos', cena: (A) => {
      A.drone(m(36), { type: 'sawtooth', g: 0.035, lp: 220, lfo: [0.04, 0.015] }); A.drone(m(42), { type: 'sawtooth', g: 0.03, lp: 260, detune: 8, lfo: [0.05, 0.012] }); A.drone(m(75), { type: 'sine', g: 0.012, lfo: [0.11, 0.01], rev: 0.8 });
      A.every(1700, () => { A.tone(55, 0.18, { type: 'sine', g: 0.2, attack: 0.01, rel: 0.2 }); A.tone(55, 0.18, { type: 'sine', g: 0.14, attack: 0.01, rel: 0.2, when: 0.26 }); });
      A.every(() => rnd(6000, 12000), () => A.tone(m(pick([82, 83, 88])), 3.5, { type: 'sine', g: 0.025, attack: 2, rel: 1.6, rev: 1 })); } },
    { id: 'misterio', nome: 'Mistério / magia', desc: 'Sinos cintilantes e véu de sintetizador', cena: (A) => {
      pad(A, 50, 0.025, 1200); A.drone(m(86), { type: 'sine', g: 0.01, lfo: [0.2, 0.008], rev: 0.9 });
      A.every(() => rnd(500, 1700), () => bell(A, m(74 + pick(dorian) + pick([0, 12])), 0.05));
      A.every(() => rnd(7000, 13000), () => A.tone(m(98), 2.2, { type: 'sine', g: 0.025, glide: m(110), attack: 0.8, rel: 1.4, rev: 1 })); } },
    { id: 'cidade', nome: 'Cidade / mercado', desc: 'Multidão, marimba leve e sinos', cena: (A) => {
      A.noise('bandpass', 700, 0.7, 0.06, [0.5, 0.025]); A.noise('bandpass', 1500, 1, 0.02, [0.27, 0.01]); A.drone(m(43), { type: 'triangle', g: 0.025, lp: 300 });
      A.every(() => rnd(220, 520), () => { if (Math.random() < 0.7) A.tone(m(72 + pick(pent) + pick([0, 12])), 0.35, { type: 'triangle', g: 0.07, attack: 0.003, rev: 0.25, lp: 3000 }); });
      A.every(() => rnd(9000, 16000), () => { bell(A, m(79), 0.09); bell(A, m(76), 0.09); }); } },
    { id: 'tempestade', nome: 'Tempestade', desc: 'Chuva forte, vento e trovões', cena: (A) => {
      A.noise('highpass', 2200, 0.5, 0.11); A.noise('bandpass', 900, 0.5, 0.05, [0.1, 0.03]); A.noise('lowpass', 300, 0.5, 0.07, [0.06, 0.04]);
      A.every(() => rnd(4000, 11000), () => { A.burst('lowpass', 260, 0.5, 3.2, 0.5, { attack: 0.06, rev: 0.8 }); A.burst('lowpass', 90, 0.5, 4, 0.5, { attack: 0.5, when: 0.15, rev: 0.7 }); }); } },
    { id: 'mar', nome: 'Mar / porto', desc: 'Ondas, rangido de madeira e gaivotas', cena: (A) => {
      A.noise('lowpass', 700, 0.5, 0.09, [0.11, 0.06]); A.noise('bandpass', 2500, 0.5, 0.012, [0.11, 0.008]); A.drone(m(40), { type: 'sine', g: 0.035, lfo: [0.09, 0.015] });
      A.every(() => rnd(4500, 9000), () => A.tone(rnd(110, 150), 1.4, { type: 'sawtooth', g: 0.014, glide: rnd(90, 160), attack: 0.4, rel: 1, lp: 400, rev: 0.4 }));
      A.every(() => rnd(7000, 15000), () => { const f = rnd(1500, 2300); A.tone(f, 0.55, { type: 'sine', g: 0.03, glide: f * 0.6, attack: 0.05, rev: 0.5 }); A.tone(f * 1.1, 0.4, { type: 'sine', g: 0.025, glide: f * 0.7, when: 0.3, rev: 0.5 }); }); } },
    { id: 'triunfo', nome: 'Vitória / triunfo', desc: 'Fanfarra heroica em tom maior', cena: (A) => {
      pad(A, 48, 0.03, 1100); const mot = [0, 4, 7, 12, 7, 12, 16, 19];
      A.every(7000, () => mot.forEach((n, i) => A.tone(m(60 + n), 0.5, { type: 'sawtooth', g: 0.05, attack: 0.02, rel: 0.45, when: i * 0.26, lp: 2200, rev: 0.45 })));
      A.every(7000, () => { A.tone(m(36), 1.8, { type: 'sine', g: 0.25, glide: 33, attack: 0.01 }); A.burst('highpass', 3000, 0.7, 1.5, 0.05, { when: 1.9, rev: 0.6 }); }); } },
    { id: 'luto', nome: 'Luto / cripta', desc: 'Notas esparsas e solenes', cena: (A) => {
      A.drone(m(33), { type: 'sine', g: 0.05, lfo: [0.05, 0.015] }); A.drone(m(40), { type: 'triangle', g: 0.02, lp: 300, rev: 0.6 }); A.noise('lowpass', 250, 0.5, 0.025, [0.04, 0.012]);
      A.every(() => rnd(2600, 5200), () => { const n = 57 + pick(minor); A.tone(m(n), 3, { type: 'sine', g: 0.11, attack: 0.01, rev: 0.9 }); A.tone(m(n) * 2, 1.4, { type: 'sine', g: 0.03, attack: 0.01, rev: 0.9 }); }); } },
    { id: 'fogueira', nome: 'Acampamento / descanso', desc: 'Fogueira crepitando e flauta ao longe', cena: (A) => {
      A.noise('lowpass', 420, 0.5, 0.035, [0.1, 0.012]); A.drone(m(45), { type: 'sine', g: 0.025, lfo: [0.07, 0.008] });
      A.every(() => rnd(60, 380), () => A.burst('bandpass', rnd(1200, 4200), 1.5, rnd(0.015, 0.05), rnd(0.02, 0.08), { attack: 0.001 }));
      A.every(() => rnd(5200, 10500), () => { const base = 69 + pick(pent), n = Math.floor(rnd(3, 6)); for (let i = 0; i < n; i++) A.tone(m(base + pick(pent)), 1.1, { type: 'sine', g: 0.05, attack: 0.12, rel: 0.9, when: i * 0.75, rev: 0.8 }); }); } },
    { id: 'corte', nome: 'Banquete / corte real', desc: 'Cravo solene e cordas nobres', cena: (A) => {
      pad(A, 48, 0.025, 1000); const arp = [0, 4, 7, 12, 7, 4, 2, 5, 9, 14, 9, 5]; let i = 0;
      A.every(430, () => { const n = 60 + arp[i++ % arp.length]; A.tone(m(n), 0.5, { type: 'triangle', g: 0.09, attack: 0.002, rel: 0.45, rev: 0.45, lp: 3200 }); A.tone(m(n) * 2, 0.2, { type: 'square', g: 0.012, attack: 0.002, rel: 0.15, lp: 2500 }); });
      A.every(3440, () => A.tone(m(36 + pick([0, 5, 7])), 2.6, { type: 'sine', g: 0.12, attack: 0.05, rev: 0.4 })); } },
    { id: 'sonho', nome: 'Sonho / planos astrais', desc: 'Névoa flutuante, glissandos e vozes etéreas', cena: (A) => {
      pad(A, 53, 0.028, 1600); pad(A, 60, 0.015, 2000); A.noise('bandpass', 3000, 0.4, 0.008, [0.06, 0.005]);
      A.every(() => rnd(2400, 5200), () => { const f = m(72 + pick(pent)); A.tone(f, 3.2, { type: 'sine', g: 0.05, glide: f * pick([1.5, 0.75, 1.335]), attack: 1.2, rel: 2, rev: 1.2 }); });
      A.every(() => rnd(1800, 4200), () => bell(A, m(84 + pick(pent)), 0.035)); } },
    { id: 'perseguicao', nome: 'Perseguição / fuga', desc: 'Ritmo acelerado e urgência', cena: (A) => {
      let st = 0; const line = [45, 45, 48, 45, 52, 45, 48, 50];
      A.every(165, () => { const s = st++ % 16;
        if (s % 4 === 0) A.tone(130, 0.18, { type: 'sine', g: 0.28, glide: 42, attack: 0.002, rel: 0.16 });
        if (s % 4 === 2) A.burst('highpass', 7000, 0.7, 0.035, 0.04);
        if (s % 8 === 4) A.burst('highpass', 2200, 0.7, 0.11, 0.12);
        A.tone(m(line[s % 8] + (s > 7 ? 12 : 0)), 0.13, { type: 'sawtooth', g: 0.06, attack: 0.003, rel: 0.12, lp: 1400 });
        if (s === 0) A.tone(m(69 + pick([0, 3, 7])), 0.9, { type: 'sawtooth', g: 0.03, attack: 0.1, rel: 0.8, lp: 1500, rev: 0.3 }); }); } },
    { id: 'deserto', nome: 'Deserto', desc: 'Vento seco, tambor distante e flauta árabe', cena: (A) => {
      const sc = [0, 1, 4, 5, 7, 8, 10]; A.noise('bandpass', 1100, 0.5, 0.05, [0.07, 0.025]); A.drone(m(38), { type: 'sine', g: 0.04 }); A.drone(m(45), { type: 'triangle', g: 0.02, lp: 400 });
      A.every(1800, () => A.tone(70, 0.4, { type: 'sine', g: 0.2, glide: 48, attack: 0.004, rev: 0.3 }));
      A.every(() => rnd(3800, 7500), () => { const b = 62 + pick(sc); for (let k = 0; k < Math.floor(rnd(3, 6)); k++) A.tone(m(b + pick(sc)), 0.9, { type: 'triangle', g: 0.06, attack: 0.08, rel: 0.7, when: k * 0.55, rev: 0.6, lp: 2400 }); }); } },
    { id: 'montanha', nome: 'Montanha / gelo', desc: 'Vento cortante e notas de cristal', cena: (A) => {
      A.noise('bandpass', 1800, 0.9, 0.06, [0.09, 0.04]); A.noise('highpass', 4000, 0.5, 0.012, [0.05, 0.008]); A.drone(m(31), { type: 'sine', g: 0.05, lfo: [0.06, 0.015] }); pad(A, 55, 0.018, 1500);
      A.every(() => rnd(1600, 4200), () => bell(A, m(86 + pick(pent)), 0.045)); } },
    { id: 'pantano', nome: 'Pântano', desc: 'Sapos, bolhas e insetos na neblina', cena: (A) => {
      A.drone(m(33), { type: 'sawtooth', g: 0.03, lp: 140, lfo: [0.07, 0.012], rev: 0.3 }); A.noise('highpass', 5200, 0.5, 0.018, [4.5, 0.01]); A.noise('lowpass', 350, 0.5, 0.03, [0.05, 0.015]);
      A.every(() => rnd(700, 2600), () => { const f = rnd(140, 220); A.tone(f, 0.22, { type: 'square', g: 0.035, glide: f * 0.6, attack: 0.01, rel: 0.2, lp: 700, rev: 0.3 }); if (Math.random() < 0.5) A.tone(f * 1.1, 0.18, { type: 'square', g: 0.025, glide: f * 0.7, when: 0.28, lp: 700 }); });
      A.every(() => rnd(900, 3000), () => { const f = rnd(300, 600); A.tone(f, 0.12, { type: 'sine', g: 0.05, glide: f * 2, attack: 0.004, rel: 0.12, rev: 0.5 }); }); } },
    { id: 'ritual', nome: 'Ritual sombrio', desc: 'Tambores lentos e coro grave', cena: (A) => {
      [38, 45, 50].forEach((n, i) => A.drone(m(n), { type: 'sawtooth', g: 0.028, lp: 380, detune: i * 6 - 6, lfo: [0.09 + i * 0.02, 0.012], rev: 0.6 }));
      let st = 0; A.every(560, () => { const s = st++ % 8; if (s === 0 || s === 3 || s === 5) A.tone(85, 0.5, { type: 'sine', g: 0.3, glide: 45, attack: 0.004, rev: 0.4 }); if (s === 6) A.burst('bandpass', 600, 1, 0.1, 0.05); });
      A.every(() => rnd(5200, 9000), () => A.tone(m(57 + pick([0, 1, 3, 7])), 4, { type: 'sine', g: 0.06, attack: 1.4, rel: 2.2, rev: 1 })); } },
    { id: 'chefe', nome: 'Chefe final / clímax', desc: 'Tímpanos pesados e metais ameaçadores', cena: (A) => {
      let st = 0; const roots = [36, 36, 39, 36, 41, 36, 39, 34];
      A.every(300, () => { const s = st++ % 16;
        if (s % 4 === 0) A.tone(95, 0.4, { type: 'sine', g: 0.38, glide: 36, attack: 0.003, rev: 0.4 });
        if (s % 8 === 6) A.tone(110, 0.3, { type: 'sine', g: 0.22, glide: 40, attack: 0.003 });
        if (s % 2 === 0) A.tone(m(roots[(s / 2) % 8]), 0.28, { type: 'sawtooth', g: 0.09, attack: 0.01, rel: 0.26, lp: 600 });
        if (s === 0) { [0, 3, 7].forEach((d) => A.tone(m(60 + d), 2.2, { type: 'sawtooth', g: 0.03, attack: 0.25, rel: 1.8, lp: 1300, rev: 0.6 })); }
        if (s === 8) A.burst('highpass', 3200, 0.6, 1.4, 0.05, { attack: 0.8, rev: 0.5 }); }); } },
    { id: 'emocao', nome: 'Cena emotiva', desc: 'Piano suave e cordas ternas', cena: (A) => {
      pad(A, 45, 0.022, 800); const arp = [0, 7, 12, 16, 12, 7, 5, 9, 12, 17, 12, 9]; let i = 0;
      A.every(900, () => { const n = 57 + arp[i++ % arp.length]; A.tone(m(n), 2.2, { type: 'sine', g: 0.1, attack: 0.006, rev: 0.6 }); A.tone(m(n) * 2, 0.8, { type: 'triangle', g: 0.02, attack: 0.006, rev: 0.5 }); });
      A.every(10800, () => A.tone(m(76), 4.5, { type: 'sine', g: 0.025, attack: 2, rel: 2.5, rev: 1 })); } },
    { id: 'vila', nome: 'Vila pacata', desc: 'Manhã tranquila, aves e flauta singela', cena: (A) => {
      A.noise('lowpass', 600, 0.5, 0.025, [0.06, 0.012]); A.noise('bandpass', 2800, 0.6, 0.01, [0.09, 0.008]); A.drone(m(43), { type: 'sine', g: 0.022 });
      A.every(() => rnd(2200, 5200), () => { const f = rnd(2500, 4000); for (let k = 0; k < Math.floor(rnd(2, 4)); k++) A.tone(f, 0.1, { type: 'sine', g: 0.03, glide: f * rnd(1.2, 1.7), when: k * 0.14, rev: 0.4, rel: 0.1 }); });
      A.every(() => rnd(2600, 5000), () => { const b = 69 + pick(pent); [0, 2, 4].forEach((d, k) => A.tone(m(b + pick(pent)), 0.9, { type: 'sine', g: 0.055, attack: 0.07, rel: 0.8, when: k * 0.5, rev: 0.7 })); }); } },

  ];

  function stopCurrent(fade = 1.6) {
    if (!cur) return; const old = cur; cur = null; const t = ctx.currentTime;
    old.A.out.gain.cancelScheduledValues(t); old.A.out.gain.setValueAtTime(old.A.out.gain.value, t); old.A.out.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => old.A.stop(), fade * 1000 + 100);
  }
  function play(id) {
    const s = SCENES.find((x) => x.id === id); if (!s) return; init(); if (cur && cur.id === id) return;
    stopCurrent(); const A = kit(); const t = ctx.currentTime; A.out.gain.setValueAtTime(0, t); A.out.gain.linearRampToValueAtTime(1, t + 2.2);
    s.cena(A); cur = { id, A }; changed();
  }
  function stop() { if (!ctx) return; stopCurrent(); changed(); }
  function setVolume(v) { vol = Math.max(0, Math.min(1, v)); localStorage.setItem('ti_trilha_vol', String(vol)); if (master) master.gain.setTargetAtTime(vol, ctx.currentTime, 0.05); }
  function level() { if (!analyser) return 0; const d = new Uint8Array(analyser.fftSize); analyser.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) * (v - 128); return Math.sqrt(s / d.length) / 128; }

  const listeners = new Set(); const changed = () => listeners.forEach((f) => f());

  function panel() {
    const box = h('div.panel');
    const draw = () => {
      if (!box.isConnected && box._seen) { listeners.delete(draw); return; } box._seen = true;
      TI.ui.clear(box);
      box.append(h('div.row.between', h('h4', 'Trilha sonora'), cur ? h('button.btn.sm', { onclick: stop }, 'Parar') : null),
        h('div.chips', { style: { gap: '.35rem' } }, SCENES.map((s) => h('button.btn.sm' + (cur && cur.id === s.id ? '.primary' : ''), { title: s.desc, 'aria-pressed': !!(cur && cur.id === s.id), onclick: () => play(s.id) }, s.nome))),
        h('p.src', cur ? '♪ ' + SCENES.find((s) => s.id === cur.id).desc : 'Escolha uma situação. Troca suave entre trilhas.'),
        h('label.field', h('span', 'Volume'), h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: vol, 'aria-label': 'Volume da trilha', oninput: (e) => setVolume(Number(e.target.value)) })),
        h('p.src', 'Sons gerados no seu aparelho, sem internet. Tocam só aqui (não vão para os jogadores).'));
    };
    listeners.add(draw); draw(); return box;
  }

  TI.trilha = { scenes: SCENES, play, stop, setVolume, level, get current() { return cur && cur.id; } };
  TI.views = TI.views || {}; TI.views.trilhaPanel = panel;
})(typeof self !== 'undefined' ? self : globalThis);
