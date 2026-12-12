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
