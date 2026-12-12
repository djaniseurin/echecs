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
