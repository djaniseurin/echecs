// Calendrier du « Problème du jour » : le même problème pour tout le monde à la même date (date locale de l'appareil).
//  - n° 1 le lundi 14 décembre 2026, puis un par jour ;
//  - du lundi au samedi : un problème Lichess (liste « lichess », dans l'ordre : les niveaux tournent) ;
//  - le dimanche : « Le problème des champions » (liste « champions », tirée des parties célèbres) ;
//  - quand une liste est finie, on recommence au début. Aucun hasard.
// Utilisé par probleme/index.html, l'Accueil et tools/verifier-problemes.js (Node).
(function(racine){
  const DEBUT=[2026,11,14]; // 14/12/2026 (mois comptés à partir de 0), un lundi
  // Numéro du jour (0 = 14/12/2026), calculé sur la date du calendrier, sans tenir compte de l'heure ni des changements d'heure.
  const jour=d=>Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(...DEBUT))/864e5);
  const dateDe=n=>new Date(DEBUT[0],DEBUT[1],DEBUT[2]+n);
  const cle=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const mod=(a,b)=>((a%b)+b)%b;
  // Problème du jour n (n peut être négatif si l'horloge de l'appareil est avant le 14/12/2026).
  function probleme(data,n){
    const sem=Math.floor(n/7),j=mod(n,7); // j : 0 = lundi … 6 = dimanche
    if(j===6&&data.champions.length)return {p:data.champions[mod(sem,data.champions.length)],champion:true};
    const L=data.lichess.length?data.lichess:data.champions;
    return {p:L[mod(sem*6+Math.min(j,5),L.length)],champion:!data.lichess.length};
  }
  const API={jour,dateDe,cle,probleme,aujourdhui:()=>jour(new Date())};
  if(typeof module!=='undefined'&&module.exports)module.exports=API;else racine.Calendrier=API;
})(typeof window!=='undefined'?window:this);
