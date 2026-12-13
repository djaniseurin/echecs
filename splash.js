// Écran de démarrage « PawnFish » : le pion du logo reçoit sa toque de diplômé.
// Affiché une fois par session : ouverture de l'appli installée ou arrivée sur le site depuis l'extérieur.
// Pas rejoué quand on navigue entre les sections. Toucher l'écran pour passer.
(function(){
  var NOM='PawnFish';                      // nom du site
  var SLOGAN='Du pion à la dame';         // phrase sous le nom
  var interne=false;try{interne=!!document.referrer&&new URL(document.referrer).origin===location.origin}catch(e){}
  if(interne&&!/splash-app/.test(location.search))return;
  // Une seule fois par session, même si on revient sur le site depuis un autre site.
  try{if(!/splash-app/.test(location.search)){if(sessionStorage.getItem('echecs-splash'))return;sessionStorage.setItem('echecs-splash','1')}}catch(e){}
  var reduit=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var css=`
#splash{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;overflow:hidden;cursor:pointer;
  background:radial-gradient(circle at 50% 42%,#30463f 0,#262421 46%,#1d1b19 100%);color:#fff;
  transition:opacity .4s ease,visibility .4s,transform .4s ease}
#splash.out{opacity:0;visibility:hidden;transform:scale(1.04)}
#splash{--s:min(46vw,200px)}
#splash .sp-grid{position:absolute;inset:-10%;opacity:.07;
  background:conic-gradient(#f1e7d2 25%,transparent 0 50%,#f1e7d2 0 75%,transparent 0) 0 0/64px 64px;
  -webkit-mask:radial-gradient(circle at 50% 42%,#000 0,transparent 60%);mask:radial-gradient(circle at 50% 42%,#000 0,transparent 60%);
  animation:spGrid 1.6s ease-out both}
#splash .sp-box{position:relative;display:grid;justify-items:center;gap:22px;margin-top:-6vh}
#splash svg{width:var(--s);height:var(--s);overflow:visible;filter:drop-shadow(0 18px 30px #0007)}
#splash .sp-tile{transform-box:fill-box;transform-origin:center;animation:spTile .6s cubic-bezier(.34,1.56,.64,1) both}
#splash .sp-pawn{animation:spPawn .55s .25s cubic-bezier(.22,1,.36,1) both}
#splash .sp-cap{transform-box:fill-box;transform-origin:50% 100%;animation:spCap .7s .62s cubic-bezier(.3,1.5,.55,1) both}
#splash .sp-tassel{transform-box:view-box;transform-origin:336px 196px;animation:spSwing 1.1s 1.15s ease-in-out both}
#splash .sp-ring{transform-box:fill-box;transform-origin:center;animation:spRing .7s 1.02s ease-out both}
#splash .sp-shine{animation:spShine .8s 1.05s ease-in-out both}
#splash .sp-spark{transform-box:fill-box;transform-origin:center;animation:spSpark .8s ease-out both}
#splash .sp-name{display:flex;font:800 clamp(30px,8.6vw,52px)/1 Montserrat,"Nunito Sans",system-ui,sans-serif;letter-spacing:.5px}
#splash .sp-name span{display:inline-block;animation:spLetter .45s cubic-bezier(.22,1,.36,1) both}
#splash .sp-tag{font:700 13px/1.2 "Nunito Sans",system-ui,sans-serif;letter-spacing:3px;text-transform:uppercase;color:#e2aa50;animation:spUp .5s 1.45s ease-out both}
#splash .sp-dots{display:flex;gap:7px;margin-top:4px;animation:spUp .4s 1.5s ease-out both}
#splash .sp-dots i{width:7px;height:7px;border-radius:50%;background:#81b64c;animation:spDot 1s 1.55s ease-in-out infinite both}
#splash .sp-dots i:nth-child(2){animation-delay:1.7s}#splash .sp-dots i:nth-child(3){animation-delay:1.85s}
@keyframes spGrid{from{opacity:0;transform:scale(1.15)}to{opacity:.07;transform:none}}
@keyframes spTile{from{opacity:0;transform:scale(.4) rotate(-10deg)}to{opacity:1;transform:none}}
@keyframes spPawn{from{transform:translateY(240px)}to{transform:none}}
@keyframes spCap{0%{opacity:0;transform:translateY(-260px) rotate(-22deg)}55%{opacity:1;transform:translateY(6px) rotate(3deg) scaleY(.9)}75%{transform:translateY(-6px) rotate(-1deg)}100%{opacity:1;transform:none}}
@keyframes spSwing{0%,100%{transform:rotate(0)}25%{transform:rotate(16deg)}55%{transform:rotate(-10deg)}80%{transform:rotate(4deg)}}
@keyframes spRing{0%{opacity:0;transform:scale(.3)}12%{opacity:.9}100%{opacity:0;transform:scale(1.5)}}
@keyframes spShine{from{transform:translateX(-440px)}to{transform:translateX(560px)}}
@keyframes spSpark{0%{opacity:0;transform:scale(0) rotate(0)}50%{opacity:1;transform:scale(1.1) rotate(45deg)}100%{opacity:0;transform:scale(.6) rotate(90deg)}}
@keyframes spLetter{from{opacity:0;transform:translateY(22px) scale(.9)}to{opacity:1;transform:none}}
@keyframes spUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes spDot{0%,100%{opacity:.35;transform:scale(.8)}50%{opacity:1;transform:scale(1)}}
@media(prefers-reduced-motion:reduce){#splash *,#splash{animation:none!important;transition:none!important}}`;
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  var lettres=NOM.split('').map(function(l,i){return '<span style="animation-delay:'+(1.1+i*0.045).toFixed(2)+'s">'+(l===' '?'&nbsp;':l)+'</span>'}).join('');
  var spark=function(x,y,s,del){return '<g transform="translate('+x+' '+y+') scale('+s+')"><path class="sp-spark" style="animation-delay:'+del+'s" d="M0 -18 C3 -4 4 -3 18 0 C4 3 3 4 0 18 C-3 4 -4 3 -18 0 C-4 -3 -3 -4 0 -18 Z" fill="#e2aa50"/></g>'};
  var d=document.createElement('div');d.id='splash';d.setAttribute('role','presentation');
  d.innerHTML='<div class="sp-grid"></div><div class="sp-box"><svg viewBox="0 0 512 512" aria-hidden="true">'+
   // Même relief que icons/logo.svg : dégradé du fond, ombre portée du pion, faces ombrées découpées (clipPath),
   // dessous et tranche plus sombres pour la toque, ombre du cordon et gland à moitié ombré. Les id sont préfixés « sp- ».
   '<defs><clipPath id="spClip"><rect width="512" height="512" rx="112"/></clipPath>'+
   '<linearGradient id="spGl" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'+
   '<linearGradient id="sp-bgb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#357061"/><stop offset="1" stop-color="#2a5247"/></linearGradient>'+
   '<clipPath id="sp-cbaseb"><rect x="160" y="414" width="192" height="40" rx="12"/></clipPath>'+
   '<clipPath id="sp-cbodyb"><path d="M222 322 H290 C292 360 304 392 330 418 H182 C208 392 220 360 222 322 Z"/></clipPath>'+
   '<clipPath id="sp-ccolb"><rect x="198" y="296" width="116" height="26" rx="13"/></clipPath>'+
   '<clipPath id="sp-cheadb"><circle cx="256" cy="246" r="44"/></clipPath></defs>'+
   '<g class="sp-tile"><rect width="512" height="512" rx="112" fill="url(#sp-bgb)"/>'+
   '<g clip-path="url(#spClip)">'+
     '<circle class="sp-ring" cx="256" cy="230" r="150" fill="none" stroke="#e2aa50" stroke-width="10"/>'+
     '<g transform="translate(256 262) scale(.84) translate(-256 -297)">'+
       '<g class="sp-pawn">'+
         '<g fill="#1c3a31" opacity=".55" transform="translate(10 12)"><rect x="160" y="414" width="192" height="40" rx="12"/><path d="M222 322 H290 C292 360 304 392 330 418 H182 C208 392 220 360 222 322 Z"/><rect x="198" y="296" width="116" height="26" rx="13"/><circle cx="256" cy="246" r="44"/></g>'+
         '<rect x="160" y="414" width="192" height="40" rx="12" fill="#f8f0df"/>'+
         '<g clip-path="url(#sp-cbaseb)"><rect x="266" y="400" width="120" height="60" fill="#d6c39d"/><rect x="150" y="440" width="220" height="20" fill="#bfa97f"/></g>'+
         '<path d="M222 322 H290 C292 360 304 392 330 418 H182 C208 392 220 360 222 322 Z" fill="#f8f0df"/>'+
         '<g clip-path="url(#sp-cbodyb)"><path d="M262 300 C266 350 278 392 300 430 H360 V300 Z" fill="#d6c39d"/></g>'+
         '<rect x="198" y="296" width="116" height="26" rx="13" fill="#f8f0df"/>'+
         '<g clip-path="url(#sp-ccolb)"><rect x="266" y="290" width="60" height="40" fill="#d6c39d"/><rect x="190" y="314" width="140" height="12" fill="#bfa97f"/></g>'+
         '<circle cx="256" cy="246" r="44" fill="#f8f0df"/>'+
         '<g clip-path="url(#sp-cheadb)"><path d="M262 206 C288 220 294 262 268 292 H320 V206 Z" fill="#d6c39d"/></g>'+
       '</g>'+
     '</g>'+
     '<rect class="sp-shine" x="-60" y="-100" width="140" height="720" fill="url(#spGl)" transform="rotate(20 256 256)"/>'+
   '</g></g>'+
   '<g transform="translate(256 262) scale(.84) translate(-256 -297)"><g class="sp-cap">'+
     '<path d="M196 196 H316 V238 C282 258 230 258 196 238 Z" fill="#d9a04a"/><path d="M262 196 H316 V238 C300 247 282 252 262 254 Z" fill="#b37a30"/>'+
     '<path d="M256 152 L372 198 L256 244 L140 198 Z" fill="#a36d26"/><path d="M256 140 L372 186 L256 232 L140 186 Z" fill="#efb85a"/><path d="M256 186 L372 186 L256 232 Z" fill="#dfa047"/>'+
     '<g class="sp-tassel"><path d="M256 190 L336 200 V250" fill="none" stroke="#7a521c" stroke-opacity=".45" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'+
       '<path d="M256 186 L336 196 V246" fill="none" stroke="#f8f0df" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'+
       '<circle cx="336" cy="256" r="12" fill="#f8f0df"/><path d="M336 244 A12 12 0 0 1 336 268 Z" fill="#d6c39d"/></g>'+
   '</g></g>'+
   spark(-40,60,2.2,1.04)+spark(556,30,2.8,1.1)+spark(566,410,1.8,1.18)+spark(-54,440,1.5,1.14)+
   '</svg><div class="sp-name" aria-label="'+NOM+'">'+lettres+'</div><div class="sp-tag">'+SLOGAN+'</div><div class="sp-dots"><i></i><i></i><i></i></div></div>';
  var html=document.documentElement,ov=html.style.overflow;html.style.overflow='hidden';
  function poser(){document.body.insertBefore(d,document.body.firstChild)}
  if(document.body)poser();else document.addEventListener('DOMContentLoaded',poser);
  var fini=false;
  function fermer(){if(fini)return;fini=true;d.classList.add('out');html.style.overflow=ov;setTimeout(function(){d.remove();st.remove()},420)}
  d.addEventListener('click',fermer);
  setTimeout(fermer,reduit?700:1900);
})();
