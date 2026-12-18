/* ============================================================
   醇境·醇感智算 — 纯模型层（浏览器 / Node 共用）
   与 04_模型/src/model.py 共享核心方程；W45 与自定义基酒是网站情景层扩展，
   Python 端尚未包含 45% 情景与自定义基酒数据。
   ============================================================ */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SensoryModel = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const D = (typeof window !== "undefined" ? window.APP_DATA : globalThis.APP_DATA);
  if (!D) throw new Error("APP_DATA 未加载");

  const ATTRS = D.attributes;
  const ATTR = {};
  const ATTR_IDS = ATTRS.map(a => a.id);
  ATTRS.forEach(a => { ATTR[a.id] = a; });

  const ENTITIES = {};
  D.compounds.forEach(c => { ENTITIES[c.id] = Object.assign({}, c, { kind: "compound" }); });
  D.extracts.forEach(e => { ENTITIES[e.id] = Object.assign({}, e, { kind: "extract", cls: e.cls || "提取物" }); });

  // ------------------------------------------------------------ scenarios
  // 内置 W52/W39（后续可加 W45）；自定义基酒只存在运行时，不写入 data.js。
  const SCENARIOS = {};
  Object.keys(D.meta.scenarios || {}).forEach(id => {
    const abv = Number(String(id).replace(/[^0-9]/g, "")) || 52;
    SCENARIOS[id] = {
      id: id, name: D.meta.scenarios[id], abv: abv, ph: 4.5, user: false,
      desc: id === "W52"
        ? "以 52%vol 成品酒为锚点：骨架酯高、灼烧感强、窖香突出。"
        : "以 39%vol 为锚点：香气阈值更低、灼烧更弱、酒体更轻。"
    };
  });
  // W45：S1 表2 的 45%vol 骨架酯 + 52/39 线性插值基线（P0，不是实测 panel）。
  (function addW45() {
    if (!SCENARIOS.W52 || !SCENARIOS.W39) return;
    const f = (45 - 39) / (52 - 39);
    const base = {}, baseline = {};
    for (const cid in ENTITIES) {
      if (ENTITIES[cid].kind !== "compound") continue;
      const a = scenarioBase("W39", cid), b = scenarioBase("W52", cid);
      const v = a + (b - a) * f;
      if (v > 0) base[cid] = v;
    }
    for (const a of ATTR_IDS) baseline[a] = scenarioBaseline("W39", a) + (scenarioBaseline("W52", a) - scenarioBaseline("W39", a)) * f;
    // 同一篇文献 S1 表2 的 45%vol 实测骨架酯（mg/100 mL ×10 = mg/L）
    base.ethyl_hexanoate = 2039.1;
    base.ethyl_acetate = 684.3;
    base.ethyl_lactate = 612.3;
    base.ethyl_butyrate = 158.9;
    SCENARIOS.W45 = {
      id: "W45", name: "45%vol 五粮液", abv: 45, ph: 4.5, user: false,
      base: base, baseline: baseline,
      desc: "45%vol：骨架酯来自 S1 表2；12 属性基线为 52/39 线性插值（P0），不是实测 panel。"
    };
  })();
  function scenarioInfo(id) { return SCENARIOS[id] || SCENARIOS.W52; }
  function listScenarios() {
    return Object.keys(SCENARIOS).map(id => {
      const s = SCENARIOS[id];
      return { id: id, name: s.name, abv: s.abv, ph: s.ph, desc: s.desc, user: !!s.user, batch: !!s.batch, batchOf: s.batchOf || null, batchDate: s.batchDate || null, batchNote: s.batchNote || null };
    }).sort((a, b) => (b.user ? 1 : 0) - (a.user ? 1 : 0) || a.abv - b.abv);
  }
  function scenarioAbv(id) { return scenarioInfo(id).abv || 52; }
  function scenarioBase(id, compoundId) {
    const s = SCENARIOS[id];
    if (s && s.base && Object.prototype.hasOwnProperty.call(s.base, compoundId)) return s.base[compoundId];
    const e = ENTITIES[compoundId];
    return (e && e.base && e.base[id]) || 0;
  }
  function scenarioBaseline(id, attr) {
    const s = SCENARIOS[id];
    if (s && s.baseline && isFinite(s.baseline[attr])) return s.baseline[attr];
    return (ATTR[attr] && ATTR[attr].baseline && ATTR[attr].baseline[id]) || 0;
  }
  function registerScenario(raw) {
    raw = raw || {};
    const name = String(raw.name || "").trim();
    if (!name) throw new Error("基酒名称不能为空");
    const abv = Math.max(20, Math.min(70, Number(raw.abv) || 52));
    const ph = Math.max(3, Math.min(6, Number(raw.ph) || 4.5));
    const customTemplate = raw.template === "custom";
    const template = customTemplate ? "W52" : (SCENARIOS[raw.template] ? raw.template : "W52");
    const id = raw.id || ("base_" + Date.now().toString(36));
    const base = {};
    for (const cid in ENTITIES) {
      if (ENTITIES[cid].kind === "compound") {
        const v = scenarioBase(template, cid);
        if (v > 0) base[cid] = v;
      }
    }
    for (const cid of ["ethyl_hexanoate", "ethyl_acetate", "ethyl_lactate", "ethyl_butyrate"]) {
      const v = Number(raw.base && raw.base[cid]);
      if (isFinite(v) && v > 0) base[cid] = v;
    }
    const baseline = {};
    for (const a of ATTR_IDS) {
      const v = Number(raw.baseline && raw.baseline[a]);
      baseline[a] = isFinite(v) ? Math.max(0, Math.min(10, v)) : scenarioBaseline(template, a);
    }
    const s = {
      id: id, name: name, abv: abv, ph: ph, template: customTemplate ? "custom" : template,
      base: base, baseline: baseline, user: true,
      batch: !!raw.batch, batchOf: raw.batchOf || null,
      batchDate: raw.batchDate || null, batchNote: raw.batchNote || null,
      desc: raw.desc || (customTemplate
        ? "自定义基酒：骨架酯/12 属性基线由用户填写；其他成分沿用 W52 模板补齐；U 级情景。"
        : ("自定义基酒：骨架成分沿用 " + scenarioInfo(template).name + " 模板，其他成分按模板补齐；U 级情景。"))
    };
    SCENARIOS[id] = s;
    return s;
  }
  function removeScenario(id) {
    if (SCENARIOS[id] && SCENARIOS[id].user) { delete SCENARIOS[id]; return true; }
    return false;
  }
  function exportUserScenarios() {
    return Object.keys(SCENARIOS).filter(id => SCENARIOS[id].user).map(id => {
      const s = SCENARIOS[id];
      return { id: id, name: s.name, abv: s.abv, ph: s.ph, template: s.template, base: s.base, baseline: s.baseline, desc: s.desc, batch: !!s.batch, batchOf: s.batchOf || null, batchDate: s.batchDate || null, batchNote: s.batchNote || null };
    });
  }
  function importUserScenarios(list) {
    if (!Array.isArray(list)) return 0;
    let n = 0;
    for (const raw of list) {
      if (!raw || !raw.name) continue;
      try { registerScenario(raw); n++; } catch (e) {}
    }
    return n;
  }

  const PAIR_INDEX = {};
  D.pairs.forEach(p => { PAIR_INDEX[p.a + "|" + p.b] = p; PAIR_INDEX[p.b + "|" + p.a] = p; });

  const CLASS_PRIOR = {};
  D.class_prior.forEach(row => { CLASS_PRIOR[row[0] + "|" + row[1]] = { R: row[2], attr: row[3] }; });

  const EXTRACT_PRIOR = D.extract_prior;
  const P = D.params;
  const GEN = P.generic;

  // ------------------------------------------------------------ user data (U)
  // 用户录入成分：最小字段 + 同类中位数补全 + 更宽 sigma。
  // 只进入运行时 ENTITIES，不写入内置 data.js，不参与 parity 测试。
  function medianOf(arr) {
    const a = arr.filter(x => isFinite(x) && x > 0).sort((x, y) => x - y);
    if (!a.length) return 0;
    const n = a.length;
    return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
  }
  function inferThreshold(cls, key) {
    const pool = D.compounds.filter(c => c.cls === cls && c[key] > 0).map(c => c[key]);
    const all = D.compounds.filter(c => c[key] > 0).map(c => c[key]);
    return medianOf(pool.length ? pool : all) || 1;
  }
  function registerEntity(raw) {
    raw = raw || {};
    const kind = raw.kind === "extract" ? "extract" : "compound";
    const cls = String(raw.cls || "其他").trim() || "其他";
    const id = raw.id || ("user_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6));
    const effects = {};
    for (const a of ATTR_IDS) {
      const v = Number(raw.effects && raw.effects[a]);
      if (isFinite(v) && v !== 0) effects[a] = Math.max(-1, Math.min(1, v));
    }
    const e = Object.assign({}, raw, {
      id: id, kind: kind, cls: cls, effects: effects,
      evidence: raw.evidence === "I" ? "I" : "U",
      imputed: !!raw.imputed,
      user: true,
      user_sigma: raw.evidence === "I" ? 0.06 : 0.04,
      note: raw.note || "用户录入；参数不完整，区间已加宽，仅作情景参考",
      source: raw.source || "user"
    });
    if (kind === "compound") {
      e.t_odor = Number(raw.t_odor) > 0 ? Number(raw.t_odor) : inferThreshold(cls, "t_odor");
      e.t_taste = Number(raw.t_taste) > 0 ? Number(raw.t_taste) : inferThreshold(cls, "t_taste");
      e.t_mouth = Number(raw.t_mouth) > 0 ? Number(raw.t_mouth) : inferThreshold(cls, "t_mouth");
      const minT = Math.min(e.t_odor, e.t_taste, e.t_mouth);
      e.max_add = Number(raw.max_add) > 0 ? Number(raw.max_add) : Math.max(1, minT * 10);
      e.dose_default = Number(raw.dose_default) > 0 ? Number(raw.dose_default) : Math.min(Math.max(minT * 1.5, e.max_add * 0.05), e.max_add * 0.4);
      e.base = { W52: 0, W39: 0 };
      e.base_sigma = 0;
      e.receptors = raw.receptors || {};
    } else {
      e.dose_min = Number(raw.dose_min) > 0 ? Number(raw.dose_min) : 0.5;
      e.dose_max = Number(raw.dose_max) > 0 ? Number(raw.dose_max) : 3.0;
      e.dose_default = Number(raw.dose_default) > 0 ? Number(raw.dose_default) : Math.min(e.dose_max, e.dose_min * 2.5);
      e.unknown = Number(raw.unknown) >= 0 ? Number(raw.unknown) : 0.35;
      e.batch_cv = Number(raw.batch_cv) > 0 ? Number(raw.batch_cv) : 0.3;
      e.receptors = raw.receptors || {};
      e.evidence = raw.evidence === "I" ? "I" : "U";
      e.note = raw.note || "用户录入提取物；未知组分比例已按 35% 处理，区间已加宽";
    }
    ENTITIES[id] = e;
    return e;
  }
  function removeEntity(id) {
    if (ENTITIES[id] && ENTITIES[id].user) { delete ENTITIES[id]; return true; }
    return false;
  }
  function exportUserEntities() {
    return Object.keys(ENTITIES).filter(id => ENTITIES[id].user).map(id => {
      const e = ENTITIES[id];
      const out = { id: e.id, name: e.name, kind: e.kind, cls: e.cls, effects: e.effects, note: e.note, source: e.source, evidence: e.evidence, imputed: e.imputed, user_sigma: e.user_sigma };
      if (e.kind === "compound") {
        out.t_odor = e.t_odor; out.t_taste = e.t_taste; out.t_mouth = e.t_mouth;
        out.max_add = e.max_add; out.dose_default = e.dose_default;
      } else {
        out.dose_min = e.dose_min; out.dose_max = e.dose_max; out.unknown = e.unknown;
        out.batch_cv = e.batch_cv; out.dose_default = e.dose_default;
      }
      return out;
    });
  }
  function importUserEntities(list) {
    if (!Array.isArray(list)) return 0;
    let n = 0;
    for (const raw of list) {
      if (!raw || !raw.name) continue;
      try { registerEntity(raw); n++; } catch (e) {}
    }
    return n;
  }

  let STATE_ABV = 52;

  // ------------------------------------------------------------ RNG
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r, mean, sd) {
    let u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return (mean || 0) + (sd == null ? 1 : sd) * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function lognormal(r, median, sd) { return median * Math.exp(gauss(r, 0, sd)); }

  // ------------------------------------------------------------ helpers
  function clip(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  const clamp = clip;
  function median(arr) {
    const a = Array.from(arr).sort((x, y) => x - y);
    const n = a.length;
    if (n === 0) return 0;
    return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
  }
  function quantile(arr, q) {
    // 空输入直接返回 0，避免排序/取值异常
    if (!arr || arr.length === 0) return 0;
    // 复制后排序，不修改调用方数组
    const sorted = Array.from(arr).sort((a, b) => a - b);
    // q 限制在 0~1；非法 q 按 0 处理
    const p = Math.min(1, Math.max(0, Number(q) || 0));
    const position = (sorted.length - 1) * p;
    const lower = Math.floor(position);
    const upper = Math.ceil(position);
    if (lower === upper) return sorted[lower];
    // 线性插值：q=0.5 时取中位
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
  }

  // ------------------------------------------------------------ base
  function baseConcentration(e, scenario, r) {
    const c = scenarioBase(scenario, e.id);
    if (c <= 0) return 0;
    if (e.base_range && e.base_range[0] > 0 && e.base_range[1] > e.base_range[0]) {
      const lo = e.base_range[0], hi = e.base_range[1];
      const span = Math.log(hi / lo) / 2;
      return c * Math.exp(gauss(r, 0, Math.min(span / 2, 0.35)));
    }
    return Math.max(0, c * Math.exp(gauss(r, 0, e.base_sigma || 0.3)));
  }

  function threshold(e, attr) {
    let base, factor;
    if (attr.indexOf("aroma") === 0) {
      base = e.t_odor; factor = Math.exp(5.0 * (STATE_ABV - 52.0) / 100.0);
    } else if (attr.indexOf("taste") === 0) {
      base = e.t_taste; factor = Math.exp(1.5 * (STATE_ABV - 52.0) / 100.0);
    } else {
      base = e.t_mouth; factor = Math.exp(0.5 * (STATE_ABV - 52.0) / 100.0);
    }
    return Math.max((base || 1e9) * factor, 1e-12);
  }

  function singleEffectEff(e, c0, dose, attr, eff) {
    if (Math.abs(eff) < 1e-9) return 0;
    const T = threshold(e, attr);
    const o0 = Math.max(c0, 0) / T;
    const o1 = Math.max(c0 + dose, 0) / T;
    const d = Math.log10(1 + o1) - Math.log10(1 + o0);
    return ATTR[attr].emax * eff * Math.tanh(P.resp_k * d);
  }
  function singleEffect(e, c0, dose, attr) {
    return singleEffectEff(e, c0, dose, attr, (e.effects && e.effects[attr]) || 0);
  }
  function perceptualWeight(e, c0, attr) {
    const eff = Math.abs((e.effects && e.effects[attr]) || 0);
    if (eff < 1e-9) return 0;
    const T = threshold(e, attr);
    const o = Math.max(c0, 0) / T;
    return ATTR[attr].emax * eff * Math.tanh(P.resp_k * Math.log10(1 + o)) * 0.55;
  }
  function presence(e, c0, dose, attr) {
    if (dose > 0) return Math.abs(singleEffect(e, c0, dose, attr));
    return perceptualWeight(e, c0, attr);
  }
  function partnerWeight(e, c0, dose, attr) {
    const modality = attr.split("_")[0];
    let m = 0;
    for (const a of ATTR_IDS) {
      if (a.split("_")[0] !== modality) continue;
      const v = dose > 0 ? Math.abs(singleEffect(e, c0, dose, a)) : perceptualWeight(e, c0, a);
      if (v > m) m = v;
    }
    // 酸可以跨模态压低香气（pH/挥发分配），但只在香气目标上作为例外
    if (modality === "aroma" && e.cls === "有机酸") {
      const v = dose > 0 ? Math.abs(singleEffect(e, c0, dose, "taste_sour")) : perceptualWeight(e, c0, "taste_sour");
      if (v > m) m = v;
    }
    return m;
  }

  // ------------------------------------------------------------ interaction
  function genericR(r) {
    const u = r();
    if (u < GEN.p_independent) return 1.0;
    if (u < GEN.p_independent + GEN.p_masking) return lognormal(r, GEN.mask_mean, GEN.mask_sd);
    return lognormal(r, GEN.syn_mean, GEN.syn_sd);
  }

  function chooseAttr(a, b) {
    let best = null, bestv = -1;
    for (const k of ATTR_IDS) {
      const v = Math.abs(((a.effects && a.effects[k]) || 0) * ((b.effects && b.effects[k]) || 0));
      if (v > bestv) { bestv = v; best = k; }
    }
    return best || "aroma_fruity";
  }

  function pairR(a, b, attr, r) {
    const p = PAIR_INDEX[a.id + "|" + b.id];
    if (p) {
      const R = clamp(p.R * Math.exp(gauss(r, 0, p.R_sd == null ? 0.1 : p.R_sd)), 0.2, 3.0);
      return { R: R, attr: p.attr, src: "specific:" + p.source };
    }
    let R0 = 1.0, src = "generic-222", known = false;
    if (a.kind === "extract" || b.kind === "extract") {
      const ex = a.kind === "extract" ? a : b;
      const co = a.kind === "extract" ? b : a;
      const tab = EXTRACT_PRIOR[ex.id] || {};
      if (Object.prototype.hasOwnProperty.call(tab, co.cls)) { R0 = tab[co.cls]; known = true; }
      src = "extract-prior";
    } else {
      const k1 = a.cls + "|" + b.cls, k2 = b.cls + "|" + a.cls;
      if (CLASS_PRIOR[k1]) { R0 = CLASS_PRIOR[k1].R; src = "class-prior"; known = true; }
      else if (CLASS_PRIOR[k2]) { R0 = CLASS_PRIOR[k2].R; src = "class-prior"; known = true; }
    }
    if (!attr) attr = chooseAttr(a, b);
    if (!known) return { R: clamp(genericR(r), 0.2, 3.0), attr: attr, src: src };
    return { R: clamp(R0 * Math.exp(gauss(r, 0, P.pair_sigma_class)), 0.2, 3.0), attr: attr, src: src };
  }

  function RToLabel(R) {
    if (R < 0.5) return "synergy";
    if (R <= 1.0) return "additive";
    return "masking";
  }

  function interactionContribution(fa, fb, R, basePair) {
    // 输入保护：NaN/undefined 按 0 处理，避免污染整张矩阵
    const a = Number(fa) || 0;
    const b = Number(fb) || 0;
    // R 非法时按 1（加成）处理
    const ratio = Number.isFinite(Number(R)) ? Number(R) : 1;
    const scale = Number(P.interaction_scale) || 0;
    // 交互强度：大于 0 协同，小于 0 掩蔽
    const strength = clamp((1.0 - ratio) * scale, -0.60, 0.60);
    if (Math.abs(strength) < 1e-6) return 0;
    if (strength > 0) {
      // 协同：两个成分方向相反时，不硬造协同
      if (a * b < 0) return 0;
      // 几何平均表示“两者都强”的联合强度
      const geometricMean = Math.sqrt(Math.abs(a) * Math.abs(b));
      return strength * geometricMean * (basePair ? 0.55 : 1);
    }
    // 掩蔽：受较弱一方限制
    const limitingFactor = Math.min(Math.abs(a), Math.abs(b));
    return -Math.abs(strength) * limitingFactor * (basePair ? 0.65 : 1);
  }

  // ------------------------------------------------------------ matrix
  function matrixDelta(adds) {
    let acid = 0, polyphenol = 0, polysaccharide = 0;
    for (const ad of adds) {
      const e = ENTITIES[ad.id];
      if (!e) continue;
      if (e.kind === "compound") {
        if (e.id === "lactic_acid" || e.id === "acetic_acid") acid += ad.dose;
      } else {
        if (e.id === "shanzha") { acid += 0.35 * ad.dose; polyphenol += ad.dose * 25.0; }
        else if (e.id === "chenpi") polyphenol += ad.dose * 6.0;
        else if (e.id === "foshou") polyphenol += ad.dose * 2.0;
        else if (e.id === "gouqi") polysaccharide += ad.dose * 35.0;
      }
    }
    return {
      taste_sour: 0.30 * Math.log10(1 + acid / 100.0) + 0.15 * Math.log10(1 + polyphenol / 100.0),
      mouth_burn: Math.min(0.45, 0.18 * Math.log10(1 + acid / 100.0)),
      mouth_astringent: 0.22 * Math.log10(1 + polyphenol / 80.0) + 0.08 * Math.log10(1 + acid / 100.0),
      mouth_body: 0.16 * Math.log10(1 + acid / 100.0) + 0.10 * Math.log10(1 + polysaccharide / 100.0)
    };
  }

  // ------------------------------------------------------------ predict once
  function predictOnce(scenario, adds, r) {
    STATE_ABV = scenarioAbv(scenario);
    const c0 = {};
    for (const id in ENTITIES) {
      const e = ENTITIES[id];
      if (e.kind === "compound") c0[id] = baseConcentration(e, scenario, r);
    }
    const y0 = {}, delta = {}, contrib = {};
    for (const a of ATTR_IDS) {
      y0[a] = scenarioBaseline(scenario, a) + gauss(r, 0, P.base_sigma);
      delta[a] = 0; contrib[a] = [];
    }

    const addDose = {};
    for (const ad of adds) addDose[ad.id] = ad.dose;

    // 单体 / 提取物主效应
    for (const ad of adds) {
      const e = ENTITIES[ad.id];
      if (!e) continue;
      const dose = Number(ad.dose) || 0;
      if (e.kind === "extract") {
        const doseEff = dose * Math.exp(gauss(r, 0, e.batch_cv || 0.2));
        const x = Math.max(0, doseEff / e.dose_max);
        const sat = x > 0 ? Math.pow(x, 0.7) / (Math.pow(x, 0.7) + Math.pow(0.28, 0.7)) : 0;
        for (const a of ATTR_IDS) {
          let eff = (e.effects && e.effects[a]) || 0;
          if (Math.abs(eff) < 1e-9) continue;
          if (e.user) eff *= 1 + gauss(r, 0, e.user_sigma || 0.04);
          if (e.unknown > 0) eff *= 1 + gauss(r, 0, 0.35 * e.unknown);
          const f = ATTR[a].emax * eff * sat;
          delta[a] += f;
          contrib[a].push({ id: e.id, name: e.name, value: f, kind: "extract" });
        }
        continue;
      }
      const c = c0[e.id] || 0;
      for (const a of ATTR_IDS) {
        const eff = (e.effects && e.effects[a]) || 0;
        if (Math.abs(eff) < 1e-9) continue;
        const effS = eff * (1 + gauss(r, 0, 0.08 + (e.user ? (e.user_sigma || 0.04) : 0)));
        const f = singleEffectEff(e, c, dose, a, effS);
        delta[a] += f;
        contrib[a].push({ id: e.id, name: e.name, value: f, kind: "compound" });
      }
    }

    // 基酒活跃成分（用于“添加物 × 基酒”交互）
    const activeBase = [];
    for (const id in ENTITIES) {
      const e = ENTITIES[id];
      if (e.kind !== "compound" || addDose[id] != null) continue;
      let o = 0;
      for (const a of ATTR_IDS) o = Math.max(o, (c0[id] || 0) / threshold(e, a));
      if (o > 0.25) activeBase.push(e);
    }
    const baseList = activeBase.slice(0, 16);
    const pairs = [];

    function addPair(ea, eb, basePair) {
      const pr = pairR(ea, eb, null, r);
      const da = addDose[ea.id] || 0, db = addDose[eb.id] || 0;
      const pa = presence(ea, c0[ea.id] || 0, da, pr.attr);
      const pb = presence(eb, c0[eb.id] || 0, db, pr.attr);
      if (pa < 1e-6 && pb < 1e-6) return;
      let target, partner;
      if (pa >= pb && pa > 1e-6) {
        target = pa; partner = partnerWeight(eb, c0[eb.id] || 0, db, pr.attr);
      } else {
        target = pb; partner = partnerWeight(ea, c0[ea.id] || 0, da, pr.attr);
      }
      if (target < 1e-6 || partner < 1e-6) return;
      const g = interactionContribution(target, partner, pr.R, basePair);
      if (Math.abs(g) < 0.005) return;
      delta[pr.attr] += g;
      pairs.push({ a: ea.name, b: eb.name, attr: pr.attr, R: pr.R, label: RToLabel(pr.R),
                   g: g, src: pr.src + (basePair ? "/base" : "") });
      contrib[pr.attr].push({ id: "pair:" + ea.id + "+" + eb.id, name: ea.name + "×" + eb.name,
                              value: g, kind: "interaction" });
    }

    for (let i = 0; i < adds.length; i++) {
      for (let j = i + 1; j < adds.length; j++) {
        addPair(ENTITIES[adds[i].id], ENTITIES[adds[j].id], false);
      }
    }
    for (const ad of adds) {
      const ea = ENTITIES[ad.id];
      for (const eb of baseList) addPair(ea, eb, true);
    }

    // 基质
    const md = matrixDelta(adds);
    for (const a in md) {
      delta[a] += md[a];
      if (Math.abs(md[a]) > 0.02) contrib[a].push({ id: "matrix", name: "基质校正", value: md[a], kind: "matrix" });
    }

    // 跨模态
    const aromaD = {};
    for (const a of ATTR_IDS) if (a.indexOf("aroma") === 0) aromaD[a] = delta[a];
    for (const a in aromaD) {
      const row = (D.crossmodal.aroma_to_taste && D.crossmodal.aroma_to_taste[a]) || {};
      for (const t in row) delta[t] += row[t] * aromaD[a];
    }
    const tasteD = {};
    for (const a of ATTR_IDS) if (a.indexOf("taste") === 0) tasteD[a] = delta[a];
    for (const a in tasteD) {
      const row = (D.crossmodal.taste_to_mouth && D.crossmodal.taste_to_mouth[a]) || {};
      for (const m in row) delta[m] += row[m] * tasteD[a];
    }
    let kok = 0;
    for (const ad of adds) {
      const e = ENTITIES[ad.id];
      const c = (e.receptors && e.receptors.CaSR) || 0;
      if (c > 0) {
        const lim = e.max_add || e.dose_max || 1;
        kok += c * Math.min(1, ad.dose / lim);
      }
    }
    if (kok > 0) {
      const kg = D.crossmodal.kokumi_gain || {};
      for (const a in kg) delta[a] += kg[a] * kok;
    }

    for (const a of ATTR_IDS) delta[a] += gauss(r, 0, P.panel_sigma);

    const attrs = {};
    for (const a of ATTR_IDS) {
      const y = clip(y0[a] + delta[a], 0, 10);
      attrs[a] = { base: y0[a], value: y, delta: y - y0[a], contributions: contrib[a].slice(0, 12) };
    }
    const risks = [];
    for (const ad of adds) {
      const e = ENTITIES[ad.id];
      const lim = e.max_add || e.dose_max || 0;
      if (lim && ad.dose > lim) risks.push({ level: "domain", msg: e.name + " 剂量 " + ad.dose + " 超出文献/校准上限 " + lim });
    }
    return { scenario: scenario, attrs: attrs, pairs: pairs, risks: risks };
  }

  // ------------------------------------------------------------ aggregate
  function predict(scenario, adds, nMC, seed) {
    nMC = nMC || 1;
    const r = rng(seed == null ? 20261114 : seed);
    if (nMC <= 1) return predictOnce(scenario, adds, r);
    const runs = [];
    for (let i = 0; i < nMC; i++) runs.push(predictOnce(scenario, adds, r));

    const out = { scenario: scenario, n_mc: nMC, attributes: {}, pairs: [], risks: [], samples: {}, recipe: [] };
    for (const a of ATTR_IDS) {
      const vals = runs.map(x => x.attrs[a].value);
      const dels = runs.map(x => x.attrs[a].delta);
      out.attributes[a] = {
        base: median(runs.map(x => x.attrs[a].base)),
        value: median(vals),
        delta: median(dels),
        p05: quantile(dels, 0.05),
        p95: quantile(dels, 0.95),
        sd: Math.sqrt(dels.reduce((s, x) => s + (x - median(dels)) ** 2, 0) / Math.max(1, dels.length - 1)),
        prob_up: dels.filter(x => x > 0.25).length / dels.length,
        prob_down: dels.filter(x => x < -0.25).length / dels.length,
        prob_big_up: dels.filter(x => x > 0.75).length / dels.length,
        prob_big_down: dels.filter(x => x < -0.75).length / dels.length
      };
      out.samples[a] = dels;
      // 聚合贡献项（机制分解与配方 chip 需要）
      const cagg = {};
      for (const run of runs) {
        for (const c of run.attrs[a].contributions) {
          if (!cagg[c.id]) cagg[c.id] = { id: c.id, name: c.name, kind: c.kind, vals: [] };
          cagg[c.id].vals.push(c.value);
        }
      }
      out.attributes[a].contributions = Object.keys(cagg).map(k => {
        const c = cagg[k];
        return { id: c.id, name: c.name, kind: c.kind, value: median(c.vals) };
      }).sort((x, y) => Math.abs(y.value) - Math.abs(x.value)).slice(0, 12);
    }

    const agg = {};
    for (const run of runs) {
      for (const p of run.pairs) {
        const key = p.a + "|" + p.b + "|" + p.attr;
        if (!agg[key]) agg[key] = [];
        agg[key].push(p);
      }
    }
    for (const key in agg) {
      const ps = agg[key];
      const Rs = ps.map(x => x.R);
      const gs = ps.map(x => x.g);
      const Rm = median(Rs);
      out.pairs.push({
        a: ps[0].a, b: ps[0].b, attr: ps[0].attr, R: Rm, g: median(gs),
        label: RToLabel(Rm),
        p_synergy: Rs.filter(x => x < 0.5).length / Rs.length,
        p_additive: Rs.filter(x => x >= 0.5 && x <= 1.0).length / Rs.length,
        p_masking: Rs.filter(x => x > 1.0).length / Rs.length,
        src: ps[0].src
      });
    }
    out.pairs.sort((x, y) => Math.abs(y.g) - Math.abs(x.g));

    function addRisk(level, msg) {
      if (!out.risks.some(x => x.level === level && x.msg === msg)) out.risks.push({ level: level, msg: msg });
    }
    const at = out.attributes;
    if (at.taste_bitter.delta > 0.6 && at.taste_bitter.prob_up > 0.55) addRisk("high", "苦味增量较大，建议先做掩苦/降苦复配");
    else if (at.taste_bitter.delta > 0.35 && at.taste_bitter.prob_up > 0.6) addRisk("medium", "苦味有上升趋势，建议小剂量起试");
    if (at.mouth_astringent.delta > 0.6 && at.mouth_astringent.prob_up > 0.55) addRisk("high", "涩感增量较大，注意多酚/酸与唾液蛋白作用");
    else if (at.mouth_astringent.delta > 0.35 && at.mouth_astringent.prob_up > 0.6) addRisk("medium", "涩感有上升趋势，建议同步做唾液/涩感小试验证");
    if (at.mouth_burn.delta > 0.6 && at.mouth_burn.prob_up > 0.55) addRisk("medium", "灼烧/刺激上升，需核对酒度与酸度");
    if (at.taste_sour.delta > 0.8 && at.taste_sour.prob_up > 0.6) addRisk("medium", "酸感上升明显，注意与甜/果香的平衡");
    for (const ad of adds) {
      const e = ENTITIES[ad.id];
      const lim = e.max_add || e.dose_max || 0;
      if (lim && ad.dose > lim) addRisk("domain", e.name + " 剂量 " + ad.dose + " 超出文献/校准上限 " + lim);
      if (e.kind === "extract") {
        if (e.unknown > 0.3) addRisk("medium", e.name + " 未知组分比例 " + Math.round(e.unknown * 100) + "%，预测区间已扩张");
        if (e.compliance) addRisk("compliance", e.name + "：" + e.compliance);
      }
    }
    if (!out.risks.length) out.risks.push({ level: "ok", msg: "未触发主要风险阈值；仍需以感官小试验证为准" });

    out.recipe = adds.map(ad => {
      const e = ENTITIES[ad.id];
      return { id: ad.id, name: e.name, dose: ad.dose, unit: e.kind === "extract" ? "g/L" : "mg/L" };
    });
    const domainReasons = [];
    for (const ad of adds) {
      const e = ENTITIES[ad.id];
      const lim = e.max_add || e.dose_max || 0;
      if (lim && ad.dose > lim) domainReasons.push(e.name + " " + ad.dose + " 超出上限 " + lim);
    }
    out.domain = { flagged: domainReasons.length > 0, reasons: domainReasons };
    return out;
  }

  // ------------------------------------------------------------ mechanism
  const ATTR_FAMILY = {
    aroma_fruity: "OR", aroma_floral: "OR", aroma_sweet: "OR", aroma_roast: "OR", aroma_cellar: "OR",
    taste_sweet: "TAS1R", taste_umami: "TAS1R/CaSR", taste_sour: "ASIC/PKD", taste_bitter: "TAS2R",
    mouth_burn: "TRPV1/TRPA1", mouth_astringent: "唾液蛋白", mouth_body: "CaSR/基质"
  };
  function familyOfReceptor(rid) {
    if (rid.indexOf("OR") === 0) return "OR";
    if (rid.indexOf("TAS1R") === 0) return "TAS1R";
    if (rid.indexOf("TAS2R") === 0) return "TAS2R";
    if (rid === "CaSR" || rid === "GPRC6A") return "CaSR";
    if (rid.indexOf("TRP") === 0) return "TRPV1/TRPA1";
    if (rid === "GPR120" || rid === "CD36") return "GPR120/CD36";
    if (rid === "ASIC1a" || rid === "PKD2L1") return "ASIC/PKD";
    if (rid === "protein_binding") return "唾液蛋白";
    return "其他";
  }
  function mechanismShare(result, attr) {
    const shares = {};
    const list = (result.attributes[attr] && result.attributes[attr].contributions) || [];
    function bestReceptor(rec, prefix) {
      const keys = Object.keys(rec || {}).filter(k => k.indexOf(prefix) === 0);
      if (!keys.length) return null;
      let best = keys[0];
      for (const k of keys) if (Math.abs(rec[k]) > Math.abs(rec[best])) best = k;
      return best;
    }
    for (const c of list) {
      let fam;
      if (c.kind === "matrix") fam = "基质/乙醇";
      else if (c.kind === "interaction") fam = "交互项";
      else {
        const e = ENTITIES[c.id];
        if (!e) fam = "其他";
        else if (e.kind === "extract") {
          if (attr === "taste_bitter") fam = "TAS2R14/38";
          else if (attr === "taste_sweet") fam = "TAS1R2/3";
          else if (attr === "mouth_astringent") fam = "唾液蛋白";
          else if (attr === "mouth_body") fam = "多糖/基质";
          else fam = "OR/提取物";
        } else {
          const rec = e.receptors || {};
          if (attr.indexOf("aroma") === 0) {
            fam = bestReceptor(rec, "OR") || "OR/其他";
          } else if (attr === "taste_bitter") {
            fam = bestReceptor(rec, "TAS2R") || "TAS2R";
          } else if (attr === "taste_sweet") {
            fam = rec["TAS1R2_TAS1R3"] != null ? "TAS1R2/3" : (rec["TAS1R1_TAS1R3"] != null ? "TAS1R1/3" : "TAS1R");
          } else if (attr === "taste_umami") {
            fam = rec["TAS1R1_TAS1R3"] != null ? "TAS1R1/3" : (rec["CaSR"] != null ? "CaSR" : "鲜味受体");
          } else if (attr === "taste_sour") {
            fam = "ASIC/PKD";
          } else if (attr === "mouth_burn") {
            fam = rec["TRPV1"] != null ? "TRPV1" : (rec["TRPA1"] != null ? "TRPA1" : "TRP");
          } else if (attr === "mouth_astringent") {
            fam = "唾液蛋白";
          } else if (attr === "mouth_body") {
            fam = rec["CaSR"] != null ? "CaSR" : (rec["GPR120"] != null ? "GPR120" : "基质/多糖");
          } else {
            fam = ATTR_FAMILY[attr] || "其他";
          }
        }
      }
      shares[fam] = (shares[fam] || 0) + Math.abs(c.value);
    }
    let total = 0;
    for (const k in shares) total += shares[k];
    total = total || 1;
    return Object.keys(shares).map(k => ({ family: k, share: shares[k] / total, abs: shares[k] }))
      .sort((a, b) => b.share - a.share);
  }

  // ------------------------------------------------------------ public helpers
  function defaultDose(id) {
    const e = ENTITIES[id];
    if (!e) return 0;
    if (e.dose_default > 0) return e.dose_default;
    if (e.kind === "extract") return Math.min(e.dose_max, e.dose_min * 2.5);
    const T = Math.min(e.t_odor, e.t_taste, e.t_mouth);
    return Math.min(Math.max(T * 1.5, e.max_add * 0.05), e.max_add * 0.4);
  }
  function listCandidates() {
    return Object.keys(ENTITIES).map(id => {
      const e = ENTITIES[id];
      return {
        id: id, name: e.name, kind: e.kind, cls: e.cls, evidence: e.evidence,
        dose_default: defaultDose(id), dose_max: e.kind === "extract" ? e.dose_max : e.max_add,
        unit: e.kind === "extract" ? "g/L" : "mg/L", note: e.note || "", user: !!e.user
      };
    });
  }

  return {
    data: D, ATTRS: ATTRS, ATTR: ATTR, ATTR_IDS: ATTR_IDS, ENTITIES: ENTITIES,
    predict: predict, predictOnce: predictOnce, mechanismShare: mechanismShare,
    defaultDose: defaultDose, listCandidates: listCandidates,
    registerEntity: registerEntity, removeEntity: removeEntity,
    exportUserEntities: exportUserEntities, importUserEntities: importUserEntities,
    listScenarios: listScenarios, scenarioInfo: scenarioInfo,
    registerScenario: registerScenario, removeScenario: removeScenario,
    exportUserScenarios: exportUserScenarios, importUserScenarios: importUserScenarios,
    scenarioBase: scenarioBase, scenarioBaseline: scenarioBaseline,
    RToLabel: RToLabel, genericR: genericR, rng: rng,
    median: median, quantile: quantile, clip: clip,
    interactionContribution: interactionContribution
  };
});
