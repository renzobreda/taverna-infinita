/* Arte autoral do protótipo 05A: ícones, retratos, d6, medidores e banners procedurais. Tudo SVG inline, sem imagens externas. */
(function(){
'use strict';
var ICONS={
 sword:'<path d="M20 4l-10 10M7.500 12.500l4 4M8.500 15.500l-4 4"/><circle class="a" cx="4" cy="20" r="1.300"/>',
 shield:'<path d="M12 3l7 3v5.500c0 4.600-3 7.800-7 9.500-4-1.700-7-4.900-7-9.500V6z"/><path class="a2" d="M12 8v8M9 11h6"/>',
 heart:'<path d="M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/><circle class="a" cx="12" cy="12" r="1.200"/>',
 bolt:'<path d="M13 3L6 13h5l-1 8 8-11h-5z"/>',
 book:'<path d="M6 4h12a1 1 0 0 1 1 1v14H7a1 1 0 0 0-1 1zM6 20a1 1 0 0 0 1 1h12M9 8h6"/><path class="a" d="M12 10.500l1.200 1.700-1.200 1.700-1.200-1.700z"/>',
 flask:'<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8"/>',
 bag:'<path d="M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2"/><circle class="a" cx="12" cy="13" r="1.200"/>',
 dice:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle class="a" cx="9" cy="9" r="1.100"/><circle class="a" cx="15" cy="9" r="1.100"/><circle class="a" cx="12" cy="12" r="1.100"/><circle class="a" cx="9" cy="15" r="1.100"/><circle class="a" cx="15" cy="15" r="1.100"/>',
 lantern:'<path d="M10 3h4M12 3v2M8 8a4 3 0 0 1 8 0v8a4 3 0 0 1-8 0zM8 8h8M8 16h8"/><path class="a" d="M12 10.500c1 1.200 1.400 2 0 3.500-1.400-1.500-1-2.300 0-3.500z"/>',
 scroll:'<path d="M8 4h10a2 2 0 0 1 2 2v1H10M8 4a2 2 0 0 0-2 2v12a2 2 0 0 1-2 2h12a2 2 0 0 0 2-2v-9M9 11h6M9 15h5"/>',
 hourglass:'<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
 skull:'<path d="M12 3a7 7 0 0 0-7 7c0 2.500 1.200 4 3 5v3h2v-1.500h4V18h2v-3c1.800-1 3-2.500 3-5a7 7 0 0 0-7-7z"/><circle class="a" cx="9.300" cy="10.500" r="1.400"/><circle class="a" cx="14.700" cy="10.500" r="1.400"/>',
 wolf:'<path d="M4 4l4 3h8l4-3-1 7c0 4-3 8-7 9-4-1-7-5-7-9z"/><circle class="a" cx="9.300" cy="11" r="1.100"/><circle class="a" cx="14.700" cy="11" r="1.100"/><path d="M10.500 15.500h3"/>',
 star:'<path d="M12 3l2.600 5.600 6 .7-4.500 4.100 1.300 6L12 16.500 6.600 19.400l1.300-6L3.400 9.300l6-.7z"/>',
 flame:'<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>',
 spark:'<path d="M12 3l1.800 6.200L20 11l-6.200 1.800L12 19l-1.800-6.200L4 11l6.200-1.800z"/>',
 wind:'<path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8"/>',
 door:'<path d="M5 21V10a7 7 0 0 1 14 0v11zM9 21v-7a3 3 0 0 1 6 0v7"/><circle class="a" cx="14" cy="16" r=".9"/>',
 crown:'<path d="M4 18L3 8l5 4 4-7 4 7 5-4-1 10zM4 21h16"/>',
 user:'<circle cx="12" cy="8" r="3.500"/><path d="M5 20a7 7 0 0 1 14 0"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle class="a" cx="12" cy="12" r="2"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',check:'<path d="M5 12.500l4.500 4.500L19 7.500"/>',
 map:'<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>',hall:'<path d="M4 20V10l8-6 8 6v10M10 20v-6h4v6"/>',search:'<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
 feather:'<path d="M20 4c-8 0-13 5-13 12l-3 4M20 4c0 8-5 13-12 13M9 15l6-6"/>',seal:'<circle cx="12" cy="12" r="7"/><path d="M12 8v4l3 2"/><path class="a2" d="M8 19l-1 3 5-2 5 2-1-3"/>'
};
function icon(n,cls){return '<svg class="ic'+(cls?' '+cls:'')+'" viewBox="0 0 24 24" aria-hidden="true">'+(ICONS[n]||'')+'</svg>'}
/* retratos */
var P={
 ilsa:{bg:['#2c3b2a','#0d130d'],skin:['#e2b48c','#b9835d'],cloth:['#3d5a3a','#1b2a1a'],kind:'hood',hair:'#4a2f1d',acc:'#9cc27f'},
 mira:{bg:['#4a2e5c','#130d18'],skin:['#efc9a5','#c48f6a'],cloth:['#5a3a78','#241532'],kind:'bun',hair:'#8a3b24',acc:'#d9a5ff'},
 bertrand:{bg:['#3a4452','#10141a'],skin:['#c99772','#946446'],cloth:['#6b7686','#2a313b'],kind:'helm',hair:'#2a2118',acc:'#9fb3c9'},
 lobo:{bg:['#2a3a3a','#0b1010'],kind:'wolf',acc:'#e0a24a'},
 jan:{bg:['#4a3420','#140d08'],skin:['#e8c3a0','#b98a66'],cloth:['#7a5836','#2a1a0e'],kind:'elder',hair:'#e8e2d6',acc:'#dba24a'}
};
var pc=0;function portrait(id,uid){var p=P[id]||P.jan,u='p'+id+(++pc),o='<svg class="portrait" viewBox="0 0 100 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>'+
 '<radialGradient id="'+u+'b" cx=".35" cy=".25" r=".95"><stop offset="0" stop-color="'+p.bg[0]+'"/><stop offset="1" stop-color="'+p.bg[1]+'"/></radialGradient>'+
 (p.skin?'<linearGradient id="'+u+'s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+p.skin[0]+'"/><stop offset="1" stop-color="'+p.skin[1]+'"/></linearGradient><linearGradient id="'+u+'c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+p.cloth[0]+'"/><stop offset="1" stop-color="'+p.cloth[1]+'"/></linearGradient>':'')+
 '<linearGradient id="'+u+'r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffcf80" stop-opacity=".9"/><stop offset=".35" stop-color="#ffcf80" stop-opacity="0"/></linearGradient>'+
 '<radialGradient id="'+u+'v" cx=".5" cy=".4" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient></defs><rect width="100" height="120" fill="url(#'+u+'b)"/>';
 if(p.kind==='wolf'){o+='<path d="M16 46L24 14l18 16 8-3 8 3 18-16 8 32c4 28-10 52-34 60-24-8-38-32-34-60z" fill="#6f7b7c"/><path d="M16 46L24 14l18 16z" fill="#4a5455"/><path d="M84 46L76 14 58 30z" fill="#4a5455"/><path d="M30 70c4-14 14-18 20-18s16 4 20 18c-2 18-10 30-20 34-10-4-18-16-20-34z" fill="#b5bcb8"/><ellipse cx="50" cy="90" rx="9" ry="6.500" fill="#1a1d1d"/><path d="M50 96v8" stroke="#1a1d1d" stroke-width="2.500"/><ellipse cx="36" cy="64" rx="5" ry="3" fill="#'+'e0a24a" transform="rotate(18 36 64)"/><ellipse cx="64" cy="64" rx="5" ry="3" fill="#e0a24a" transform="rotate(-18 64 64)"/><circle cx="36" cy="64" r="1.400" fill="#1a1208"/><circle cx="64" cy="64" r="1.400" fill="#1a1208"/><path d="M20 70c-4 10-4 20 0 30M80 70c4 10 4 20 0 30" stroke="#3a4344" stroke-width="3" fill="none" opacity=".6"/>';}
 else{var k=p.kind;
  o+='<path d="M4 120c2-24 18-34 46-34s44 10 46 34z" fill="url(#'+u+'c)"/>';
  if(k==='helm')o+='<path d="M6 120c0-16 6-26 18-30l8 8-6 22zM94 120c0-16-6-26-18-30l-8 8 6 22z" fill="#8a96a6"/><path d="M8 100c6-6 14-8 22-6" stroke="#c7d3e2" stroke-width="1.500" fill="none"/>';
  if(k==='hood')o+='<path d="M34 86l16 18 16-18-4 14-12 8-12-8z" fill="#9a2f2f"/>';
  if(k==='bun')o+='<path d="M38 88l12 22 12-22" fill="none" stroke="#d9a5ff" stroke-width="1.500"/><circle cx="50" cy="104" r="2.500" fill="#e8c46a"/>';
  o+='<path d="M42 76h16v18c-3 4-13 4-16 0z" fill="url(#'+u+'s)"/><path d="M42 84h16v6c-4 3-12 3-16 0z" fill="#000" opacity=".18"/>';
  if(k==='bun')o+='<circle cx="50" cy="20" r="9" fill="'+p.hair+'"/>';
  if(k==='elder')o+='<path d="M28 60c-2-30 12-42 22-42s24 12 22 42c-4-10-8-14-22-14S32 50 28 60z" fill="'+p.hair+'"/>';
  o+='<ellipse cx="50" cy="56" rx="19" ry="23" fill="url(#'+u+'s)"/>';
  if(k==='hood')o+='<path d="M24 66C22 28 38 16 50 16s28 12 26 50c-4-12-8-22-26-22s-22 10-26 22z" fill="'+p.cloth[0]+'"/><path d="M28 62c4-12 10-18 22-18s18 6 22 18c-4-8-8-12-22-12S32 54 28 62z" fill="#000" opacity=".45"/>';
  if(k==='bun')o+='<path d="M31 52c0-18 8-26 19-26s19 8 19 26c-5-7-9-12-19-12s-14 5-19 12z" fill="'+p.hair+'"/>';
  if(k==='helm')o+='<path d="M29 58V44c0-15 9-24 21-24s21 9 21 24v14l-6-3H35z" fill="#8c98a8"/><path d="M29 44c0-15 9-24 21-24" stroke="#d4dfec" stroke-width="2" fill="none" opacity=".7"/><path d="M50 40v22" stroke="#566070" stroke-width="3.500"/>';
  if(k==='elder')o+='<path d="M36 70c2 14 8 20 14 20s12-6 14-20c-4 4-9 6-14 6s-10-2-14-6z" fill="'+p.hair+'"/>';
  var ey=k==='hood'?56:56;
  o+='<g fill="#1b120c"><ellipse cx="43" cy="'+(ey+2)+'" rx="2.200" ry="2.600"/><ellipse cx="57" cy="'+(ey+2)+'" rx="2.200" ry="2.600"/></g><g fill="#fff" opacity=".8"><circle cx="43.700" cy="'+(ey+1)+'" r=".7"/><circle cx="57.700" cy="'+(ey+1)+'" r=".7"/></g>';
  o+='<path d="M41 '+(ey-4)+'q3-2 6 0M53 '+(ey-4)+'q3-2 6 0M45 70q5 2.500 10 0" stroke="#3a2418" stroke-width="1.200" fill="none" stroke-linecap="round"/>';}
 o+='<rect width="100" height="120" fill="url(#'+u+'r)" opacity=".5"/><rect width="100" height="120" fill="url(#'+u+'v)"/></svg>';return o}
function d6(n,cls){var pos={1:[[12,12]],2:[[6,6],[18,18]],3:[[6,6],[12,12],[18,18]],4:[[6,6],[18,6],[6,18],[18,18]],5:[[6,6],[18,6],[12,12],[6,18],[18,18]],6:[[6,5],[18,5],[6,12],[18,12],[6,19],[18,19]]};
 return '<svg class="d6 '+(cls||'')+'" viewBox="0 0 24 24" aria-label="'+n+'"><rect x="1.500" y="1.500" width="21" height="21" rx="5" fill="url(#gd6)" stroke="#5a4630"/>'+(pos[n]||[]).map(function(p){return '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="1.900" fill="#1a1208"/>'}).join('')+'</svg>'}
/* medidor em arco (270°) */
var prevArc={};
function gauge(v,m,o){o=o||{};var r=o.r||46,C=2*Math.PI*r,arc=C*.75,p=m?Math.max(0,Math.min(1,v/m)):0,k=o.key||'g',from=prevArc[k]!=null?prevArc[k]:p;prevArc[k]=p;
 var col=o.low?'var(--bad)':o.color||'var(--ok)';
 return '<div class="gauge" data-key="'+k+'" style="--gc:'+col+'"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="gt" cx="60" cy="60" r="'+r+'" stroke-dasharray="'+arc+' '+C+'" transform="rotate(135 60 60)"/><circle class="gv" cx="60" cy="60" r="'+r+'" stroke-dasharray="'+(arc*from)+' '+C+'" data-to="'+(arc*p)+'" data-c="'+C+'" transform="rotate(135 60 60)"/>'+(o.tick?'<g transform="rotate('+(135+270*o.tick)+' 60 60)"><path d="M'+(60+r-6)+' 60h12" stroke="var(--fg)" stroke-width="2" opacity=".6"/></g>':'')+'</svg><div class="gtx"><b class="fr">'+v+'</b><span>/ '+m+'</span><small>'+(o.label||'')+'</small></div></div>'}
/* banner procedural (paisagem) */
function banner(seed){var h=0;for(var i=0;i<seed.length;i++)h=(h*31+seed.charCodeAt(i))>>>0;var hue=20+(h%40),a='hsl('+hue+',55%,18%)',b='hsl('+(hue+200)+',35%,8%)';
 var o='<svg class="banner" viewBox="0 0 400 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="bn'+h+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs><rect width="400" height="120" fill="url(#bn'+h+')"/><circle cx="'+(60+h%260)+'" cy="34" r="16" fill="#ffd9a0" opacity=".85"/><circle cx="'+(60+h%260)+'" cy="34" r="34" fill="#ffd9a0" opacity=".12"/>';
 for(var l=0;l<3;l++){var y=70+l*14,pts='0,120 0,'+y;for(var x=0;x<=400;x+=40)pts+=' '+x+','+(y-((h>>(l*3+x/40))%18));pts+=' 400,120';o+='<polygon points="'+pts+'" fill="hsl('+(hue+190)+',30%,'+(10-l*3)+'%)"/>'}
 return o+'</svg>'}
window.ART={icon:icon,portrait:portrait,d6:d6,gauge:gauge,banner:banner,ICONS:ICONS};
})();
