const fs = require('fs'); const path = require('path'); const vm = require('vm');
const base = path.join(__dirname, 'assets');
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(base, 'data.js'), 'utf8'), ctx);
global.APP_DATA = ctx.APP_DATA;
const M = require(path.join(base, 'model.js'));
const cases = [
  ['TMP10', [{id:'tmp',dose:10}]],
  ['TMP+EA', [{id:'tmp',dose:10},{id:'ethyl_acetate',dose:150}]],
  ['TMP+EL', [{id:'tmp',dose:10},{id:'ethyl_lactate',dose:150}]],
  ['Chenpi', [{id:'chenpi',dose:1.5}]],
  ['gEVG', [{id:'gamma_EVG',dose:30}]],
  ['Lactic', [{id:'lactic_acid',dose:100}]],
];
for (const [name, adds] of cases) {
  const r = M.predict('W52', adds, 2000, 7);
  const A = r.attributes;
  console.log(name,
    'roast', A.aroma_roast.delta.toFixed(2),
    'fruity', A.aroma_fruity.delta.toFixed(2),
    'sweet', A.aroma_sweet.delta.toFixed(2),
    'bitter', A.taste_bitter.delta.toFixed(2),
    'astr', A.mouth_astringent.delta.toFixed(2),
    'umami', A.taste_umami.delta.toFixed(2),
    'body', A.mouth_body.delta.toFixed(2),
    'sour', A.taste_sour.delta.toFixed(2));
  console.log('  pairs', r.pairs.slice(0,3).map(p=>`${p.a}×${p.b}:${p.label} R=${p.R.toFixed(2)} g=${p.g.toFixed(2)}`).join(' | '));
}
