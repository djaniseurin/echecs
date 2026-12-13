// Met tout le site en cache pour qu'il fonctionne hors ligne.
const VERSION='echecs-v27';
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
  './site.css','./site.js','./splash.js','./explique.js','./bases/','./bases/index.html','./bases/lessons.js','./bases/chess.js',
  './ouvertures/','./ouvertures/index.html','./ouvertures/lines.js','./ouvertures/positions.js','./ouvertures/chess.js',
  './parties/','./parties/index.html','./parties/chess.js','./parties/games/index.json','./parties/games/opera.json',
  './analyse/','./analyse/index.html','./analyse/chess.js','./analyse/stockfish.js',
  './reglages/','./reglages/index.html',
  // Pièces merida (Armando Hernandez Marroquin, GPLv2+), utilisées par tout le site
  './pieces/merida/wK.svg','./pieces/merida/wQ.svg','./pieces/merida/wR.svg','./pieces/merida/wB.svg','./pieces/merida/wN.svg','./pieces/merida/wP.svg','./pieces/merida/bK.svg','./pieces/merida/bQ.svg','./pieces/merida/bR.svg','./pieces/merida/bB.svg','./pieces/merida/bN.svg','./pieces/merida/bP.svg','./pieces/merida/LICENSE',
  // Mascottes coachs (5 mascottes × 5 expressions)
  './mascottes/prof/explique.svg','./mascottes/prof/reflechit.svg','./mascottes/prof/bravo.svg','./mascottes/prof/oups.svg','./mascottes/prof/astuce.svg','./mascottes/cavalier/explique.svg','./mascottes/cavalier/reflechit.svg','./mascottes/cavalier/bravo.svg','./mascottes/cavalier/oups.svg','./mascottes/cavalier/astuce.svg','./mascottes/roi/explique.svg','./mascottes/roi/reflechit.svg','./mascottes/roi/bravo.svg','./mascottes/roi/oups.svg','./mascottes/roi/astuce.svg','./mascottes/robot/explique.svg','./mascottes/robot/reflechit.svg','./mascottes/robot/bravo.svg','./mascottes/robot/oups.svg','./mascottes/robot/astuce.svg','./mascottes/tour/explique.svg','./mascottes/tour/reflechit.svg','./mascottes/tour/bravo.svg','./mascottes/tour/oups.svg','./mascottes/tour/astuce.svg'
];
// Met aussi en cache toutes les parties listées dans games/index.json,
// pour que les Parties célèbres marchent hors ligne sans avoir à les ajouter ici une par une.
const cacheParties=c=>fetch('./parties/games/index.json',{cache:'no-cache'}).then(r=>r.json())
  .then(idx=>Promise.all(idx.parties.map(id=>c.add(`./parties/games/${id}.json`).catch(()=>{}))))
  .catch(()=>{});
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES).then(()=>cacheParties(c))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==VERSION).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// Réseau d'abord pour les pages (mises à jour), cache d'abord pour le reste.
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  // Les parties (JSON) : réseau d'abord, pour voir tout de suite les nouvelles parties ajoutées.
  if(r.mode==='navigate'||new URL(r.url).pathname.endsWith('.json')){e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||caches.match('./index.html'))));return}
  e.respondWith(caches.match(r).then(x=>x||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp))}return res})));
});
