/* Protótipo Fase 04 — JS vanilla, sem dependências, sem backend. Dados fictícios. */
(function(){
'use strict';
var KEY='ti_proto04_v1';
var reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function I(n){return '<svg class="ic" aria-hidden="true"><use href="#i-'+n+'"/></svg>'}
function def(){return {
 role:'mestre',view:'entrada',camp:'lanterna',sel:'mira',fichaId:'mira',round:3,turn:1,open:null,fav:{'criar-fogo':1},filter:'todas',
 camps:[{id:'lanterna',n:'A Última Lanterna (fictícia)',p:3,last:'Sessão 2 — Uivos na mata',own:0},{id:'mares',n:'Marés de Cinza (fictícia)',p:4,last:'Sessão 7 — O farol vazio',own:0}],
 chars:[
  {id:'ilsa',n:'Ilsa Vaurenne',r:'Batedora',own:'Jogadora A',pv:10,pm:10,pf:11,pfm:11,ini:14,c:[],d:[9,10,'—'],sk:[['Furtividade',13],['Arco',14],['Rastreamento',12]]},
  {id:'mira',n:'Mira Tessaly',r:'Aprendiz de magia',own:'Jogadora C',pv:6,pm:9,pf:10,pfm:10,ini:12,c:[{n:'Atordoada',t:2}],d:[8,'—','—'],sk:[['Percepção',13],['Vontade',13],['Furtividade',11],['Cajado',11]]},
  {id:'bertrand',n:'Bertrand do Escudo',r:'Guarda',own:'Jogador B',pv:13,pm:13,pf:12,pfm:12,ini:11,c:[],d:[8,10,12],sk:[['Escudo',12],['Espada',13],['Intimidação',11]]},
  {id:'lobo',n:'Lobo Cinzento',r:'Adversário',own:'Mestre',foe:1,pv:8,pm:11,pf:0,pfm:0,ini:10,c:[],d:[8,'—','—'],sk:[['Mordida',12]]}],
 spells:[{id:'luz',n:'Luz',s:'L/T',cost:1,tm:'1 seg.',du:'1 min.',nh:12,tx:'Uma luz fria nasce na palma e ilumina o corredor até onde a vista alcança.'},
  {id:'criar-fogo',n:'Criar Fogo',s:'Fogo',cost:2,tm:'1 seg.',du:'1 min.',nh:12,tx:'Uma chama pequena nasce na ponta dos dedos e dura enquanto o mago a sustenta.'},
  {id:'passo-leve',n:'Passo Leve (fictícia)',s:'Movimento',cost:2,tm:'1 seg.',du:'5 min.',nh:11,tx:'Os pés deixam de procurar o chão e o corpo aprende a ser vento.'}],
 inv:[{id:'i1',n:'Cajado',w:4,l:'Equipado'},{id:'i2',n:'Mochila',w:2,l:'Equipado'},{id:'i3',n:'Adaga',w:1,l:'Cinto'},{id:'i4',n:'Lanterna',w:2,l:'Cinto'},{id:'i5',n:'Poções de cura ×2',w:1,l:'Cinto'},{id:'i6',n:'Pergaminhos',w:1,l:'Mochila'},{id:'i7',n:'Rações',w:3,l:'Mochila'},{id:'i8',n:'Corda',w:5,l:'Mochila'}],
 props:[{id:'p1',who:'Doran Alto-Pé',tx:'quer adicionar “Corda de seda” ao inventário',k:'item'},{id:'p2',who:'Ilsa Vaurenne',tx:'pede PV −2 por uma queda',k:'dano',tgt:'ilsa',v:-2}],
 notes:'Cena: estrada molhada, o lobo cerca o grupo. Lembrar: a lanterna de Mira ilumina 4 hexes.',
 log:[{t:'Sessão iniciada (protótipo)'}],undo:[]}}
var S=load();
function load(){try{var s=localStorage.getItem(KEY);if(s){var o=JSON.parse(s);if(o&&o.chars)return o}}catch(e){}return def()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}var el=document.getElementById('saved');if(el)el.innerHTML='<i></i>Salvo'}
function C(id){return S.chars.filter(function(c){return c.id===id})[0]}
function order(){return S.chars.slice().sort(function(a,b){return b.ini-a.ini})}
function me(){return C('mira')}
var ROUTES={mestre:[['mesa','Mesa do Mestre','hall'],['combate','Combate','sword'],['ficha','Gente','person'],['grimorio','Grimório','flask'],['inventario','Inventário','bag']],
 jogador:[['ficha','Minha ficha','person'],['combate','Combate','sword'],['inventario','Inventário','bag'],['grimorio','Grimório','flask']]};
var TABS={mestre:[['mesa','Mesa','hall'],['combate','Combate','sword'],['ficha','Gente','person'],['grimorio','Grimório','flask'],['@rolar','Rolar','dice']],
 jogador:[['ficha','Ficha','person'],['combate','Combate','sword'],['inventario','Itens','bag'],['grimorio','Grimório','flask'],['@rolar','Rolar','dice']]};
/* ---------- util de estado ---------- */
function snap(){S.undo.push(JSON.stringify({chars:S.chars,inv:S.inv,round:S.round,turn:S.turn,props:S.props}));if(S.undo.length>20)S.undo.shift()}
function logAdd(t){S.log.unshift({t:t});if(S.log.length>40)S.log.pop()}
var prevW={};
function bar(v,m,cls,key){var p=m?Math.max(0,Math.min(100,Math.round(100*v/m))):0;var from=prevW[key]!=null?prevW[key]:p;prevW[key]=p;return '<div class="bar '+(cls||'')+'" role="img" aria-label="'+v+' de '+m+'" data-key="'+key+'"><i style="width:'+from+'%" data-to="'+p+'"></i></div>'}
function chance(nh){var t=[0.5,1.9,4.6,9.3,16.2,25.9,37.5,50.0,62.5,74.1,83.8,90.7,95.4,98.1,99.5,100];return nh<3?0:nh>=18?100:t[nh-3]}
function band(c){var r=c.pv/c.pm;return r>.66?['Ileso','okc']:r>.33?['Ferido','warn']:['Gravemente ferido','dmg']}
function perm(id){return S.role==='mestre'||id==='mira'}
/* ---------- toast e flutuantes ---------- */
var tt;
function toast(msg,undo){var b=document.getElementById('toast');b.innerHTML='<div class="toast" role="status"><span>'+msg+'</span>'+(undo?'<button class="btn sm" data-act="undo">Desfazer</button>':'')+'</div>';clearTimeout(tt);tt=setTimeout(function(){b.innerHTML=''},5000)}
function floatAt(sel,txt,col){var el=document.querySelector(sel);if(!el)return;var r=el.getBoundingClientRect(),f=document.createElement('div');f.className='float';f.textContent=txt;f.style.color=col;f.style.left=(r.right-40)+'px';f.style.top=(r.top-6)+'px';document.body.appendChild(f);
 if(reduce||!f.animate){setTimeout(function(){f.remove()},1800);return}
 f.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-26px)'}],{duration:700,easing:'ease-out'}).onfinish=function(){f.remove()}}
/* ---------- mutações ---------- */
function hp(id,k,d){var c=C(id);if(!c||!perm(id))return;var max=k==='pv'?c.pm:c.pfm,old=c[k];snap();c[k]=Math.max(0,Math.min(max,old+d));var real=c[k]-old;
 logAdd((k==='pv'?'PV':'PF')+' de '+c.n+': '+(real>=0?'+':'−')+Math.abs(real)+' ('+c[k]+'/'+max+')');save();render(function(){floatAt('[data-key="'+k+'-'+id+'"]',(real>=0?'+':'−')+Math.abs(real),real<0?'var(--bad)':'var(--ok)')});
 toast((k==='pv'?'PV':'PF')+' '+(real>=0?'+':'−')+Math.abs(real)+' em '+esc(c.n),true)}
function next(){snap();var o=order(),cur=o[S.turn%o.length];
 cur.c=cur.c.filter(function(x){x.t--;if(x.t<=0){logAdd(x.n+' terminou em '+cur.n);return false}return true});
 S.turn++;if(S.turn>=o.length){S.turn=0;S.round++}logAdd('Turno de '+order()[S.turn].n+' · rodada '+S.round);save();render();toast('Turno de '+esc(order()[S.turn].n),true)}
/* ---------- rolagem ---------- */
function rnd(){var a=new Uint32Array(3);crypto.getRandomValues(a);return [].map.call(a,function(x){return x%6+1})}
function rollSheet(label,nh){var dlg=document.getElementById('sheet');
 dlg.innerHTML='<div class="in"><div style="display:flex;justify-content:space-between;align-items:center"><h2 class="t" style="font-size:22px">'+esc(label)+'</h2><button class="ib" data-act="close" aria-label="Fechar">'+I('x')+'</button></div>'+
 '<div class="k">NH <span class="num" id="rnh">'+nh+'</span> · chance <span class="num" id="rch">'+chance(nh)+'%</span></div>'+
 '<label class="k" for="rmod">Modificador</label><div class="step"><button class="btn" data-act="mod" data-d="-1" aria-label="Menos 1">−</button><input id="rmod" type="number" value="0" inputmode="numeric" aria-label="Modificador"><button class="btn" data-act="mod" data-d="1" aria-label="Mais 1">+</button></div>'+
 '<div class="dice" id="rdice" aria-hidden="true"><div class="die">?</div><div class="die">?</div><div class="die">?</div></div>'+
 '<div class="res" id="rres" role="status" aria-live="polite">Toque em Rolar.</div><div class="k">Resultado sorteado antes da animação. Críticos: regra GURPS a validar, não aplicada.</div>'+
 '<div class="acts"><button class="btn pri" data-act="dorol" data-nh="'+nh+'" data-label="'+esc(label)+'">'+I('dice')+'Rolar 3d6</button><button class="btn" data-act="close">Fechar</button></div></div>';
 dlg.className='sheet';if(!dlg.open)dlg.showModal()}
function doRoll(label,nh0){var mod=parseInt(document.getElementById('rmod').value,10)||0,nh=nh0+mod,r=rnd(),t=r[0]+r[1]+r[2],els=document.getElementById('rdice').children,out=document.getElementById('rres');
 document.getElementById('rnh').textContent=nh;document.getElementById('rch').textContent=chance(nh)+'%';
 function fin(){for(var i=0;i<3;i++)els[i].textContent=r[i];var ok=t<=nh,m=Math.abs(nh-t);out.innerHTML='3d6 = '+t+' · '+(ok?'<span style="color:var(--ok)">Sucesso por '+m+'</span>':'<span style="color:var(--bad)">Falha por '+m+'</span>');logAdd(label+': 3d6='+t+' vs NH '+nh+' → '+(ok?'sucesso por ':'falha por ')+m);save();var l=document.querySelectorAll('[data-logs]');[].forEach.call(l,function(x){x.innerHTML=logHtml()})}
 if(reduce||!els[0].animate){fin();return}
 var n=0;[].forEach.call(els,function(el,i){el.textContent='·';el.animate([{transform:'translateY(0) rotate(0)'},{transform:'translateY(-18px) rotate(240deg)'},{transform:'translateY(0) rotate(360deg)'}],{duration:520+i*70,easing:'cubic-bezier(.2,0,0,1)'}).onfinish=function(){el.textContent=r[i];if(++n===3)fin()}})}
/* ---------- sheets ---------- */
function sheet(html){var d=document.getElementById('sheet');d.innerHTML='<div class="in">'+html+'</div>';d.className='sheet';if(!d.open)d.showModal()}
function closeSheet(){var d=document.getElementById('sheet');if(d.open)d.close()}
function logHtml(){return '<ul class="log">'+S.log.slice(0,14).map(function(l){return '<li>'+esc(l.t)+'</li>'}).join('')+'</ul>'}
function menuSheet(){sheet('<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="t" style="font-size:22px">Mais</h2><button class="ib" data-act="close" aria-label="Fechar">'+I('x')+'</button></div>'+
 '<div class="mode" role="group" aria-label="Modo de interface"><button data-act="role" data-r="mestre" aria-pressed="'+(S.role==='mestre')+'">Mestre</button><button data-act="role" data-r="jogador" aria-pressed="'+(S.role==='jogador')+'">Jogador</button></div>'+
 '<div class="acts"><a class="btn" href="#campanhas" data-act="close">'+I('map')+'Campanhas</a><a class="btn" href="#entrada" data-act="close">Entrada</a><button class="btn" data-act="log">Histórico</button><button class="btn dng" data-act="reset">Reiniciar protótipo</button></div>'+
 '<label class="k"><input type="checkbox" id="rm" '+(document.body.classList.contains('reduce')?'checked':'')+'> Reduzir animações</label>')}
/* ---------- telas ---------- */
function shell(title,sub,body,ctx){var role=S.role,nav=ROUTES[role],tabs=TABS[role];var cur=S.view;
 return '<aside class="rail" aria-label="Navegação"><button class="brand" data-act="goto" data-v="campanhas">'+I('lantern')+'TAVERNA</button><div class="lbl" style="padding:0 12px 6px">'+(role==='mestre'?'Mestre':'Jogador')+'</div>'+
 nav.map(function(n){return '<a href="#'+n[0]+'" '+(cur===n[0]?'aria-current="page"':'')+'>'+I(n[2])+n[1]+'</a>'}).join('')+'<div class="sp"></div><div class="mode" role="group" aria-label="Modo de interface"><button data-act="role" data-r="mestre" aria-pressed="'+(role==='mestre')+'">Mestre</button><button data-act="role" data-r="jogador" aria-pressed="'+(role==='jogador')+'">Jogador</button></div><button class="lk" data-act="goto" data-v="campanhas">'+I('map')+'Campanhas</button><button class="lk" data-act="menu">'+I('menu')+'Mais</button></aside>'+
 '<div class="main"><header class="top"><button class="ib mob-only" data-act="menu" aria-label="Menu" style="display:none">'+I('menu')+'</button><h1 class="t">'+title+'<span class="sub">'+sub+'</span></h1><span class="saved" id="saved"><i></i>Salvo</span><button class="btn sm logbtn" data-act="log">'+I('scroll')+'Histórico</button><button class="btn sm desk-only" data-act="rolar">'+I('dice')+'Rolar <span class="k">R</span></button></header>'+
 '<div class="content">'+body+'<aside class="logcol panel" aria-label="Histórico"><span class="lbl">Histórico</span><div data-logs>'+logHtml()+'</div></aside></div></div>'+
 '<nav class="tabs" aria-label="Seções">'+tabs.map(function(t){return t[0][0]==='@'?'<button data-act="rolar">'+I(t[2])+t[1]+'</button>':'<a href="#'+t[0]+'" '+(cur===t[0]?'aria-current="page"':'')+'>'+I(t[2])+t[1]+'</a>'}).join('')+'</nav>'}
function vEntrada(){return '<div class="hero"><div class="in"><span class="chip warn">Protótipo da Fase 04 · dados fictícios</span><h1 class="t">Taverna Infinita</h1><p>Uma mesa para contar histórias à luz de uma lanterna. Entre como quem conduz a noite ou como quem a atravessa.</p><div class="acts"><button class="btn pri" data-act="enter" data-r="mestre">'+I('lantern')+'Entrar como Mestre</button><button class="btn" data-act="enter" data-r="jogador">'+I('person')+'Entrar como Jogador</button></div><div class="bnr">Sem backend: o progresso fica só neste navegador. A sincronização online existe no produto e volta na integração.</div></div></div>'}
function vCampanhas(){var rows=S.camps.map(function(c){return '<div class="row camp"><div><div class="nm">'+esc(c.n)+'</div><div class="k">'+c.p+' jogadores · última: '+esc(c.last)+'</div></div><div class="acts">'+(c.own?'<button class="btn sm dng" data-act="delcamp" data-id="'+c.id+'">Excluir</button>':'')+'<button class="btn pri sm" data-act="open" data-id="'+c.id+'">Abrir</button></div></div>'}).join('');
 return '<div class="main" style="min-height:100vh"><header class="top"><h1 class="t">Campanhas<span class="sub">'+(S.role==='mestre'?'Você é o mestre':'Você é jogador')+'</span></h1><div class="mode" style="margin:0;min-width:200px" role="group" aria-label="Modo"><button data-act="role" data-r="mestre" aria-pressed="'+(S.role==='mestre')+'">Mestre</button><button data-act="role" data-r="jogador" aria-pressed="'+(S.role==='jogador')+'">Jogador</button></div></header><div class="content"><section class="panel"><span class="lbl">Suas mesas</span>'+rows+(S.role==='mestre'?'<div style="padding-top:14px"><button class="btn" data-act="newcamp">'+I('plus')+'Nova campanha</button></div>':'<div class="bnr" style="margin-top:12px">Para criar uma campanha, entre como mestre.</div>')+'</section></div></div>'}
function vMesa(){var party=S.chars.filter(function(c){return !c.foe});
 return '<div class="two"><div class="stack"><section class="panel"><span class="lbl">Grupo</span>'+party.map(function(c){return '<button class="row" style="grid-template-columns:1fr 120px" data-act="gente" data-id="'+c.id+'"><div><div class="nm">'+esc(c.n)+'</div><div class="k">'+esc(c.r)+' · '+esc(c.own)+(c.c.length?' · '+esc(c.c.map(function(x){return x.n}).join(', ')):'')+'</div></div><div><div class="k num">PV '+c.pv+'/'+c.pm+' · PF '+c.pf+'/'+c.pfm+'</div>'+bar(c.pv,c.pm,c.pv/c.pm<.34?'low':'','m-'+c.id)+'</div></button>'}).join('')+'</section>'+
 '<section class="panel"><span class="lbl">Cena</span><label class="sr" for="notes">Notas da cena</label><textarea id="notes" data-act="notes">'+esc(S.notes)+'</textarea></section></div>'+
 '<div class="stack"><section class="panel"><span class="lbl">Combate</span><div class="big t" style="font-family:var(--f-title)">Rodada '+S.round+'</div><div class="k" style="margin-bottom:10px">Vez de '+esc(order()[S.turn%S.chars.length].n)+'</div><div class="acts"><a class="btn pri" href="#combate">'+I('sword')+'Abrir combate</a><button class="btn" data-act="next">Próximo turno</button></div></section>'+
 '<section class="panel"><span class="lbl">Propostas dos jogadores ('+S.props.length+')</span>'+(S.props.length?S.props.map(function(p){return '<div class="row" style="grid-template-columns:1fr auto"><div><b>'+esc(p.who)+'</b> <span class="mut">'+esc(p.tx)+'</span></div><div class="acts"><button class="btn sm pri" data-act="prop" data-id="'+p.id+'" data-ok="1">Aprovar</button><button class="btn sm" data-act="prop" data-id="'+p.id+'">Recusar</button></div></div>'}).join(''):'<div class="empty">Nenhuma proposta pendente. Quando um jogador pedir algo, aparece aqui.</div>')+'</section></div></div>'}
function vCombate(){var o=order(),mestre=S.role==='mestre',cur=o[S.turn%o.length],sel=C(S.sel)||cur;
 var list=o.map(function(c,i){var b=band(c),hide=S.role==='jogador'&&c.foe;return '<button class="row'+(i===S.turn%o.length?' act':'')+'" style="grid-template-columns:24px 1fr 130px auto" data-act="select" data-id="'+c.id+'"><span class="turnmk">'+(i===S.turn%o.length?I('lantern'):'')+'</span><div><div class="nm">'+esc(c.n)+'</div><div class="k">'+esc(c.r)+(c.c.length?' · '+esc(c.c.map(function(x){return x.n+' '+x.t}).join(', ')):'')+'</div></div><div>'+(hide?'<span class="chip '+b[1]+'">'+b[0]+'</span>':'<div class="k num">PV '+c.pv+'/'+c.pm+'</div>'+bar(c.pv,c.pm,c.pv/c.pm<.34?'low':'','c-'+c.id))+'</div><span class="k num">Iní '+c.ini+'</span></button>'}).join('');
 var hide=S.role==='jogador'&&sel.foe;
 var det='<h2 class="t" style="font-size:26px">'+esc(sel.n)+'</h2><div class="k">'+esc(sel.r)+' · '+esc(sel.own)+'</div>'+(hide?'<div style="margin:12px 0"><span class="chip '+band(sel)[1]+'">'+band(sel)[0]+'</span></div><div class="bnr">O mestre não revela os PV exatos de adversários.</div>':
 '<div class="stat" style="margin-top:12px"><div class="line"><span class="lbl">PV</span><span class="big">'+sel.pv+' / '+sel.pm+'</span></div>'+bar(sel.pv,sel.pm,sel.pv/sel.pm<.34?'low':'','pv-'+sel.id)+'</div>'+(sel.pfm?'<div class="stat" style="margin-top:10px"><div class="line"><span class="lbl">PF</span><span class="big">'+sel.pf+' / '+sel.pfm+'</span></div>'+bar(sel.pf,sel.pfm,'pf','pf-'+sel.id)+'</div>':'')+
 '<div style="margin:12px 0;display:flex;gap:6px;flex-wrap:wrap">'+(sel.c.length?sel.c.map(function(x){return '<span class="chip warn">'+I('hourglass')+esc(x.n)+' · '+x.t+' turnos</span>'}).join(''):'<span class="k">Sem condições.</span>')+'</div>');
 var acts=mestre?'<div class="acts"><button class="btn pri" data-act="dmgsheet" data-id="'+sel.id+'">'+I('sword')+'Dano / cura</button><button class="btn" data-act="condsheet" data-id="'+sel.id+'">Condição</button><button class="btn" data-act="next">Próximo turno</button></div>':(sel.id==='mira'?'<div class="acts"><a class="btn pri" href="#ficha">Abrir minha ficha</a></div>':'<div class="bnr">Aguardando o mestre conduzir o turno.</div>');
 return '<div class="two"><section class="panel"><span class="lbl">Iniciativa · rodada '+S.round+'</span>'+list+'</section><section class="panel" aria-label="Detalhe">'+det+acts+'</section></div>'}
function stepper(c,k,l,ic){var max=k==='pv'?c.pm:c.pfm,v=c[k];var can=perm(c.id);
 return '<div class="panel"><div class="stat"><div class="line"><span class="lbl" style="display:flex;gap:6px;align-items:center">'+I(ic)+l+'</span><span class="big">'+v+' <span class="k">/ '+max+'</span></span></div>'+bar(v,max,k==='pv'?(v/max<.34?'low':''):'pf',k+'-'+c.id)+'</div>'+
 (can?'<div class="step" style="margin-top:12px"><button class="btn" data-act="hp" data-k="'+k+'" data-id="'+c.id+'" data-d="-1" aria-label="'+l+' menos 1">−</button><div class="quick"><button class="chip" data-act="hp" data-k="'+k+'" data-id="'+c.id+'" data-d="-3">−3</button><button class="chip" data-act="hp" data-k="'+k+'" data-id="'+c.id+'" data-d="3">+3</button></div><button class="btn" data-act="hp" data-k="'+k+'" data-id="'+c.id+'" data-d="1" aria-label="'+l+' mais 1">+</button></div>':'<div class="k" style="margin-top:8px">Somente leitura para você.</div>')+'</div>'}
function vFicha(){var c=S.role==='jogador'?me():(C(S.fichaId)||me());
 var picker=S.role==='mestre'?'<div class="panel"><label class="lbl" for="pick">Personagem</label><select id="pick" data-act="pick">'+S.chars.map(function(x){return '<option value="'+x.id+'"'+(x.id===c.id?' selected':'')+'>'+esc(x.n)+'</option>'}).join('')+'</select></div>':'';
 return '<div class="two"><div class="stack">'+picker+'<div class="panel"><h2 class="t" style="font-size:28px">'+esc(c.n)+'</h2><div class="k">'+esc(c.r)+' · '+esc(c.own)+' · ficha fictícia</div><div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap">'+(c.c.length?c.c.map(function(x){return '<span class="chip warn">'+I('hourglass')+esc(x.n)+' · '+x.t+' turnos</span>'}).join(''):'<span class="k">Sem condições.</span>')+(perm(c.id)?'<button class="chip" data-act="condsheet" data-id="'+c.id+'">+ Condição</button>':'')+'</div></div>'+
 stepper(c,'pv','Pontos de vida','heart')+(c.pfm?stepper(c,'pf','Pontos de fadiga','bolt'):'')+'</div><div class="stack"><div class="panel"><span class="lbl">Defesas</span><div class="def"><div><span class="k">Esquiva</span><b class="num">'+c.d[0]+'</b></div><div><span class="k">Aparar</span><b class="num">'+c.d[1]+'</b></div><div><span class="k">Bloquear</span><b class="num">'+c.d[2]+'</b></div></div></div>'+
 '<div class="panel"><span class="lbl">Perícias · toque em Testar</span>'+c.sk.map(function(s){return '<div class="skill"><span>'+esc(s[0])+'</span><span class="k num pr">'+chance(s[1])+'%</span><button class="btn sm" data-act="test" data-n="'+esc(s[0])+'" data-nh="'+s[1]+'">NH '+s[1]+' · Testar</button></div>'}).join('')+'</div>'+
 '<div class="acts"><a class="btn" href="#inventario">'+I('bag')+'Inventário</a><a class="btn" href="#grimorio">'+I('flask')+'Grimório</a></div></div></div>'}
function vGrimorio(){var c=S.role==='jogador'?me():(C(S.fichaId)||me());
 if(c.id!=='mira')return '<div class="panel"><div class="empty">'+esc(c.n)+' não tem magias neste protótipo. Escolha Mira Tessaly em “Gente”.</div><a class="btn" href="#ficha">Voltar</a></div>';
 var list=S.spells.filter(function(s){return S.filter==='todas'||(S.filter==='favoritas'&&S.fav[s.id])||(S.filter==='castaveis'&&c.pf>=s.cost)});
 return '<div class="stack"><div class="panel"><div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px"><h2 class="t" style="font-size:26px">Grimório de '+esc(c.n)+'</h2><span class="big num">PF '+c.pf+' <span class="k">/ '+c.pfm+'</span></span></div>'+bar(c.pf,c.pfm,'pf','pf-'+c.id)+
 '<div class="acts" style="margin:12px 0" role="group" aria-label="Filtro"><button class="chip'+(S.filter==='todas'?' on':'')+'" data-act="filter" data-f="todas">Todas</button><button class="chip'+(S.filter==='castaveis'?' on':'')+'" data-act="filter" data-f="castaveis">Castáveis agora</button><button class="chip'+(S.filter==='favoritas'?' on':'')+'" data-act="filter" data-f="favoritas">Favoritas</button></div>'+
 (list.length?list.map(function(s){var o=S.open===s.id,can=c.pf>=s.cost;return '<div class="spell"><button class="hd" aria-expanded="'+o+'" data-act="open-s" data-id="'+s.id+'"><span class="nm t" style="font-size:18px">'+esc(s.n)+(S.fav[s.id]?' ★':'')+'</span><span class="chip num">'+s.cost+' PF</span><span class="k">'+(o?'▴':'▾')+'</span></button>'+(o?'<div class="bd"><p class="ink">'+esc(s.tx)+'</p><div class="k">Escola '+esc(s.s)+' · tempo '+s.tm+' · duração '+s.du+' · NH '+s.nh+' · chance '+chance(s.nh)+'% <span class="chip info">valores fictícios, regra a validar</span></div><div class="acts"><button class="btn pri" data-act="cast" data-id="'+s.id+'"'+(can?'':' disabled aria-describedby="why"')+'>'+I('flask')+'Lançar · '+s.cost+' PF</button><button class="btn" data-act="fav" data-id="'+s.id+'">'+(S.fav[s.id]?'Remover favorita':'Favoritar')+'</button></div>'+(can?'':'<div id="why" class="k" style="color:var(--bad)">PF insuficiente: faltam '+(s.cost-c.pf)+'.</div>')+'</div>':'')+'</div>'}).join(''):'<div class="empty">Nenhuma magia neste filtro.</div>')+'</div></div>'}
var LOCS=['Equipado','Cinto','Mochila'];
function level(w,bl){return w<=bl?'Nenhuma':w<=2*bl?'Leve':w<=3*bl?'Média':w<=6*bl?'Pesada':'Muito pesada'}
function vInventario(){var c=S.role==='jogador'?me():(C(S.fichaId)||me());if(c.id!=='mira')return '<div class="panel"><div class="empty">Inventário detalhado só para Mira neste protótipo.</div><a class="btn" href="#ficha">Voltar</a></div>';
 var tot=S.inv.reduce(function(a,i){return a+i.w},0),bl=81/5;
 return '<div class="two"><section class="panel"><h2 class="t" style="font-size:26px;margin-bottom:6px">Inventário de '+esc(c.n)+'</h2>'+LOCS.map(function(l){var it=S.inv.filter(function(i){return i.l===l});return '<div class="group"><h3>'+l+' ('+it.length+')</h3>'+(it.length?it.map(function(i){return '<div class="item"><span>'+esc(i.n)+'</span><span class="k num">'+i.w+' lb</span><button class="btn sm" data-act="move" data-id="'+i.id+'" aria-label="Mover '+esc(i.n)+'">Mover…</button></div>'}).join(''):'<div class="k" style="padding:8px 10px">Vazio.</div>')+'</div>'}).join('')+'</section>'+
 '<section class="panel load" aria-label="Carga"><span class="lbl">Carga</span><div class="big num">'+tot.toFixed(1).replace('.',',')+' lb</div><div class="k">Carga básica (fictícia): '+bl.toFixed(1).replace('.',',')+' lb · nível: <b>'+level(tot,bl)+'</b> <span class="chip info">regra a validar</span></div>'+bar(Math.min(tot,2*bl),2*bl,tot>2*bl?'low':'pf','load')+'<div class="bnr">Mover item: botão “Mover…” (alternativa ao arrastar, que fica opcional no desktop). Proposta de novo item: o jogador envia ao mestre.</div>'+(S.role==='jogador'?'<button class="btn" data-act="propitem">Propor item ao mestre</button>':'')+'</section></div>'}
/* ---------- render ---------- */
var VT={mesa:['Mesa do Mestre','Cena e grupo',vMesa],combate:['Combate','',vCombate],ficha:['Ficha','',vFicha],grimorio:['Grimório','',vGrimorio],inventario:['Inventário','',vInventario]};
function render(after){var app=document.getElementById('app'),ae=document.activeElement,fk=ae&&ae.getAttribute&&ae.getAttribute('data-act')&&(ae.getAttribute('data-act')+'|'+(ae.getAttribute('data-id')||'')+'|'+(ae.getAttribute('data-k')||'')+'|'+(ae.getAttribute('data-d')||'')),sc=window.scrollY;
 if(S.view==='entrada'){app.className='noshell';app.innerHTML=vEntrada();document.title='Taverna Infinita — protótipo';return}
 if(S.view==='campanhas'){app.className='noshell';app.innerHTML=vCampanhas();return}
 var v=VT[S.view]||VT.ficha;if(S.role==='jogador'&&S.view==='mesa')S.view='ficha',v=VT.ficha;
 var sub=S.view==='combate'?'Rodada '+S.round:C('mira')&&S.role==='jogador'?'A Última Lanterna':'A Última Lanterna';
 app.className='has-log';app.innerHTML=shell(v[0],sub,v[2]());
 [].forEach.call(app.querySelectorAll('.bar>i[data-to]'),function(el){var to=el.getAttribute('data-to');if(el.style.width!==to+'%'){requestAnimationFrame(function(){requestAnimationFrame(function(){el.style.width=to+'%'})})}});
 var mb=app.querySelector('.mob-only');if(mb&&matchMedia('(max-width:899px)').matches)mb.style.display='inline-grid';
 window.scrollTo(0,sc);if(fk){var q=[].filter.call(app.querySelectorAll('[data-act]'),function(e){return (e.getAttribute('data-act')+'|'+(e.getAttribute('data-id')||'')+'|'+(e.getAttribute('data-k')||'')+'|'+(e.getAttribute('data-d')||''))===fk})[0];if(q)q.focus({preventScroll:true})}
 if(after)after()}
function route(){var h=location.hash.replace('#','')||'entrada';if(h==='entrada'||h==='campanhas'||VT[h]){S.view=h}else S.view='entrada';if(S.view==='mesa'&&S.role==='jogador')S.view='ficha';render()}
/* ---------- eventos ---------- */
document.addEventListener('click',function(e){var t=e.target.closest('[data-act]');if(!t)return;var a=t.getAttribute('data-act'),id=t.getAttribute('data-id');
 if(t.tagName==='A'&&a==='close'){closeSheet();return}
 switch(a){
 case 'goto':location.hash=t.getAttribute('data-v');break;
 case 'enter':S.role=t.getAttribute('data-r');save();location.hash='campanhas';break;
 case 'role':S.role=t.getAttribute('data-r');save();closeSheet();if(S.view==='mesa'&&S.role==='jogador')location.hash='ficha';else render();break;
 case 'open':S.camp=id;save();location.hash=S.role==='mestre'?'mesa':'ficha';break;
 case 'newcamp':sheet('<h2 class="t" style="font-size:22px">Nova campanha</h2><label class="k" for="cn">Nome</label><input type="text" id="cn" maxlength="60" placeholder="Ex.: A Taverna dos Ventos"><div id="cerr" class="k" style="color:var(--bad)" role="alert"></div><div class="acts"><button class="btn pri" data-act="mkcamp">Criar</button><button class="btn" data-act="close">Cancelar</button></div>');setTimeout(function(){var x=document.getElementById('cn');x&&x.focus()},30);break;
 case 'mkcamp':var nm=document.getElementById('cn').value.trim();if(!nm){document.getElementById('cerr').textContent='Dê um nome à campanha para continuar.';break}S.camps.push({id:'c'+Date.now(),n:nm,p:0,last:'Nenhuma sessão ainda',own:1});save();closeSheet();render();toast('Campanha criada: '+esc(nm));break;
 case 'delcamp':sheet('<h2 class="t" style="font-size:22px">Excluir campanha?</h2><p class="mut">Esta ação não pode ser desfeita. Só campanhas criadas neste protótipo podem ser excluídas.</p><div class="acts"><button class="btn dng" data-act="delok" data-id="'+id+'">Excluir</button><button class="btn" data-act="close">Cancelar</button></div>');break;
 case 'delok':S.camps=S.camps.filter(function(c){return c.id!==id});save();closeSheet();render();toast('Campanha excluída');break;
 case 'close':closeSheet();break;
 case 'menu':menuSheet();break;
 case 'log':sheet('<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="t" style="font-size:22px">Histórico</h2><button class="ib" data-act="close" aria-label="Fechar">'+I('x')+'</button></div><div data-logs>'+logHtml()+'</div>');break;
 case 'reset':S=def();save();closeSheet();location.hash='entrada';render();break;
 case 'select':S.sel=id;render();break;
 case 'gente':S.fichaId=id;save();location.hash='ficha';break;
 case 'hp':hp(id,t.getAttribute('data-k'),parseInt(t.getAttribute('data-d'),10));break;
 case 'next':next();break;
 case 'undo':var u=S.undo.pop();if(u){var o=JSON.parse(u);S.chars=o.chars;S.inv=o.inv;S.round=o.round;S.turn=o.turn;S.props=o.props;logAdd('Ação desfeita');save();render();toast('Ação desfeita')}break;
 case 'dmgsheet':var c=C(id);sheet('<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="t" style="font-size:22px">'+esc(c.n)+'</h2><button class="ib" data-act="close" aria-label="Fechar">'+I('x')+'</button></div><div class="k">PV '+c.pv+'/'+c.pm+'</div><div class="acts">'+[-5,-3,-1,1,3,5].map(function(d){return '<button class="btn" data-act="hp" data-k="pv" data-id="'+id+'" data-d="'+d+'">'+(d>0?'+':'−')+Math.abs(d)+'</button>'}).join('')+'</div><label class="k" for="dv">Outro valor (negativo = dano)</label><input type="number" id="dv" value="-2" inputmode="numeric"><div class="acts"><button class="btn pri" data-act="dvok" data-id="'+id+'">Aplicar</button><button class="btn" data-act="close">Fechar</button></div>');break;
 case 'dvok':var v=parseInt(document.getElementById('dv').value,10);if(v){closeSheet();hp(id,'pv',v)}break;
 case 'condsheet':sheet('<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="t" style="font-size:22px">Condição de '+esc(C(id).n)+'</h2><button class="ib" data-act="close" aria-label="Fechar">'+I('x')+'</button></div><p class="k">Contador de turnos do protótipo; os efeitos de regra ficam para validar.</p><div class="acts">'+['Atordoado','Em choque','Sangrando','Caído','Cego'].map(function(n){return '<button class="chip" data-act="addc" data-id="'+id+'" data-n="'+n+'">'+n+'</button>'}).join('')+'</div>'+(C(id).c.length?'<span class="lbl">Remover</span><div class="acts">'+C(id).c.map(function(x,i){return '<button class="chip dmg" data-act="rmc" data-id="'+id+'" data-i="'+i+'">'+esc(x.n)+' ✕</button>'}).join('')+'</div>':'')+'<div class="acts"><button class="btn" data-act="close">Fechar</button></div>');break;
 case 'addc':snap();C(id).c.push({n:t.getAttribute('data-n'),t:3});logAdd(t.getAttribute('data-n')+' em '+C(id).n+' (3 turnos)');save();closeSheet();render();toast(esc(t.getAttribute('data-n'))+' aplicada',true);break;
 case 'rmc':snap();C(id).c.splice(parseInt(t.getAttribute('data-i'),10),1);save();closeSheet();render();toast('Condição removida',true);break;
 case 'test':rollSheet(C(S.role==='jogador'?'mira':S.fichaId).n+' · '+t.getAttribute('data-n'),parseInt(t.getAttribute('data-nh'),10));break;
 case 'rolar':rollSheet('Rolagem livre',10);break;
 case 'mod':var m=document.getElementById('rmod');m.value=(parseInt(m.value,10)||0)+parseInt(t.getAttribute('data-d'),10);break;
 case 'dorol':doRoll(t.getAttribute('data-label'),parseInt(t.getAttribute('data-nh'),10));break;
 case 'filter':S.filter=t.getAttribute('data-f');save();render();break;
 case 'open-s':S.open=S.open===id?null:id;render();break;
 case 'fav':S.fav[id]=S.fav[id]?0:1;save();render();break;
 case 'cast':var sp=S.spells.filter(function(s){return s.id===id})[0],mi=me();if(mi.pf<sp.cost)break;snap();mi.pf-=sp.cost;logAdd(mi.n+' lança '+sp.n+' (−'+sp.cost+' PF)');save();render(function(){floatAt('[data-key="pf-mira"]','−'+sp.cost,'var(--ac)');rollSheet(mi.n+' · '+sp.n,sp.nh)});break;
 case 'move':var it=S.inv.filter(function(i){return i.id===id})[0];sheet('<h2 class="t" style="font-size:22px">Mover “'+esc(it.n)+'”</h2><div class="acts">'+LOCS.map(function(l){return '<button class="btn'+(l===it.l?'':' pri')+'" data-act="mv" data-id="'+id+'" data-l="'+l+'"'+(l===it.l?' disabled':'')+'>'+l+(l===it.l?' (atual)':'')+'</button>'}).join('')+'</div><div class="acts"><button class="btn" data-act="close">Cancelar</button></div>');break;
 case 'mv':snap();var it2=S.inv.filter(function(i){return i.id===id})[0];it2.l=t.getAttribute('data-l');logAdd(it2.n+' → '+it2.l);save();closeSheet();render();toast(esc(it2.n)+' movido para '+it2.l,true);break;
 case 'prop':var p=S.props.filter(function(x){return x.id===id})[0];snap();if(t.getAttribute('data-ok')){if(p.k==='dano'){var ch=C(p.tgt);ch.pv=Math.max(0,Math.min(ch.pm,ch.pv+p.v))}else{S.inv.push({id:'n'+Date.now(),n:'Corda de seda',w:2,l:'Mochila'})}logAdd('Proposta de '+p.who+' aprovada')}else logAdd('Proposta de '+p.who+' recusada');S.props=S.props.filter(function(x){return x.id!==id});save();render();toast('Proposta '+(t.getAttribute('data-ok')?'aprovada':'recusada'),true);break;
 case 'propitem':S.props.push({id:'q'+Date.now(),who:'Mira Tessaly',tx:'quer adicionar “Frasco de óleo” ao inventário',k:'item'});save();toast('Proposta enviada ao mestre');break}});
document.addEventListener('change',function(e){var t=e.target;if(t.id==='pick'){S.fichaId=t.value;save();render()}if(t.id==='rm'){document.body.classList.toggle('reduce',t.checked)}});
document.addEventListener('input',function(e){if(e.target.id==='notes'){S.notes=e.target.value;save()}});
document.addEventListener('keydown',function(e){if((e.key==='r'||e.key==='R')&&!/INPUT|TEXTAREA|SELECT/.test((e.target.tagName||''))&&S.view!=='entrada'&&S.view!=='campanhas'&&!document.getElementById('sheet').open){rollSheet('Rolagem livre',10)}});
window.addEventListener('hashchange',route);window.addEventListener('resize',function(){var mb=document.querySelector('.mob-only');if(mb)mb.style.display=matchMedia('(max-width:899px)').matches?'inline-grid':'none'});
route();
})();
