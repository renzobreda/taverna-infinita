/* Taverna Infinita online — ala "Mesa Online": conta, publicar, convidar, entrar e atribuir fichas. */
(function (root) {
  'use strict';
  const TI = root.TI, { h, state, toast, go, clear } = TI.ui, db = TI.db, on = () => TI.online;

  let creating = false, role = null, drawnSig = null, drawnNames = [];
  const sigOf = (mine, lists) => mine.map((m, i) => m.id + ':' + (lists[i] || []).map(p => p.user_id + '=' + (p.actor_id || '')).join(',')).join('|');
  const field = (label, attrs) => { const input = h('input', { 'aria-label': label, ...attrs }); return { input, el: h('label.field', h('span', label), input), get v() { return input.value.trim(); } }; };

  function render() {
    const box = h('div');
    const redraw = () => draw().catch(e => { console.error(e); toast(e.message, 'err'); clear(box); box.append(TI.ui.pageHead('Mesa Online'), h('div.panel', h('h2', 'Não consegui carregar'), h('p', e.message), h('div.row', h('button.btn.primary', { onclick: () => { role = null; redraw(); } }, 'Tentar de novo'), h('button.btn', { onclick: () => { on().signOut(); role = null; redraw(); } }, 'Sair da conta')))); });
    const draw = async () => {
      const parts = [TI.ui.pageHead('Mesa Online', 'Jogue com seu grupo, com a campanha salva na nuvem.')];
      const show = () => { clear(box); box.append(...parts); };
      if (!on().enabled()) { parts.push(h('div.panel', h('p', 'O modo online ainda não foi configurado. O app segue funcionando só neste navegador.'))); return show(); }
      const run = (fn, ok) => async () => { try { await fn(); if (ok) toast(ok, 'ok'); await draw(); } catch (e) { toast(e.message, 'err'); } };
      const need = (cond, msg) => { if (!cond) throw new Error(msg); };

      if (!on().user) {
        const nick = field('Apelido (é o que o grupo vê)', { maxlength: 30, autocomplete: 'nickname' });
        const email = field('E-mail', { type: 'email', autocomplete: 'email' });
        const pass = field('Senha (mínimo 6 caracteres)', { type: 'password', autocomplete: creating ? 'new-password' : 'current-password' });
        const again = field('Repita a senha', { type: 'password', autocomplete: 'new-password' });
        const submit = run(async () => {
          if (!creating) return on().signIn(email.v, pass.input.value);
          need(nick.v.length >= 2, 'Escolha um apelido com pelo menos 2 letras.');
          need(pass.input.value === again.input.value, 'As senhas não são iguais.');
          await on().signUp(email.v, pass.input.value, nick.v);
        });
        parts.push(h('form.panel', { onsubmit: (e) => { e.preventDefault(); submit(); } },
          h('h2', creating ? 'Criar conta' : 'Entrar'),
          creating ? nick.el : null, email.el, pass.el, creating ? again.el : null,
          h('div.row', h('button.btn.primary', { type: 'submit' }, creating ? 'Criar minha conta' : 'Entrar'),
            h('button.btn', { type: 'button', onclick: () => { creating = !creating; redraw(); } }, creating ? 'Já tenho conta' : 'Criar conta nova'))));
        return show();
      }

      if (!on().user.nick) {
        const nick = field('Apelido (é o que o grupo vê)', { maxlength: 30 });
        parts.push(h('div.panel', h('h2', 'Como o grupo vai te chamar?'), nick.el,
          h('button.btn.primary', { onclick: run(async () => { need(nick.v.length >= 2, 'Use pelo menos 2 letras.'); await on().setNick(nick.v); }) }, 'Salvar apelido')));
        return show();
      }

      parts.push(h('div.panel', h('p', 'Olá, ', h('b', on().user.nick), on().status ? ' · ' + on().status : ''),
        h('div.row', h('button.btn' + (role === 'mestre' ? '.primary' : ''), { onclick: () => { role = 'mestre'; redraw(); } }, 'Sou o mestre'),
          h('button.btn' + (role === 'jogador' ? '.primary' : ''), { onclick: () => { role = 'jogador'; redraw(); } }, 'Sou jogador'),
          h('button.btn.sm', { onclick: run(() => { on().signOut(); role = null; }) }, 'Sair da conta'))));
      const open = (localId, mode, path) => { state.campaignId = localId; state.mode = mode; TI.ui.savePrefs(); go(path); };

      if (role === 'mestre') {
        const mine = await on().mine(), sigLists = [];
        for (const m of mine) {
          const linked = on().link(m.local_id) && db.get(m.local_id);
          const sec = h('div.panel', h('h2', m.name), h('p', 'Código da campanha: ', h('b', m.invite_code)),
            h('button.btn.primary', { onclick: run(async () => { await on().openAsMaster(m); open(m.local_id, 'mestre', 'mesa'); }) }, 'Abrir mesa'));
          if (linked) {
            const players = await on().members(m.id), others = await on().coMasters(m.id), pcs = db.all('actor', m.local_id).filter(a => a.category === 'aventureiro');
            sigLists[mine.indexOf(m)] = players;
            if (others.length) sec.appendChild(h('p', 'Co-mestres: ' + others.map(o => o.name).join(', ')));
            sec.appendChild(h('h3', 'Jogadores'));
            sec.appendChild(players.length ? h('ul.log', players.map(p => {
              const sel = h('select', { 'aria-label': 'Ficha de ' + p.name, onchange: run(async () => { await on().assign(m.id, p.user_id, sel.value); await on().tick(m.local_id); }, 'Ficha atribuída.') },
                h('option', { value: '' }, '— sem ficha —'), pcs.map(a => h('option', { value: a.id, selected: a.id === p.actor_id }, a.name)));
              return h('li', p.name, ' ', sel);
            })) : h('p.muted', 'Nenhum jogador entrou ainda. Mande o código para o grupo. Quando alguém entrar, esta lista atualiza sozinha e uma ficha em branco é criada para ele.'));
          }
          if (m.owner === on().user.id) {
            const key = field('Nova palavra-chave de mestre', { type: 'password', autocomplete: 'off' });
            sec.appendChild(h('details', h('summary', 'Definir ou trocar a palavra-chave de mestre'), key.el,
              h('button.btn.sm', { onclick: run(() => on().setKey(m.id, key.v), 'Palavra-chave salva.') }, 'Salvar')));
          }
          parts.push(sec);
        }
        const linkedMine = mine.filter(m => on().link(m.local_id) && db.get(m.local_id));
        drawnSig = sigOf(linkedMine, linkedMine.map(m => sigLists[mine.indexOf(m)])); drawnNames = linkedMine.flatMap(m => sigLists[mine.indexOf(m)].map(p => p.user_id + '|' + p.name));

        const name = field('Nome da campanha', { maxlength: 80 }), key = field('Palavra-chave de mestre (mínimo 6)', { type: 'password', autocomplete: 'off' });
        const c = TI.ui.campaign();
        const local = c && !c.imported && !mine.some(m => m.local_id === c.id) ? c : null;
        parts.push(h('div.panel', h('h2', 'Criar campanha'), name.el, key.el,
          h('p.muted', 'Só quem souber a palavra-chave consegue mestrar junto. Não passe para os jogadores.'),
          h('div.row', h('button.btn.primary', { onclick: run(async () => {
            need(name.v, 'Dê um nome à campanha.'); need(key.v.length >= 6, 'A palavra-chave precisa de pelo menos 6 caracteres.');
            const created = await TI.io.createCampaign({ name: name.v });
            state.campaignId = created.id; state.mode = 'mestre'; TI.ui.savePrefs();
            await on().publish(created.id, key.v);
          }, 'Campanha criada.') }, 'Criar'),
          local ? h('button.btn', { onclick: run(async () => on().publish(local.id, key.v), 'Campanha publicada.') }, 'Publicar “' + local.name + '” com esta palavra-chave') : null)));

        const code = field('Código da campanha', { autocomplete: 'off' }), word = field('Palavra-chave de mestre', { type: 'password', autocomplete: 'off' });
        parts.push(h('div.panel', h('h2', 'Entrar em campanha existente'), code.el, word.el,
          h('button.btn', { onclick: run(async () => { need(code.v && word.v, 'Preencha o código e a palavra-chave.'); await on().joinAsMaster(code.v, word.v); }, 'Você agora é mestre desta campanha.') }, 'Entrar como mestre')));
      }

      if (role === 'jogador') {
        const tables = await on().tables();
        const code = field('Código da campanha', { autocomplete: 'off' });
        parts.push(h('div.panel', h('h2', 'Minhas mesas'),
          tables.length ? tables.map(m => h('p', h('button.btn.primary', { onclick: run(async () => { on().openAsPlayer(m); open(m.local_id, 'jogador', 'online'); await on().tick(m.local_id); if (db.get(m.local_id)) go('aventureiros'); }) }, 'Abrir “' + m.name + '”'))) : h('p.muted', 'Você ainda não entrou em nenhuma mesa.')),
          h('div.panel', h('h2', 'Entrar em uma mesa'), code.el,
            h('button.btn.primary', { onclick: run(async () => { need(code.v, 'Digite o código.'); await on().join(code.v, on().user.nick); }, 'Você entrou. Abra a mesa em “Minhas mesas”.') }, 'Entrar na mesa')));
      }
      show();
    };
    redraw();
    // atualiza sozinho quando um jogador entra ou ganha ficha (a cada 5 s, sem atrapalhar quem está digitando)
    const watch = setInterval(async () => {
      if (!box.isConnected) { if (!document.getElementById('content') || !document.getElementById('content').contains(box)) clearInterval(watch); return; }
      if (role !== 'mestre' || !on().enabled() || !on().user || document.hidden || document.getElementById('overlay')) return;
      const ae = document.activeElement; if (ae && box.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) return;
      try {
        const mine = (await on().mine()).filter(m => on().link(m.local_id) && db.get(m.local_id));
        const lists = await Promise.all(mine.map(m => on().members(m.id)));
        const sig = sigOf(mine, lists);
        if (drawnSig === null || sig === drawnSig) return;
        const names = lists.flat().map(p => p.user_id + '|' + p.name), fresh = names.filter(n => !drawnNames.includes(n)).map(n => n.split('|').slice(1).join('|'));
        if (fresh.length) toast(fresh.join(', ') + (fresh.length > 1 ? ' entraram' : ' entrou') + ' na mesa.', 'ok');
        redraw();
      } catch (e) { /* tenta de novo no próximo ciclo */ }
    }, 5000);
    return box;
  }
  TI.ui.route('online', { title: 'Mesa Online', render });
})(typeof self !== 'undefined' ? self : globalThis);
