/* Taverna Infinita — Arquivos e Configurações: backup completo, pacote público, importação validada, preferências e diagnóstico. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, icon, state, campaign, isGM, toast, go, route, pageHead, badge, modal, closeModal, clear } = TI.ui, db = TI.db;

  route('config', { title: 'Arquivos e Configurações', render: () => {
    const c = campaign(); const gm = isGM();
    const diag = h('div.calc', 'Calculando…');
    (async () => { const est = await db.estimate(); const counts = db.all().reduce((a, r) => (a[r.type] = (a[r.type] || 0) + 1, a), {}); diag.textContent = `Origem: ${location.origin}\nArmazenamento: ${db.memoryOnly ? 'SOMENTE MEMÓRIA (não persistente!)' : 'IndexedDB'} · estado ${db.saveState}${db.lastError ? ' — ' + db.lastError : ''}\nUso: ${est ? (est.usage / 1048576).toFixed(1) + ' MB de ' + (est.quota / 1048576).toFixed(0) + ' MB' : 'indisponível'}\nRegistros: ${Object.entries(counts).map(([k, v]) => k + ' ' + v).join(' · ')}\nSchema ${db.SCHEMA} · Sem chamadas de rede · Sem IA.`; })();
    const pref = (k, label, after) => h('label.check', h('input', { type: 'checkbox', checked: state[k], onchange: (e) => { state[k] = e.target.checked; TI.ui.savePrefs(); after && after(e.target.checked); TI.views.render(); } }), label);
    const players = c ? TI.views.actors('aventureiro') : [];
    const pubSel = h('select', h('option', { value: '' }, 'Grupo (todo conteúdo público/grupo)'), players.map(a => h('option', { value: a.id }, 'Somente para ' + a.name)));
    return h('div.stack', pageHead('Arquivos e Configurações', 'Os dados vivem neste navegador, nesta origem (endereço). Limpar os dados do navegador apaga tudo: faça backups.'),
      h('div.grid2',
        h('div.panel', h('h3', 'Backup e restauração'), h('p', 'O backup completo contém ', h('b', 'segredos do mestre'), '. Guarde-o em local seguro e não entregue aos jogadores.'),
          h('div.row', h('button.btn.primary', { onclick: () => doBackup(null) }, icon('chest'), 'Backup completo (tudo)'), c ? h('button.btn', { onclick: () => doBackup(c.id) }, 'Backup desta campanha') : null),
          h('div.row', { style: { marginTop: '.6rem' } }, h('button.btn', { onclick: async () => { const f = await TI.ui.pickFile('.json,application/json'); if (f) importFlow(f); } }, 'Importar / restaurar arquivo…')),
          h('p.src', 'Importação: valida formato, versão e checksum; mostra prévia; cria backup automático antes de aplicar; nunca sobrescreve em silêncio.')),
        c && gm ? h('div.panel', h('h3', 'Pacote público para jogadores'), h('p', 'Remove fisicamente segredos, notas privadas, adversários ocultos, mapas sem visão pública derivada, logs técnicos, auditoria e anexos. O modo jogador desta instalação é só visual.'),
          h('label.field', h('span', 'Destinatário'), pubSel), h('div.row', h('button.btn.primary', { onclick: () => doPublic(c.id, pubSel.value || null) }, icon('eye'), 'Exportar pacote público'), h('button.btn', { onclick: () => inspectPublic(c.id, pubSel.value || null) }, 'Inspecionar conteúdo'))) : null,
        h('div.panel', h('h3', 'Preferências'), h('div.stack', pref('sound', 'Sons de dados (sintetizados localmente; desligado por padrão)'), pref('ambient', 'Ambiente sonoro da taverna (ruído suave local)', (on) => TI.ui.toggleAmbient(on)), h('label.field', h('span', 'Volume'), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: state.volume, 'aria-label': 'Volume', oninput: (e) => TI.ui.setVolume(Number(e.target.value)) })), pref('beginner', 'Modo iniciante (dicas contextuais visíveis)'), pref('compact', 'Modo compacto (notebook 1366×768)'), pref('reduceMotion', 'Reduzir animações'),
          h('label.field', h('span', 'Tamanho do texto'), h('select', { onchange: (e) => { state.fontScale = Number(e.target.value); TI.ui.savePrefs(); TI.views.render(); } }, [[0.9, '90%'], [1, '100%'], [1.1, '110%'], [1.25, '125%'], [1.4, '140%']].map(([v, l]) => h('option', { value: v, selected: state.fontScale === v }, l)))))),
        h('div.panel', h('h3', 'Diagnóstico'), diag, h('div.row', h('button.btn.sm', { onclick: async () => toast((await db.persist()) ? 'Armazenamento persistente concedido.' : 'O navegador não concedeu armazenamento persistente (os dados continuam salvos, mas podem ser limpos sob pressão de espaço).', 'ok') }, 'Pedir armazenamento persistente')),
          h('h4', 'Atalhos'), h('p', h('small', 'R rolar · N próximo turno · M Mesa do Mestre · C Combate · Ctrl+Z desfazer · Ctrl+Y refazer · Ctrl+K busca · Esc fecha diálogos · setas/+/− no mapa.')))),
      h('div.panel', h('h3', 'Zona de cuidado'), h('div.row',
        h('button.btn.danger', { onclick: deleteDemo }, 'Excluir campanha de demonstração'),
        h('button.btn.danger', { onclick: resetAll }, 'Apagar todos os dados locais…'))));
  } });

  async function doBackup(campId) {
    const b = await TI.io.fullBackup(campId); const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    TI.ui.download(`taverna-backup-${campId ? 'campanha' : 'completo'}-${stamp}.json`, JSON.stringify(b));
    toast(`Backup gerado: ${b.manifest.records} registros, ${b.manifest.blobs} anexos.`, 'ok');
  }
  function doPublic(campId, playerId) {
    const snap = TI.io.publicSnapshot(campId, { playerId });
    TI.ui.download(`taverna-publico-${playerId ? 'jogador' : 'grupo'}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(snap, null, 1));
    toast(`Pacote público: ${snap.records.length} registros.`, 'ok');
  }
  function inspectPublic(campId, playerId) {
    const snap = TI.io.publicSnapshot(campId, { playerId }); const txt = JSON.stringify(snap, null, 1);
    const sentinel = /SEGREDO_TESTE_NAO_EXPORTAR/.test(txt);
    modal('Conteúdo bruto do pacote público', h('div.stack', h('p', `${snap.records.length} registros · ${Math.round(txt.length / 1024)} KB · `, sentinel ? badge('ATENÇÃO: sentinela encontrada', 'err') : badge('sentinela de teste ausente', 'ok')), h('pre.calc', { style: { maxHeight: '60vh', overflow: 'auto' } }, txt.slice(0, 200000))), [], { wide: true });
  }

  /** Fluxo de importação: valida → prévia → backup automático → merge/replace confirmado. */
  async function importFlow(file) {
    let obj; try { if (file.size > 300 * 1024 * 1024) throw new Error('arquivo grande demais'); obj = JSON.parse(await file.text()); } catch (e) { toast('Arquivo inválido: ' + e.message + '. Nenhum dado foi alterado.', 'err'); return; }
    const errs = TI.io.validateBackup(obj);
    if (errs.length) { modal('Importação recusada', h('div.stack', h('p', 'O arquivo não foi importado e seus dados continuam intactos.'), h('ul', errs.map(e => h('li', e))))); return; }
    if (obj.format === TI.io.PUBLIC_FORMAT) {
      if (!await TI.ui.confirmDlg('Pacote público', `Importar pacote público com ${obj.records.length} registros como campanha de jogador (somente o conteúdo autorizado)?`, 'Importar')) return;
      await TI.io.importPublic(obj); toast('Pacote público importado.', 'ok'); TI.views.render(); return;
    }
    const ck = await TI.io.verifyChecksum(obj);
    const camps = obj.payload.records.filter(r => r.type === 'campaign');
    const existing = camps.filter(cp => db.raw(cp.id));
    const body = h('div.stack', h('p', `Exportado em ${TI.ui.fmtDate(obj.exportedAt)} · ${obj.manifest.records} registros · ${obj.manifest.blobs} anexos · escopo ${obj.scope}`),
      h('p', 'Checksum: ', ck === true ? badge('confere', 'ok') : ck === false ? badge('NÃO confere (arquivo alterado ou corrompido)', 'err') : badge('não verificável neste contexto', 'warn')),
      h('p', 'Campanhas: ', camps.map(cp => cp.name).join(', ') || '—'), existing.length ? h('p.alert', `${existing.length} campanha(s) já existem aqui com os mesmos IDs.`) : null,
      h('p.src', 'Antes de aplicar, um backup completo do estado atual será baixado automaticamente.'));
    modal('Prévia da importação', body, [
      h('button.btn', { onclick: closeModal }, 'Cancelar'),
      existing.length ? h('button.btn', { onclick: () => apply('merge') }, 'Mesclar (mantém registros locais mais novos)') : null,
      h('button.btn.primary', { onclick: () => apply(existing.length ? 'replace' : 'merge') }, existing.length ? 'Substituir campanhas' : 'Importar')], { wide: true });
    async function apply(mode) {
      if (ck === false && !await TI.ui.confirmDlg('Checksum divergente', 'O arquivo parece alterado. Importar mesmo assim?', 'Importar', true)) return;
      closeModal();
      try { const pre = await TI.io.fullBackup(null); TI.ui.download(`taverna-backup-antes-da-importacao-${Date.now()}.json`, JSON.stringify(pre)); } catch (e) { if (!await TI.ui.confirmDlg('Backup prévio falhou', 'Não foi possível gerar o backup prévio. Continuar?', 'Continuar', true)) return; }
      try { const r = await TI.io.restore(obj, mode); toast(`Importação concluída: ${r.written} registros gravados, ${r.deleted} removidos.`, 'ok'); if (camps[0]) { state.campaignId = camps[0].id; TI.ui.savePrefs(); } go('salao'); }
      catch (e) { toast('Falha na importação: ' + e.message + '. Use o backup prévio para restaurar.', 'err'); }
    }
  }

  async function deleteDemo() {
    const demo = db.all('campaign').find(c => c.demo); if (!demo) return toast('Não há campanha de demonstração.', 'warn');
    if (!await TI.ui.confirmDlg('Excluir demonstração', 'Remove somente a campanha DEMO e seus registros. Campanhas reais não são afetadas.', 'Excluir', true)) return;
    const ids = db.all().filter(r => r.id === demo.id || r.campaignId === demo.id).map(r => r.id);
    await db.bulkReplace([], ids); if (state.campaignId === demo.id) { state.campaignId = null; TI.ui.savePrefs(); } toast('Demonstração removida.', 'ok'); go('entrada');
  }
  async function resetAll() {
    const v = await TI.ui.promptDlg('Apagar tudo', 'Isto apaga TODAS as campanhas deste navegador e não pode ser desfeito. Digite APAGAR para confirmar (faça um backup antes!).', '');
    if (v !== 'APAGAR') return toast('Cancelado.', 'ok');
    const ids = db.all().map(r => r.id); await db.bulkReplace([], ids); for (const b of await db.allBlobs()) await db.delBlob(b.id);
    state.campaignId = null; TI.ui.savePrefs(); toast('Dados locais apagados.', 'ok'); go('entrada');
  }

  Object.assign(TI.views, { importFlow });
})(typeof self !== 'undefined' ? self : globalThis);
