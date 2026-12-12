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
  const RKEY='echecs-reglages-v1',DEF={notation:'int',theme:'vert',son:true,vibr:true,objectif:5};
  E.RKEY=RKEY;E.DEF=DEF;
  E.reglages=()=>{let r={};try{r=JSON.parse(localStorage.getItem(RKEY)||'{}')||{}}catch(e){}return Object.assign({},DEF,r)};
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
    const s=n.querySelector('.site'),fixe=s&&getComputedStyle(s).position==='fixed';
    R.style.setProperty('--bar-h',fixe?s.offsetHeight+'px':'0px');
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
