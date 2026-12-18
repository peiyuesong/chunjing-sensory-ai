(function () {
  "use strict";

  const D = window.APP_DATA;
  const M = window.SensoryModel;
  const ATTR = M.ATTR;
  const ATTR_IDS = M.ATTR_IDS;

  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (x, d = 2) => {
    x = Number(x) || 0;
    if (x === 0) return "0";
    const a = Math.abs(x);
    if (a < 0.001 || a >= 10000) return x.toExponential(2);
    return x.toFixed(d);
  };

  function entity(id) {
    return D.compounds.find(x => x.id === id) || D.extracts.find(x => x.id === id);
  }
  function attrName(id) { return (ATTR[id] && ATTR[id].name) || id; }

  const state = {
    scenario: "W52",
    compound: "tmp",
    attr: "aroma_roast",
    dose: 0,
    maxDose: 1,
    pairIdx: 0,
    R: 1,
    doseA: 0,
    doseB: 0,
    maxA: 1,
    maxB: 1,
    layersView: "model",
    activeLayer: 0
  };

  const DEFAULT_ATTR = {
    tmp: "aroma_roast",
    beta_damascenone: "aroma_floral",
    ethyl_acetate: "aroma_fruity",
    ethyl_lactate: "aroma_sweet",
    vanillin: "aroma_sweet",
    gamma_EVG: "taste_umami",
    lactic_acid: "taste_sour"
  };

  function threshold(e, attr, abv) {
    let base, factor;
    if (attr.indexOf("aroma") === 0) { base = e.t_odor; factor = Math.exp(5.0 * (abv - 52) / 100); }
    else if (attr.indexOf("taste") === 0) { base = e.t_taste; factor = Math.exp(1.5 * (abv - 52) / 100); }
    else { base = e.t_mouth; factor = Math.exp(0.5 * (abv - 52) / 100); }
    return Math.max((base || 1) * factor, 1e-12);
  }

  function scenarioAbv(id) { return M.scenarioInfo(id).abv || 52; }

  function singleDelta(e, scenario, attr, dose) {
    const c0 = M.scenarioBase(scenario, e.id) || 0;
    const T = threshold(e, attr, scenarioAbv(scenario));
    const o0 = Math.max(c0, 0) / T;
    const o1 = Math.max(c0 + dose, 0) / T;
    const dOav = Math.log10(1 + o1) - Math.log10(1 + o0);
    const eff = (e.effects && e.effects[attr]) || 0;
    const emax = (ATTR[attr] && ATTR[attr].emax) || 1;
    const delta = emax * eff * Math.tanh(2 * dOav);
    return { c0, T, o0, o1, dOav, eff, emax, delta, tanh: Math.tanh(2 * dOav) };
  }

  function renderSelects() {
    const compoundIds = ["tmp", "beta_damascenone", "ethyl_acetate", "ethyl_lactate", "vanillin", "gamma_EVG", "lactic_acid"];
    $("#compound").innerHTML = compoundIds.map(id => {
      const e = entity(id);
      return `<option value="${id}">${esc(e.name)}</option>`;
    }).join("");
    $("#attr").innerHTML = ATTR_IDS.map(id => `<option value="${id}">${esc(ATTR[id].name)}</option>`).join("");
    $("#pair").innerHTML = D.pairs.map((p, i) => {
      const a = entity(p.a), b = entity(p.b);
      return `<option value="${i}">${esc(a.name)} × ${esc(b.name)}</option>`;
    }).join("");
  }

  function setDoseRange() {
    const e = entity(state.compound);
    const abv = scenarioAbv(state.scenario);
    const T = threshold(e, state.attr, abv);
    const max = Math.max(Number(e.max_add) || 0, T * 8, 0.01);
    state.maxDose = max;
    if (!Number.isFinite(state.dose)) state.dose = Number(e.dose_default) || max * 0.2;
    state.dose = Math.max(0, Math.min(state.dose, max));
    const slider = $("#dose");
    slider.max = String(max);
    slider.step = String(max / 400);
    slider.value = String(state.dose);
  }

  function curveSvg() {
    const e = entity(state.compound);
    const attr = state.attr;
    const abv = scenarioAbv(state.scenario);
    const W = 640, H = 240, L = 46, R = 18, T = 18, B = 34;
    const n = 100;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const dose = state.maxDose * i / n;
      const d = singleDelta(e, state.scenario, attr, dose);
      pts.push({ dose, delta: d.delta });
    }
    let minY = Math.min(...pts.map(p => p.delta), 0);
    let maxY = Math.max(...pts.map(p => p.delta), 0);
    if (maxY - minY < 1e-6) { minY = -0.1; maxY = 0.1; }
    const pad = (maxY - minY) * 0.15;
    minY -= pad; maxY += pad;
    const x = d => L + (W - L - R) * (d / state.maxDose);
    const y = v => T + (H - T - B) * (1 - (v - minY) / (maxY - minY));
    const path = pts.map((p, i) => `${i ? "L" : "M"}${x(p.dose).toFixed(1)},${y(p.delta).toFixed(1)}`).join(" ");
    const cur = singleDelta(e, state.scenario, attr, state.dose);
    const zeroY = y(0);
    let grid = "";
    for (let i = 0; i <= 4; i++) {
      const gy = T + (H - T - B) * i / 4;
      const val = maxY - (maxY - minY) * i / 4;
      grid += `<line x1="${L}" y1="${gy}" x2="${W - R}" y2="${gy}" stroke="#EAE2D4" stroke-width="1"/>`;
      grid += `<text x="${L - 6}" y="${gy + 3}" text-anchor="end" font-size="9" fill="#7E877C">${fmt(val, 1)}</text>`;
    }
    const xTicks = [0, 0.25, 0.5, 0.75, 1].map(f => {
      const xx = L + (W - L - R) * f;
      return `<text x="${xx}" y="${H - 14}" text-anchor="middle" font-size="9" fill="#7E877C">${fmt(state.maxDose * f, state.maxDose < 1 ? 3 : 1)}</text>`;
    }).join("");
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      ${grid}
      <line x1="${L}" y1="${zeroY}" x2="${W - R}" y2="${zeroY}" stroke="#B9AE99" stroke-width="1" stroke-dasharray="3 3"/>
      <path d="${path}" fill="none" stroke="#2E6B5E" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="${x(state.dose)}" y1="${T}" x2="${x(state.dose)}" y2="${H - B}" stroke="#B44A35" stroke-width="1" stroke-dasharray="3 3"/>
      <circle cx="${x(state.dose)}" cy="${y(cur.delta)}" r="4.5" fill="#B44A35" stroke="#fff" stroke-width="1.5"/>
      <text x="${L - 6}" y="${T - 4}" text-anchor="end" font-size="9" fill="#7E877C">Δ</text>
      <text x="${(L + W - R) / 2}" y="${H - 2}" text-anchor="middle" font-size="9" fill="#7E877C">添加量（mg/L）</text>
      ${xTicks}
    </svg>`;
  }

  function renderDose() {
    const e = entity(state.compound);
    if (!e) return;
    setDoseRange();
    const d = singleDelta(e, state.scenario, state.attr, state.dose);
    $("#c0").textContent = fmt(d.c0, 3);
    $("#th").textContent = fmt(d.T, 3);
    $("#oav").textContent = `${fmt(d.o0, 2)} → ${fmt(d.o1, 2)}`;
    $("#doav").textContent = fmt(d.dOav, 2);
    $("#delta").textContent = `${d.delta >= 0 ? "+" : ""}${fmt(d.delta, 2)}`;
    $("#doseOut").textContent = `${fmt(state.dose, state.maxDose < 1 ? 3 : 1)} mg/L`;
    $("#curve").outerHTML = curveSvg().replace("<svg", `<svg id="curve"`);
    $("#curveNote").textContent = `曲线：${e.name} 对「${attrName(state.attr)}」的单成分剂量-反应；红点为当前剂量。`;
    const effTxt = d.eff > 0 ? "正向" : d.eff < 0 ? "负向" : "无直接效应";
    $("#doseExplain").innerHTML = d.eff === 0
      ? `<b>${esc(e.name)}</b> 对「${esc(attrName(state.attr))}」没有直接效应权重（effects=0）。它仍可能通过交互/基质间接影响，但单成分剂量曲线会是 0。换一个属性试试。`
      : `<b>为什么变：</b>${esc(e.name)} 对「${esc(attrName(state.attr))}」的效应权重 <code>eff = ${fmt(d.eff, 2)}</code>（${effTxt}）。<br>
         本底 <code>c0 = ${fmt(d.c0, 3)}</code> mg/L，阈值 <code>T = ${fmt(d.T, 3)}</code> mg/L；加 ${fmt(state.dose, 3)} mg/L 后，
         OAV 从 <code>${fmt(d.o0, 2)}</code> 到 <code>${fmt(d.o1, 2)}</code>，ΔOAV=<code>${fmt(d.dOav, 2)}</code>。<br>
         代入 <code>Δ = emax × eff × tanh(2 × ΔOAV)</code>：<code>${fmt(d.emax, 1)} × ${fmt(d.eff, 2)} × ${fmt(d.tanh, 2)} = ${d.delta >= 0 ? "+" : ""}${fmt(d.delta, 2)}</code>。<br>
         拖到更高剂量会看到曲线变平：<code>tanh</code> 饱和，不会无限涨。`;
  }

  function pairData() { return D.pairs[state.pairIdx] || D.pairs[0]; }

  function partnerPresence(e, scenario, attr, dose) {
    const modality = attr.split("_")[0];
    let m = 0;
    ATTR_IDS.forEach(a => {
      if (a.split("_")[0] !== modality) return;
      m = Math.max(m, Math.abs(singleDelta(e, scenario, a, dose).delta));
    });
    // 酸对香气的跨模态压低：与模型 partnerWeight 的例外保持一致
    if (modality === "aroma" && e.cls === "有机酸") {
      m = Math.max(m, Math.abs(singleDelta(e, scenario, "taste_sour", dose).delta));
    }
    return m;
  }

  function setPairRanges() {
    const p = pairData();
    const a = entity(p.a), b = entity(p.b);
    state.maxA = Math.max(Number(a.max_add) || 0, Number(a.t_odor) * 8 || 1, 0.01);
    state.maxB = Math.max(Number(b.max_add) || 0, Number(b.t_odor) * 8 || 1, 0.01);
    state.doseA = Math.min(Number(a.dose_default) || state.maxA * 0.2, state.maxA);
    state.doseB = Math.min(Number(b.dose_default) || state.maxB * 0.2, state.maxB);
    ["#doseA", "#doseB"].forEach((sel, i) => {
      const el = $(sel), max = i ? state.maxB : state.maxA;
      el.max = String(max); el.step = String(max / 300);
      el.value = String(i ? state.doseB : state.doseA);
    });
    state.R = p.R;
    $("#r").value = String(p.R);
    $("#rOut").textContent = fmt(state.R, 2);
  }

  function renderPair() {
    const p = pairData();
    const a = entity(p.a), b = entity(p.b);
    const attr = p.attr;
    const da = singleDelta(a, state.scenario, attr, state.doseA);
    const db = singleDelta(b, state.scenario, attr, state.doseB);
    const targetA = Math.abs(da.delta);
    const targetB = Math.abs(db.delta);
    const partnerA = partnerPresence(a, state.scenario, attr, state.doseA);
    const partnerB = partnerPresence(b, state.scenario, attr, state.doseB);
    const target = Math.max(targetA, targetB);
    const partner = targetA >= targetB ? partnerB : partnerA;
    const g = M.interactionContribution(target, partner, state.R, false);
    const total = da.delta + db.delta + g;
    const label = state.R < 0.5 ? "协同" : state.R <= 1 ? "加成" : "掩蔽";
    const cls = state.R < 0.5 ? "synergy" : state.R > 1 ? "masking" : "";
    $("#pairA").textContent = a.name;
    $("#pairB").textContent = b.name;
    $("#soloA").textContent = `${da.delta >= 0 ? "+" : ""}${fmt(da.delta, 2)}`;
    $("#soloB").textContent = `${db.delta >= 0 ? "+" : ""}${fmt(db.delta, 2)}`;
    $("#rBadge").textContent = `R ${fmt(state.R, 2)} · ${label}`;
    $("#rBadge").className = "r-badge " + cls;
    $("#rOut").textContent = fmt(state.R, 2);
    $("#doseAOut").textContent = `${fmt(state.doseA, state.maxA < 1 ? 3 : 1)} mg/L`;
    $("#doseBOut").textContent = `${fmt(state.doseB, state.maxB < 1 ? 3 : 1)} mg/L`;
    const vals = [da.delta, db.delta, g, total];
    const maxAbs = Math.max(...vals.map(v => Math.abs(v)), 1e-6);
    const setBar = (id, val, valId) => {
      const el = $(id);
      el.style.width = (Math.abs(val) / maxAbs * 100).toFixed(1) + "%";
      el.style.background = val < 0 ? "#B44A35" : "";
      $(valId).textContent = `${val >= 0 ? "+" : ""}${fmt(val, 2)}`;
    };
    setBar("#barA", da.delta, "#barAVal");
    setBar("#barB", db.delta, "#barBVal");
    setBar("#barG", g, "#barGVal");
    setBar("#barT", total, "#barTVal");
    $("#pairFormula").innerHTML = `<b>Δ ${esc(attrName(attr))}：</b> A 单独 ${fmt(da.delta, 2)}；B 单独 ${fmt(db.delta, 2)}；交互 g ${g >= 0 ? "+" : ""}${fmt(g, 2)}；近似合计 <b>${total >= 0 ? "+" : ""}${fmt(total, 2)}</b>。<br>
      <code>R = 实验阈值 / 理论阈值 = ${fmt(state.R, 2)}</code>；<code>target = max(|A|,|B|) = ${fmt(target, 2)}</code>；<code>partner = 同模态最大贡献 = ${fmt(partner, 2)}</code>；<code>strength = ${fmt(Math.max(-0.6, Math.min(0.6, (1 - state.R) * 0.9)), 3)}</code>。`;
    $("#pairExplain").innerHTML = `<b>${label}怎么来的：</b>R ${fmt(state.R, 2)} ${state.R < 0.5 ? "< 0.5，达到同样感官只需要更低浓度，所以是协同" : state.R <= 1 ? "在 0.5–1，接近加成" : "> 1，达到同样感官需要更高浓度，所以是掩蔽"}。<br>
      <b>为什么 B 单独是 0，g 却不是 0：</b>交互的 partner 取“同模态最大贡献”，不是只看目标属性。比如乙酸乙酯在“焙烤”上单独为 0，但它在果香上有贡献，仍可作为 TMP 的伙伴。真实模型取 presence 较大者为 target，另一方用 partnerWeight。<br>
      <b>注意：</b>这里只算交互项，不含基质/噪声/基酒本底交互；真实页面的总 Δ 还会加 L3 与 panel noise。`;
  }

  const MODEL_LAYERS = [
    { key: "L0", name: "基酒锚定", tag: "先定哪杯酒", desc: "固定基酒的本底浓度 c0 与 12 属性基线 y0；所有输出都是相对基酒的增量。", input: "基酒（52/45/39 或自定义）", output: "c0、y0", ui: "首页基酒卡、雷达图虚线" },
    { key: "L1", name: "剂量反应", tag: "加多少", desc: "浓度改变 OAV；OAV 改变经过对数压缩和 tanh 饱和，得到单成分对某属性的 Δ。", input: "添加量 dose、阈值 T、效应权重 eff", output: "单成分 Δ", ui: "剂量-反应曲线、当前配方贡献" },
    { key: "L2", name: "二元交互", tag: "和谁一起", desc: "R = 实验阈值/理论阈值；R<0.5 协同，0.5–1 加成，>1 掩蔽。同一成分换搭档，方向可能反转。", input: "两个成分的 presence、R", output: "交互贡献 g、协同/掩蔽标签", ui: "交互矩阵、配方 chip" },
    { key: "L3", name: "基质/跨模态", tag: "酒体环境", desc: "酸/多酚/多糖改变酸、涩、灼烧、醇厚；香气与味觉/口感之间有跨模态；kokumi 走 CaSR。", input: "酸、多酚、多糖、香气/味觉增量", output: "基质与跨模态 Δ", ui: "机制解释、风险提示" },
    { key: "OUT", name: "输出/区间", tag: "多确定", desc: "蒙特卡洛传播参数不确定性，输出中位数、5–95% 区间、P(up/down)、交互类别概率与风险。", input: "多次抽样", output: "Δ 中位数/区间/概率/风险/Pareto", ui: "不确定性页、报告" }
  ];

  const SOFTWARE_LAYERS = [
    { key: "DATA", name: "数据层", tag: "data.js", desc: "12 属性、20 单体、5 提取物、12 组合、基酒和证据等级；由 Python 离线构建。", input: "文献/实验/用户录入", output: "data.js", ui: "候选库、基酒卡、证据徽标" },
    { key: "MODEL", name: "模型层", tag: "model.js", desc: "纯函数：L0→L1→L2→L3→蒙特卡洛；浏览器/Node 共用，不依赖服务器。", input: "scenario + adds", output: "attrs/pairs/risks/interval", ui: "所有图表和数字" },
    { key: "STATE", name: "交互/状态层", tag: "app.js", desc: "唯一状态 S；修改 S → recompute() → renderAll()；处理点击、滑块、页签、导入。", input: "用户操作", output: "新 S / 新结果", ui: "按钮、滑块、页签、弹窗" },
    { key: "VIEW", name: "展示层", tag: "index.html + css", desc: "纸感、墨绿、雷达、区间、矩阵、研发流程；把模型结果翻译成可读画面。", input: "结果 + 状态", output: "页面/图表/报告", ui: "整个网站" },
    { key: "STORE", name: "存储/构建层", tag: "localStorage + Python", desc: "浏览器存配方/自定义/批次/工艺/研发项目；Python 负责构建数据、验证、导出。", input: "用户数据 / 源数据", output: "localStorage / data.js", ui: "资产面板、备份/分享" }
  ];

  function renderLayers() {
    const arr = state.layersView === "model" ? MODEL_LAYERS : SOFTWARE_LAYERS;
    $("#layerMap").innerHTML = arr.map((l, i) => `<div class="layer-card ${i === state.activeLayer ? "active" : ""}" data-layer="${i}">
      <i>${esc(l.key)}</i><b>${esc(l.name)}</b><span>${esc(l.tag)}</span></div>`).join("");
    $$("#layerMap .layer-card").forEach(el => el.addEventListener("click", () => {
      state.activeLayer = Number(el.dataset.layer); renderLayers();
    }));
    const l = arr[state.activeLayer] || arr[0];
    $("#layerDetail").innerHTML = `<h3>${esc(l.key)} · ${esc(l.name)}</h3>
      <p>${esc(l.desc)}</p>
      <div class="io"><div><small>输入</small><br>${esc(l.input)}</div><div><small>输出</small><br>${esc(l.output)}</div></div>
      <p><small>在页面哪里看到：</small>${esc(l.ui)}</p>`;
  }

  const QUIZ = [
    { q: "加了一个成分后，某个感官属性为什么会变？", opts: ["成分表直接等于感官", "浓度→OAV→效应→Δ", "只要加得够多就一定线性上涨", "因为 AI 猜的"], a: 1, fb: "先看浓度/阈值（OAV），再看效应权重，最后 tanh 饱和。" },
    { q: "R = 1.30 表示什么？", opts: ["协同", "加成", "掩蔽", "没有交互"], a: 2, fb: "R>1，达到同样感官需要更高浓度，所以是掩蔽。" },
    { q: "哪个层负责酸/多酚/多糖对涩、灼烧、醇厚的校正？", opts: ["L0 基酒", "L1 剂量", "L2 交互", "L3 基质"], a: 3, fb: "L3 做基质和跨模态；没有蛋白数据，所以是表型代理。" },
    { q: "45%vol 的 12 属性基线是什么？", opts: ["实测 panel", "52/39 线性插值（P0）", "AI 生成", "39% 直接复制"], a: 1, fb: "4 个骨架酯是 S1 表2 实测；12 属性是插值 P0。" },
    { q: "5–95% 区间最准确的意思是？", opts: ["95% 消费者会喜欢", "参数/情景不确定性传播", "模型准确率 95%", "酒体一定稳定"], a: 1, fb: "它是参数不确定性，不是消费者分布，也不是准确率。" }
  ];

  function renderQuiz() {
    $("#quizBox").innerHTML = QUIZ.map((q, qi) => `<div class="quiz-card" data-q="${qi}">
      <p><b>${qi + 1}.</b> ${esc(q.q)}</p>
      ${q.opts.map((o, oi) => `<button data-a="${oi}">${esc(o)}</button>`).join("")}
      <div class="fb"></div></div>`).join("");
    $$("#quizBox .quiz-card").forEach(card => {
      const qi = Number(card.dataset.q);
      $$("button", card).forEach(btn => btn.addEventListener("click", () => {
        if (card.dataset.done) return;
        card.dataset.done = "1";
        card.dataset.pick = String(btn.dataset.a);
        const pick = Number(btn.dataset.a);
        const ok = pick === QUIZ[qi].a;
        btn.classList.add(ok ? "correct" : "wrong");
        if (!ok) $$("button", card)[QUIZ[qi].a].classList.add("correct");
        const fb = $(".fb", card);
        fb.style.display = "block";
        fb.textContent = (ok ? "对。" : "不对。") + QUIZ[qi].fb;
        updateScore();
      }));
    });
    updateScore();
  }

  function updateScore() {
    let score = 0;
    $$("#quizBox .quiz-card[data-done]").forEach(card => {
      const pick = card.dataset.pick;
      if (pick != null && Number(pick) === QUIZ[Number(card.dataset.q)].a) score++;
    });
    $("#score").textContent = `${score} / 5`;
  }

  const GLOSSARY = [
    ["OAV", "Odor Activity Value，浓度/阈值。OAV 越高，通常越容易被感知，但不是线性等于强度。"],
    ["阈值 T", "刚好能感知的浓度。酒度会改变阈值；香气最敏感，味觉次之，口感最弱。"],
    ["Δ（增量）", "加成分后属性值减去基酒基线；所有输出都是相对变化，不是绝对分。"],
    ["R", "实验阈值/理论阈值。R<0.5 协同；0.5–1 加成；>1 掩蔽。"],
    ["协同", "一起放的效果大于各自相加；模型里用几何平均，且方向相反时不硬造协同。"],
    ["掩蔽", "一起放的效果被压低；模型里受较弱一方限制。"],
    ["L3 基质", "酸/多酚/多糖等对酸、涩、灼烧、醇厚的表型校正；没有蛋白/唾液数据。"],
    ["蒙特卡洛", "反复抽样参数，得到 Δ 的分布、5–95% 区间和概率；不是“预测 240 次实验”。"],
    ["P0 / E1", "P0 是情景先验/插值；E1 是可直接回测。两者不能混成“实测”。"],
    ["过拟合", "参数太多、拟合小样本噪声，换数据就失效。当前主模型没有把 34 组硬拟合进去，但仍是先验驱动、未外部验证。"]
  ];

  function renderGlossary() {
    $("#glossaryBox").innerHTML = GLOSSARY.map(([k, v]) => `<div><b>${esc(k)}</b><p>${esc(v)}</p></div>`).join("");
  }

  function bind() {
    $("#scenario").addEventListener("change", e => { state.scenario = e.target.value; renderDose(); renderPair(); });
    $("#compound").addEventListener("change", e => {
      state.compound = e.target.value;
      state.attr = DEFAULT_ATTR[state.compound] || "aroma_fruity";
      $("#attr").value = state.attr;
      state.dose = Number(entity(state.compound).dose_default) || 0;
      renderDose();
    });
    $("#attr").addEventListener("change", e => { state.attr = e.target.value; state.dose = Number(entity(state.compound).dose_default) || 0; renderDose(); });
    $("#dose").addEventListener("input", e => { state.dose = Number(e.target.value); renderDose(); });
    $("#pair").addEventListener("change", e => { state.pairIdx = Number(e.target.value); setPairRanges(); renderPair(); });
    $("#r").addEventListener("input", e => { state.R = Number(e.target.value); renderPair(); });
    $("#doseA").addEventListener("input", e => { state.doseA = Number(e.target.value); renderPair(); });
    $("#doseB").addEventListener("input", e => { state.doseB = Number(e.target.value); renderPair(); });
    $$(".toggle button").forEach(b => b.addEventListener("click", () => {
      state.layersView = b.dataset.view;
      state.activeLayer = 0;
      $$(".toggle button").forEach(x => x.classList.toggle("active", x === b));
      renderLayers();
    }));
    $("#resetQuiz").addEventListener("click", renderQuiz);
  }

  function init() {
    renderSelects();
    state.dose = Number(entity(state.compound).dose_default) || 0;
    $("#compound").value = state.compound;
    $("#attr").value = state.attr;
    setDoseRange();
    renderDose();
    setPairRanges();
    renderPair();
    renderLayers();
    renderQuiz();
    renderGlossary();
    bind();
  }

  init();
})();
