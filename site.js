// Commun à toutes les pages : fondu sur les bords des sous-onglets quand
// certains onglets sont cachés (la barre défile horizontalement).
(function(){
  function maj(t){
    const max=t.scrollWidth-t.clientWidth;
    t.classList.toggle('fd-l',t.scrollLeft>2);
    t.classList.toggle('fd-r',max>2&&t.scrollLeft<max-2);
  }
  function init(){
    document.querySelectorAll('nav.top .sub .tabs').forEach(t=>{
      // Onglet actif visible au chargement
      const on=t.querySelector('a.on');if(on&&t.scrollWidth>t.clientWidth)t.scrollLeft=Math.max(0,on.offsetLeft-t.clientWidth/2+on.offsetWidth/2);
      maj(t);
      t.addEventListener('scroll',()=>maj(t),{passive:true});
      if(window.ResizeObserver)new ResizeObserver(()=>maj(t)).observe(t);
      // Certaines pages redessinent leurs onglets (Ouvertures, Bases)
      new MutationObserver(()=>maj(t)).observe(t,{childList:true,subtree:true});
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

// ===== Réglages et sons, communs à tout le site =====
// window.Echecs.reglages() : réglages enregistrés (echecs-reglages-v1) avec leurs valeurs par défaut.
// window.Echecs.son('coup'|'prise'|'echec'|'reussite'|'erreur') : petit son généré (Web Audio, aucun fichier).
// window.Echecs.coup(move) : choisit le son d'un coup chess.js (échec, prise ou coup simple).
// window.Echecs.erreur() : son d'erreur + courte vibration (Android).
(function(){
  const E=window.Echecs=window.Echecs||{};
  const RKEY='echecs-reglages-v1',DEF={notation:'int',theme:'vert',son:true,vibr:true,objectif:5,expl:'debutant',explAuto:true,coachProbleme:'morra'};
  E.RKEY=RKEY;E.DEF=DEF;
  E.reglages=()=>{let r={};try{r=JSON.parse(localStorage.getItem(RKEY)||'{}')||{}}catch(e){}return Object.assign({},DEF,r)};
  // Le joueur a-t-il déjà choisi lui-même ce réglage (et pas seulement la valeur par défaut) ?
  E.reglageChoisi=k=>{try{const r=JSON.parse(localStorage.getItem(RKEY)||'{}');return !!r&&Object.prototype.hasOwnProperty.call(r,k)}catch(e){return false}};
  E.setReglage=(k,v)=>{const r=E.reglages();r[k]=v;try{localStorage.setItem(RKEY,JSON.stringify(r))}catch(e){}return r};

  let ctx=null;
  function getCtx(){
    if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;try{ctx=new AC()}catch(e){return null}}
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    return ctx;
  }
  // Règles d'autoplay : l'AudioContext ne naît qu'au premier toucher, clic ou touche du clavier.
  const unlock=()=>{if(E.reglages().son)getCtx()};
  ['pointerdown','keydown'].forEach(t=>addEventListener(t,unlock,{capture:true,passive:true}));

  // Une note : fréquence, début, durée, type d'onde, volume.
  function note(c,f,t0,d,type,vol,f2){
    const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t0);
    if(f2)o.frequency.exponentialRampToValueAtTime(f2,t0+d);
    g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(vol,t0+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
    o.connect(g).connect(c.destination);o.start(t0);o.stop(t0+d+0.02);
  }
  // Petit « toc » de bois : bruit filtré très court.
  function toc(c,t0,freq,vol,d){
    const n=Math.floor(c.sampleRate*d),buf=c.createBuffer(1,n,c.sampleRate),ch=buf.getChannelData(0);
    for(let i=0;i<n;i++)ch[i]=(Math.random()*2-1)*Math.pow(1-i/n,4);
    const s=c.createBufferSource(),bp=c.createBiquadFilter(),g=c.createGain();s.buffer=buf;bp.type='bandpass';bp.frequency.value=freq;bp.Q.value=4;g.gain.value=vol;
    s.connect(bp).connect(g).connect(c.destination);s.start(t0);
  }
  const SONS={
    coup:(c,t)=>{toc(c,t,1500,0.9,0.05);note(c,260,t,0.06,'sine',0.05)},
    prise:(c,t)=>{toc(c,t,1100,1.1,0.06);toc(c,t+0.05,1700,0.7,0.05);note(c,200,t,0.09,'sine',0.06)},
    echec:(c,t)=>{toc(c,t,1500,0.8,0.05);note(c,880,t+0.01,0.09,'triangle',0.05);note(c,1175,t+0.09,0.11,'triangle',0.045)},
    reussite:(c,t)=>{note(c,523,t,0.1,'triangle',0.06);note(c,659,t+0.07,0.1,'triangle',0.06);note(c,784,t+0.14,0.14,'triangle',0.06)},
    erreur:(c,t)=>{note(c,220,t,0.18,'square',0.025,150);note(c,110,t,0.18,'sine',0.05,90)}
  };
  E.son=nom=>{if(!E.reglages().son||!SONS[nom])return;const c=getCtx();if(!c)return;
    const go=()=>{try{SONS[nom](c,c.currentTime+0.005)}catch(e){}};
    if(c.state==='running')go();else c.resume().then(go).catch(()=>{})};
  E.coup=m=>{if(!m)return;const s=m.san||'';E.son(/[+#]/.test(s)?'echec':(m.captured||s.includes('x'))?'prise':'coup')};
  E.vibre=(ms)=>{if(E.reglages().vibr&&navigator.vibrate)try{navigator.vibrate(ms||60)}catch(e){}};
  E.erreur=()=>{E.son('erreur');E.vibre(70)};
})();

// ===== Activité : jours actifs, série, objectif du jour, petite fête =====
// echecs-activite-v1 = {jours:['2026-12-12',…], rev:{'2026-12-12':3}} en date LOCALE.
(function(){
  const E=window.Echecs=window.Echecs||{};
  const AKEY='echecs-activite-v1';E.AKEY=AKEY;
  const p2=n=>String(n).padStart(2,'0');
  const fmt=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
  E.jour=(dec)=>{const d=new Date();d.setHours(12,0,0,0);if(dec)d.setDate(d.getDate()-dec);return fmt(d)};
  const lire=()=>{let a=null;try{a=JSON.parse(localStorage.getItem(AKEY)||'null')}catch(e){}a=a&&typeof a==='object'?a:{};a.jours=Array.isArray(a.jours)?a.jours:[];a.rev=a.rev&&typeof a.rev==='object'?a.rev:{};return a};
  const ecrire=a=>{a.jours=a.jours.slice(-400);const ks=Object.keys(a.rev).sort();ks.slice(0,Math.max(0,ks.length-60)).forEach(k=>delete a.rev[k]);try{localStorage.setItem(AKEY,JSON.stringify(a))}catch(e){}};
  E.activite=lire;
  // Une action terminée : leçon réussie, variante jouée jusqu'au bout, révision, partie lue jusqu'au bout.
  E.actif=()=>{const a=lire(),t=E.jour();if(!a.jours.includes(t)){a.jours.push(t);ecrire(a)}return a};
  // Série : jours actifs d'affilée, jusqu'à aujourd'hui (ou hier si rien encore aujourd'hui).
  E.serie=()=>{const s=new Set(lire().jours);let i=s.has(E.jour())?0:1,n=0;while(s.has(E.jour(i))){n++;i++}return n};
  E.objectif=()=>{const o=+E.reglages().objectif;return o>0?Math.round(o):5};
  E.revsJour=()=>+(lire().rev[E.jour()]||0);
  // Une révision de plus aujourd'hui ; renvoie {n, obj, atteint} (atteint = objectif atteint à l'instant).
  E.revision=()=>{const a=lire(),t=E.jour();if(!a.jours.includes(t))a.jours.push(t);a.rev[t]=(+a.rev[t]||0)+1;ecrire(a);const n=a.rev[t],obj=E.objectif();return {n,obj,atteint:n===obj}};
  // Petite animation de réussite (moins d'une seconde) + son « réussite ».
  E.fete=txt=>{
    E.son&&E.son('reussite');E.derniereFete=Date.now();
    const d=document.createElement('div');d.className='fete';d.setAttribute('role','status');d.textContent=txt;document.body.appendChild(d);
    const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(rm){d.classList.add('fixe');setTimeout(()=>d.remove(),1600)}else d.addEventListener('animationend',()=>d.remove());
  };
})();

// ===== Notation et thème d'échiquier =====
// Les données restent en notation internationale (K Q R B N) ; la conversion en française
// (R D T F C) se fait seulement à l'affichage, si le réglage « notation » vaut « fr ».
// Echecs.notCoup('Nf3') → 'Cf3' ; Echecs.notTexte('1.e4 e5 2.Nf3 Nc6') → '1.e4 e5 2.Cf3 Cc6'.
// Un élément marqué data-brut (la leçon sur la notation) n'est jamais converti.
(function(){
  const E=window.Echecs=window.Echecs||{};
  const FR={K:'R',Q:'D',R:'T',B:'F',N:'C'};
  E.THEMES={vert:['#ebecd0','#739552','Vert'],marron:['#f0d9b5','#b58863','Marron'],bleu:['#dee3e6','#8ca2ad','Bleu'],gris:['#e2e2e2','#9a9a9a','Gris']};
  E.francaise=()=>E.reglages().notation==='fr';
  const L='0-9A-Za-zÀ-ÖØ-öø-ÿ';
  const RX=new RegExp('(^|[^'+L+'])([KQRBN]?)([a-h]?[1-8]?x?[a-h][1-8])(?:=([QRBN]))?(?=[+#!?]|[^'+L+']|$)','g');
  const conv=t=>t.replace(RX,(m,a,p,c,pr)=>a+(p?FR[p]:'')+c+(pr?'='+FR[pr]:''));
  E.notCoup=s=>s&&E.francaise()?conv(String(s)):s;
  E.notTexte=t=>t&&E.francaise()?conv(String(t)):t;
  E.lettre=p=>E.francaise()&&FR[p]||p;

  // Conversion automatique de tous les textes affichés (y compris ceux ajoutés ensuite par les pages).
  const vu=new WeakMap();
  const SAUTE={SCRIPT:1,STYLE:1,TEXTAREA:1,INPUT:1,NOSCRIPT:1};
  function texte(n){
    if(vu.get(n)===n.data)return;
    const p=n.parentElement;if(!p||SAUTE[p.tagName]||p.closest('[data-brut]'))return;
    if(!/[KQRBN]/.test(n.data))return;
    const t=conv(n.data);vu.set(n,t);if(t!==n.data)n.data=t;
  }
  function tout(r){if(r.nodeType===3){texte(r);return}if(r.nodeType!==1)return;
    const w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))texte(n)}
  function init(){
    if(!E.francaise())return;
    tout(document.body);
    new MutationObserver(ms=>{for(const m of ms){if(m.type==='characterData')texte(m.target);else m.addedNodes.forEach(tout)}})
      .observe(document.body,{childList:true,subtree:true,characterData:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

// ===== Écran de travail (.ws, voir site.css) =====
// 1. Mesure les barres fixes (menu du haut, barre d'onglets du bas) → --nav-h et --bar-h.
// 2. Range les blocs secondaires selon la forme de l'écran, sans recharger :
//    data-ws="cote"  : dans la colonne de droite quand l'écran est plus large que haut, sinon juste avant l'écran de travail ;
//    data-ws="grand" : dans la colonne de droite seulement si l'écran est large ET assez haut, sinon juste après.
(function(){
  const E=window.Echecs=window.Echecs||{},R=document.documentElement;
  const LAND=matchMedia('(orientation: landscape)'),GRAND=matchMedia('(orientation: landscape) and (min-height: 600px)');
  const reg=[];
  function barres(){
    const n=document.querySelector('nav.top');if(!n)return;
    R.style.setProperty('--nav-h',n.offsetHeight+'px');
    const s=n.querySelector('.site'),fixe=s&&getComputedStyle(s).position==='fixed'&&s.offsetHeight>0;
    // Sans barre d'onglets en bas (paysage, grand écran) : on garde la marge du bord bas de l'écran (iPhone), pour que la barre de lecture ne passe pas dessous.
    R.style.setProperty('--bar-h',fixe?s.offsetHeight+'px':'env(safe-area-inset-bottom,0px)');
  }
  function inscrire(){
    document.querySelectorAll('.ws [data-ws]').forEach(el=>{
      if(reg.some(r=>r.el===el))return;
      const ws=el.closest('.ws'),mark=document.createComment('ws');el.before(mark);reg.push({el,ws,mark,mode:el.dataset.ws});
    });
  }
  function placer(){
    inscrire();
    reg.filter(r=>r.mode==='cote').forEach(r=>{if(LAND.matches)r.mark.after(r.el);else r.ws.before(r.el)});
    reg.filter(r=>r.mode==='grand').reverse().forEach(r=>{if(GRAND.matches)r.mark.after(r.el);else r.ws.after(r.el)});
    barres();
  }
  E.ws=placer;
  E.wsLarge=()=>LAND.matches;
  // Amène l'écran de travail juste sous la barre du haut.
  E.versWs=(ws,doux)=>{ws=ws||document.querySelector('.ws-vue:not([hidden]) .ws');if(!ws)return;
    const y=ws.getBoundingClientRect().top+scrollY-(parseFloat(getComputedStyle(R).getPropertyValue('--nav-h'))||0);
    if(Math.abs(y-scrollY)>2)scrollTo({top:Math.max(0,y),behavior:doux&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'})};
  [LAND,GRAND].forEach(m=>m.addEventListener?m.addEventListener('change',placer):m.addListener(placer));
  function init(){
    placer();
    const n=document.querySelector('nav.top');
    if(n&&window.ResizeObserver){const ro=new ResizeObserver(barres);ro.observe(n);const s=n.querySelector('.site');if(s)ro.observe(s)}
    addEventListener('resize',barres);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

// ===== Vues de travail sur téléphone en portrait (classe « travail » sur <html>, styles dans site.css) =====
// Dès qu'une vue de travail (.ws-vue visible) est ouverte : plus de barre d'onglets en bas, une seule barre en haut
// (← · titre · sélecteur facultatif · ⚙). La page marque ses éléments :
//   data-wb="retour" : le lien ‹ de retour à la liste (la flèche ← le déclenche) ; sinon data-wb-retour="url" sur la vue ;
//   data-wb="titre"  : le titre affiché dans la barre ; sinon data-wb-titre="texte" sur la vue ;
//   data-wb="choix"  : un bouton (sélecteur de variante…) déplacé dans la barre.
// Sur l'écran de travail (.ws), data-plus="Coups et variantes" ajoute sous la barre d'actions un lien « ⌄ » vers le bloc suivant ;
// en descendant, un bouton « ↑ Échiquier » permet de remonter.
(function(){
  const E=window.Echecs=window.Echecs||{},R=document.documentElement;
  const TEL=matchMedia('(max-width: 640px) and (orientation: portrait)');
  let bar,tit,slot,vue=null,obsT=null,haut=null;const pl=[];
  const visible=()=>[...document.querySelectorAll('.ws-vue')].find(v=>!v.hidden&&!v.closest('[hidden]'))||null;
  const dans=(v,k)=>v&&v.querySelector(`[data-wb="${k}"]`);
  function construire(){
    const n=document.querySelector('nav.top .nav');if(!n||bar)return;
    bar=document.createElement('div');bar.className='wbar';
    bar.innerHTML='<button type="button" class="wb-back" aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 5l-7 7 7 7"/></svg></button><span class="wb-t"></span><span class="wb-x"></span>';
    n.prepend(bar);tit=bar.querySelector('.wb-t');slot=bar.querySelector('.wb-x');
    bar.querySelector('.wb-back').addEventListener('click',()=>{const v=visible(),r=dans(v,'retour');
      if(r)r.click();else location.href=(v&&v.dataset.wbRetour)||'../'});
  }
  function titre(){if(!tit)return;const v=vue,t=dans(v,'titre');tit.textContent=t?t.textContent.trim():(v&&v.dataset.wbTitre)||'';
    const r=dans(v,'retour');bar.querySelector('.wb-back').setAttribute('aria-label',(r&&(r.getAttribute('aria-label')||r.textContent.trim()))||'Accueil')}
  let rangee=null;
  function ranger(on){
    // Remet chaque bouton déplacé à sa place, puis déplace ceux de la vue ouverte (rien ne bouge si rien n'a changé).
    const cible=on?vue:null;if(cible===rangee)return;rangee=cible;
    pl.splice(0).forEach(p=>{p.m.after(p.el);p.m.remove()});
    if(!cible)return;
    cible.querySelectorAll('[data-wb="choix"]').forEach(el=>{const m=document.createComment('wb');el.before(m);pl.push({el,m});slot.appendChild(el)});
  }
  function maj(){
    const v=visible(),on=!!v&&TEL.matches,av=R.classList.contains('travail');
    if(v!==vue){vue=v;if(obsT)obsT.disconnect();const t=dans(v,'titre');if(t&&window.MutationObserver){obsT=new MutationObserver(titre);obsT.observe(t,{childList:true,characterData:true,subtree:true})}}
    construire();titre();
    R.classList.toggle('travail',on);ranger(on);plus();
    if(on!==av&&E.ws)E.ws();
    defile();
  }
  // Lien « ⌄ … » sous la barre d'actions : descend en douceur vers le bloc qui suit l'écran de travail.
  function plus(){
    document.querySelectorAll('.ws[data-plus]').forEach(ws=>{
      if(ws.querySelector(':scope>.ws-plus'))return;
      const b=document.createElement('button');b.type='button';b.className='ws-plus';b.textContent='⌄ '+ws.dataset.plus;
      b.addEventListener('click',()=>{let c=ws.nextElementSibling;while(c&&(c.hidden||!c.offsetHeight))c=c.nextElementSibling;if(!c)return;
        const nh=parseFloat(getComputedStyle(R).getPropertyValue('--nav-h'))||0;
        scrollTo({top:c.getBoundingClientRect().top+scrollY-nh-8,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});
      ws.appendChild(b);
    });
  }
  // Bouton « ↑ Échiquier » : visible quand l'échiquier est sorti de l'écran par le haut.
  function defile(){
    if(!haut){haut=document.createElement('button');haut.type='button';haut.className='ws-haut';haut.hidden=true;haut.innerHTML='↑ Échiquier';
      haut.addEventListener('click',()=>{haut.hidden=true;E.versWs&&E.versWs(null,true)});document.body.appendChild(haut)}
    const ws=vue&&vue.querySelector('.ws:not([hidden])'),bd=ws&&ws.querySelector('.ws-board');
    let on=false;
    if(R.classList.contains('travail')&&bd){const nh=parseFloat(getComputedStyle(R).getPropertyValue('--nav-h'))||0;on=bd.getBoundingClientRect().top+bd.offsetHeight*.25<nh}
    if(haut.hidden===on)haut.hidden=!on;
  }
  let rq=0;const plus1=()=>{if(!rq)rq=requestAnimationFrame(()=>{rq=0;maj()})};
  function init(){
    maj();
    if(window.MutationObserver)new MutationObserver(ms=>{if(ms.some(m=>m.target!==haut&&m.attributeName==='hidden'||(m.attributeName==='class'&&m.target.classList&&(m.target.classList.contains('ws-vue')||m.oldValue&&m.oldValue.includes('ws-vue')))))plus1()})
      .observe(document.body,{attributes:true,attributeFilter:['hidden','class'],attributeOldValue:true,subtree:true});
    TEL.addEventListener?TEL.addEventListener('change',maj):TEL.addListener(maj);
    let rd=0;addEventListener('scroll',()=>{if(!rd)rd=requestAnimationFrame(()=>{rd=0;defile()})},{passive:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
  // Échiquier tactile (touch-action:pan-y) : un doigt posé sur une pièce jouable bloque le défilement pour pouvoir la glisser ;
  // partout ailleurs (case vide, pièce adverse, échiquier en lecture), le doigt fait défiler la page.
  E.toucherPiece=(el,peut)=>{if(!el)return;el.addEventListener('touchstart',e=>{if(e.touches.length!==1)return;
    const c=e.target.closest&&e.target.closest('[data-sq]');if(c&&el.contains(c)&&peut(c.dataset.sq))e.preventDefault()},{passive:false})};
})();

// ===== Mascottes et bulle d'explication (mascottes/<qui>/<expression>.svg) =====
// Echecs.coach(el, {qui, expr, tag, titre, texte, pourquoi, boutons, cle, voix})
//   qui   : 'morra' (Accueil, Réglages), 'philidor' (Bases), 'najdorf' (Ouvertures), 'alfil' (Parties), 'nimzo' (Analyse)
//   expr  : 'explique' | 'reflechit' | 'bravo' | 'oups' | 'astuce'
//   tag   : {t:'Erreur', c:'#fa412d'} pastille facultative · titre, texte, pourquoi : HTML déjà échappé
//   boutons : [{a:'retry', t:'Réessayer', p:true}] → <button data-coach="retry"> (la page écoute les clics)
//   cle   : texte stable (position + coup) pour choisir toujours la même petite phrase de la mascotte
//   voix  : false pour ne pas ajouter la petite phrase de la mascotte · suite : HTML toujours visible après le texte
// Réglage « Explications automatiques » à non : la bulle garde la pastille, le titre et les boutons,
// le texte passe dans « Pourquoi ? ».
(function(){
  const E=window.Echecs=window.Echecs||{};
  const src=(document.currentScript&&document.currentScript.src)||'';
  const BASE=src.replace(/[^/]*$/,'')+'mascottes/';
  E.MASCOTTES={
    morra:{nom:'Morra',section:'Accueil et Réglages'},philidor:{nom:'Philidor',section:'Bases'},najdorf:{nom:'Najdorf',section:'Ouvertures'},
    alfil:{nom:'Alfil',section:'Parties célèbres'},nimzo:{nom:'Nimzo',section:'Analyse'}
  };
  // Coach des problèmes (page Problème du jour) : animal et caractère de chaque mascotte, coach choisi dans les Réglages.
  const CARAC={morra:['le pion-poisson','Accueillant et taquin, il dédramatise tes erreurs.'],
    philidor:['le hibou','Professeur patient, il t’explique pas à pas, sans te presser.'],
    najdorf:['le dragon','Plein d’énergie, il t’encourage à fond et adore l’attaque.'],
    alfil:['l’éléphant','Conteur à la mémoire d’éléphant, il te parle des coups des grands champions.'],
    nimzo:['le renard','Enquêteur rusé, il passe tes coups à la loupe et flaire chaque piège.']};
  for(const q in CARAC){E.MASCOTTES[q].animal=CARAC[q][0];E.MASCOTTES[q].caractere=CARAC[q][1]}
  E.COACHS=['morra','philidor','najdorf','alfil','nimzo'];
  E.coachProbleme=()=>{const q=E.reglages?E.reglages().coachProbleme:'morra';return E.MASCOTTES[q]?q:'morra'};
  const EXPR=['explique','reflechit','bravo','oups','astuce'];
  E.mascotte=(qui,expr)=>BASE+qui+'/'+(EXPR.includes(expr)?expr:'explique')+'.svg';
  // Petites phrases de chaque mascotte : le ton change, le fond reste le même.
  // atoi : quand c'est à l'élève de jouer (Problème du jour), sans que le coach parle de lui-même.
  const VOIX={
    // Morra : pion-poisson accueillant, un peu taquin (Accueil, Réglages)
    morra:{explique:['Bienvenue à bord !','Suis-moi.','Voilà.'],bravo:['Tu as la pêche !','Parfait !','C’est noté.'],
      oups:['Pas de panique.','Ce n’est pas grave.','On corrige ensemble.'],astuce:['Un tuyau tout frais !','Bon à savoir.','Petite astuce.'],reflechit:['Je calcule…','Un instant…','Je vérifie…'],
      atoi:['À toi de nager !','Ton tour, je te regarde.','Allez, à toi de briller !']},
    // Philidor : professeur patient (Bases)
    philidor:{explique:['Regarde bien.','Petit rappel.','Voyons ensemble.'],bravo:['Très bien !','C’est exactement ça !','Bravo, tu as compris !'],
      oups:['Pas tout à fait.','Presque !','On reprend calmement.'],astuce:['Un indice.','Je t’aide un peu.','Pense à ceci.'],reflechit:['À toi de chercher.','Prends ton temps.','Réfléchis bien.'],
      atoi:['À toi de chercher.','Prends ton temps, c’est à toi.','Réfléchis bien, c’est ton tour.']},
    // Najdorf : énergique (Ouvertures)
    najdorf:{explique:['C’est parti !','En avant !','Regarde ça !'],bravo:['Ça chauffe, bien joué !','Feu d’artifice !','Superbe !'],
      oups:['Pschitt… pas cette route-là.','Oups, petit écart !','On rallume et on recommence !'],astuce:['Psst !','Un tuyau brûlant !','Écoute ça !'],reflechit:['À toi de jouer !','Quel est ton coup ?','Je t’attends !'],
      atoi:['À toi de jouer !','Allez, fonce !','À l’attaque !']},
    // Alfil : conteur à la mémoire d'éléphant (Parties célèbres)
    alfil:{explique:['Écoute bien.','Je m’en souviens…','Voici ce qui s’est passé.'],bravo:['Digne des plus grands !','Le champion a joué la même chose !','Magnifique, tu as trouvé !'],
      oups:['Hélas, pas ce coup-là.','L’histoire en a décidé autrement.','Presque !'],astuce:['Un souvenir peut t’aider.','Laisse-moi t’aider.','Un indice.'],reflechit:['Qu’aurais-tu joué ici ?','À toi de deviner.','Fouille dans ta mémoire…'],
      atoi:['Qu’aurait joué un champion ?','À toi d’écrire la suite.','Fouille dans ta mémoire…']},
    // Nimzo : enquêteur rusé avec sa loupe (Analyse)
    nimzo:{explique:['Voyons ça de près.','J’ai regardé à la loupe.','Voici ce que j’ai trouvé.'],bravo:['Bien vu !','Rien à redire.','Coup de maître !'],
      oups:['Aïe, j’ai repéré un souci.','Celui-là t’a coûté cher.','Petite erreur repérée.'],astuce:['Psst, une piste !','Regarde par ici.','J’ai flairé quelque chose.'],reflechit:['J’enquête…','Je cherche…','Analyse en cours…'],
      atoi:['À toi d’enquêter.','Une piste se cache ici.','Flaire le bon coup !']}
  };
  // Choix stable : la même clé donne toujours le même numéro.
  E.stable=(cle,n)=>{let h=2166136261;const s=String(cle||'');for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)%n};
  E.voix=(qui,expr,cle)=>{const v=(VOIX[qui]||{})[expr];return v?v[E.stable(qui+expr+cle,v.length)]:''};
  // Réglages des explications : niveau (debutant | confirme) et explications automatiques.
  E.explNiveau=()=>E.reglages&&E.reglages().expl==='confirme'?'confirme':'debutant';
  E.explAuto=()=>!E.reglages||E.reglages().explAuto!==false;
  const vu={};
  function precharger(qui){if(vu[qui])return;vu[qui]=1;EXPR.forEach(x=>{const i=new Image();i.src=E.mascotte(qui,x)})}
  E.coach=(el,o)=>{
    if(!el)return el;o=o||{};const qui=o.qui||'philidor',expr=EXPR.includes(o.expr)?o.expr:'explique';precharger(qui);
    const auto=o.auto!=null?o.auto:E.explAuto();
    // voixExpr : jeu de phrases à prendre à la place de celui de l'expression (ex. « atoi » : c'est à l'élève de jouer).
    const vx=o.voix===false?'':E.voix(qui,o.voixExpr||expr,o.cle||o.titre||o.texte||'');
    const tag=o.tag?`<span class="ctag" style="background:${o.tag.c||'#5d5a57'}">${o.tag.t}</span>`:'';
    const I=E.insec||(x=>x);o=Object.assign({},o,{titre:o.titre&&I(o.titre),texte:o.texte&&I(o.texte),suite:o.suite&&I(o.suite)});
    const tete=(tag||o.titre)?`<div class="bh">${tag}${o.titre?`<span>${o.titre}</span>`:''}</div>`:'';
    const corps=(vx?`<b class="voix">${vx}</b> `:'')+(o.texte||'');
    const det=[auto?'':o.texte,o.pourquoi].filter(Boolean);
    const pq=det.length?`<details class="pq"${o.ouvert?' open':''}><summary>Pourquoi ?</summary>${det.map(x=>`<div>${x}</div>`).join('')}</details>`:'';
    const bt=(o.boutons||[]).length?`<div class="cb">${o.boutons.map(b=>`<button type="button" data-coach="${b.a}" class="${b.p?'p':''}"${b.titre?` title="${b.titre}"`:''}>${b.t}</button>`).join('')}</div>`:'';
    const nom=(E.MASCOTTES[qui]||{}).nom||'';
    const old=el.querySelector(':scope>.coachm');const anim=old&&old.dataset.expr!==expr;
    el.innerHTML=`<div class="coachm${anim?' pop':''}" data-qui="${qui}" data-expr="${expr}"><img class="masc" src="${E.mascotte(qui,expr)}" alt="" width="200" height="200" aria-hidden="true"><div class="bulle" role="group" aria-label="Explication de ${nom}"><div class="bc">${tete}${auto&&corps.trim()?`<p class="ct">${corps}</p>`:''}${o.suite||''}${pq}</div>${bt}</div></div>`;
    return el;
  };
})();

// ===== Personnalité des mascottes autour du moteur d'explications (explique.js) =====
// Echecs.expliqueCoup({qui, fen, coup, pov, qualite, meilleur, reponse, ligne, eval, precision, plan, recit})
//   → {expr, texte, pourquoi, res}  (texte et pourquoi en HTML échappé, prêts pour Echecs.coach)
// Le fond vient d'Explique.expliquer ; chaque mascotte ajoute sa touche :
//   philidor : rappelle la règle · najdorf : le plan de l'ouverture · alfil : l'histoire de la partie
//   nimzo : les chiffres (évaluation, précision) · morra : accueillant et rassurant.
(function(){
  const E=window.Echecs=window.Echecs||{};
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  E.esc=esc;
  const REGLE={
    fourchette:'Une fourchette, c’est une seule pièce qui en attaque deux à la fois.',
    clouage:'Une pièce clouée ne peut pas bouger sans exposer une pièce plus importante derrière elle.',
    enfilade:'Dans une enfilade, la pièce de devant doit s’écarter, et celle de derrière tombe.',
    enPrise:'Une pièce attaquée doit être défendue au moins autant de fois qu’elle est attaquée.',
    mat:'Il y a mat quand le roi est en échec et qu’aucun coup ne peut l’en sortir.',
    matRate:'Il y a mat quand le roi est en échec et qu’aucun coup ne peut l’en sortir.',
    roque:'On roque si le roi et la tour n’ont jamais bougé, sans être en échec ni passer par une case attaquée.',
    promotion:'Un pion qui atteint la dernière rangée devient une dame, une tour, un fou ou un cavalier.',
    developpement:'En ouverture : contrôle le centre, développe tes pièces et mets ton roi à l’abri.',
    centre:'En ouverture : contrôle le centre, développe tes pièces et mets ton roi à l’abri.',
    memePiece:'En ouverture : contrôle le centre, développe tes pièces et mets ton roi à l’abri.',
    dameTot:'En ouverture : contrôle le centre, développe tes pièces et mets ton roi à l’abri.',
    pionRoque:'Les pions devant le roi roqué forment son abri : chacun qui avance laisse un trou.',
    gain:'Valeur des pièces : pion 1, cavalier et fou 3, tour 5, dame 9.',
    echange:'Valeur des pièces : pion 1, cavalier et fou 3, tour 5, dame 9.',
    piegee:'Une pièce sans case de retraite peut être gagnée même si elle n’est pas encore prise.',
    pat:'Pat : le joueur au trait n’a aucun coup légal et n’est pas en échec. La partie est nulle.',
    echec:'Quand le roi est en échec, il faut parer tout de suite.',
    doubleEchec:'Contre un double échec, seul le roi peut bouger.',
    echecDecouverte:'Une pièce qui s’écarte peut démasquer l’attaque d’une autre pièce.',
    attaqueDecouverte:'Une pièce qui s’écarte peut démasquer l’attaque d’une autre pièce.',
    pionPasse:'Un pion passé n’a plus aucun pion adverse devant lui ni sur les colonnes voisines.',
    colonne:'Les tours sont fortes sur les colonnes ouvertes, sans pion.',
    avantPoste:'Un avant-poste est une case avancée qu’aucun pion adverse ne peut attaquer.',
    roiActif:'En finale, le roi devient une pièce d’attaque.',
    menaceMat:'Avant de jouer, cherche toujours les menaces de mat.'
  };
  E.REGLE=REGLE;
  E.expliqueCoup=o=>{
    const X=window.Explique;if(!X||!o.fen||!o.coup)return null;
    const niv=E.explNiveau();
    const res=X.expliquer(o.fen,o.coup,{pov:o.pov,qualite:o.qualite,meilleur:o.meilleur,reponse:o.reponse,niveau:niv});
    if(!res)return null;
    const qui=o.qui||'philidor',mauvais=res.qualite==='mauvais';
    const fort=res.motifs.some(x=>x.signe>0&&['mat','doubleEchec','echecDecouverte','attaqueDecouverte','fourchette','clouage','enfilade','gain','piegee','menaceMat','promotion'].includes(x.id));
    const expr=o.expr||(mauvais?'oups':(o.qualite==='bon'||fort)?'bravo':'explique');
    let texte=esc(res.phrase);const pq=[];
    const m0=(mauvais?(res.reponse&&res.reponse.motifs.find(x=>REGLE[x.id]))||res.motifs.find(x=>x.signe<0):null)||res.motifs.find(x=>REGLE[x.id]&&x.signe>=0)||res.motifs[0];
    if(qui==='philidor'&&m0&&REGLE[m0.id]){if(niv==='debutant')texte+=` <span class="regle">${esc(REGLE[m0.id])}</span>`;else pq.push('Règle : '+esc(REGLE[m0.id]))}
    if(qui==='najdorf'&&o.plan)pq.push('Le plan de l’ouverture : '+esc(o.plan));
    if(qui==='alfil'&&o.recit)texte+=' '+esc(o.recit);
    if(qui==='nimzo'){
      const ch=[o.eval?'évaluation '+o.eval:'',o.precision!=null?'précision '+o.precision:''].filter(Boolean).join(', ');
      if(ch){if(niv==='confirme')texte+=` <span class="chiffres">(${esc(ch)})</span>`;else pq.push('En chiffres : '+esc(ch)+'.')}
    }
    if(res.detail&&!(qui==='philidor'&&niv==='debutant'))pq.push(esc(res.detail));
    else if(res.detail&&qui==='philidor'&&niv==='debutant'&&res.conseil)pq.push(esc(res.conseil));
    if(o.ligne)pq.push('Suite du moteur : '+esc(o.ligne)+'.');
    return {expr,texte,pourquoi:pq.join('<br>'),res};
  };
  // Mot d'une mascotte pour un coup impossible (expression « oups »).
  E.expliqueIllegal=(fen,de,vers)=>{const X=window.Explique;if(!X)return null;try{return X.illegal(fen,de,vers)}catch(e){return null}};
})();

// ===== Indices progressifs (3 niveaux) =====
// Echecs.indice(st, fen, coup) : st est un petit objet d'état gardé par la page ({}).
//   niveau 1 : l'idée, sans dévoiler le coup (ne compte pas comme une erreur)
//   niveau 2 : la pièce à jouer (à mettre en surbrillance)      → compte
//   niveau 3 : le coup lui-même (à montrer par une flèche)      → compte
// Renvoie {niveau, texte, de, vers, san, nouveau, compte}.
(function(){
  const E=window.Echecs=window.Echecs||{};
  const NOMS={p:'pion',n:'cavalier',b:'fou',r:'tour',q:'dame',k:'roi'},FEMI={r:1,q:1};
  // Flèche SVG (viewBox 800×800) à poser par-dessus un échiquier en position relative.
  E.fleche=(de,vers,o)=>{o=o||{};const xy=q=>{let c='abcdefgh'.indexOf(q[0]),r=8-(+q[1]);if(o.flip){c=7-c;r=7-r}return [c*100+50,r*100+50]};
    const [x1,y1]=xy(de),[x2,y2]=xy(vers),dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,px=-uy,py=ux,w=20,hl=44,hw=32;
    const sx=x1+ux*16,sy=y1+uy*16,ex=x2-ux*6,ey=y2-uy*6,bx=ex-ux*hl,by=ey-uy*hl;
    const pts=[[sx+px*w/2,sy+py*w/2],[bx+px*w/2,by+py*w/2],[bx+px*hw,by+py*hw],[ex,ey],[bx-px*hw,by-py*hw],[bx-px*w/2,by-py*w/2],[sx-px*w/2,sy-py*w/2]];
    return `<svg class="fleche" viewBox="0 0 800 800" aria-hidden="true"><polygon points="${pts.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="${o.c||'#81b64c'}" opacity=".85"/></svg>`};
  E.indice=(st,fen,coup,o)=>{
    o=o||{};const k=fen+'|'+(typeof coup==='string'?coup:JSON.stringify(coup));
    if(st.cle!==k){st.cle=k;st.niveau=0}
    const avant=st.niveau||0;st.niveau=Math.min(3,avant+1);
    let m=null;try{const C=window.Chess,c=new C(fen);
      m=typeof coup==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(coup)?c.move({from:coup.slice(0,2),to:coup.slice(2,4),promotion:coup[4]||'q'}):c.move(coup,{sloppy:true})}catch(e){}
    const r={niveau:st.niveau,nouveau:st.niveau>avant,compte:st.niveau>=2&&st.niveau>avant,de:m&&m.from,vers:m&&m.to,san:m&&m.san};
    if(st.niveau===1){let t=o.idee||'';
      if(!t&&window.Explique&&m){try{t=window.Explique.indice(fen,m.san).texte}catch(e){}}
      r.texte=t||'Regarde ce que chaque camp attaque avant de choisir ton coup.'}
    else if(!m)r.texte='Je n’ai pas d’autre indice ici.';
    else if(st.niveau===2){const f=FEMI[m.piece];r.texte=`C’est ${f?'ta':'ton'} ${NOMS[m.piece]} ${m.from} qu’il faut jouer : ${f?'elle':'il'} est en surbrillance.`}
    else r.texte=`Voici le coup : ${m.san}. Suis la flèche.`;
    return r;
  };
})();

// ===== Préchargement des sections =====
// Speculation Rules : la page d'une section est préchargée dès qu'on survole ou touche son lien.
// Repli (navigateurs sans Speculation Rules) : <link rel="prefetch"> ajouté au survol ou au toucher.
// Sur iOS, un écouteur « touchstart » est aussi nécessaire pour que l'état :active (bouton appuyé) s'affiche.
(function(){
  const SEL=['bases','ouvertures','parties','analyse'].map(x=>`a[href$="${x}/"],a[href*="${x}/#"]`).join(',')+',a[href$="reglages/"]';
  if(window.HTMLScriptElement&&HTMLScriptElement.supports&&HTMLScriptElement.supports('speculationrules')){
    const s=document.createElement('script');s.type='speculationrules';
    s.textContent=JSON.stringify({prefetch:[{source:'document',where:{selector_matches:SEL},eagerness:'moderate'}]});
    document.head.appendChild(s);
  }else{
    const faits=new Set();
    const pre=e=>{const a=e.target.closest&&e.target.closest(SEL);if(!a)return;const u=a.href.split('#')[0];
      if(faits.has(u)||u===location.href.split('#')[0])return;faits.add(u);
      const l=document.createElement('link');l.rel='prefetch';l.href=u;document.head.appendChild(l)};
    document.addEventListener('pointerover',pre,{passive:true});
    document.addEventListener('touchstart',pre,{passive:true});
  }
  document.addEventListener('touchstart',()=>{},{passive:true});
})();

// ===== Barre de lecture (voir site.css, .lect) =====
// Echecs.ICO / Echecs.ico(nom) : icônes SVG communes (début, précédent, suivant, fin, retourner, lecture, pause, flèche).
// Echecs.lectProg(barre, k, n, mot) : compteur « mot k / n » et fine barre de progression.
// Echecs.glisser(zone, suivant, precedent) : sur écran tactile, glisser le doigt vers la gauche avance, vers la droite recule.
(function(){
  const E=window.Echecs=window.Echecs||{};
  E.ICO={debut:'<path d="M6 5v14M18 6l-7 6 7 6"/>',prec:'<path d="M15 6l-6 6 6 6"/>',suiv:'<path d="M9 6l6 6-6 6"/>',fin:'<path d="M18 5v14M6 6l7 6-7 6"/>',
    flip:'<path d="M8 20V4M4 8l4-4 4 4"/><path d="M16 4v16M12 16l4 4 4-4"/>',lecture:'<path class="pl" d="M8 5.5v13l10.5-6.5z"/>',pause:'<path d="M8.5 5.5v13M15.5 5.5v13"/>',
    fleche:'<path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5"/>'};
  E.ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${E.ICO[k]||''}</svg>`;
  // Espaces insécables à la française : jamais de « : », « ! », « ? », « ; » ou « » » seul en début de ligne,
  // ni de « 8 × 8 » ou « · 0/2 » coupé en deux. Ne touche qu'au texte, pas aux balises HTML.
  E.insec=h=>String(h==null?'':h).split(/(<[^>]*>)/).map((t,i)=>i%2?t:t
    .replace(/ ([!?:;»])/g,'\u00A0$1').replace(/« /g,'«\u00A0')
    .replace(/(\d) ([×x]) (\d)/g,'$1\u00A0$2\u00A0$3').replace(/ · (\d)/g,'\u00A0·\u00A0$1')
    .replace(/(\d) (coups?|cases?|points?|caractères)\b/g,'$1\u00A0$2')).join('');
  // Panneau « Pourquoi ? » : monte du bas par-dessus l'échiquier, avec l'explication complète et les variantes.
  // E.pourquoi({titre, html}) → l'élément de contenu (pour y brancher des clics). Se ferme avec ✕, en glissant
  // vers le bas, avec Échap ou en touchant le fond. E.pourquoiFermer() le ferme depuis la page.
  let PQ=null,PQret=null;
  function pqFermer(){if(!PQ||PQ.pan.hidden)return;PQ.pan.classList.remove('ouvert');PQ.fond.classList.remove('ouvert');
    const fin=()=>{if(PQ.pan.classList.contains('ouvert'))return;PQ.pan.hidden=true;PQ.fond.hidden=true};
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)fin();else setTimeout(fin,220);
    if(PQret&&PQret.isConnected)try{PQret.focus({preventScroll:true})}catch(e){}PQret=null}
  function pqCreer(){
    const fond=document.createElement('div');fond.className='pq-fond';fond.hidden=true;
    const pan=document.createElement('section');pan.className='pq-pan';pan.hidden=true;pan.setAttribute('role','dialog');pan.setAttribute('aria-modal','true');pan.setAttribute('aria-labelledby','pqTitre');
    pan.innerHTML='<div class="pq-tete"><span class="pq-poignee" aria-hidden="true"></span><h2 id="pqTitre"></h2><button type="button" class="pq-x" aria-label="Fermer">✕</button></div><div class="pq-c"></div>';
    document.body.append(fond,pan);
    fond.addEventListener('click',pqFermer);pan.querySelector('.pq-x').addEventListener('click',pqFermer);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&PQ&&!PQ.pan.hidden){e.preventDefault();e.stopImmediatePropagation();pqFermer()}},true);
    // Glisser vers le bas (depuis l'en-tête, ou depuis le contenu quand il est tout en haut) pour fermer.
    let y0=null,dy=0;const c=pan.querySelector('.pq-c');
    pan.addEventListener('touchstart',e=>{if(e.touches.length!==1)return;if(!e.target.closest('.pq-tete')&&c.scrollTop>0)return;y0=e.touches[0].clientY;dy=0;pan.style.transition='none'},{passive:true});
    pan.addEventListener('touchmove',e=>{if(y0==null)return;dy=Math.max(0,e.touches[0].clientY-y0);pan.style.transform=dy?`translateY(${dy}px)`:''},{passive:true});
    pan.addEventListener('touchend',()=>{if(y0==null)return;y0=null;pan.style.transition='';pan.style.transform='';if(dy>70)pqFermer()});
    return {fond,pan,c};
  }
  E.pourquoi=o=>{o=o||{};if(!PQ)PQ=pqCreer();const I=E.insec||(x=>x);
    PQ.pan.querySelector('h2').innerHTML=I(o.titre||'Pourquoi ?');PQ.c.innerHTML=I(o.html||'');PQ.c.scrollTop=0;
    if(PQ.pan.hidden)PQret=document.activeElement;
    PQ.fond.hidden=false;PQ.pan.hidden=false;void PQ.pan.offsetWidth;PQ.pan.classList.add('ouvert');PQ.fond.classList.add('ouvert');
    try{PQ.pan.querySelector('.pq-x').focus({preventScroll:true})}catch(e){}
    return PQ.c};
  E.pourquoiFermer=pqFermer;
  E.pourquoiOuvert=()=>!!(PQ&&!PQ.pan.hidden);
  // Lien « Pourquoi ? › » à placer à la fin d'un commentaire court.
  E.lienPq=t=>`<button type="button" class="pq-lien" data-pq>${t||'Pourquoi ?'} ›</button>`;
  E.lectProg=(bar,k,n,mot)=>{if(!bar)return;const t=bar.querySelector('.lect-n'),pr=bar.querySelector('.lect-pr'),i=pr&&pr.querySelector('i');
    k=Math.max(0,Math.min(n,k));if(t)t.textContent=`${mot||'Coup'} ${k} / ${n}`;
    if(i)i.style.width=(n?k/n*100:0)+'%';if(pr){pr.setAttribute('role','progressbar');pr.setAttribute('aria-valuemin',0);pr.setAttribute('aria-valuemax',n);pr.setAttribute('aria-valuenow',k);pr.setAttribute('aria-label',mot||'Coup')}};
  E.glisser=(zone,suiv,prec,actif)=>{if(!zone||zone.dataset.glisse)return;zone.dataset.glisse=1;zone.classList.add('glisse');let d=null;
    zone.addEventListener('pointerdown',e=>{d=e.pointerType==='touch'&&(!actif||actif())?{x:e.clientX,y:e.clientY,t:Date.now()}:null},{passive:true});
    zone.addEventListener('pointercancel',()=>{d=null});
    zone.addEventListener('pointerup',e=>{if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y,dt=Date.now()-d.t;d=null;
      if(Math.abs(dx)>=50&&Math.abs(dx)>1.6*Math.abs(dy)&&dt<800){(dx<0?suiv:prec)()}},{passive:true});};
})();


// ===== Problème du jour : petit point sur l'onglet « Problème » tant que le problème du jour n'est pas fini =====
// L'état est gardé par probleme/index.html dans localStorage (echecs-probleme-v1) : {jours:{'AAAA-MM-JJ':{etat,…}}, serie, record, derniere}.
// etat : 'premier' (résolu du premier coup), 'resolu', 'vu' (solution vue) ; sinon le problème reste à faire.
(function(){
  const E=window.Echecs=window.Echecs||{};
  E.PB_CLE='echecs-probleme-v1';
  E.pbLire=()=>{try{const s=JSON.parse(localStorage.getItem(E.PB_CLE)||'null');return s&&typeof s==='object'?s:{}}catch(e){return {}}};
  E.pbCle=d=>{d=d||new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  E.pbFini=(k,s)=>{s=s||E.pbLire();const j=(s.jours||{})[k||E.pbCle()];return !!j&&['premier','resolu','vu'].includes(j.etat)};
  E.pbPoint=()=>{const f=E.pbFini();document.querySelectorAll('nav.top .site a[href$="probleme/"]').forEach(a=>{a.classList.toggle('pt',!f);
    const t=f?'':' (problème du jour à résoudre)';a.setAttribute('aria-label',a.textContent.trim()+t)})};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',E.pbPoint);else E.pbPoint();
  addEventListener('storage',e=>{if(e.key===E.PB_CLE)E.pbPoint()});
  // Après minuit, le point revient quand on revient sur la page.
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)E.pbPoint()});
})();
