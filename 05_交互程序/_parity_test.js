const fs = require('fs');
const path = require('path');
const vm = require('vm');

const base = path.join(__dirname, 'assets');
const ctx = { console, globalThis: null, window: undefined };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(base, 'data.js'), 'utf8'), ctx);
global.APP_DATA = ctx.APP_DATA;
const model = require(path.join(base, 'model.js'));

const scenarios = [
  { name: 'TMP10', adds: [{ id: 'tmp', dose: 10 }] },
  { name: 'TMP+EA', adds: [{ id: 'tmp', dose: 10 }, { id: 'ethyl_acetate', dose: 150 }] },
  { name: 'TMP+EL', adds: [{ id: 'tmp', dose: 10 }, { id: 'ethyl_lactate', dose: 150 }] },
  { name: 'Chenpi', adds: [{ id: 'chenpi', dose: 1.5 }] },
  { name: 'gEVG', adds: [{ id: 'gamma_EVG', dose: 30 }] },
  { name: 'Lactic', adds: [{ id: 'lactic_acid', dose: 100 }] },
];
const out = {};
for (const s of scenarios) {
  const r = model.predict('W52', s.adds, 400, 11);
  out[s.name] = {};
  for (const a of model.ATTR_IDS) {
    out[s.name][a] = {
      d: +r.attributes[a].delta.toFixed(3),
      lo: +r.attributes[a].p05.toFixed(3),
      hi: +r.attributes[a].p95.toFixed(3),
    };
  }
  out[s.name].pairs = r.pairs.slice(0, 5).map(p => [p.a, p.b, p.label, +p.R.toFixed(2), +p.g.toFixed(2)]);
}
console.log(JSON.stringify(out, null, 1));
