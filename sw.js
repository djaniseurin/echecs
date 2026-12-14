// Met tout le site en cache pour qu'il fonctionne hors ligne.
const VERSION='echecs-v43';
const FILES=[
  './','./index.html','./manifest.webmanifest','./fonts/fonts.css',
  "./fonts/1dad90af07.woff2",
  "./fonts/691b986613.woff2",
  "./fonts/c15953e563.woff2",
  "./fonts/ccd96bf80f.woff2",
  "./fonts/dab710cf25.woff2",
  "./fonts/e56e84e540.woff2",
  "./fonts/f7a549263e.woff2",
  "./fonts/fb36cb3c6b.woff2",
  './icons/logo.svg','./icons/favicon.svg','./icons/favicon-32.png','./icons/favicon.ico','./icons/icon-180.png','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png',
  './icons/nav/bases.svg','./icons/nav/ouvertures.svg','./icons/nav/parties.svg','./icons/nav/analyse.svg','./icons/nav/probleme.svg',
  './site.css','./site.js','./splash.js','./explique.js','./bases/','./bases/index.html','./bases/lessons.js','./bases/chess.js',
  './ouvertures/','./ouvertures/index.html','./ouvertures/lines.js','./ouvertures/positions.js','./ouvertures/chess.js',
  './parties/','./parties/index.html','./parties/joueurs.html','./parties/joueurs.json','./parties/chess.js','./parties/games/index.json','./parties/games/opera.json',
  './analyse/','./analyse/index.html','./analyse/chess.js','./analyse/stockfish.js','./analyse/demo-analyse.js',
  './probleme/','./probleme/index.html','./probleme/problemes.json','./probleme/calendrier.js','./probleme/themes.js',
  './reglages/','./reglages/index.html',
  // Pièces merida (Armando Hernandez Marroquin, GPLv2+), utilisées par tout le site
  './pieces/merida/wK.svg','./pieces/merida/wQ.svg','./pieces/merida/wR.svg','./pieces/merida/wB.svg','./pieces/merida/wN.svg','./pieces/merida/wP.svg','./pieces/merida/bK.svg','./pieces/merida/bQ.svg','./pieces/merida/bR.svg','./pieces/merida/bB.svg','./pieces/merida/bN.svg','./pieces/merida/bP.svg','./pieces/merida/LICENSE',
  // Mascottes coachs (5 mascottes × 5 expressions)
  './mascottes/morra/explique.svg','./mascottes/morra/reflechit.svg','./mascottes/morra/bravo.svg','./mascottes/morra/oups.svg','./mascottes/morra/astuce.svg','./mascottes/philidor/explique.svg','./mascottes/philidor/reflechit.svg','./mascottes/philidor/bravo.svg','./mascottes/philidor/oups.svg','./mascottes/philidor/astuce.svg','./mascottes/najdorf/explique.svg','./mascottes/najdorf/reflechit.svg','./mascottes/najdorf/bravo.svg','./mascottes/najdorf/oups.svg','./mascottes/najdorf/astuce.svg','./mascottes/alfil/explique.svg','./mascottes/alfil/reflechit.svg','./mascottes/alfil/bravo.svg','./mascottes/alfil/oups.svg','./mascottes/alfil/astuce.svg','./mascottes/nimzo/explique.svg','./mascottes/nimzo/reflechit.svg','./mascottes/nimzo/bravo.svg','./mascottes/nimzo/oups.svg','./mascottes/nimzo/astuce.svg',
];
// Met aussi en cache toutes les parties listées dans games/index.json,
// pour que les Parties célèbres marchent hors ligne sans avoir à les ajouter ici une par une.
const cacheParties=c=>fetch('./parties/games/index.json',{cache:'no-cache'}).then(r=>r.json())
  .then(idx=>Promise.all(idx.parties.map(id=>c.add(`./parties/games/${id}.json`).catch(()=>{}))))
  .catch(()=>{});
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES).then(()=>cacheParties(c))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==VERSION).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// Les photos des joueurs (parties/joueurs/photos/) ne sont pas précachées : elles se mettent en cache à la première visite (« cache d'abord » ci-dessous).
// Pages et JSON (parties, fiches) : réseau d'abord, pour voir tout de suite les mises à jour, mais 2,5 s au plus.
// Passé ce délai (réseau lent), on sert la version en cache ; la réponse du réseau, quand elle arrive, met le cache à jour.
// Le reste (scripts, images, polices) : cache d'abord.
const ATTENTE=2500;
function reseauDabord(e,r){
  const net=fetch(r).then(res=>{if(res.ok){const cp=res.clone();return caches.open(VERSION).then(c=>c.put(r,cp)).then(()=>res,()=>res)}return res});
  e.waitUntil(net.catch(()=>{}));
  const cache=()=>caches.match(r,{ignoreSearch:true});
  e.respondWith(new Promise(ok=>{let fini=false;const fin=x=>{if(!fini&&x){fini=true;ok(x)}};
    const t=setTimeout(()=>cache().then(fin),ATTENTE);
    net.then(res=>{clearTimeout(t);fin(res)},()=>{clearTimeout(t);cache().then(x=>fin(x||(r.mode==='navigate'?caches.match('./index.html'):Response.error())))});
  }));
}
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  if(r.mode==='navigate'||new URL(r.url).pathname.endsWith('.json'))return reseauDabord(e,r);
  e.respondWith(caches.match(r).then(x=>x||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp))}return res})));
});
