// Longueur des textes affichés dans les bulles sur téléphone : node tests/longueurs.js
// Sur un écran de 360 px, une bulle doit se lire en entier sans défiler, en 16 px au moins.
// Limites (en caractères, balises HTML et ** retirés) :
//   Bases, mode pas à pas (bases/lessons.js, COURT) : titre + texte 110, consigne 40
//   Parties (parties/games/*.json) : commentaire court de chaque coup (champ c) 90
//   Ouvertures (ouvertures/lines.js) : intro de chaque variante (champ d) 90
// Chaque texte trop long est listé avec son emplacement ; le code de sortie vaut 1 s'il y en a.
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.join(__dirname, '..');
const net = s => String(s || '').replace(/<[^>]*>/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
const LIM = { bases: 110, consigne: 40, partie: 90, intro: 90 };
let total = 0, trop = 0;
const voir = (ou, texte, max) => {
  total++;
  const n = net(texte).length;
  if (n > max) { trop++; console.log(`✗ ${ou} : ${n} caractères (max ${max})\n    ${net(texte)}`); }
};

// Bases
const { LESSONS } = require(path.join(R, 'bases', 'lessons.js'));
let nb = 0;
for (const l of LESSONS) l.steps.forEach((s, i) => {
  nb++;
  const ou = `Bases · ${l.id} · étape ${i + 1}`;
  if (!s.s) { trop++; console.log(`✗ ${ou} : pas de texte court (s)`); return; }
  voir(ou + ' · texte', s.s, LIM.bases);
  if (!s.c) { trop++; console.log(`✗ ${ou} : pas de consigne (c)`); }
  else voir(ou + ' · consigne', s.c, LIM.consigne);
});

// Parties
const dir = path.join(R, 'parties', 'games');
const ids = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')).parties;
let np = 0;
for (const id of ids) {
  const g = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8'));
  g.coups.forEach((m, i) => { np++; voir(`Parties · ${id} · coup ${i + 1} (${m.san})`, m.c, LIM.partie); });
}

// Ouvertures
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(R, 'ouvertures', 'lines.js'), 'utf8') + ';this.OPEN=OPEN;', ctx);
let no = 0;
for (const o of ctx.OPEN) o.vars.forEach(v => { no++; voir(`Ouvertures · ${o.id} · ${v.name} · intro`, v.d, LIM.intro); });

console.log(`\nBases : ${nb} étapes · Parties : ${np} coups · Ouvertures : ${no} variantes`);
console.log(`${total} textes vérifiés, ${trop} trop long${trop > 1 ? 's' : ''}.`);
process.exit(trop ? 1 : 0);
