// Écran de démarrage animé : affiché une fois par session (ouverture de l'appli ou du site).
(function(){
  try{if(sessionStorage.getItem('splash-vu'))return;sessionStorage.setItem('splash-vu','1')}catch(e){}
  var reduit=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var css=`
#splash{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:radial-gradient(circle at 50% 42%,#3a3734 0,#262421 70%);color:#fff;transition:opacity .45s ease,visibility .45s;cursor:pointer}
#splash.out{opacity:0;visibility:hidden}
#splash .sp-in{display:grid;justify-items:center;gap:18px;padding:24px;text-align:center}
#splash svg{width:min(42vw,190px);height:auto;overflow:visible}
#splash .sp-tile{transform-box:fill-box;transform-origin:center;animation:spTile .55s cubic-bezier(.34,1.56,.64,1) both}
#splash .sp-pawn{transform-box:fill-box;transform-origin:center bottom;animation:spPawn .5s .3s cubic-bezier(.22,1,.36,1) both}
#splash .sp-cap{transform-box:fill-box;transform-origin:center;animation:spCap .6s .75s cubic-bezier(.3,1.6,.5,1) both}
#splash .sp-drop{transform-box:fill-box;transform-origin:center;animation:spCap .6s .75s cubic-bezier(.3,1.6,.5,1) both}
#splash .sp-tassel{transform-box:view-box;transform-origin:256px 169px;animation:spSwing 1.1s 1.3s ease-in-out both}
#splash .sp-shine{animation:spShine .9s 1.25s ease-in-out both}
#splash .sp-name{font:800 clamp(30px,8vw,44px)/1 Montserrat,"Nunito Sans",system-ui,sans-serif;letter-spacing:.5px;animation:spUp .5s 1.15s ease-out both}
#splash .sp-tag{font:700 13px/1.2 "Nunito Sans",system-ui,sans-serif;letter-spacing:2.5px;text-transform:uppercase;color:#d9b36a;animation:spUp .5s 1.35s ease-out both}
#splash .sp-bar{width:120px;height:4px;border-radius:2px;background:#3c3a37;overflow:hidden;animation:spUp .4s 1.4s ease-out both}
#splash .sp-bar i{display:block;height:100%;width:100%;background:#81b64c;transform-origin:left;animation:spLoad .9s 1.45s ease-in-out both}
@keyframes spTile{from{opacity:0;transform:scale(.55) rotate(-8deg)}to{opacity:1;transform:none}}
@keyframes spPawn{from{opacity:0;transform:translateY(60px) scaleY(.85)}to{opacity:1;transform:none}}
@keyframes spCap{0%{opacity:0;transform:translateY(-170px) rotate(-18deg)}60%{opacity:1}100%{opacity:1;transform:none}}
@keyframes spSwing{0%,100%{transform:rotate(0)}25%{transform:rotate(14deg)}55%{transform:rotate(-9deg)}80%{transform:rotate(4deg)}}
@keyframes spShine{from{transform:translateX(-420px)}to{transform:translateX(520px)}}
@keyframes spUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes spLoad{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@media(prefers-reduced-motion:reduce){#splash *{animation:none!important}}`;
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  var d=document.createElement('div');d.id='splash';d.setAttribute('role','presentation');
  d.innerHTML=`<div class="sp-in">
<svg viewBox="0 0 512 512" aria-hidden="true">
 <defs><clipPath id="spClip"><rect width="512" height="512" rx="112"/></clipPath>
 <linearGradient id="spGl" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
 <g class="sp-tile"><rect width="512" height="512" rx="112" fill="#2e5a4e"/>
  <g clip-path="url(#spClip)"><rect class="sp-shine" x="-60" y="-100" width="140" height="720" fill="url(#spGl)" transform="rotate(20 256 256)"/></g></g>
 <g transform="translate(256 262) scale(.84) translate(-256 -297)">
  <g class="sp-pawn" fill="#f1e7d2"><circle cx="256" cy="246" r="44"/><rect x="198" y="296" width="116" height="26" rx="13"/><path d="M222 322 H290 C292 360 304 392 330 418 H182 C208 392 220 360 222 322 Z"/><rect x="160" y="414" width="192" height="40" rx="12"/></g>
  <g class="sp-cap"><path d="M196 196 H316 V238 C282 258 230 258 196 238 Z" fill="#c8913c"/><path d="M256 140 L372 186 L256 232 L140 186 Z" fill="#e2aa50"/></g>
  <g class="sp-drop"><g class="sp-tassel"><path d="M256 186 L336 196 V246" fill="none" stroke="#f1e7d2" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="336" cy="256" r="12" fill="#f1e7d2"/></g></g>
 </g>
</svg>
<div class="sp-name">Échecs</div>
<div class="sp-tag">Règles · Ouvertures · Analyse</div>
<div class="sp-bar"><i></i></div>
</div>`;
  function poser(){document.body.insertBefore(d,document.body.firstChild)}
  if(document.body)poser();else document.addEventListener('DOMContentLoaded',poser);
  var fini=false;
  function fermer(){if(fini)return;fini=true;d.classList.add('out');setTimeout(function(){d.remove();st.remove()},500)}
  d.addEventListener('click',fermer);
  setTimeout(fermer,reduit?700:2500);
})();
