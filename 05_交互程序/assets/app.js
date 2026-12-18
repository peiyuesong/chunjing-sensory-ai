/* ============================================================
   醇境·醇感智算 — 交互界面
   依赖：echarts.min.js / data.js / model.js
   ============================================================ */
(function () {
  "use strict";
  const M = window.SensoryModel;
  const D = M.data;
  const ATTRS = M.ATTRS;
  const ATTR = M.ATTR;
  const ATTR_IDS = M.ATTR_IDS;

  const SHORT = {
    aroma_fruity: "果香", aroma_floral: "花香", aroma_sweet: "甜香",
    aroma_roast: "焙烤", aroma_cellar: "窖香",
    taste_sweet: "甜", taste_sour: "酸", taste_bitter: "苦", taste_umami: "鲜",
    mouth_burn: "灼烧", mouth_astringent: "涩", mouth_body: "醇厚"
  };
  const CLS_COLOR = {
    "酯类": "#2E6B5E", "吡嗪类": "#A9854B", "萜烯类": "#4C6E8A",
    "酚类": "#8A5A44", "kokumi肽": "#6B5B95", "氨基酸": "#3F8A79",
    "有机酸": "#B44A35", "提取物": "#7A6B45"
  };
  const COLORS = {
    jade: "#2E6B5E", jade2: "#3F8A79", gold: "#A9854B", cinnabar: "#B44A35",
    blue: "#4C6E8A", muted: "#7E877C", line: "#DFD6C5", ink: "#1E2A24"
  };
  const LABEL_CN = { synergy: "协同", additive: "加成", masking: "掩蔽" };
  const PROCESS_VARS = [
    { id: "acid", label: "入窖酸度", def: "normal", options: [{ v: "low", label: "偏低" }, { v: "normal", label: "正常" }, { v: "high", label: "偏高" }], hint: "偏高会抑制酵母/产酒" },
    { id: "starch", label: "入窖淀粉", def: "normal", options: [{ v: "low", label: "偏低" }, { v: "normal", label: "正常" }, { v: "high", label: "偏高" }], hint: "偏高→糟醅粘、操作难" },
    { id: "water", label: "入窖水分", def: "normal", options: [{ v: "low", label: "偏低" }, { v: "normal", label: "正常" }, { v: "high", label: "偏高" }], hint: "偏低→发酵不充分" },
    { id: "starter", label: "制曲温度", def: "medium", options: [{ v: "low", label: "低温" }, { v: "medium", label: "中温" }, { v: "high", label: "高温" }], hint: "温度像筛子，选微生物" },
    { id: "cellar", label: "窖池年龄", def: "mid", options: [{ v: "new", label: "新窖" }, { v: "mid", label: "中龄" }, { v: "old", label: "老窖" }], hint: "老窖→窖香/醇厚" },
    { id: "cycle", label: "发酵周期", def: "normal", options: [{ v: "short", label: "偏短" }, { v: "normal", label: "正常" }, { v: "long", label: "偏长" }], hint: "长周期→窖香/酸度风险" },
    { id: "distill", label: "蒸馏/摘酒", def: "layered", options: [{ v: "mixed", label: "混蒸混烧" }, { v: "layered", label: "分层+量质摘酒" }], hint: "分层摘酒→纯净/窖香" },
    { id: "storage", label: "储存", def: "medium", options: [{ v: "short", label: "短" }, { v: "medium", label: "中" }, { v: "long", label: "长" }], hint: "长储→陈香/柔和" },
    { id: "dilution", label: "降度", def: "none", options: [{ v: "none", label: "未降度" }, { v: "filtered", label: "冷冻过滤" }], hint: "过滤→香气损失风险" }
  ];
  const PROCESS_DEFAULT = {};
  PROCESS_VARS.forEach(v => { PROCESS_DEFAULT[v.id] = v.def; });
  const PROCESS_COMPONENTS = ["ethyl_hexanoate", "ethyl_acetate", "ethyl_lactate", "ethyl_butyrate"];
  const PROCESS_DELTA_DEFAULT = {};
  PROCESS_COMPONENTS.forEach(k => { PROCESS_DELTA_DEFAULT[k] = 0; });
  const RD_TAGS = [
    { tag: "香气弱", attrs: ["aroma_fruity", "aroma_floral"], dir: 1 },
    { tag: "入口冲", attrs: ["mouth_burn"], dir: -1 },
    { tag: "酒体薄", attrs: ["mouth_body"], dir: 1 },
    { tag: "偏苦", attrs: ["taste_bitter"], dir: -1 },
    { tag: "偏涩", attrs: ["mouth_astringent"], dir: -1 },
    { tag: "偏酸", attrs: ["taste_sour"], dir: -1 },
    { tag: "回味短", attrs: ["aroma_cellar", "mouth_body"], dir: 1 },
    { tag: "年轻化", attrs: ["mouth_burn"], dir: -1 },
    { tag: "香气腻", attrs: ["aroma_sweet"], dir: -1 }
  ];

  const DATA_SCHEMA = {
    component: [
      { key: "name", label: "名称", required: true, aliases: ["名称", "成分", "化合物", "name", "compound"] },
      { key: "kind", label: "类型", aliases: ["类型", "kind", "type"] },
      { key: "cls", label: "类别", aliases: ["类别", "分类", "class", "cls"] },
      { key: "t_odor", label: "香气阈值", aliases: ["香气阈值", "气味阈值", "t_odor", "odor"] },
      { key: "t_taste", label: "味觉阈值", aliases: ["味觉阈值", "t_taste", "taste"] },
      { key: "t_mouth", label: "口感阈值", aliases: ["口感阈值", "t_mouth", "mouth"] },
      { key: "max_add", label: "最大剂量", aliases: ["最大剂量", "上限", "max_add", "dose_max_mg"] },
      { key: "dose_min", label: "最小剂量(g/L)", aliases: ["最小剂量", "dose_min"] },
      { key: "dose_max", label: "最大剂量(g/L)", aliases: ["提取物上限", "dose_max"] },
      { key: "note", label: "备注", aliases: ["备注", "来源", "note", "source"] }
    ].concat(M.ATTRS.map(a => ({ key: "effect_" + a.id, label: a.name, aliases: [a.name, a.name.split("/")[0], a.id, "effect_" + a.id] }))),
    process: [
      { key: "batch", label: "批次/编号", aliases: ["批次", "编号", "batch", "id"] }
    ].concat(PROCESS_VARS.map(v => ({ key: v.id, label: v.label, aliases: [v.label, v.id], categorical: true })))
      .concat([
        { key: "ethyl_hexanoate", label: "己酸乙酯", aliases: ["己酸乙酯", "ethyl_hexanoate"] },
        { key: "ethyl_acetate", label: "乙酸乙酯", aliases: ["乙酸乙酯", "ethyl_acetate"] },
        { key: "ethyl_lactate", label: "乳酸乙酯", aliases: ["乳酸乙酯", "ethyl_lactate"] },
        { key: "ethyl_butyrate", label: "丁酸乙酯", aliases: ["丁酸乙酯", "ethyl_butyrate"] },
        { key: "note", label: "备注", aliases: ["备注", "note"] }
      ])
  };
  function dataField(mode, key) { return DATA_SCHEMA[mode].find(f => f.key === key); }
  function dataFieldLabel(mode, key) { const f = dataField(mode, key); return f ? f.label : key; }
  const VERSION = "1.9";
  const VERSION_DATE = "2026-11-19";
  const LS_STATE = "cjjz_state_v1";
  const LS_CUSTOM = "cjjz_custom_v1";
  const LS_BASES = "cjjz_bases_v1";
  const LS_PROCESS = "cjjz_data_process_v1";
  const LS_RD = "cjjz_rd_v1";

  const S = {
    scenario: "W52",
    adds: [],
    filter: "all",
    search: "",
    tab: "dose",
    doseAttr: "aroma_roast",
    doseComp: "tmp",
    uncAttr: "aroma_roast",
    mechAttr: "aroma_roast",
    targets: ["aroma_fruity", "aroma_floral", "mouth_body"],
    process: Object.assign({}, PROCESS_DEFAULT),
    processDeltas: Object.assign({}, PROCESS_DELTA_DEFAULT),
    data: { mode: "component", headers: [], rows: [], mapping: [], filled: [], cells: [], stats: null, parsed: false },
    assetsPending: null,
    rd: { feedback: "", tags: [], targets: {}, results: [], candidate: null, processNote: "", project: { name: "", abv: "", price: "", batch: "", note: "" } },
    result: null,
    nMC: 240,
    seed: 20261115,
    charts: {},
    paretoCache: null,
    customEditing: null,
    baseEditing: null,
    batchEditing: null,
    batchFamily: null
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (x, d = 1) => (x >= 0 ? "+" : "") + Number(x).toFixed(d);
  const num = (x, d = 1) => Number(x).toFixed(d);
  const pct = x => Math.round(Number(x) * 100) + "%";

  function toast(msg, ms) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove("show"), ms || 2200);
  }

  // ------------------------------------------------------------ charts
  function chart(id) {
    const el = document.getElementById(id);
    if (!el) return null;
    if (!S.charts[id]) {
      S.charts[id] = echarts.init(el, null, { renderer: "canvas" });
      const inst = S.charts[id];
      const rawSetOption = inst.setOption.bind(inst);
      inst.setOption = function (opt, notMerge, lazyUpdate) {
        if (opt && !opt.toolbox) {
          opt.toolbox = {
            show: true, right: 6, top: 2, itemSize: 13,
            feature: {
              saveAsImage: {
                title: "保存为图片", name: "醇境_" + id, pixelRatio: 2,
                backgroundColor: "#F6F1E6", excludeComponents: ["toolbox"]
              }
            }
          };
        }
        return rawSetOption(opt, notMerge, lazyUpdate);
      };
      if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => { try { S.charts[id].resize(); } catch (e) {} });
        ro.observe(el);
      }
    }
    return S.charts[id];
  }
  const baseText = { fontFamily: "Microsoft YaHei, PingFang SC, sans-serif", color: COLORS.muted, fontSize: 11 };
  function axisStyle(extra) {
    return Object.assign({
      axisLine: { lineStyle: { color: "#E4DCCD" } },
      axisTick: { show: false },
      axisLabel: Object.assign({}, baseText, { fontSize: 10 }),
      splitLine: { lineStyle: { color: "#EFE8DB", type: "dashed" } }
    }, extra || {});
  }

  // ------------------------------------------------------------ data helpers
  function entity(id) { return M.ENTITIES[id]; }
  function candidateMeta(id) {
    const e = entity(id);
    return { name: e.name, cls: e.cls, evidence: e.evidence, kind: e.kind, unit: e.kind === "extract" ? "g/L" : "mg/L", max: e.kind === "extract" ? e.dose_max : e.max_add };
  }
  function evidenceBadge(ev) {
    const cls = ev === "E1" ? "e1" : ev === "E2" ? "e2" : ev === "U" ? "u" : ev === "I" ? "i" : "e3";
    return `<span class="badge ${cls}">${esc(ev || "E3")}</span>`;
  }
  function labelBadge(lab) {
    return `<span class="lab ${lab}">${LABEL_CN[lab] || lab}</span>`;
  }
  function riskLevel(level) {
    if (level === "high") return "高风险";
    if (level === "medium") return "中风险";
    if (level === "domain") return "域外";
    if (level === "compliance") return "合规";
    return "正常";
  }

  // ------------------------------------------------------------ render: base
  function shortScenarioName(s) {
    return String(s.name || "").replace(/^\s*\d+(?:\.\d+)?%vol\s*/i, "").trim() || "自定义基酒";
  }
  function batchFamilyOf(id) {
    const s = M.scenarioInfo(id);
    return s.batch && s.batchOf ? M.scenarioInfo(s.batchOf) : s;
  }
  function familyBatches(familyId) {
    return M.listScenarios().filter(s => s.batch && s.batchOf === familyId);
  }
  function renderBatchBar() {
    const el = $("#batch-bar");
    if (!el) return;
    const fam = batchFamilyOf(S.scenario);
    const batches = familyBatches(fam.id);
    const list = [{ id: fam.id, name: "基准 · " + shortScenarioName(fam), batch: false }].concat(batches);
    el.innerHTML = `<label>批次
      <select id="batch-select">${list.map(s => `<option value="${esc(s.id)}" ${s.id === S.scenario ? "selected" : ""}>${esc(s.name)}${s.batchDate ? " · " + esc(s.batchDate) : ""}</option>`).join("")}</select>
    </label><span>${batches.length} 个批次 · 当前 ${M.scenarioInfo(S.scenario).batch ? "批次" : "基准"}</span>`;
    $("#batch-select").addEventListener("change", e => {
      S.scenario = e.target.value;
      S.paretoCache = null;
      syncScenario();
      recompute();
      toast("已切换到 " + M.scenarioInfo(S.scenario).name);
    });
  }
  function renderScenarioSwitch() {
    const cur = M.scenarioInfo(S.scenario);
    const activeId = cur.batch && cur.batchOf ? cur.batchOf : S.scenario;
    const list = M.listScenarios().filter(s => !s.batch);
    const el = $("#scenario-switch");
    if (!el) return;
    el.innerHTML = list.map(s => `<button data-scenario="${esc(s.id)}" class="${s.id === activeId ? "active" : ""}" title="${esc(s.name)}"><b>${s.abv}%vol</b><span>${esc(shortScenarioName(s))}</span></button>`).join("") +
      `<button class="scenario-add" data-action="new-base" title="新增自定义基酒" aria-label="新增自定义基酒">＋</button>`;
  }
  function renderBase() {
    const info = M.scenarioInfo(S.scenario);
    $("#base-tag").textContent = info.batch ? "批" : info.abv + "%vol";
    $("#base-name").textContent = info.name;
    $("#base-desc").textContent = info.desc || (info.batch ? "批次情景：同一基酒的不同批次，U 级数据。" : "自定义基酒：骨架成分与 12 属性基线为 U 级情景，区间已加宽。");
    const keys = ["ethyl_hexanoate", "ethyl_acetate", "ethyl_lactate", "ethyl_butyrate"];
    $("#base-metrics").innerHTML = keys.map(k => {
      const e = entity(k);
      const v = M.scenarioBase(S.scenario, k);
      const max = Math.max(v * 1.15, 1);
      const w = Math.min(100, v / max * 100);
      return `<div class="base-metric">
        <span class="bm-name">${esc(e.name)}</span>
        <span class="bm-bar"><i style="width:${w}%"></i></span>
        <span class="bm-val">${num(v, 0)} mg/L</span>
      </div>`;
    }).join("");
    const notes = [
      `乙醇矩阵 ${info.abv}%`,
      `pH ≈ ${Number(info.ph || 4.5).toFixed(1)}`,
      "骨架酯 4 项",
      info.batch ? ("批次 " + (info.batchDate || "未标日期")) : (info.user ? "U 自定义基酒" : "12 个感官属性")
    ];
    if (info.batch && info.batchOf) {
      const fam = M.scenarioInfo(info.batchOf);
      const diffs = keys.map(k => {
        const a = M.scenarioBase(fam.id, k), b = M.scenarioBase(S.scenario, k);
        return a > 0 ? `${entity(k).name} ${fmt((b / a - 1) * 100, 1)}%` : null;
      }).filter(Boolean).slice(0, 2);
      if (diffs.length) notes.push("较基准 " + diffs.join(" / "));
    }
    $(".base-notes").innerHTML = notes.map(x => `<span class="mini-pill">${esc(x)}</span>`).join("");
    renderBatchBar();
  }

  // ------------------------------------------------------------ render: library
  function renderLibrary() {
    const q = S.search.trim().toLowerCase();
    const list = M.listCandidates().filter(c => {
      if (S.filter === "compound" && c.kind !== "compound") return false;
      if (S.filter === "extract" && c.kind !== "extract") return false;
      if (S.filter === "kokumi" && c.cls !== "kokumi肽") return false;
      if (!q) return true;
      const hay = (c.name + " " + c.cls + " " + (c.note || "")).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    $("#lib-count").textContent = list.length + " 项";
    $("#lib-list").innerHTML = list.map(c => {
      const added = S.adds.some(a => a.id === c.id);
      return `<div class="lib-item ${added ? "added" : ""}" data-add="${esc(c.id)}" title="${esc(c.note || "")}">
        <div class="lib-main">
          <div class="lib-name">${esc(c.name)} ${evidenceBadge(c.evidence)}</div>
          <div class="lib-meta">${esc(c.cls)} · 默认 ${num(c.dose_default, c.dose_default < 0.1 ? 3 : 1)} ${c.unit}</div>
        </div>
        <button class="lib-add" aria-label="添加">${added ? "✓" : "+"}</button>
      </div>`;
    }).join("") || `<div class="recipe-empty">没有匹配的成分</div>`;
  }

  // ------------------------------------------------------------ render: kpis
  function renderKpis() {
    const r = S.result;
    const up = ATTR_IDS.filter(a => r.attributes[a].delta > 0.5).length;
    const down = ATTR_IDS.filter(a => r.attributes[a].delta < -0.5).length;
    const top = r.pairs[0];
    const pairCount = r.pairs.filter(p => Math.abs(p.g) >= 0.1).length;
    const risks = r.risks.filter(x => ["high", "medium", "domain", "compliance"].indexOf(x.level) >= 0);
    const evs = S.adds.map(a => entity(a.id).evidence).filter(Boolean);
    const order = { E1: 1, E2: 2, E3: 3, U: 4, I: 5 };
    const minEv = evs.length ? evs.sort((a, b) => (order[a] || 9) - (order[b] || 9))[0] : "基酒";
    const topMsg = top ? `${top.a}×${top.b} · ${LABEL_CN[top.label]}` : "无显著交互";
    const riskMsg = risks.length ? risks[0].msg : (r.risks[0] ? r.risks[0].msg : "未触发风险阈值");

    $("#kpis").innerHTML = `
      <div class="kpi">
        <div class="kpi-label">目标增益</div>
        <div class="kpi-value">${up}<small>项上升</small></div>
        <div class="kpi-sub">Δ&gt;0.5；${down} 项下降</div>
      </div>
      <div class="kpi gold">
        <div class="kpi-label">主要交互</div>
        <div class="kpi-value" style="font-size:18px;line-height:1.45">${esc(top ? LABEL_CN[top.label] : "—")}<small>${pairCount} 对</small></div>
        <div class="kpi-sub" title="${esc(topMsg)}">${esc(topMsg)}</div>
      </div>
      <div class="kpi warn">
        <div class="kpi-label">风险提示</div>
        <div class="kpi-value">${risks.length}<small>项</small></div>
        <div class="kpi-sub" title="${esc(riskMsg)}">${esc(riskMsg)}</div>
      </div>
      <div class="kpi blue">
        <div class="kpi-label">最低证据等级</div>
        <div class="kpi-value" style="font-size:20px">${esc(minEv)}</div>
        <div class="kpi-sub">E1 回测 / E2 校准 / E3 机制 / U 用户录入 / I 统计补齐</div>
      </div>`;
  }

  // ------------------------------------------------------------ render: radar
  function renderRadar() {
    const c = chart("radar");
    if (!c) return;
    const base = ATTR_IDS.map(a => +S.result.attributes[a].base.toFixed(2));
    const pred = ATTR_IDS.map(a => +S.result.attributes[a].value.toFixed(2));
    c.setOption({
      animationDuration: 420,
      textStyle: baseText,
      tooltip: { trigger: "item", backgroundColor: "#1E2A24", borderWidth: 0, textStyle: { color: "#F5EFE2", fontSize: 11 } },
      legend: { bottom: 0, itemWidth: 10, itemHeight: 8, textStyle: Object.assign({}, baseText, { fontSize: 10 }) },
      radar: {
        indicator: ATTR_IDS.map(a => ({ name: SHORT[a] || ATTR[a].name, max: 10 })),
        radius: "66%", center: ["50%", "50%"],
        axisName: { color: "#6B756B", fontSize: 10 },
        splitLine: { lineStyle: { color: "#E7DFD0" } },
        axisLine: { lineStyle: { color: "#E7DFD0" } },
        splitArea: { areaStyle: { color: ["rgba(255,253,248,.15)", "rgba(243,238,227,.35)"] } }
      },
      series: [{
        type: "radar", symbolSize: 3,
        data: [
          { value: base, name: "基酒", lineStyle: { type: "dashed", color: "#9AA39A", width: 1.2 }, itemStyle: { color: "#9AA39A" }, areaStyle: { color: "rgba(154,163,154,.06)" } },
          { value: pred, name: "当前配方", lineStyle: { color: COLORS.jade, width: 2 }, itemStyle: { color: COLORS.jade }, areaStyle: { color: "rgba(46,107,94,.16)" } }
        ]
      }]
    }, true);
  }

  // ------------------------------------------------------------ render: delta
  function renderDelta() {
    const c = chart("delta-bar");
    if (!c) return;
    const vals = ATTR_IDS.map(a => +S.result.attributes[a].delta.toFixed(2));
    const data = ATTR_IDS.map((a, i) => {
      const d = vals[i];
      return {
        value: d,
        itemStyle: { color: d >= 0 ? COLORS.jade : COLORS.cinnabar, borderRadius: d >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] },
        label: { position: d >= 0 ? "right" : "left", fontSize: 10, color: d >= 0 ? COLORS.jade : COLORS.cinnabar, formatter: () => fmt(d, 1) }
      };
    });
    const intervals = ATTR_IDS.map((a, i) => [i, +S.result.attributes[a].p05.toFixed(2), +S.result.attributes[a].p95.toFixed(2)]);
    c.setOption({
      animationDuration: 420,
      textStyle: baseText,
      grid: { left: 58, right: 46, top: 8, bottom: 24 },
      tooltip: {
        trigger: "axis", axisPointer: { type: "shadow" },
        backgroundColor: "#1E2A24", borderWidth: 0, textStyle: { color: "#F5EFE2", fontSize: 11 },
        formatter: params => {
          const i = params[0].dataIndex;
          const a = ATTR_IDS[i]; const d = S.result.attributes[a];
          return `${ATTR[a].name}<br/>Δ ${fmt(d.delta, 2)} · 参数区间 [${fmt(d.p05, 2)}, ${fmt(d.p95, 2)}]<br/>P(上升) ${pct(d.prob_up)} · P(下降) ${pct(d.prob_down)}`;
        }
      },
      xAxis: axisStyle({ type: "value", min: -3, max: 3, axisLabel: Object.assign({}, baseText, { fontSize: 9, formatter: v => v }) }),
      yAxis: axisStyle({ type: "category", data: ATTR_IDS.map(a => SHORT[a] || ATTR[a].name), inverse: true, splitLine: { show: false }, axisLabel: Object.assign({}, baseText, { fontSize: 10.5, color: "#46534B" }) }),
      series: [
        { type: "bar", barWidth: 11, data: data, z: 2 },
        {
          type: "custom", z: 3, silent: true,
          renderItem: function (params, api) {
            const y = api.coord([0, api.value(0)])[1];
            const x1 = api.coord([api.value(1), api.value(0)])[0];
            const x2 = api.coord([api.value(2), api.value(0)])[0];
            const half = 3.5;
            return {
              type: "group",
              children: [
                { type: "line", shape: { x1: x1, y1: y, x2: x2, y2: y }, style: { stroke: "#8E978C", lineWidth: 1.1 } },
                { type: "line", shape: { x1: x1, y1: y - half, x2: x1, y2: y + half }, style: { stroke: "#8E978C", lineWidth: 1.1 } },
                { type: "line", shape: { x1: x2, y1: y - half, x2: x2, y2: y + half }, style: { stroke: "#8E978C", lineWidth: 1.1 } }
              ]
            };
          },
          data: intervals,
          encode: { x: [1, 2], y: 0 }
        }
      ]
    }, true);
  }

  // ------------------------------------------------------------ render: recipe
  function renderRecipe() {
    const list = $("#recipe-list");
    if (!S.adds.length) {
      list.innerHTML = `<div class="recipe-empty">
        还没有添加成分。点击上方示例配方，或从左侧候选库点“+”。<br/>
        <button class="btn tiny ghost" id="empty-preset" style="margin-top:8px">打开示例配方</button>
      </div>`;
      const b = $("#empty-preset");
      if (b) b.onclick = openPresets;
      $("#recipe-hint").textContent = "未添加成分，显示基酒本身";
      return;
    }
    $("#recipe-hint").textContent = `${S.adds.length} 个成分 · 剂量可拖动`;
    list.innerHTML = S.adds.map(ad => {
      const e = entity(ad.id);
      const meta = candidateMeta(ad.id);
      const isExtract = e.kind === "extract";
      const max = isExtract ? e.dose_max : e.max_add;
      const min = isExtract ? Math.max(0.01, e.dose_min * 0.2) : Math.max(0.0001, max * 0.001);
      const ratio = ad.dose / (isExtract ? e.dose_max : Math.min(e.t_odor, e.t_taste, e.t_mouth));
      const chips = topContribChips(ad.id);
      return `<div class="recipe-row" data-id="${esc(ad.id)}">
        <div class="recipe-name">
          <b>${esc(e.name)}</b>
          <span>${esc(e.cls)} · ${evidenceBadge(e.evidence)} ${isExtract ? "提取物" : "单体"}</span>
        </div>
        <div class="dose-box">
          <input type="number" class="dose-input" value="${ad.dose}" min="0" max="${max}" step="${isExtract ? 0.1 : (max < 1 ? 0.001 : max < 50 ? 0.1 : 1)}">
          <span class="unit">${meta.unit}</span>
        </div>
        <div class="range-wrap">
          <input type="range" class="dose-range" min="0" max="1000" value="${doseToSlider(ad.dose, min, max)}">
          <span class="ratio">${ratio >= 1 ? "×" + num(ratio, ratio < 10 ? 1 : 0) + " 阈值" : num(ratio, 2) + " 阈值"}</span>
        </div>
        <div class="chips">${chips || `<span class="chip">主效应较弱</span>`}</div>
        <button class="icon-btn remove" title="移除" aria-label="移除">×</button>
      </div>`;
    }).join("");

    list.querySelectorAll(".recipe-row").forEach(row => {
      const id = row.dataset.id;
      const range = row.querySelector(".dose-range");
      const input = row.querySelector(".dose-input");
      const e = entity(id);
      const isExtract = e.kind === "extract";
      const max = isExtract ? e.dose_max : e.max_add;
      const min = isExtract ? Math.max(0.01, e.dose_min * 0.2) : Math.max(0.0001, max * 0.001);
      range.addEventListener("input", () => {
        const d = sliderToDose(+range.value, min, max);
        setDose(id, d, false);
        input.value = d;
      });
      range.addEventListener("change", () => recompute());
      input.addEventListener("change", () => {
        const d = Math.max(0, Math.min(max, Number(input.value) || 0));
        setDose(id, d, true);
        range.value = doseToSlider(d, min, max);
        recompute();
      });
      row.querySelector(".remove").addEventListener("click", () => {
        S.adds = S.adds.filter(a => a.id !== id);
        recompute();
        toast("已移除 " + e.name);
      });
    });
  }

  function topContribChips(id) {
    const items = [];
    for (const a of ATTR_IDS) {
      const d = S.result.attributes[a];
      const c = (d.contributions || []).find(x => x.id === id);
      if (c && Math.abs(c.value) > 0.08) items.push({ a: a, v: c.value });
    }
    items.sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
    return items.slice(0, 3).map(x => `<span class="chip ${x.v >= 0 ? "up" : "down"}">${SHORT[x.a]} ${fmt(x.v, 1)}</span>`).join("");
  }

  function doseToSlider(d, min, max) {
    const lo = Math.log10(Math.max(min, 1e-6)), hi = Math.log10(Math.max(max, min * 1.01));
    const x = Math.log10(Math.max(d, min));
    return Math.round(Math.max(0, Math.min(1000, (x - lo) / (hi - lo) * 1000)));
  }
  function sliderToDose(v, min, max) {
    const lo = Math.log10(Math.max(min, 1e-6)), hi = Math.log10(Math.max(max, min * 1.01));
    const d = Math.pow(10, lo + (hi - lo) * v / 1000);
    const e = 4;
    return Number(d.toPrecision(e));
  }
  function setDose(id, d, render) {
    const ad = S.adds.find(a => a.id === id);
    if (ad) ad.dose = d;
  }

  // ------------------------------------------------------------ render: dose tab
  function renderDose() {
    const selA = $("#dose-attr"), selC = $("#dose-comp");
    if (!selA.options.length) {
      selA.innerHTML = ATTR_IDS.map(a => `<option value="${a}">${ATTR[a].name}</option>`).join("");
      selA.value = S.doseAttr;
      selA.addEventListener("change", () => { S.doseAttr = selA.value; renderDose(); });
    }
    const ids = M.listCandidates().map(c => c.id);
    const sig = ids.join("|");
    if (selC.dataset.sig !== sig) {
      selC.innerHTML = ids.map(id => `<option value="${id}">${esc(entity(id).name)}${entity(id).user ? "（U）" : ""}</option>`).join("");
      selC.dataset.sig = sig;
      if (ids.indexOf(S.doseComp) < 0) S.doseComp = ids[0];
      selC.value = S.doseComp;
      if (!selC._bound) {
        selC.addEventListener("change", () => { S.doseComp = selC.value; renderDose(); });
        selC._bound = true;
      }
    }
    if (ids.indexOf(S.doseComp) < 0) S.doseComp = ids[0];
    selC.value = S.doseComp;
    const comp = entity(S.doseComp);
    if (!comp) return;
    const attr = S.doseAttr;
    const isExtract = comp.kind === "extract";
    const max = isExtract ? comp.dose_max : comp.max_add;
    const min = isExtract ? Math.max(comp.dose_min * 0.5, max * 0.01) : Math.max(max * 0.002, 1e-6);
    const unit = isExtract ? "g/L" : "mg/L";
    const n = 34;
    const doses = [];
    for (let i = 0; i < n; i++) doses.push(Math.pow(10, Math.log10(min) + (Math.log10(max) - Math.log10(min)) * i / (n - 1)));
    const current = S.adds.find(a => a.id === S.doseComp);
    const curDose = current ? current.dose : M.defaultDose(S.doseComp);

    function recipeWith(d) {
      const list = S.adds.filter(a => a.id !== S.doseComp).map(a => ({ id: a.id, dose: a.dose }));
      list.push({ id: S.doseComp, dose: d });
      return list;
    }
    const curve = doses.map(d => {
      const r = M.predictOnce(S.scenario, recipeWith(d), M.rng(7));
      return +r.attrs[attr].delta.toFixed(3);
    });
    // 5 个点做 MC 误差棒
    const errDoses = [0.05, 0.2, 0.45, 0.72, 1.0].map(p => Math.pow(10, Math.log10(min) + (Math.log10(max) - Math.log10(min)) * p));
    const errs = errDoses.map(d => {
      const r = M.predict(S.scenario, recipeWith(d), S.nMC, S.seed + 13);
      const a = r.attributes[attr];
      return [d, a.delta, a.p05, a.p95];
    });
    const c = chart("dose-chart");
    if (!c) return;
    c.setOption({
      animationDuration: 300,
      textStyle: baseText,
      grid: { left: 52, right: 22, top: 30, bottom: 42 },
      tooltip: {
        trigger: "axis", backgroundColor: "#1E2A24", borderWidth: 0, textStyle: { color: "#F5EFE2", fontSize: 11 },
        formatter: ps => {
          const p = ps[0];
          return `${comp.name} ${Number(p.axisValue).toPrecision(3)} ${unit}<br/>${ATTR[attr].name} Δ ${fmt(p.value, 2)}`;
        }
      },
      xAxis: axisStyle({ type: "log", name: "剂量 (" + unit + ")", nameLocation: "middle", nameGap: 26, nameTextStyle: Object.assign({}, baseText, { fontSize: 10 }), min: min, max: max, axisLabel: Object.assign({}, baseText, { fontSize: 9, formatter: v => v >= 1 ? v : v.toPrecision(2) }) }),
      yAxis: axisStyle({ type: "value", name: "Δ", nameGap: 16, nameTextStyle: Object.assign({}, baseText, { fontSize: 10 }), axisLabel: Object.assign({}, baseText, { fontSize: 9 }) }),
      series: [
        {
          type: "line", data: doses.map((d, i) => [d, curve[i]]), smooth: true, showSymbol: false,
          lineStyle: { color: COLORS.jade, width: 2.2 }, itemStyle: { color: COLORS.jade },
          areaStyle: { color: "rgba(46,107,94,.08)" },
          markLine: {
            silent: true, symbol: "none",
            lineStyle: { color: COLORS.gold, type: "dashed", width: 1.2 },
            label: { show: false },
            data: [{ xAxis: curDose }]
          },
          markPoint: {
            symbol: "circle", symbolSize: 8,
            itemStyle: { color: COLORS.jade, borderColor: "#fff", borderWidth: 2 },
            label: { show: true, formatter: () => "当前", position: "top", color: COLORS.jade, fontSize: 9 },
            data: [{ coord: [curDose, curve[Math.min(n - 1, nearestIndex(doses, curDose))]] }]
          }
        },
        {
          type: "scatter", data: errs.map(e => [e[0], e[1]]), symbolSize: 5,
          itemStyle: { color: COLORS.gold }, z: 5
        },
        {
          type: "custom", silent: true, z: 4,
          renderItem: function (params, api) {
            const x = api.coord([api.value(0), api.value(1)])[0];
            const y1 = api.coord([api.value(0), api.value(2)])[1];
            const y2 = api.coord([api.value(0), api.value(3)])[1];
            const half = 3;
            return {
              type: "group", children: [
                { type: "line", shape: { x1: x, y1: y1, x2: x, y2: y2 }, style: { stroke: "#A9854B", lineWidth: 1 } },
                { type: "line", shape: { x1: x - half, y1: y1, x2: x + half, y2: y1 }, style: { stroke: "#A9854B", lineWidth: 1 } },
                { type: "line", shape: { x1: x - half, y1: y2, x2: x + half, y2: y2 }, style: { stroke: "#A9854B", lineWidth: 1 } }
              ]
            };
          },
          data: errs, encode: { x: 0, y: [2, 3] }
        }
      ]
    }, true);
    if (isExtract) {
      $("#dose-hint").textContent = current
        ? `当前配方中 ${comp.name} ${curDose} g/L（上限 ${max} g/L）；提取物按剂量—饱和曲线，未知组分 ${Math.round((comp.unknown || 0) * 100)}%。`
        : `该提取物尚未加入配方；曲线为“单独添加”的剂量—反应（g/L）。`;
    } else {
      const ratio = curDose / Math.min(comp.t_odor, comp.t_taste, comp.t_mouth);
      $("#dose-hint").textContent = current
        ? `当前配方中 ${comp.name} ${curDose} mg/L，约 ${num(ratio, ratio < 10 ? 1 : 0)} 倍阈值；曲线为“其余配方不变、只改该成分剂量”。`
        : `该成分尚未加入配方；曲线为“单独添加”的剂量—反应。`;
    }
  }
  function nearestIndex(arr, v) {
    let bi = 0, bd = Infinity;
    arr.forEach((x, i) => { const d = Math.abs(Math.log(x) - Math.log(v)); if (d < bd) { bd = d; bi = i; } });
    return bi;
  }

  // ------------------------------------------------------------ render: interaction
  function renderInteraction() {
    const rows = S.result.pairs.slice(0, 12);
    const tbody = $("#pair-table tbody");
    tbody.innerHTML = rows.length ? rows.map(p => `<tr>
      <td>${esc(p.a)} × ${esc(p.b)}</td>
      <td>${esc(ATTR[p.attr] ? ATTR[p.attr].name : p.attr)}</td>
      <td class="mono">${num(p.R, 2)}</td>
      <td>${labelBadge(p.label)}</td>
      <td class="mono" style="color:${p.g >= 0 ? COLORS.jade : COLORS.cinnabar}">${fmt(p.g, 2)}</td>
      <td class="mono">${pct(p.p_synergy)} / ${pct(p.p_additive)} / ${pct(p.p_masking)}</td>
      <td style="color:#7E877C;font-size:10.5px">${esc(p.src)}</td>
    </tr>`).join("") : `<tr><td colspan="7" style="text-align:center;color:#7E877C;padding:18px">当前配方没有达到显示阈值的二元交互（|g| ≥ 0.05）</td></tr>`;

    const c = chart("pair-heatmap");
    if (!c) return;
    if (!rows.length) {
      c.clear();
      c.setOption({
        graphic: {
          type: "text", left: "center", top: "middle",
          style: {
            text: "当前配方没有达到显示阈值的二元交互\n（|贡献| < 0.05；可增加剂量或换一个搭档）",
            fill: "#7E877C", fontSize: 12, lineHeight: 20, textAlign: "center"
          }
        }
      }, true);
      return;
    }
    const addedNames = S.adds.map(a => entity(a.id).name);
    const partnerNames = [];
    rows.forEach(p => {
      const aAdded = addedNames.indexOf(p.a) >= 0;
      const bAdded = addedNames.indexOf(p.b) >= 0;
      if (aAdded && !bAdded && partnerNames.indexOf(p.b) < 0) partnerNames.push(p.b);
      if (bAdded && !aAdded && partnerNames.indexOf(p.a) < 0) partnerNames.push(p.a);
      if (aAdded && bAdded) {
        if (partnerNames.indexOf(p.b) < 0) partnerNames.push(p.b);
        if (partnerNames.indexOf(p.a) < 0) partnerNames.push(p.a);
      }
    });
    let rowNames = addedNames.filter(n => rows.some(p => p.a === n || p.b === n));
    if (!rowNames.length) {
      rowNames = [];
      rows.forEach(p => { if (rowNames.indexOf(p.a) < 0) rowNames.push(p.a); });
    }
    if (!partnerNames.length) {
      rows.forEach(p => { if (partnerNames.indexOf(p.b) < 0) partnerNames.push(p.b); });
    }
    partnerNames.sort((a, b) => {
      const ga = Math.max.apply(null, rows.filter(p => p.a === a || p.b === a).map(p => Math.abs(p.g)).concat([0]));
      const gb = Math.max.apply(null, rows.filter(p => p.a === b || p.b === b).map(p => Math.abs(p.g)).concat([0]));
      return gb - ga;
    });
    const cols = partnerNames.slice(0, 8);
    const data = [];
    rowNames.forEach((rn, ri) => {
      cols.forEach((cn, ci) => {
        const cands = rows.filter(p => (p.a === rn && p.b === cn) || (p.b === rn && p.a === cn));
        if (!cands.length) return;
        cands.sort((x, y) => Math.abs(y.g) - Math.abs(x.g));
        data.push([ci, ri, +cands[0].R.toFixed(2), cands[0]]);
      });
    });
    const maxR = Math.max(2, ...data.map(d => d[2]));
    c.setOption({
      animationDuration: 300,
      textStyle: baseText,
      grid: { left: 92, right: 18, top: 18, bottom: 62 },
      tooltip: {
        backgroundColor: "#1E2A24", borderWidth: 0, textStyle: { color: "#F5EFE2", fontSize: 11 },
        formatter: p => {
          const d = data[p.dataIndex];
          return `${rowNames[d[1]]} × ${cols[d[0]]}<br/>R=${d[2]} · ${LABEL_CN[d[3].label]} · ${ATTR[d[3].attr].name} Δ=${fmt(d[3].g, 2)}<br/><span style="color:#A9854B">${esc(d[3].src)}</span>`;
        }
      },
      xAxis: axisStyle({ type: "category", data: cols, splitArea: { show: true, areaStyle: { color: ["rgba(243,238,227,.2)", "rgba(255,253,248,.3)"] } }, axisLabel: Object.assign({}, baseText, { fontSize: 9.5, interval: 0, rotate: cols.length > 5 ? 22 : 0 }) }),
      yAxis: axisStyle({ type: "category", data: rowNames, splitLine: { show: false }, axisLabel: Object.assign({}, baseText, { fontSize: 10 }) }),
      visualMap: {
        min: 0.2, max: maxR, calculable: false, orient: "horizontal", left: "center", bottom: 6,
        itemWidth: 10, itemHeight: 90, textStyle: Object.assign({}, baseText, { fontSize: 9 }),
        inRange: { color: ["#2E6B5E", "#8FBF9F", "#F2E7C9", "#E0A08C", "#B44A35"] }
      },
      series: [{
        type: "heatmap", data: data,
        label: { show: true, formatter: p => p.data[2].toFixed(2), fontSize: 9, color: "#1E2A24" },
        itemStyle: { borderColor: "#FFFDF8", borderWidth: 2, borderRadius: 3 },
        emphasis: { itemStyle: { shadowBlur: 8, shadowColor: "rgba(30,42,36,.18)" } }
      }]
    }, true);
    const sub = document.getElementById("pair-heatmap");
    if (sub) sub.setAttribute("data-note", "行=添加成分，列=搭档；格=贡献最大的目标属性对应的 R");
  }

  // ------------------------------------------------------------ render: uncertainty
  function renderUncertainty() {
    const sel = $("#unc-attr");
    if (!sel.options.length) {
      sel.innerHTML = ATTR_IDS.map(a => `<option value="${a}">${ATTR[a].name}</option>`).join("");
      sel.value = S.uncAttr;
      sel.addEventListener("change", () => { S.uncAttr = sel.value; renderUncertainty(); });
    }
    const attr = S.uncAttr;
    const d = S.result.attributes[attr];
    $("#unc-hint").textContent = `参数传播区间 [${fmt(d.p05, 2)}, ${fmt(d.p95, 2)}]，宽度 ${num(d.p95 - d.p05, 2)}；P(Δ>0.25)=${pct(d.prob_up)}。`;
    const samples = S.result.samples[attr] || [];
    const c = chart("unc-hist");
    if (c && samples.length) {
      const lo = Math.min(...samples), hi = Math.max(...samples);
      const bins = 24, step = (hi - lo) / bins || 0.1;
      const counts = new Array(bins).fill(0);
      samples.forEach(v => { const i = Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / step))); counts[i]++; });
      const centers = counts.map((_, i) => +(lo + step * (i + 0.5)).toFixed(2));
      c.setOption({
        animationDuration: 300, textStyle: baseText,
        grid: { left: 44, right: 16, top: 18, bottom: 34 },
        tooltip: { backgroundColor: "#1E2A24", borderWidth: 0, textStyle: { color: "#F5EFE2", fontSize: 11 } },
        xAxis: axisStyle({ type: "category", data: centers, axisLabel: Object.assign({}, baseText, { fontSize: 9, interval: 3 }) }),
        yAxis: axisStyle({ type: "value", axisLabel: Object.assign({}, baseText, { fontSize: 9 }) }),
        series: [{
          type: "bar", data: counts, barWidth: "74%",
          itemStyle: { color: "rgba(46,107,94,.55)", borderRadius: [3, 3, 0, 0] },
          markLine: {
            symbol: "none", silent: true,
            lineStyle: { color: COLORS.gold, type: "dashed" },
            label: { show: false },
            data: [
              { xAxis: nearestCenter(centers, d.p05) },
              { xAxis: nearestCenter(centers, d.delta), lineStyle: { color: COLORS.cinnabar } },
              { xAxis: nearestCenter(centers, d.p95) }
            ]
          }
        }]
      }, true);
    }
    const c2 = chart("unc-width");
    if (c2) {
      const widths = ATTR_IDS.map(a => +(S.result.attributes[a].p95 - S.result.attributes[a].p05).toFixed(2));
      c2.setOption({
        animationDuration: 300, textStyle: baseText,
        grid: { left: 58, right: 30, top: 8, bottom: 24 },
        tooltip: { backgroundColor: "#1E2A24", borderWidth: 0, textStyle: { color: "#F5EFE2", fontSize: 11 }, formatter: p => `${p.name}<br/>参数区间宽度 ${num(p.value, 2)}` },
        xAxis: axisStyle({ type: "value", axisLabel: Object.assign({}, baseText, { fontSize: 9 }) }),
        yAxis: axisStyle({ type: "category", data: ATTR_IDS.map(a => SHORT[a]), inverse: true, splitLine: { show: false }, axisLabel: Object.assign({}, baseText, { fontSize: 10 }) }),
        series: [{
          type: "bar", barWidth: 10,
          data: widths.map((w, i) => ({ value: w, itemStyle: { color: i === ATTR_IDS.indexOf(attr) ? COLORS.gold : "rgba(76,110,138,.55)", borderRadius: [0, 4, 4, 0] } })),
          label: { show: true, position: "right", fontSize: 9, color: COLORS.muted, formatter: p => num(p.value, 2) }
        }]
      }, true);
    }
  }
  function nearestCenter(arr, v) { let bi = 0, bd = Infinity; arr.forEach((x, i) => { const d = Math.abs(x - v); if (d < bd) { bd = d; bi = i; } }); return arr[bi]; }

  // ------------------------------------------------------------ render: mechanism
  function renderMechanism() {
    const sel = $("#mech-attr");
    if (!sel.options.length) {
      sel.innerHTML = ATTR_IDS.map(a => `<option value="${a}">${ATTR[a].name}</option>`).join("");
      sel.value = S.mechAttr;
      sel.addEventListener("change", () => { S.mechAttr = sel.value; renderMechanism(); });
    }
    const attr = S.mechAttr;
    const shares = M.mechanismShare(S.result, attr);
    const c = chart("mech-chart");
    if (c) {
      c.setOption({
        animationDuration: 320, textStyle: baseText,
        grid: { left: 96, right: 52, top: 12, bottom: 26 },
        tooltip: { backgroundColor: "#1E2A24", borderWidth: 0, textStyle: { color: "#F5EFE2", fontSize: 11 }, formatter: p => `${p.name}<br/>机制份额 ${pct(p.value / 100)}` },
        xAxis: axisStyle({ type: "value", max: 100, axisLabel: Object.assign({}, baseText, { fontSize: 9, formatter: "{value}%" }) }),
        yAxis: axisStyle({ type: "category", data: shares.map(x => x.family), inverse: true, splitLine: { show: false }, axisLabel: Object.assign({}, baseText, { fontSize: 10 }) }),
        series: [{
          type: "bar", barWidth: 12,
          data: shares.map((x, i) => ({ value: +(x.share * 100).toFixed(1), itemStyle: { color: [COLORS.jade, COLORS.gold, COLORS.blue, COLORS.cinnabar, "#6B5B95", "#8A5A44"][i % 6], borderRadius: [0, 4, 4, 0] } })),
          label: { show: true, position: "right", fontSize: 9, color: COLORS.muted, formatter: p => p.value + "%" }
        }]
      }, true);
    }
    const notes = [];
    if (!S.adds.length) {
      notes.push(`<div class="mech-card"><h4>基酒本身</h4><p>当前没有外加成分。${ATTR[attr].name} 的基线由五粮液骨架成分、乙醇矩阵与已有交互共同决定；添加成分后再看机制分解。</p></div>`);
    } else {
      S.adds.forEach(ad => {
        const e = entity(ad.id);
        const recs = Object.keys(e.receptors || {});
        const recHtml = recs.length ? recs.map(r => `<span class="rec-pill">${esc(r)} ${Number(e.receptors[r]).toFixed(2)}</span>`).join("") : `<span class="rec-pill">基质/胶体</span>`;
        notes.push(`<div class="mech-card">
          <h4>${esc(e.name)} <span style="font-weight:400;color:#7E877C;font-size:10.5px">${esc(e.cls)} · ${esc(e.evidence)}</span></h4>
          <p>${esc(e.note || "")}</p>
          <div class="rec-row">${recHtml}</div>
        </div>`);
      });
    }
    notes.push(`<div class="mech-card">
      <h4>机制边界</h4>
      <p>甜/苦/鲜/kokumi 走 GPCR（TAS1R、TAS2R、CaSR）；酸/咸、灼烧/刺辣走离子通道（ASIC/PKD、TRPV1/TRPA1）；涩感是多酚-唾液蛋白的胶体与流变过程；乙醇既是溶剂也是 TRPV1 激动剂和阈值调制器。把这几类分开，是本模型不把“对接分数”当成感官结论的原因。</p>
    </div>`);
    $("#mech-notes").innerHTML = notes.join("");
  }

  // ------------------------------------------------------------ render: pareto
  function targetGainRisk(r) {
    const A = r.attributes || r.attrs;
    let gain = 0;
    S.targets.forEach(a => { gain += Math.max(0, A[a].delta); });
    const risk = Math.max(0, A.taste_bitter.delta) + Math.max(0, A.mouth_astringent.delta) + Math.max(0, A.mouth_burn.delta) + 0.5 * Math.max(0, A.taste_sour.delta);
    return { gain: +gain.toFixed(2), risk: +risk.toFixed(2) };
  }
  function renderPareto() {
    if (!S.paretoCache || S.paretoCache.scenario !== S.scenario) {
      const list = M.listCandidates();
      S.paretoCache = { scenario: S.scenario, items: list.map(c => {
        const r = M.predictOnce(S.scenario, [{ id: c.id, dose: c.dose_default }], M.rng(31));
        const gr = targetGainRisk(r);
        return Object.assign({}, c, gr);
      }) };
    }
    const items = S.paretoCache.items.slice().filter(x => x.gain > 0.02 || x.risk > 0.02);
    const cur = targetGainRisk(S.result);
    const chips = ATTR_IDS.filter(a => a.indexOf("aroma") === 0 || a === "taste_umami" || a === "mouth_body").map(a =>
      `<button class="target-chip ${S.targets.indexOf(a) >= 0 ? "active" : ""}" data-target="${a}">${SHORT[a]}</button>`).join("");
    $("#target-chips").innerHTML = chips;
    $$("#target-chips .target-chip").forEach(b => b.addEventListener("click", () => {
      const a = b.dataset.target;
      const i = S.targets.indexOf(a);
      if (i >= 0) S.targets.splice(i, 1); else S.targets.push(a);
      if (!S.targets.length) S.targets.push("aroma_fruity");
      S.paretoCache = null;
      renderPareto();
    }));

    const c = chart("pareto-chart");
    if (c) {
      const byCls = {};
      items.forEach(it => {
        const key = it.cls;
        if (!byCls[key]) byCls[key] = [];
        byCls[key].push([it.gain, it.risk, it.name, it.id, it.evidence]);
      });
      const series = Object.keys(byCls).map(cls => ({
        type: "scatter", name: cls, data: byCls[cls], symbolSize: d => d[4] === "E1" ? 12 : d[4] === "E2" ? 9 : 7,
        itemStyle: { color: CLS_COLOR[cls] || COLORS.muted, opacity: 0.82, borderColor: "#FFFDF8", borderWidth: 1 },
        label: { show: false }, emphasis: { label: { show: true, formatter: p => p.data[2], position: "top", fontSize: 10, color: COLORS.ink } }
      }));
      // Pareto 前沿
      const sorted = items.slice().sort((a, b) => b.gain - a.gain || a.risk - b.risk);
      const front = [];
      let minRisk = Infinity;
      sorted.forEach(x => { if (x.risk < minRisk - 1e-9) { front.push([x.gain, x.risk]); minRisk = x.risk; } });
      front.sort((a, b) => a[0] - b[0]);
      series.push({
        type: "line", name: "Pareto 前沿", data: front, showSymbol: true, symbolSize: 5,
        lineStyle: { color: COLORS.gold, width: 1.6, type: "dashed" }, itemStyle: { color: COLORS.gold }, z: 1
      });
      series.push({
        type: "scatter", name: "当前配方", data: [[cur.gain, cur.risk, "当前配方"]], symbol: "diamond", symbolSize: 16,
        itemStyle: { color: COLORS.cinnabar, borderColor: "#fff", borderWidth: 2 }, z: 6,
        label: { show: true, formatter: "当前配方", position: "top", fontSize: 10, color: COLORS.cinnabar }
      });
      c.setOption({
        animationDuration: 380, textStyle: baseText,
        grid: { left: 56, right: 24, top: 34, bottom: 48 },
        legend: { type: "scroll", top: 0, left: "center", itemWidth: 9, itemHeight: 9, textStyle: Object.assign({}, baseText, { fontSize: 9 }) },
        tooltip: {
          backgroundColor: "#1E2A24", borderWidth: 0, textStyle: { color: "#F5EFE2", fontSize: 11 },
          formatter: p => Array.isArray(p.data) ? `${p.data[2]}<br/>目标增益 ${p.data[0]} · 风险 ${p.data[1]}` : p.name
        },
        xAxis: axisStyle({ type: "value", name: "目标增益", nameLocation: "middle", nameGap: 26, nameTextStyle: Object.assign({}, baseText, { fontSize: 9 }) }),
        yAxis: axisStyle({ type: "value", name: "苦/涩/灼烧风险", nameTextStyle: Object.assign({}, baseText, { fontSize: 9 }) }),
        series: series
      }, true);
    }
    // Pareto 列表
    const sorted = items.slice().sort((a, b) => b.gain - a.gain || a.risk - b.risk);
    const front = [];
    let minRisk = Infinity;
    sorted.forEach(x => { if (x.risk < minRisk - 1e-9) { front.push(x); minRisk = x.risk; } });
    $("#pareto-list").innerHTML = ((S.result.domain && S.result.domain.flagged)
      ? `<div class="recipe-empty" style="color:#B44A35;border-color:#EBC9C1">当前配方含域外剂量：Pareto 中的“当前配方”点仅作情景参考，不参与排序。</div>`
      : "") + (front.slice(0, 7).map(x => `<div class="pareto-item">
      <b>${esc(x.name)} ${evidenceBadge(x.evidence)}</b>
      <span>增益 ${num(x.gain, 2)} · 风险 ${num(x.risk, 2)} · 默认 ${num(x.dose_default, x.dose_default < 0.1 ? 3 : 1)} ${x.unit}</span>
      <button class="btn tiny ghost" data-add-pareto="${esc(x.id)}" style="margin-top:5px">加入配方</button>
    </div>`).join("") || `<div class="recipe-empty">当前目标下没有正增益候选</div>`);
    $$("#pareto-list [data-add-pareto]").forEach(b => b.addEventListener("click", () => addCandidate(b.dataset.addPareto)));
  }

  // ------------------------------------------------------------ render: process
  function processOptionLabel(varId, val) {
    const v = PROCESS_VARS.find(x => x.id === varId);
    const o = v && v.options.find(x => x.v === val);
    return o ? o.label : val;
  }
  function processComponentDirection(k) {
    const s = S.process;
    let dir = 0;
    const texts = [];
    function add(d, t) {
      texts.push(t);
      if (dir === 0) dir = d;
      else if (dir !== d) dir = 99;
    }
    if (s.cellar === "old" && k === "ethyl_hexanoate") add(1, "老窖→己酸乙酯倾向");
    if (s.cycle === "long" && k === "ethyl_hexanoate") add(1, "长发酵→己酸乙酯倾向");
    if (s.cycle === "long" && k === "ethyl_lactate") add(1, "长发酵→乳酸乙酯倾向");
    if (s.distill === "layered" && k === "ethyl_hexanoate") add(1, "分层摘酒→己酸乙酯富集");
    if (s.storage === "long" && k === "ethyl_acetate") add(-1, "长储→乙酸乙酯水解倾向");
    if (s.dilution === "filtered") add(-1, "冷冻过滤→酯类损失");
    return { dir: dir === 99 ? 0 : dir, uncertain: dir === 99, texts: texts };
  }
  function renderProcess() {
    const s = S.process;
    const controls = $("#process-controls");
    if (!controls) return;
    controls.innerHTML = PROCESS_VARS.map(v => `<div class="process-var">
      <div class="pv-head"><b>${esc(v.label)}</b></div>
      <div class="seg pv-seg">${v.options.map(o => `<button data-pvar="${v.id}" data-pval="${o.v}" class="${s[v.id] === o.v ? "active" : ""}">${esc(o.label)}</button>`).join("")}</div>
      <p>${esc(v.hint)}</p>
    </div>`).join("");
    $$("#process-controls [data-pvar]").forEach(b => b.addEventListener("click", () => {
      S.process[b.dataset.pvar] = b.dataset.pval;
      renderProcess();
      saveState();
    }));

    const styles = {}, risks = [];
    function direction(attr, dir, text) {
      if (!styles[attr]) styles[attr] = { attr: attr, dir: 0, texts: [] };
      if (styles[attr].dir === 0) styles[attr].dir = dir;
      else if (styles[attr].dir !== dir) styles[attr].dir = 99;
      styles[attr].texts.push(text);
    }
    function risk(level, text) { risks.push({ level: level, text: text }); }

    if (s.acid === "high") risk("high", "入窖酸度偏高：抑制酵母/产酒下降；文献只支持风险方向，不直接改 12 属性数值");
    if (s.acid === "low") risk("medium", "入窖酸度偏低：杂菌/发酵不稳定风险，需小试");
    if (s.starch === "high") risk("high", "入窖淀粉偏高：糟醅粘、操作难、残糖/杂菌风险");
    if (s.starch === "low") risk("medium", "入窖淀粉偏低：发酵底物不足、酒体单薄风险");
    if (s.water === "low") risk("medium", "入窖水分偏低：发酵不充分/出酒率风险");
    if (s.water === "high") risk("medium", "入窖水分偏高：浆水大、香味淡/杂味风险");
    if (s.starter === "high") { direction("aroma_roast", 1, "高温曲→焙烤/坚果香倾向"); risk("medium", "高温曲可能带来曲苦/燥感，需小试"); }
    if (s.starter === "low") risk("medium", "低温曲→发酵力/风味不足风险");
    if (s.cellar === "old") { direction("aroma_cellar", 1, "老窖→窖香倾向"); direction("mouth_body", 1, "老窖→醇厚倾向"); }
    if (s.cellar === "new") { direction("aroma_cellar", -1, "新窖→窖香弱"); risk("medium", "新窖泥味/窖香不足风险"); }
    if (s.cycle === "long") { direction("aroma_cellar", 1, "长发酵→窖香/醇厚倾向"); risk("medium", "长周期→酸度升高/出酒率风险"); }
    if (s.cycle === "short") direction("aroma_cellar", -1, "短发酵→香气不足");
    if (s.distill === "layered") { direction("aroma_cellar", 1, "分层蒸馏/量质摘酒→纯净度/窖香"); direction("mouth_astringent", -1, "掐头去尾→杂味/涩感风险降低"); }
    if (s.distill === "mixed") { direction("aroma_roast", 1, "混蒸混烧→粮香倾向"); risk("medium", "混蒸混烧→杂味/酒体粗糙风险"); }
    if (s.storage === "long") { direction("aroma_cellar", 1, "长储→陈香/醇厚"); direction("mouth_burn", -1, "长储→灼烧感降低"); direction("mouth_astringent", -1, "长储→涩感柔化"); }
    if (s.storage === "short") direction("mouth_burn", 1, "新酒→灼烧/冲感");
    if (s.dilution === "filtered") { direction("aroma_fruity", -1, "冷冻过滤→香气损失风险"); risk("high", "降度冷冻过滤：脂肪酸酯/香气被吸附，酒体变淡风险；需小试+货架期验证"); }
    if (!risks.length) risk("ok", "当前组合未触发文献中的主要工艺风险；仍需以中试/小试为准");

    $("#process-selected").innerHTML = PROCESS_VARS.map(v => `<span class="mini-pill">${esc(v.label)}：${esc(processOptionLabel(v.id, s[v.id]))}</span>`).join("");
    $("#process-components").innerHTML = PROCESS_COMPONENTS.map(k => {
      const e = entity(k);
      const cur = M.scenarioBase(S.scenario, k);
      const d = Number(S.processDeltas[k]) || 0;
      const dir = processComponentDirection(k);
      const newV = cur * (1 + d / 100);
      const sym = dir.dir === 1 ? "↑" : dir.dir === -1 ? "↓" : "?";
      const cls = dir.dir === 1 ? "up" : dir.dir === -1 ? "down" : "uncertain";
      return `<div class="process-comp-row">
        <div class="pc-name"><b>${esc(e.name)}</b><small>当前 ${num(cur, 0)} mg/L</small></div>
        <span class="dir ${cls}" title="${esc(dir.texts.join("；") || "无明确文献方向")}">${sym}</span>
        <input type="range" data-pdelta="${k}" min="-30" max="30" step="1" value="${d}" aria-label="${esc(e.name)}调整幅度">
        <span class="pc-new" data-pnew="${k}">${d ? ((d > 0 ? "+" : "") + d + "% → ") : ""}${num(newV, 0)} mg/L</span>
        <p>${esc(dir.texts.join("；") || "无明确文献方向；幅度由你判断")}</p>
      </div>`;
    }).join("");
    $$("#process-components [data-pdelta]").forEach(inp => {
      inp.addEventListener("input", () => {
        const k = inp.dataset.pdelta;
        const d = Number(inp.value) || 0;
        S.processDeltas[k] = d;
        const cur = M.scenarioBase(S.scenario, k);
        const out = $(`[data-pnew="${k}"]`);
        if (out) out.textContent = (d ? ((d > 0 ? "+" : "") + d + "% → ") : "") + num(cur * (1 + d / 100), 0) + " mg/L";
        saveState();
      });
    });
    const rows = Object.keys(styles).map(k => styles[k]).sort((a, b) => ATTR_IDS.indexOf(a.attr) - ATTR_IDS.indexOf(b.attr));
    $("#process-style").innerHTML = rows.length ? rows.map(x => {
      const sym = x.dir === 1 ? "↑" : x.dir === -1 ? "↓" : "?";
      const cls = x.dir === 1 ? "up" : x.dir === -1 ? "down" : "uncertain";
      return `<div class="process-row"><div><b>${esc(ATTR[x.attr].name)}</b><span class="dir ${cls}">${sym}</span></div><p>${esc(x.texts.join("；"))}</p></div>`;
    }).join("") : `<div class="recipe-empty">当前组合在文献中没有足够明确的属性方向；只保留风险提示。</div>`;
    $("#process-risk").innerHTML = risks.map(x => `<div class="process-risk ${x.level}"><b>${riskLevel(x.level)}</b><p>${esc(x.text)}</p></div>`).join("");
  }

  function createBaseFromProcess() {
    const info = M.scenarioInfo(S.scenario);
    const changed = PROCESS_COMPONENTS.filter(k => Number(S.processDeltas[k]) !== 0);
    if (!changed.length) { toast("先把至少一个成分幅度调离 0，再生成基酒"); return; }
    const base = {};
    PROCESS_COMPONENTS.forEach(k => {
      const cur = M.scenarioBase(S.scenario, k);
      const d = Number(S.processDeltas[k]) || 0;
      base[k] = Math.max(0, cur * (1 + d / 100));
    });
    const baseline = {};
    M.ATTR_IDS.forEach(a => { baseline[a] = M.scenarioBaseline(S.scenario, a); });
    const template = info.user
      ? (info.template === "custom" ? "W52" : (info.template || "W52"))
      : info.id;
    const tags = PROCESS_VARS.map(v => processOptionLabel(v.id, S.process[v.id])).join("/");
    const now = new Date();
    const stamp = String(now.getHours()).padStart(2, "0") + String(now.getMinutes()).padStart(2, "0");
    const raw = {
      name: "工艺基酒·" + shortScenarioName(info) + "·" + stamp,
      abv: info.abv, ph: info.ph, template: template,
      base: base, baseline: baseline,
      desc: "由工艺情景生成：" + tags + "；骨架酯按用户设定幅度调整（" + changed.map(k => entity(k).name + " " + (S.processDeltas[k] > 0 ? "+" : "") + S.processDeltas[k] + "%").join("，") + "）；P0/U，不是定量工艺模型。"
    };
    let s;
    try { s = M.registerScenario(raw); } catch (e) { toast(e.message || "生成失败"); return; }
    saveBaseStore();
    S.scenario = s.id;
    S.paretoCache = null;
    syncScenario();
    recompute();
    toast("已生成自定义基酒：" + s.name);
  }

  // ------------------------------------------------------------ R&D workflow
  function ensureRdTargets() {
    if (!S.rd.targets || typeof S.rd.targets !== "object") S.rd.targets = {};
    ATTR_IDS.forEach(a => {
      if (!S.rd.targets[a]) S.rd.targets[a] = { dir: 0, weight: 1 };
      if (typeof S.rd.targets[a].weight !== "number") S.rd.targets[a].weight = 1;
    });
  }
  function saveRd() { ensureRdTargets(); safeSet(LS_RD, S.rd); }
  function rdDirText(d) { return d > 0 ? "↑" : d < 0 ? "↓" : "—"; }
  function rdSummaryHtml() {
    ensureRdTargets();
    const items = ATTR_IDS.filter(a => S.rd.targets[a].dir !== 0 && S.rd.targets[a].weight > 0);
    return items.length ? items.map(a => `<span class="mini-pill">${esc(ATTR[a].name)} ${rdDirText(S.rd.targets[a].dir)} ×${num(S.rd.targets[a].weight, 1)}</span>`).join("") : `<span class="hint">还没有目标；先选市场反馈或手动设方向。</span>`;
  }
  function rdProcessRisks() {
    const s = S.process, out = [];
    if (s.acid === "high") out.push("入窖酸度偏高：发酵受抑/产酒下降风险");
    if (s.starch === "high") out.push("入窖淀粉偏高：糟醅粘、操作难/残糖风险");
    if (s.water === "low") out.push("入窖水分偏低：发酵不充分风险");
    if (s.starter === "high") out.push("高温曲：焙烤/曲苦，需小试");
    if (s.dilution === "filtered") out.push("冷冻过滤：香气损失/酒体变淡风险");
    return out;
  }
  function rdCardHtml() {
    ensureRdTargets();
    const info = M.scenarioInfo(S.scenario);
    const c = S.rd.candidate;
    const p = S.rd.project || {};
    const target = ATTR_IDS.filter(a => S.rd.targets[a].dir !== 0 && S.rd.targets[a].weight > 0)
      .map(a => `${ATTR[a].name}${rdDirText(S.rd.targets[a].dir)}`).join("、") || "未设目标";
    const proc = PROCESS_VARS.map(v => `${v.label}：${processOptionLabel(v.id, S.process[v.id])}`).join("；");
    return `<b>${esc(p.name || "未命名研发项目")}</b> · ${esc(info.name)}<br>
      目标酒度：${esc(p.abv || "未填")} ｜ 价格带：${esc(p.price || "未填")} ｜ 批次/基酒：${esc(p.batch || "未填")}<br>
      研发目标：${esc(target)}<br>
      候选：${c ? esc(c.name) + " · 默认 " + num(c.dose, 2) + (entity(c.id).kind === "extract" ? " g/L" : " mg/L") + " · 目标分 " + fmt(c.targetScore, 2) + " · 风险 " + num(c.risk, 2) : "未选"}<br>
      工艺：${esc(proc)}<br>
      验证：12 属性 panel（≥8 人）、3 批小试、空白/基酒对照；记录方向、区间、异味。<br>
      停止/继续：若苦/涩/灼烧任一超基线 +0.6 或出现明显异味，停止加量，转掩苦/降度/换候选。`;
  }
  function renderRd() {
    ensureRdTargets();
    const fb = $("#rd-feedback");
    if (!fb) return;
    fb.value = S.rd.feedback || "";
    $("#rd-tags").innerHTML = RD_TAGS.map(t => `<button data-rd-tag="${esc(t.tag)}" class="${S.rd.tags.indexOf(t.tag) >= 0 ? "on" : ""}">${esc(t.tag)}</button>`).join("");
    $$("#rd-tags [data-rd-tag]").forEach(b => b.addEventListener("click", () => {
      const tag = b.dataset.rdTag;
      const i = S.rd.tags.indexOf(tag);
      if (i >= 0) S.rd.tags.splice(i, 1); else S.rd.tags.push(tag);
      saveRd(); renderRd();
    }));
    $("#rd-summary").innerHTML = rdSummaryHtml();
    $("#rd-targets").innerHTML = ATTR_IDS.map(a => `<div class="rd-target"><b>${esc(ATTR[a].name)}</b>
      <select data-rd-dir="${a}"><option value="1" ${S.rd.targets[a].dir === 1 ? "selected" : ""}>↑</option><option value="0" ${S.rd.targets[a].dir === 0 ? "selected" : ""}>—</option><option value="-1" ${S.rd.targets[a].dir === -1 ? "selected" : ""}>↓</option></select>
      <input type="number" data-rd-w="${a}" min="0" max="3" step="0.5" value="${S.rd.targets[a].weight}"></div>`).join("");
    $$("#rd-targets [data-rd-dir]").forEach(sel => sel.addEventListener("change", () => {
      S.rd.targets[sel.dataset.rdDir].dir = Number(sel.value); saveRd(); $("#rd-summary").innerHTML = rdSummaryHtml(); $("#rd-card-preview").innerHTML = rdCardHtml();
    }));
    $$("#rd-targets [data-rd-w]").forEach(inp => inp.addEventListener("input", () => {
      S.rd.targets[inp.dataset.rdW].weight = Number(inp.value) || 0; saveRd(); $("#rd-summary").innerHTML = rdSummaryHtml(); $("#rd-card-preview").innerHTML = rdCardHtml();
    }));
    // process constraints
    $("#rd-process").innerHTML = PROCESS_VARS.map(v => `<label class="rd-note">${esc(v.label)}
      <select data-rd-pvar="${v.id}">${v.options.map(o => `<option value="${o.v}" ${S.process[v.id] === o.v ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>`).join("") +
      `<div class="hint" style="margin-top:4px">${rdProcessRisks().map(x => `<span class="rd-risk">${esc(x)}</span>`).join("；") || "当前组合未触发主要工艺风险"}</div>`;
    $$("#rd-process [data-rd-pvar]").forEach(sel => sel.addEventListener("change", () => {
      S.process[sel.dataset.rdPvar] = sel.value; saveState(); renderRd();
    }));
    $("#rd-process-note").value = S.rd.processNote || "";
    // project inputs
    ["name", "abv", "price", "batch"].forEach(k => {
      const el = $("#rd-project-" + k);
      if (el) { el.value = S.rd.project[k] || ""; el.oninput = () => { S.rd.project[k] = el.value; saveRd(); $("#rd-card-preview").innerHTML = rdCardHtml(); const steps = $$(".rd-step"); if (steps.length >= 5) steps[4].classList.toggle("on", !!S.rd.candidate && !!S.rd.project.name); }; }
    });
    // results
    const res = S.rd.results || [];
    $("#rd-results").innerHTML = res.length ? `<div class="table-wrap"><table class="rd-table"><thead><tr><th>候选</th><th>目标分</th><th>风险</th><th>净值</th><th>默认剂量</th><th></th></tr></thead><tbody>` +
      res.slice(0, 8).map((r, i) => `<tr><td>${esc(r.name)} ${evidenceBadge(r.evidence)}</td><td>${fmt(r.targetScore, 2)}</td><td>${num(r.risk, 2)}</td><td><b>${fmt(r.net, 2)}</b></td><td>${num(r.dose, 2)} ${r.unit}</td><td><button class="btn tiny ghost" data-rd-pick="${i}">选定</button></td></tr>`).join("") +
      `</tbody></table></div>` : `<span class="hint">设好目标后点“扫描候选”。</span>`;
    $$("#rd-results [data-rd-pick]").forEach(b => b.addEventListener("click", () => {
      S.rd.candidate = res[+b.dataset.rdPick]; saveRd(); renderRd(); toast("已选定候选：" + S.rd.candidate.name);
    }));
    $("#rd-selected").innerHTML = S.rd.candidate ? `<div class="rd-selected">当前候选：<b>${esc(S.rd.candidate.name)}</b> · 目标分 ${fmt(S.rd.candidate.targetScore, 2)} · 风险 ${num(S.rd.candidate.risk, 2)}</div>` : "";
    $("#rd-card-preview").innerHTML = rdCardHtml();
    const steps = $$(".rd-step");
    if (steps.length >= 5) {
      steps[0].classList.add("on");
      steps[1].classList.toggle("on", ATTR_IDS.some(a => S.rd.targets[a].dir !== 0));
      steps[2].classList.toggle("on", !!res.length);
      steps[3].classList.toggle("on", !!S.rd.candidate);
      steps[4].classList.toggle("on", !!S.rd.candidate && !!S.rd.project.name);
    }
  }
  function rdParseFeedback() {
    ensureRdTargets();
    S.rd.feedback = $("#rd-feedback").value.trim();
    S.rd.tags.forEach(tag => {
      const t = RD_TAGS.find(x => x.tag === tag);
      if (t) t.attrs.forEach(a => { S.rd.targets[a].dir = t.dir; S.rd.targets[a].weight = Math.max(1, S.rd.targets[a].weight); });
    });
    const text = S.rd.feedback;
    const rules = [
      [/香|果香|花香|香气/, ["aroma_fruity", "aroma_floral"], 1],
      [/冲|辣|灼|刺激/, ["mouth_burn"], -1],
      [/薄|淡|水|不绵/, ["mouth_body"], 1],
      [/苦/, ["taste_bitter"], -1],
      [/涩/, ["mouth_astringent"], -1],
      [/酸/, ["taste_sour"], -1],
      [/回味|陈|窖/, ["aroma_cellar", "mouth_body"], 1],
      [/低度|年轻/, ["mouth_burn"], -1]
    ];
    let hit = 0;
    rules.forEach(([re, attrs, dir]) => {
      if (re.test(text)) { attrs.forEach(a => { S.rd.targets[a].dir = dir; S.rd.targets[a].weight = Math.max(1, S.rd.targets[a].weight); }); hit++; }
    });
    saveRd(); renderRd();
    const total = hit + S.rd.tags.length;
    $("#rd-parse-hint").textContent = total ? `已解析 ${total} 类反馈；可继续手动调方向/权重。` : "没有命中关键词；可点上方标签，或手动设方向。";
  }
  function rdScan() {
    ensureRdTargets();
    const targets = ATTR_IDS.filter(a => S.rd.targets[a].dir !== 0 && S.rd.targets[a].weight > 0);
    if (!targets.length) { toast("先设至少一个目标方向"); return; }
    const results = [];
    M.listCandidates().forEach(c => {
      const r = M.predictOnce(S.scenario, [{ id: c.id, dose: c.dose_default }], M.rng(20261116));
      let score = 0;
      targets.forEach(a => { score += S.rd.targets[a].dir * S.rd.targets[a].weight * r.attrs[a].delta; });
      const risk = Math.max(0, r.attrs.taste_bitter.delta) + Math.max(0, r.attrs.mouth_astringent.delta) + 0.5 * Math.max(0, r.attrs.mouth_burn.delta);
      results.push({
        id: c.id, name: c.name, evidence: c.evidence, dose: c.dose_default, unit: c.unit,
        kind: c.kind, targetScore: score, risk: risk, net: score - 0.5 * risk
      });
    });
    results.sort((a, b) => b.net - a.net);
    S.rd.results = results;
    saveRd(); renderRd();
    toast("已扫描 " + results.length + " 个候选");
  }
  function rdExport() {
    if (!S.rd.candidate) { toast("先选定一个候选"); return; }
    const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>研发小试卡</title><style>body{font-family:"Microsoft YaHei",sans-serif;max-width:820px;margin:30px auto;line-height:1.7;color:#1E2A24}h1{font-family:"SimSun",serif;font-size:24px}table{width:100%;border-collapse:collapse;font-size:12px}td,th{border-bottom:1px solid #DFD6C5;padding:6px;text-align:left}.note{background:#F3EEE3;padding:10px;border-radius:8px;font-size:11px}</style></head><body>
      <h1>醇境·研发小试卡</h1>
      <p>${rdCardHtml().replace(/<br>/g, "<br>")}</p>
      <h2>研发流程</h2>
      <table><tr><th>阶段</th><th>交付</th><th>决策</th></tr>
      <tr><td>市场反馈</td><td>${esc(S.rd.feedback || "未填")}</td><td>目标属性确认</td></tr>
      <tr><td>候选筛选</td><td>${esc(S.rd.candidate.name)} 默认 ${num(S.rd.candidate.dose, 2)} ${S.rd.candidate.unit}</td><td>进入小试/换候选</td></tr>
      <tr><td>工艺约束</td><td>${esc(PROCESS_VARS.map(v => v.label + "：" + processOptionLabel(v.id, S.process[v.id])).join("；"))}</td><td>工艺/合规确认</td></tr>
      <tr><td>小试</td><td>12 属性 panel、3 批、空白/基酒对照</td><td>继续/停止</td></tr></table>
      <div class="note">本卡是规则情景与研发讨论材料，不是人体感官实测，不替代消费者测试、panel 或合规审查。</div>
      </body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "醇境_研发小试卡.html";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast("小试卡已导出");
  }
  function loadRd() {
    const x = safeGet(LS_RD, null);
    if (x && typeof x === "object") S.rd = Object.assign(S.rd, x);
    S.rd.tags = Array.isArray(S.rd.tags) ? S.rd.tags : [];
    S.rd.results = Array.isArray(S.rd.results) ? S.rd.results : [];
    S.rd.project = Object.assign({ name: "", abv: "", price: "", batch: "", note: "" }, S.rd.project || {});
    ensureRdTargets();
  }

  // ------------------------------------------------------------ render: all
  function renderActiveTab() {
    if (S.tab === "dose") renderDose();
    else if (S.tab === "interaction") renderInteraction();
    else if (S.tab === "uncertainty") renderUncertainty();
    else if (S.tab === "mechanism") renderMechanism();
    else if (S.tab === "process") renderProcess();
    else if (S.tab === "rd") renderRd();
    else if (S.tab === "pareto") renderPareto();
  }
  function renderDomainBanner() {
    const el = $("#domain-banner");
    if (!el) return;
    const d = S.result && S.result.domain;
    if (d && d.flagged) {
      el.hidden = false;
      el.innerHTML = `<b>域外外推</b><span>${esc(d.reasons.join("；"))}。以下数值为情景计算值，页面顶部标红提示，不参与候选排序、配方建议与报告推荐。</span>`;
    } else {
      el.hidden = true;
      el.innerHTML = "";
    }
  }

  function recompute() {
    S.result = M.predict(S.scenario, S.adds, S.nMC, S.seed);
    renderDomainBanner();
    renderKpis();
    renderRadar();
    renderDelta();
    renderRecipe();
    renderActiveTab();
    saveState();
  }

  // ------------------------------------------------------------ actions
  function addCandidate(id, dose) {
    const e = entity(id);
    if (!e) return;
    const existing = S.adds.find(a => a.id === id);
    if (existing) {
      toast(e.name + " 已在配方中，可拖动剂量");
      return;
    }
    const d = dose == null ? M.defaultDose(id) : dose;
    S.adds.push({ id: id, dose: d });
    S.paretoCache = null;
    renderLibrary();
    recompute();
    toast("已添加 " + e.name + " " + num(d, d < 0.1 ? 3 : 1) + (e.kind === "extract" ? " g/L" : " mg/L"));
  }

  function openPresets() {
    const grid = $("#preset-grid");
    grid.innerHTML = D.presets.map((p, i) => `<button class="preset-card" data-preset="${i}">
      <b>${esc(p.title)}</b>
      <span class="pc-sub">${esc(p.sub)}</span>
      <p>${esc(p.note)}</p>
    </button>`).join("");
    grid.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => {
      const p = D.presets[+b.dataset.preset];
      S.scenario = p.scenario;
      S.adds = p.adds.map(x => ({ id: x.id, dose: x.dose }));
      S.paretoCache = null;
      syncScenario();
      renderLibrary();
      recompute();
      closeModal("#modal-presets");
      toast("已载入：" + p.title);
    }));
    openModal("#modal-presets");
  }

  function openMethod() {
    const v = D.validation || {};
    const loo = v.interaction_loo || {};
    const loso = v.interaction_loso || {};
    const bl = v.baselines || {};
    const prior = v.prior222 || {};
    const rule = v.rule_consistency || {};
    const html = `
      <h3>一句话</h3>
      <p>以固定五粮液基酒为锚点，预测“加什么、加多少”之后 12 个嗅觉/味觉/口感属性的<b>相对增量</b>，并同时给出交互类别、参数传播区间、机制解释与合规/域外提示。</p>
      <h3>四层结构</h3>
      <ul>
        <li><b>L0 基酒状态：</b>52%vol / 45%vol / 39%vol 三情景；45%vol 的骨架酯来自 S1 表2，12 属性基线为 52/39 线性插值（P0，非实测）。骨架酯、乙醇矩阵、pH 与非挥发物背景。成分浓度来自五粮液文献表 2，区间表示批次/方法不确定性；自定义基酒标 U。</li>
        <li><b>L1 单体剂量—反应：</b>log-OAV + tanh 饱和；同一成分在不同属性上有不同阈值与最大效应，避免“高浓度成分支配模型”。</li>
        <li><b>L2 二元交互：</b>R = 实验阈值 / 理论阈值。特定组合（三甲基吡嗪×4 酯、酸×酯、甜苷×苦味酚等）优先；其余用类别先验；未知组合用 222 组开放数据校准的通用先验。</li>
        <li><b>L3 基质 + 跨模态：</b>乙醇/酸/多酚/多糖校正；气味→味觉、味觉→口感的弱交叉项；kokumi 的 CaSR 增益单独处理。</li>
      </ul>
      <h3>方程（简化）</h3>
      <p><code>y_k = y0_k + Σ f_kj + Σ g_kjl + h_k + cross_k + ε_k</code></p>
      <p><code>f = E_max · eff · tanh(2 · [log10(1+OAV₁) − log10(1+OAV₀)])</code></p>
      <p><code>g = sign · |1−R| · 0.9 · (协同: √(f·w)；掩蔽: min(f,w))</code></p>
      <h3>证据与失效（公开文献回算）</h3>
      <table class="method-table">
        <tr><th>项目</th><th>结果</th><th>说明</th></tr>
        <tr><td>三甲基吡嗪 × 4 酯</td><td>4/4</td><td><b>参数回读</b>：R 来自同一批文献，不是独立验证</td></tr>
        <tr><td>222 组通用先验</td><td>协同 ${prior.sim_synergy != null ? pct(prior.sim_synergy) : "1.0%"} / 独立 ${prior.sim_independence != null ? pct(prior.sim_independence) : "54.9%"} / 掩蔽 ${prior.sim_masking != null ? pct(prior.sim_masking) : "44.2%"}</td><td><b>先验实现检查</b>：按文献比例抽样，不是独立测试</td></tr>
        <tr><td>34 组交互回归（LOO）</td><td>准确率 ${loo.class_accuracy != null ? pct(loo.class_accuracy) : "41.2%"}，宏 F1 ${loo.macro_f1 != null ? num(loo.macro_f1, 3) : "0.241"}，R² ${loo.r2 != null ? num(loo.r2, 3) : "−0.382"}；协同 0/7、掩蔽 1/11</td><td>低于多数类基线 ${bl.majority_accuracy != null ? pct(bl.majority_accuracy) : "47.1%"} → 不进入主模型</td></tr>
        <tr><td>留一研究（习酒→TMP）</td><td>准确率 ${loso.class_accuracy != null ? pct(loso.class_accuracy) : "25.0%"}</td><td>全部判为掩蔽；非特定组合标“域外”</td></tr>
        <tr><td>34 组残差内部覆盖</td><td>${loo.pi90_coverage != null ? pct(loo.pi90_coverage) : "88.2%"}</td><td><b>不是 12 属性输出区间校准</b>；留一研究覆盖 50%</td></tr>
        <tr><td>12 属性输出</td><td>规则情景输出</td><td>未经人体 panel 校准；成分级 E1 ≠ 输出级 E1</td></tr>
      </table>
      <h3>必须说清楚的边界</h3>
      <ul>
        <li>12 个属性的基线分是<b>情景先验（P0）</b>，不是实测 panel；所有 Δ 是规则情景输出，只用于候选排序与方向判断，不作人体感官实测。</li>
        <li>GPCR/通道/唾液机制是<b>解释层</b>，不是监督标签；没有把对接分数直接当感官结论。</li>
        <li>交互回归在小样本上失败，是主动保留的负结果；主模型用可解释规则，避免“黑箱假装能预测任意组合”。</li>
        <li>提取物不是单一分子：用标志物 + 指纹 + 未知组分比例 + 批次 CV 表示，输出分布而非单点。</li>
        <li>工艺情景页签只给文献方向/风险，是 P0 工艺先验，不进入 12 属性数值公式；不能当定量工艺预测器。</li>
        <li>外加成分后产品类别可能变为露酒/配制酒；合规闸门先于配方优化。</li>
      </ul>
      <div class="note-box">复现口径：主计算 nMC=240、master seed=20261115；剂量页误差棒同 nMC。证据分级：E1 可直接回测；E2 可校准/有汇总数据；E3 仅机制先验；P0 情景先验；U 用户录入（区间已加宽）。4/4、222、8/8、88.2% 都不是独立验证；模型版本 v${VERSION}，${VERSION_DATE}。</div>`;
    $("#method-body").innerHTML = html;
    openModal("#modal-method");
  }

  function openModal(sel) {
    const m = $(sel);
    m.classList.add("open");
    m.setAttribute("aria-hidden", "false");
  }
  function closeModal(sel) {
    const m = $(sel);
    m.classList.remove("open", "page-mode");
    m.setAttribute("aria-hidden", "true");
  }

  // ------------------------------------------------------------ report
  function buildReport() {
    const r = S.result;
    const date = new Date().toLocaleString("zh-CN", { hour12: false });
    const rows = S.adds.map(ad => {
      const e = entity(ad.id);
      return `<tr><td>${esc(e.name)}</td><td>${esc(e.cls)}</td><td>${num(ad.dose, ad.dose < 0.1 ? 3 : 1)} ${e.kind === "extract" ? "g/L" : "mg/L"}</td><td>${esc(e.evidence)}</td></tr>`;
    }).join("") || `<tr><td colspan="4">基酒空白（未添加）</td></tr>`;
    const attrRows = ATTR_IDS.map(a => {
      const d = r.attributes[a];
      return `<tr><td>${ATTR[a].modality}</td><td>${esc(ATTR[a].name)}</td><td>${num(d.base, 2)}</td><td>${num(d.value, 2)}</td><td style="color:${d.delta >= 0 ? "#2E6B5E" : "#B44A35"};font-weight:600">${fmt(d.delta, 2)}</td><td>[${fmt(d.p05, 2)}, ${fmt(d.p95, 2)}]</td><td>${pct(d.prob_up)}</td></tr>`;
    }).join("");
    const pairRows = r.pairs.slice(0, 8).map(p => `<tr><td>${esc(p.a)} × ${esc(p.b)}</td><td>${esc(ATTR[p.attr].name)}</td><td>${num(p.R, 2)}</td><td>${LABEL_CN[p.label]}</td><td>${fmt(p.g, 2)}</td><td>${pct(p.p_synergy)} / ${pct(p.p_additive)} / ${pct(p.p_masking)}</td></tr>`).join("") || `<tr><td colspan="6">无显著二元交互</td></tr>`;
    const riskRows = r.risks.map(x => `<li><b>${riskLevel(x.level)}</b>：${esc(x.msg)}</li>`).join("");
    const processText = PROCESS_VARS.map(v => `${v.label}：${processOptionLabel(v.id, S.process[v.id])}`).join("；");
    const procCompText = PROCESS_COMPONENTS.filter(k => Number(S.processDeltas[k]) !== 0)
      .map(k => `${entity(k).name} ${S.processDeltas[k] > 0 ? "+" : ""}${S.processDeltas[k]}%`).join("；");
    const mech = M.mechanismShare(r, "aroma_roast").slice(0, 4).map(x => `${x.family} ${Math.round(x.share * 100)}%`).join(" · ");
    const scen = M.scenarioInfo(S.scenario);
    const scenNote = scen.batch
      ? `<div class="note">批次情景（U）：${esc(scen.name)}；批次日期 ${esc(scen.batchDate || "未标")}；与同族基准共享模板，骨架酯/12 属性基线为批次数据，仅作情景参考。</div>`
      : scen.id === "W45"
      ? `<div class="note">45%vol 情景：4 个骨架酯来自 S1 表2；12 属性基线为 52/39 线性插值（P0），不是实测 panel。</div>`
      : (scen.user ? `<div class="note">自定义基酒（U）：骨架酯/12 属性基线由用户录入，其他成分沿用 ${esc(scen.template === "custom" ? "W52" : (scen.template || "W52"))} 模板；区间已加宽，仅作情景参考。</div>` : "");
    const customUsed = S.adds.map(a => entity(a.id)).filter(e => e && e.user);
    const customRows = customUsed.map(e => `<tr><td>${esc(e.name)}</td><td>${e.kind === "extract" ? "提取物" : "单体"}</td><td>${esc(e.cls)}</td><td>${e.kind === "extract" ? "未知组分 " + Math.round((e.unknown || 0) * 100) + "%" : "阈值 " + num(Math.min(e.t_odor, e.t_taste, e.t_mouth), 2) + " mg/L"}</td><td>${esc(e.note || "")}</td></tr>`).join("");
    const customBlock = customUsed.length ? `<h2>6. 用户录入数据（U）</h2><div class="note">以下成分由用户录入，缺项按同类中位数/类别先验收补，参数 sigma 已放大；仅作情景参考，不进入内置库与 parity 测试。</div><table><tr><th>成分</th><th>类型</th><th>类别</th><th>补全依据</th><th>备注</th></tr>${customRows}</table>` : "";
    return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>醇境·醇感智算 预测报告</title>
      <style>
        body{font-family:"Microsoft YaHei",sans-serif;color:#1E2A24;max-width:900px;margin:32px auto;padding:0 20px;line-height:1.65;font-size:13px}
        h1{font-family:"Songti SC","SimSun",serif;font-size:26px;margin:0 0 4px} h2{font-family:"Songti SC","SimSun",serif;font-size:17px;margin:22px 0 8px;color:#2E6B5E;border-bottom:1px solid #DFD6C5;padding-bottom:4px}
        .meta{color:#7E877C;font-size:11px;margin-bottom:16px}
        table{width:100%;border-collapse:collapse;font-size:11.5px;margin:6px 0} th,td{border-bottom:1px solid #EAE2D4;padding:5px 7px;text-align:left} th{background:#F3EEE3;color:#6B756B;font-weight:600}
        .note{background:#F3EEE3;border:1px solid #DFD6C5;border-radius:8px;padding:10px 12px;font-size:11px;color:#46534B}
        .btns{margin:18px 0;display:flex;gap:8px}
        button{background:#2E6B5E;color:#fff;border:0;border-radius:8px;padding:8px 14px;font-size:12px;cursor:pointer}
        button.ghost{background:#fff;color:#2E6B5E;border:1px solid #DFD6C5}
        @media print{.btns{display:none}body{margin:0}}
      </style></head><body>
      <h1>醇境·醇感智算｜感官增量预测报告</h1>
      <div class="meta">情景：${esc(M.scenarioInfo(S.scenario).name)} · 生成时间：${date} · 模型：v${VERSION}（规则情景） · 蒙特卡洛：${r.n_mc} 次</div>
      ${(r.domain && r.domain.flagged) ? `<div class="note" style="border-color:#B44A35;color:#A3402E"><b>域外外推：</b>${esc(r.domain.reasons.join("；"))}。以下数值为情景计算值，页面顶部标红提示，不参与候选排序、配方建议与报告推荐。</div>` : ""}
      ${scenNote}
      <div class="btns"><button onclick="window.print()">打印 / 另存为 PDF</button><button class="ghost" onclick="window.close()">关闭</button></div>
      <h2>1. 配方</h2>
      <table><tr><th>成分</th><th>类别</th><th>剂量</th><th>证据</th></tr>${rows}</table>
      <h2>2. 12 属性预测</h2>
      <table><tr><th>模态</th><th>属性</th><th>基酒</th><th>预测</th><th>Δ</th><th>参数区间（5–95%）</th><th>P(上升)</th></tr>${attrRows}</table>
      <h2>3. 关键交互</h2>
      <table><tr><th>组合</th><th>属性</th><th>R</th><th>类别</th><th>贡献 Δ</th><th>P(协同/加成/掩蔽)</th></tr>${pairRows}</table>
      <h2>4. 风险与合规</h2>
      <ul>${riskRows}</ul>
      <h2>附：工艺情景（P0，不进入数值计算）</h2>
      <p>${esc(processText)}</p>
      ${procCompText ? `<p>成分调整幅度：${esc(procCompText)}（用户设定，P0）</p>` : ""}
      <div class="note">工艺情景只给文献方向/风险，不改变上面的 12 属性数值；需要中试/小试验证，不能当定量工艺预测器。</div>
      <h2>5. 机制摘要</h2>
      <p>焙烤/坚果香的主要机制份额：${esc(mech)}。机制份额是启发式分解，不是因果推断；GPCR、离子通道与唾液蛋白机制分属不同层级。</p>
      ${customBlock}
      <h2>${customUsed.length ? "7" : "6"}. 解释边界</h2>
      <div class="note">本报告输出的是相对基酒的感官增量方向、区间与交互类别，不是绝对品质、消费者喜好或上市配方结论。12 属性基线为情景先验（P0），交互层采用“特定组合优先 + 类别先验”，34 组小样本交互回归未通过严格验证，故未进入主模型。任何配方在制作样品前必须先过原料/工艺/产品类别合规闸门，并以训练 panel 小试验证。</div>
      <p><b>人工改造记录：</b>2026-11-19 重写 interactionContribution 与 quantile；tests/core-tests.html 8/8 通过；Git 分支 human-layer。代码实现为 AI-assisted，方案/验收/边界由宋佩玥确认。</p>
      <div class="btns"><button onclick="window.print()">打印 / 另存为 PDF</button></div>
      </body></html>`;
  }
  function reportBlobUrl() {
    const html = buildReport();
    return URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  }
  function reportName() {
    const s = M.scenarioInfo(S.scenario).abv;
    const d = new Date();
    const pad = n => String(n).padStart(2, "0");
    return `醇境_感官增量报告_${s}vol_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}.html`;
  }
  function openReport() {
    try {
      const url = reportBlobUrl();
      const a = document.createElement("a");
      a.href = url;
      a.download = reportName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast("报告已下载，双击 HTML 即可离线打开/打印");
    } catch (e) {
      toast("报告生成失败，请重试");
    }
  }
  function openReportWindow() {
    try {
      const url = reportBlobUrl();
      const w = window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      if (!w) openReport();
    } catch (e) {
      openReport();
    }
  }

  // ------------------------------------------------------------ scenario sync
  function syncScenario() {
    renderScenarioSwitch();
    renderBase();
  }

  function activateTab(tab) {
    S.tab = tab;
    $$("#tabs button").forEach(x => x.classList.toggle("active", x.dataset.tab === tab));
    $$(".tab-panel").forEach(p => p.classList.toggle("active", p.id === "tab-" + tab));
    saveState();
    setTimeout(() => {
      renderActiveTab();
      Object.values(S.charts).forEach(c => { try { c.resize(); } catch (e) {} });
    }, 20);
  }

  // ------------------------------------------------------------ user data / persistence
  function safeGet(key, fallback) {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback; } catch (e) { return fallback; }
  }
  function safeSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function saveState() {
    safeSet(LS_STATE, {
      scenario: S.scenario, adds: S.adds, tab: S.tab,
      doseAttr: S.doseAttr, doseComp: S.doseComp, uncAttr: S.uncAttr, mechAttr: S.mechAttr,
      targets: S.targets, process: S.process, processDeltas: S.processDeltas
    });
  }
  function loadState() {
    const x = safeGet(LS_STATE, null);
    if (!x) return;
    if (x.scenario && M.listScenarios().some(s => s.id === x.scenario)) S.scenario = x.scenario;
    if (Array.isArray(x.adds)) S.adds = x.adds.filter(a => a && entity(a.id) && isFinite(a.dose) && a.dose > 0);
    if (x.tab && ["dose", "interaction", "uncertainty", "mechanism", "process", "rd", "pareto"].indexOf(x.tab) >= 0) S.tab = x.tab;
    if (x.doseAttr && ATTR[x.doseAttr]) S.doseAttr = x.doseAttr;
    if (x.doseComp && entity(x.doseComp)) S.doseComp = x.doseComp;
    if (x.uncAttr && ATTR[x.uncAttr]) S.uncAttr = x.uncAttr;
    if (x.mechAttr && ATTR[x.mechAttr]) S.mechAttr = x.mechAttr;
    if (Array.isArray(x.targets)) S.targets = x.targets.filter(a => ATTR[a]);
    if (x.process && typeof x.process === "object") {
      PROCESS_VARS.forEach(v => {
        if (v.options.some(o => o.v === x.process[v.id])) S.process[v.id] = x.process[v.id];
      });
    }
    if (x.processDeltas && typeof x.processDeltas === "object") {
      PROCESS_COMPONENTS.forEach(k => {
        const v = Number(x.processDeltas[k]);
        if (isFinite(v)) S.processDeltas[k] = Math.max(-30, Math.min(30, v));
      });
    }
  }
  function saveCustomStore() { safeSet(LS_CUSTOM, M.exportUserEntities()); }
  function loadCustomStore() {
    const list = safeGet(LS_CUSTOM, []);
    if (Array.isArray(list) && list.length) M.importUserEntities(list);
  }
  function saveBaseStore() { safeSet(LS_BASES, M.exportUserScenarios()); }
  function loadBaseStore() {
    const list = safeGet(LS_BASES, []);
    if (Array.isArray(list) && list.length) M.importUserScenarios(list);
  }

  function classOptions() {
    const set = new Set(["酯类", "吡嗪类", "萜烯类", "酚类", "kokumi肽", "氨基酸", "有机酸", "其他"]);
    (D.compounds || []).forEach(c => c.cls && set.add(c.cls));
    (D.extracts || []).forEach(e => e.cls && set.add(e.cls));
    return Array.from(set);
  }
  function updateCustomKind() {
    const kind = $("#cu-kind").value;
    $("#cu-thresholds").style.display = kind === "compound" ? "" : "none";
    $("#cu-extract").style.display = kind === "extract" ? "" : "none";
    $("#cu-max-wrap").style.display = kind === "compound" ? "" : "none";
  }
  function ensureEffectGrid() {
    const box = $("#cu-effects");
    if (box.dataset.ready) return;
    box.innerHTML = M.ATTRS.map(a => `<label class="effect-item"><span>${esc(a.name)}</span><input type="number" data-attr="${a.id}" min="-1" max="1" step="0.05" value="0"></label>`).join("");
    box.dataset.ready = "1";
  }
  function resetCustomForm() {
    $("#cu-name").value = "";
    $("#cu-kind").value = "compound";
    $("#cu-cls").value = "其他";
    ["cu-todor", "cu-ttaste", "cu-tmouth", "cu-max", "cu-dmin", "cu-dmax", "cu-note"].forEach(id => { const el = $("#" + id); if (el) el.value = ""; });
    ensureEffectGrid();
    $$("#cu-effects input").forEach(i => { i.value = 0; });
    updateCustomKind();
  }
  function fillCustomForm(e) {
    $("#cu-name").value = e.name || "";
    $("#cu-kind").value = e.kind || "compound";
    $("#cu-cls").value = e.cls || "其他";
    if (e.kind === "compound") {
      $("#cu-todor").value = e.t_odor || "";
      $("#cu-ttaste").value = e.t_taste || "";
      $("#cu-tmouth").value = e.t_mouth || "";
      $("#cu-max").value = e.max_add || "";
    } else {
      $("#cu-dmin").value = e.dose_min || "";
      $("#cu-dmax").value = e.dose_max || "";
    }
    $("#cu-note").value = e.note || "";
    ensureEffectGrid();
    $$("#cu-effects input").forEach(i => { i.value = (e.effects && e.effects[i.dataset.attr]) || 0; });
    updateCustomKind();
  }
  function renderCustomList() {
    const list = M.listCandidates().filter(c => c.user);
    $("#cu-list").innerHTML = list.length ? `<h3>已录入（${list.length}）</h3>` + list.map(c => `<div class="custom-item">
      <div><b>${esc(c.name)}</b> <span class="mini-pill">${c.kind === "extract" ? "提取物" : "单体"} · ${esc(c.cls)}</span></div>
      <div class="custom-ops"><button class="btn tiny ghost" data-edit="${esc(c.id)}">编辑</button><button class="btn tiny ghost" data-del="${esc(c.id)}">删除</button></div>
    </div>`).join("") : `<div class="recipe-empty">还没有用户录入成分。填好上方字段，保存后会出现在候选库（U 徽标）。</div>`;
    $$("#cu-list [data-edit]").forEach(b => b.addEventListener("click", () => openCustom(b.dataset.edit)));
    $$("#cu-list [data-del]").forEach(b => b.addEventListener("click", () => deleteCustom(b.dataset.del)));
  }
  function openCustom(id) {
    S.customEditing = id || null;
    const dl = $("#cu-class-list");
    if (dl && !dl.dataset.ready) {
      dl.innerHTML = classOptions().map(c => `<option value="${esc(c)}"></option>`).join("");
      dl.dataset.ready = "1";
    }
    ensureEffectGrid();
    $("#cu-title").textContent = id ? "编辑用户成分" : "录入自定义成分";
    $("#cu-save").textContent = id ? "保存修改" : "保存并加入候选库";
    resetCustomForm();
    if (id && entity(id)) fillCustomForm(entity(id));
    renderCustomList();
    openModal("#modal-custom");
  }
  function saveCustom() {
    const name = $("#cu-name").value.trim();
    if (!name) { toast("请填成分名称"); return; }
    const effects = {};
    $$("#cu-effects input").forEach(i => {
      const v = Number(i.value);
      if (isFinite(v) && v !== 0) effects[i.dataset.attr] = Math.max(-1, Math.min(1, v));
    });
    if (!Object.keys(effects).length) { toast("至少填一个影响属性（0–1）"); return; }
    const kind = $("#cu-kind").value;
    const raw = {
      name: name, kind: kind, cls: $("#cu-cls").value.trim() || "其他", effects: effects,
      note: $("#cu-note").value.trim() || undefined
    };
    if (S.customEditing) raw.id = S.customEditing;
    if (kind === "compound") {
      raw.t_odor = Number($("#cu-todor").value) || undefined;
      raw.t_taste = Number($("#cu-ttaste").value) || undefined;
      raw.t_mouth = Number($("#cu-tmouth").value) || undefined;
      raw.max_add = Number($("#cu-max").value) || undefined;
    } else {
      raw.dose_min = Number($("#cu-dmin").value) || undefined;
      raw.dose_max = Number($("#cu-dmax").value) || undefined;
    }
    const e = M.registerEntity(raw);
    saveCustomStore();
    renderLibrary();
    renderCustomList();
    if (!S.adds.some(a => a.id === e.id)) addCandidate(e.id);
    else recompute();
    toast(S.customEditing ? "已更新 " + e.name : "已加入 " + e.name + "（U 级）");
    S.customEditing = null;
    closeModal("#modal-custom");
  }
  function deleteCustom(id) {
    const e = entity(id);
    if (!e || !e.user) return;
    if (!confirm("删除用户成分「" + e.name + "」？")) return;
    M.removeEntity(id);
    S.adds = S.adds.filter(a => a.id !== id);
    saveCustomStore();
    renderLibrary();
    renderCustomList();
    recompute();
    toast("已删除 " + e.name);
  }
  function exportCustom() {
    const list = M.exportUserEntities();
    if (!list.length) { toast("还没有用户录入成分"); return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: VERSION, entities: list }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = "醇境_自定义成分.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast("已导出 " + list.length + " 个用户成分");
  }
  function importCustom(file) {
    if (!file) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const obj = JSON.parse(fr.result);
        const list = Array.isArray(obj) ? obj : (obj.entities || []);
        const n = M.importUserEntities(list);
        saveCustomStore();
        renderLibrary();
        renderCustomList();
        recompute();
        toast("已导入 " + n + " 个用户成分");
      } catch (e) { toast("JSON 解析失败，请检查文件"); }
    };
    fr.readAsText(file, "utf-8");
  }

  // ------------------------------------------------------------ base liquor manager
  const SKELETON = ["ethyl_hexanoate", "ethyl_acetate", "ethyl_lactate", "ethyl_butyrate"];
  function ensureBaseForm() {
    const sk = $("#bm-skeleton");
    if (sk && !sk.dataset.ready) {
      sk.innerHTML = SKELETON.map(id => `<label class="effect-item"><span>${esc(entity(id).name)}</span><input type="number" data-comp="${id}" min="0" step="any"></label>`).join("");
      sk.dataset.ready = "1";
    }
    const bl = $("#bm-baseline");
    if (bl && !bl.dataset.ready) {
      bl.innerHTML = M.ATTRS.map(a => `<label class="effect-item"><span>${esc(a.name)}</span><input type="number" data-attr="${a.id}" min="0" max="10" step="0.1"></label>`).join("");
      bl.dataset.ready = "1";
    }
    const sel = $("#bm-template");
    if (sel && !sel.dataset.ready) {
      sel.innerHTML = M.listScenarios().filter(s => !s.user).map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("") +
        `<option value="custom">自定义（全手填）</option>`;
      sel.dataset.ready = "1";
    }
  }
  function fillBaseFromTemplate(template) {
    ensureBaseForm();
    if (template === "custom") {
      $$("#bm-skeleton input").forEach(i => { i.value = ""; });
      $$("#bm-baseline input").forEach(i => { i.value = ""; });
      return;
    }
    $$("#bm-skeleton input").forEach(i => { i.value = num(M.scenarioBase(template, i.dataset.comp), 2); });
    $$("#bm-baseline input").forEach(i => { i.value = num(M.scenarioBaseline(template, i.dataset.attr), 2); });
  }
  function fillBaseForm(s) {
    ensureBaseForm();
    $("#bm-name").value = s.name || "";
    $("#bm-abv").value = s.abv || 45;
    $("#bm-ph").value = s.ph || 4.5;
    $("#bm-template").value = s.template || (s.user ? "W52" : s.id);
    $("#bm-desc").value = s.desc || "";
    $$("#bm-skeleton input").forEach(i => { i.value = num(M.scenarioBase(s.id, i.dataset.comp), 2); });
    $$("#bm-baseline input").forEach(i => { i.value = num(M.scenarioBaseline(s.id, i.dataset.attr), 2); });
  }
  function renderBaseList() {
    const list = M.listScenarios().filter(s => s.user && !s.batch);
    $("#bm-list").innerHTML = list.length ? `<h3>自定义基酒（${list.length}）</h3>` + list.map(s => `<div class="custom-item">
      <div><b>${esc(s.name)}</b> <span class="mini-pill">${s.abv}%vol · U</span></div>
      <div class="custom-ops"><button class="btn tiny ghost" data-edit-base="${esc(s.id)}">编辑</button><button class="btn tiny ghost" data-del-base="${esc(s.id)}">删除</button></div>
    </div>`).join("") : `<div class="recipe-empty">还没有自定义基酒。填好上方字段保存，会出现在顶部基酒切换里。</div>`;
    $$("#bm-list [data-edit-base]").forEach(b => b.addEventListener("click", () => openBase(b.dataset.editBase)));
    $$("#bm-list [data-del-base]").forEach(b => b.addEventListener("click", () => deleteBase(b.dataset.delBase)));
  }
  function openBase(id) {
    ensureBaseForm();
    S.baseEditing = id || null;
    $("#bm-title").textContent = id ? "编辑自定义基酒" : "自定义基酒";
    $("#bm-save").textContent = id ? "保存修改" : "保存并切换";
    renderBaseList();
    if (id) {
      fillBaseForm(M.scenarioInfo(id));
    } else {
      $("#bm-name").value = "";
      $("#bm-abv").value = "";
      $("#bm-ph").value = "4.5";
      $("#bm-template").value = "custom";
      $("#bm-desc").value = "";
      $$("#bm-skeleton input").forEach(i => { i.value = ""; });
      $$("#bm-baseline input").forEach(i => { i.value = ""; });
    }
    $("#modal-base").classList.add("page-mode");
    openModal("#modal-base");
  }
  function saveBase() {
    const name = $("#bm-name").value.trim();
    if (!name) { toast("请填基酒名称"); return; }
    const template = $("#bm-template").value;
    const isCustom = template === "custom";
    const fillTemplate = isCustom ? "W52" : template;
    const tInfo = M.scenarioInfo(fillTemplate);
    const baseline = {};
    $$("#bm-baseline input").forEach(i => {
      const raw = String(i.value).trim();
      if (raw === "") baseline[i.dataset.attr] = isCustom ? NaN : M.scenarioBaseline(fillTemplate, i.dataset.attr);
      else baseline[i.dataset.attr] = Number(raw);
    });
    for (const a of M.ATTR_IDS) {
      if (!isFinite(baseline[a]) || baseline[a] < 0 || baseline[a] > 10) {
        toast(isCustom ? "自定义模板需填满 12 属性基线（0–10）" : "12 属性基线要填 0–10，留空按模板补");
        return;
      }
    }
    const base = {};
    $$("#bm-skeleton input").forEach(i => { const v = Number(i.value); if (isFinite(v) && v > 0) base[i.dataset.comp] = v; });
    if (isCustom && SKELETON.some(k => !base[k])) { toast("自定义模板需填满 4 个骨架酯（mg/L）"); return; }
    const raw = {
      name: name,
      abv: Number($("#bm-abv").value) || (isCustom ? 45 : tInfo.abv),
      ph: Number($("#bm-ph").value) || 4.5,
      template: template,
      desc: $("#bm-desc").value.trim() || undefined,
      base: base,
      baseline: baseline
    };
    if (S.baseEditing) raw.id = S.baseEditing;
    let s;
    try { s = M.registerScenario(raw); } catch (e) { toast(e.message || "保存失败"); return; }
    saveBaseStore();
    S.baseEditing = null;
    S.scenario = s.id;
    S.paretoCache = null;
    syncScenario();
    renderBase();
    recompute();
    closeModal("#modal-base");
    toast("已新增基酒：" + s.name + "（U 级）");
  }
  function deleteBase(id) {
    const s = M.scenarioInfo(id);
    if (!s.user) return;
    const kids = M.listScenarios().filter(x => x.batch && x.batchOf === id);
    if (!confirm("删除自定义基酒「" + s.name + "」？" + (kids.length ? " 其下 " + kids.length + " 个批次也会删除。" : ""))) return;
    kids.forEach(k => M.removeScenario(k.id));
    M.removeScenario(id);
    if (S.scenario === id || kids.some(k => k.id === S.scenario)) S.scenario = "W52";
    S.batchFamily = null;
    saveBaseStore();
    syncScenario();
    recompute();
    renderBaseList();
    toast("已删除 " + s.name);
  }
  function exportBase() {
    const list = M.exportUserScenarios();
    if (!list.length) { toast("还没有自定义基酒"); return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: VERSION, scenarios: list }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = "醇境_自定义基酒.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast("已导出 " + list.length + " 个自定义基酒");
  }
  function importBase(file) {
    if (!file) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const obj = JSON.parse(fr.result);
        const list = Array.isArray(obj) ? obj : (obj.scenarios || []);
        const n = M.importUserScenarios(list);
        saveBaseStore();
        syncScenario();
        recompute();
        renderBaseList();
        toast("已导入 " + n + " 个自定义基酒");
      } catch (e) { toast("JSON 解析失败，请检查文件"); }
    };
    fr.readAsText(file, "utf-8");
  }

  // ------------------------------------------------------------ data intake / QC / imputation
  function normalizeHeader(s) {
    return String(s == null ? "" : s).trim().toLowerCase()
      .replace(/[\s_\-（）()［］\[\]：:]/g, "").replace(/[%％]/g, "");
  }
  function parseDelimitedText(text) {
    text = String(text || "").replace(/^\uFEFF/, "");
    const firstLine = text.split(/\r?\n/)[0] || "";
    const counts = { "\t": (firstLine.match(/\t/g) || []).length, ",": (firstLine.match(/,/g) || []).length, ";": (firstLine.match(/;/g) || []).length };
    const delim = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || ",";
    const rows = [];
    let row = [], cur = "", quote = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quote) {
        if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') quote = false;
        else cur += ch;
      } else if (ch === '"') quote = true;
      else if (ch === delim) { row.push(cur); cur = ""; }
      else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
      else if (ch === "\r") { /* skip */ }
      else cur += ch;
    }
    row.push(cur);
    rows.push(row);
    const clean = rows.map(r => r.map(c => String(c).trim())).filter(r => r.some(c => c !== ""));
    if (clean.length < 2) throw new Error("至少需要表头 + 1 行数据");
    return { headers: clean[0], rows: clean.slice(1) };
  }
  function parseDataText(text) {
    const s = String(text || "").trim();
    if (!s) throw new Error("请先粘贴 CSV/TSV 或 JSON");
    if (s[0] === "[" || s[0] === "{") {
      const obj = JSON.parse(s);
      const arr = Array.isArray(obj) ? obj : (obj.rows || []);
      if (!Array.isArray(arr) || !arr.length) throw new Error("JSON 需要是对象数组");
      const headers = [];
      arr.forEach(o => Object.keys(o).forEach(k => { if (headers.indexOf(k) < 0) headers.push(k); }));
      return { headers: headers, rows: arr.map(o => headers.map(h => o[h] == null ? "" : String(o[h]))) };
    }
    return parseDelimitedText(s);
  }
  function autoMapData(headers, mode) {
    const fields = DATA_SCHEMA[mode];
    return headers.map(h => {
      const n = normalizeHeader(h);
      const f = fields.find(x => x.aliases.some(a => normalizeHeader(a) === n)) ||
        fields.find(x => normalizeHeader(x.key) === n);
      return f ? f.key : "";
    });
  }
  function mappedDataRows() {
    return S.data.rows.map(r => {
      const o = {};
      S.data.headers.forEach((h, i) => { if (S.data.mapping[i]) o[S.data.mapping[i]] = r[i] == null ? "" : String(r[i]).trim(); });
      return o;
    });
  }
  function numericValue(v) {
    if (v == null || String(v).trim() === "") return null;
    const cleaned = String(v).replace(/[^\d.eE+\-]/g, "");
    if (!cleaned || cleaned === "-" || cleaned === "." || cleaned === "+") return null;
    const n = Number(cleaned);
    return isFinite(n) ? n : null;
  }
  function medianNums(a) {
    const x = a.filter(v => isFinite(v)).sort((p, q) => p - q);
    if (!x.length) return null;
    const n = x.length;
    return n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2;
  }
  function runDataImpute() {
    if (!S.data.parsed) return;
    const mode = S.data.mode;
    const fields = DATA_SCHEMA[mode];
    const mapped = mappedDataRows();
    const numericKeys = fields.filter(f => !f.categorical && ["name", "kind", "cls", "note", "batch"].indexOf(f.key) < 0 && S.data.mapping.indexOf(f.key) >= 0).map(f => f.key);
    const cells = [];
    let unfilled = 0;
    numericKeys.forEach(key => {
      const byCls = {}, all = [];
      mapped.forEach(r => {
        const v = numericValue(r[key]);
        if (v != null) {
          all.push(v);
          if (mode === "component") {
            const c = String(r.cls || "").trim() || "未分类";
            if (!byCls[c]) byCls[c] = [];
            byCls[c].push(v);
          }
        }
      });
      const globalMed = medianNums(all);
      mapped.forEach((r, i) => {
        if (numericValue(r[key]) != null) return;
        const c = String(r.cls || "").trim() || "未分类";
        const group = mode === "component" ? (byCls[c] || []) : [];
        const med = group.length ? medianNums(group) : globalMed;
        if (med == null) { unfilled++; return; }
        r[key] = med;
        cells.push({ row: i, field: key, value: med, method: group.length ? "同类中位数" : "全局中位数" });
      });
    });
    // 分类字段的最小默认值：不伪装成实测，仍记录为补齐。
    if (mode === "component") {
      mapped.forEach((r, i) => {
        if (!String(r.kind || "").trim()) { r.kind = "compound"; cells.push({ row: i, field: "kind", value: "compound", method: "默认单体" }); }
        if (!String(r.cls || "").trim()) { r.cls = "其他"; cells.push({ row: i, field: "cls", value: "其他", method: "默认其他" }); }
      });
    }
    S.data.filled = mapped;
    S.data.cells = cells;
    S.data.stats = {
      rows: mapped.length, fields: S.data.mapping.filter(Boolean).length,
      imputed: cells.length, unfilled: unfilled,
      missingBefore: cells.length + unfilled
    };
    renderDataMapping();
    renderDataPreview();
    renderDataReport();
    $("#data-import").disabled = !mapped.length;
    $("#data-export").disabled = !mapped.length;
  }
  function renderDataMapping() {
    const box = $("#data-mapping");
    if (!S.data.parsed || !S.data.headers.length) { box.innerHTML = ""; return; }
    const fields = DATA_SCHEMA[S.data.mode];
    box.innerHTML = `<div class="data-map-wrap"><table class="data-map-table"><thead><tr><th>源列</th><th>映射到</th></tr></thead><tbody>` +
      S.data.headers.map((h, i) => `<tr><td>${esc(h)}</td><td><select data-map-col="${i}"><option value="">忽略</option>` +
        fields.map(f => `<option value="${esc(f.key)}" ${S.data.mapping[i] === f.key ? "selected" : ""}>${esc(f.label)}</option>`).join("") +
        `</select></td></tr>`).join("") + `</tbody></table></div>`;
    $$("#data-mapping [data-map-col]").forEach(sel => {
      sel.addEventListener("change", () => {
        S.data.mapping[+sel.dataset.mapCol] = sel.value;
        runDataImpute();
      });
    });
  }
  function renderDataPreview() {
    const box = $("#data-preview");
    if (!S.data.filled.length) { box.innerHTML = ""; return; }
    const keys = S.data.mapping.filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
    const cellSet = {};
    S.data.cells.forEach(c => { cellSet[c.row + "|" + c.field] = c; });
    const rows = S.data.filled.slice(0, 8);
    box.innerHTML = `<div class="data-preview-wrap"><table class="data-preview-table"><thead><tr><th>#</th>` +
      keys.map(k => `<th>${esc(dataFieldLabel(S.data.mode, k))}</th>`).join("") + `</tr></thead><tbody>` +
      rows.map((r, i) => `<tr><td>${i + 1}</td>` + keys.map(k => {
        const imp = cellSet[i + "|" + k];
        const v = r[k] == null ? "" : r[k];
        const cls = imp ? "imputed" : (String(v).trim() === "" ? "missing" : "");
        return `<td class="${cls}" title="${imp ? esc(imp.method) : ""}">${esc(v)}${imp ? " I" : ""}</td>`;
      }).join("") + `</tr>`).join("") + `</tbody></table></div>`;
  }
  function renderDataReport() {
    const st = S.data.stats;
    if (!st) { $("#data-report").innerHTML = ""; return; }
    const cells = S.data.cells;
    const byMethod = {};
    cells.forEach(c => { byMethod[c.method] = (byMethod[c.method] || 0) + 1; });
    $("#data-report").innerHTML = `<div class="data-summary">
      <span class="mini-pill">${st.rows} 行</span>
      <span class="mini-pill">${st.fields} 个映射字段</span>
      <span class="mini-pill">补齐 ${st.imputed} 格</span>
      <span class="mini-pill">无法补齐 ${st.unfilled} 格</span>
      <span class="mini-pill">I 级，不是实测</span>
    </div>
    <div class="data-legend">补齐方法：${esc(Object.keys(byMethod).map(k => k + " " + byMethod[k]).join("；") || "无")}。蓝色格为 I 补齐值；红色为空值。导出/导入都会保留方法标记。</div>`;
  }
  function dataParse() {
    const text = $("#data-text").value;
    try {
      const parsed = parseDataText(text);
      S.data.mode = $("#data-mode").value;
      S.data.headers = parsed.headers;
      S.data.rows = parsed.rows.slice(0, 500);
      S.data.mapping = autoMapData(parsed.headers, S.data.mode);
      S.data.parsed = true;
      S.data.filled = [];
      S.data.cells = [];
      S.data.stats = null;
      $("#data-status").textContent = "解析成功：" + S.data.rows.length + " 行 × " + S.data.headers.length + " 列" + (parsed.rows.length > 500 ? "（只取前 500 行）" : "");
      runDataImpute();
    } catch (e) {
      S.data.parsed = false;
      $("#data-status").textContent = "解析失败：" + (e.message || e);
      $("#data-mapping").innerHTML = "";
      $("#data-preview").innerHTML = "";
      $("#data-report").innerHTML = "";
      $("#data-import").disabled = true;
      $("#data-export").disabled = true;
    }
  }
  function importData() {
    if (!S.data.filled.length) return;
    if (S.data.mode === "process") {
      safeSet(LS_PROCESS, {
        saved: new Date().toISOString(), mode: "process",
        headers: S.data.headers, mapping: S.data.mapping,
        rows: S.data.filled, cells: S.data.cells, stats: S.data.stats
      });
      toast("工艺观察集已保存：" + S.data.filled.length + " 行（不进入 12 属性公式）");
      return;
    }
    let n = 0, skipped = 0;
    S.data.filled.forEach((row, ri) => {
      const name = String(row.name || "").trim();
      if (!name) { skipped++; return; }
      const effects = {};
      ATTR_IDS.forEach(a => {
        const v = numericValue(row["effect_" + a]);
        if (v != null && v !== 0) effects[a] = Math.max(-1, Math.min(1, v));
      });
      if (!Object.keys(effects).length) { skipped++; return; }
      const kind = /提取|extract/i.test(String(row.kind || "")) ? "extract" : "compound";
      const raw = {
        name: name, kind: kind, cls: row.cls || "其他", effects: effects,
        t_odor: numericValue(row.t_odor) || undefined,
        t_taste: numericValue(row.t_taste) || undefined,
        t_mouth: numericValue(row.t_mouth) || undefined,
        max_add: numericValue(row.max_add) || undefined,
        dose_min: numericValue(row.dose_min) || undefined,
        dose_max: numericValue(row.dose_max) || undefined,
        note: row.note || "数据入口导入；缺失值用同类/全局中位数补齐，标 I",
        evidence: S.data.cells.some(c => c.row === ri && c.field !== "kind" && c.field !== "cls") ? "I" : "U",
        imputed: S.data.cells.some(c => c.row === ri && c.field !== "kind" && c.field !== "cls")
      };
      M.registerEntity(raw);
      n++;
    });
    saveCustomStore();
    renderLibrary();
    renderCustomList();
    recompute();
    toast("已导入 " + n + " 个成分" + (skipped ? "，跳过 " + skipped + " 行（缺名称/影响属性）" : ""));
  }
  function exportData() {
    if (!S.data.filled.length) return;
    const payload = {
      version: VERSION, mode: S.data.mode, headers: S.data.headers,
      mapping: S.data.mapping, rows: S.data.filled, cells: S.data.cells, stats: S.data.stats
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = "醇境_数据入口_" + S.data.mode + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast("已导出补齐结果（含 I 标记）");
  }
  function loadDataSample() {
    const mode = $("#data-mode").value;
    S.data.mode = mode;
    $("#data-mode").value = mode;
    if (mode === "component") {
      $("#data-text").value = "名称,类型,类别,香气阈值,味觉阈值,口感阈值,最大剂量,果香,花香,窖香,甜,酸,苦,醇厚,备注\n新酯A,单体,酯类,1.2,50,200,20,0.45,0.1,0.05,,,,,文献待补\n新提取物B,提取物,提取物,,, ,3.0,,0.2,,0.1,,,0.2,样例";
    } else {
      $("#data-text").value = "批次,入窖酸度,入窖淀粉,入窖水分,制曲温度,窖池年龄,发酵周期,蒸馏,储存,己酸乙酯,乙酸乙酯,乳酸乙酯,丁酸乙酯\nB1,正常,正常,正常,中温,老窖,正常,分层,中,2100,700,600,160\nB2,偏高,,正常,中温,老窖,长,分层,,2200,,580,\nB3,正常,偏高,偏低,高温,中龄,短,混蒸,短,1900,620,,140";
    }
    dataParse();
  }
  function openData() {
    $("#data-mode").value = S.data.mode;
    openModal("#modal-data");
  }

  // ------------------------------------------------------------ batch management
  function ensureBatchForm() {
    const sk = $("#bt-skeleton");
    if (sk && !sk.dataset.ready) {
      sk.innerHTML = SKELETON.map(id => `<label class="effect-item"><span>${esc(entity(id).name)}</span><input type="number" data-comp="${id}" min="0" step="any"></label>`).join("");
      sk.dataset.ready = "1";
    }
    const bl = $("#bt-baseline");
    if (bl && !bl.dataset.ready) {
      bl.innerHTML = M.ATTRS.map(a => `<label class="effect-item"><span>${esc(a.name)}</span><input type="number" data-attr="${a.id}" min="0" max="10" step="0.1"></label>`).join("");
      bl.dataset.ready = "1";
    }
  }
  function fillBatchFormFrom(s) {
    ensureBatchForm();
    $("#bt-name").value = s && s.batch ? String(s.name || "").replace(/^.*?批次\s*/, "") : "";
    $("#bt-date").value = (s && s.batchDate) || new Date().toISOString().slice(0, 10);
    $("#bt-abv").value = s ? s.abv : 52;
    $("#bt-ph").value = s ? (s.ph || 4.5) : 4.5;
    $("#bt-note").value = (s && s.batchNote) || "";
    SKELETON.forEach(k => {
      const inp = $(`#bt-skeleton [data-comp="${k}"]`);
      if (inp) inp.value = num(M.scenarioBase(s ? s.id : S.scenario, k), 2);
    });
    M.ATTR_IDS.forEach(a => {
      const inp = $(`#bt-baseline [data-attr="${a}"]`);
      if (inp) inp.value = num(M.scenarioBaseline(s ? s.id : S.scenario, a), 2);
    });
  }
  function renderBatchList() {
    const fam = M.scenarioInfo(S.batchFamily || batchFamilyOf(S.scenario).id);
    const batches = familyBatches(fam.id);
    $("#batch-summary").textContent = `当前族：${fam.name} · ${batches.length} 个批次`;
    const rows = [{ id: fam.id, name: fam.name, abv: fam.abv, batch: false, batchDate: "" }].concat(batches);
    $("#batch-list").innerHTML = rows.map(s => `<div class="batch-item ${s.id === S.scenario ? "current" : ""}">
      <div class="batch-main"><b>${s.batch ? esc(s.name) : "基准 · " + esc(s.name)}</b>
        <span>${s.batch ? (s.batchDate || "未标日期") + " · " : ""}${num(s.abv, 0)}%vol · 己酸乙酯 ${num(M.scenarioBase(s.id, "ethyl_hexanoate"), 0)} mg/L</span></div>
      <div class="batch-ops">
        <button class="btn tiny ghost" data-batch-switch="${esc(s.id)}">切换</button>
        ${s.batch ? `<button class="btn tiny ghost" data-batch-edit="${esc(s.id)}">编辑</button><button class="btn tiny ghost" data-batch-del="${esc(s.id)}">删除</button>` : ""}
      </div>
    </div>`).join("");
    $$("#batch-list [data-batch-switch]").forEach(b => b.addEventListener("click", () => switchBatch(b.dataset.batchSwitch)));
    $$("#batch-list [data-batch-edit]").forEach(b => b.addEventListener("click", () => showBatchForm(b.dataset.batchEdit)));
    $$("#batch-list [data-batch-del]").forEach(b => b.addEventListener("click", () => deleteBatch(b.dataset.batchDel)));
  }
  function openBatchManager() {
    S.batchFamily = batchFamilyOf(S.scenario).id;
    $("#batch-form-wrap").hidden = true;
    renderBatchList();
    openModal("#modal-batch");
  }
  function showBatchForm(id) {
    ensureBatchForm();
    S.batchEditing = id || null;
    const s = id ? M.scenarioInfo(id) : M.scenarioInfo(S.batchFamily || batchFamilyOf(S.scenario).id);
    $("#bt-title").textContent = id ? "编辑批次" : "新增批次";
    fillBatchFormFrom(s);
    if (!id) {
      $("#bt-name").value = "";
      $("#bt-abv").value = s.abv;
    }
    $("#batch-form-wrap").hidden = false;
  }
  function switchBatch(id) {
    S.scenario = id;
    S.paretoCache = null;
    syncScenario();
    recompute();
    renderBatchList();
    toast("已切换到 " + M.scenarioInfo(id).name);
  }
  function saveBatch() {
    const fam = M.scenarioInfo(S.batchFamily || batchFamilyOf(S.scenario).id);
    const code = $("#bt-name").value.trim();
    if (!code) { toast("请填批次编号/名称"); return; }
    const baseline = {};
    $$("#bt-baseline input").forEach(i => { baseline[i.dataset.attr] = Number(i.value); });
    for (const a of M.ATTR_IDS) {
      if (!isFinite(baseline[a]) || baseline[a] < 0 || baseline[a] > 10) { toast("12 属性基线要填 0–10"); return; }
    }
    const base = {};
    $$("#bt-skeleton input").forEach(i => { const v = Number(i.value); if (isFinite(v) && v > 0) base[i.dataset.comp] = v; });
    if (SKELETON.some(k => !base[k])) { toast("4 个骨架酯都要填"); return; }
    const raw = {
      name: shortScenarioName(fam) + " · 批次 " + code,
      abv: Number($("#bt-abv").value) || fam.abv,
      ph: Number($("#bt-ph").value) || 4.5,
      template: fam.id,
      base: base, baseline: baseline,
      batch: true, batchOf: fam.id,
      batchDate: $("#bt-date").value,
      batchNote: $("#bt-note").value.trim(),
      desc: "批次情景（U）：" + shortScenarioName(fam) + " / " + code + " / " + ($("#bt-date").value || "未标日期") + "；骨架酯与 12 属性基线为批次实测或录入，未做 panel 校准。"
    };
    if (S.batchEditing) raw.id = S.batchEditing;
    let s;
    try { s = M.registerScenario(raw); } catch (e) { toast(e.message || "保存失败"); return; }
    saveBaseStore();
    S.scenario = s.id;
    S.paretoCache = null;
    S.batchEditing = null;
    syncScenario();
    recompute();
    renderBatchList();
    $("#batch-form-wrap").hidden = true;
    toast("已保存批次：" + s.name);
  }
  function deleteBatch(id) {
    const s = M.scenarioInfo(id);
    if (!s.batch) return;
    if (!confirm("删除批次「" + s.name + "」？")) return;
    const fam = s.batchOf;
    M.removeScenario(id);
    if (S.scenario === id) S.scenario = fam;
    saveBaseStore();
    syncScenario();
    recompute();
    renderBatchList();
    toast("已删除批次");
  }

  // ------------------------------------------------------------ data assets / backup / share
  function simpleHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }
  function signedPayload(obj) {
    const p = Object.assign({}, obj);
    delete p.checksum;
    p.checksum = simpleHash(JSON.stringify(p));
    return p;
  }
  function downloadJson(obj, name) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function assetState() {
    return {
      scenario: S.scenario, adds: S.adds, tab: S.tab,
      doseAttr: S.doseAttr, doseComp: S.doseComp, uncAttr: S.uncAttr, mechAttr: S.mechAttr,
      targets: S.targets, process: S.process, processDeltas: S.processDeltas
    };
  }
  function storageInfo() {
    const custom = M.exportUserEntities();
    const allScenarios = M.exportUserScenarios();
    const bases = allScenarios.filter(s => !s.batch);
    const batches = allScenarios.filter(s => s.batch);
    const proc = safeGet(LS_PROCESS, null);
    let bytes = 0;
    try {
      [LS_STATE, LS_CUSTOM, LS_BASES, LS_PROCESS].forEach(k => {
        const v = localStorage.getItem(k);
        if (v) bytes += new Blob([v]).size;
      });
    } catch (e) {}
    return {
      bytes: bytes, custom: custom.length, bases: bases.length, batches: batches.length,
      processRows: proc && Array.isArray(proc.rows) ? proc.rows.length : 0,
      rd: !!safeGet(LS_RD, null),
      lastBackup: safeGet("cjjz_last_backup_v1", null)
    };
  }
  function renderAssetProcess() {
    const box = $("#asset-process");
    if (!box) return;
    const d = safeGet(LS_PROCESS, null);
    if (!d || !Array.isArray(d.rows) || !d.rows.length) {
      box.innerHTML = `<span class="hint">还没有工艺观察集。到“＋数据”选“工艺数据”导入后会出现在这里。</span>`;
      return;
    }
    const keys = (d.headers || []).slice(0, 8);
    box.innerHTML = `<div class="hint">${d.rows.length} 行 · ${keys.length} 列 · 保存于 ${esc(d.saved || "")}</div>
      <div style="overflow:auto"><table class="asset-process-table"><thead><tr>${keys.map(k => `<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>` +
      d.rows.slice(0, 5).map(r => `<tr>${keys.map(k => `<td>${esc(r[k] == null ? "" : r[k])}</td>`).join("")}</tr>`).join("") +
      `</tbody></table></div>`;
  }
  function renderAssets() {
    const info = storageInfo();
    const kb = (info.bytes / 1024).toFixed(1);
    const last = info.lastBackup ? new Date(info.lastBackup).toLocaleString("zh-CN", { hour12: false }) : "尚未备份";
    $("#asset-stats").innerHTML = `<div class="asset-card"><b>${kb} KB</b><span>本机已用（约）</span></div>
      <div class="asset-card"><b>${info.custom}</b><span>自定义成分</span></div>
      <div class="asset-card"><b>${info.bases} / ${info.batches}</b><span>自定义基酒 / 批次</span></div>
      <div class="asset-card"><b>${info.processRows} / ${info.rd ? 1 : 0}</b><span>工艺观察行 / 研发项目</span></div>
      <div class="asset-card" style="grid-column:1/-1"><b style="font-size:12px">${esc(last)}</b><span>最近全量备份</span></div>`;
    $("#asset-pending").hidden = true;
    $("#asset-pending").innerHTML = "";
    $("#asset-process-export").disabled = !info.processRows;
    $("#asset-share").disabled = !(info.custom || info.bases || info.batches || info.processRows);
    renderAssetProcess();
  }
  function fullBackup() {
    const payload = signedPayload({
      kind: "cjjz-full", format: 1, version: VERSION,
      created: new Date().toISOString(),
      state: assetState(),
      entities: M.exportUserEntities(),
      scenarios: M.exportUserScenarios(),
      processData: safeGet(LS_PROCESS, null),
      rd: safeGet(LS_RD, null)
    });
    safeSet("cjjz_last_backup_v1", payload.created);
    downloadJson(payload, "醇境_全量备份_" + payload.created.slice(0, 10) + ".json");
    renderAssets();
    toast("已导出全量备份");
  }
  function buildShare() {
    const wantE = $("#share-entities").checked;
    const wantB = $("#share-bases").checked;
    const wantBatch = $("#share-batches").checked;
    const wantP = $("#share-process").checked;
    const wantRd = $("#share-rd").checked;
    const all = M.exportUserScenarios();
    const picked = [];
    const ids = {};
    if (wantB) all.filter(s => !s.batch).forEach(s => { picked.push(s); ids[s.id] = true; });
    if (wantBatch) all.filter(s => s.batch).forEach(s => {
      picked.push(s);
      if (s.batchOf && !ids[s.batchOf]) {
        const parent = all.find(x => x.id === s.batchOf);
        if (parent) { picked.push(parent); ids[parent.id] = true; }
      }
    });
    const seen = {};
    const scenarios = picked.filter(s => { if (seen[s.id]) return false; seen[s.id] = true; return true; });
    const payload = signedPayload({
      kind: "cjjz-share", format: 1, version: VERSION,
      created: new Date().toISOString(),
      entities: wantE ? M.exportUserEntities() : [],
      scenarios: scenarios,
      processData: wantP ? safeGet(LS_PROCESS, null) : null,
      rd: wantRd ? safeGet(LS_RD, null) : null
    });
    downloadJson(payload, "醇境_分享包_" + payload.created.slice(0, 10) + ".json");
    toast("已导出分享包");
  }
  function validateAssetPayload(p) {
    if (!p || (p.kind !== "cjjz-full" && p.kind !== "cjjz-share")) throw new Error("不是醇境备份/分享包");
    if (p.checksum) {
      const copy = Object.assign({}, p); delete copy.checksum;
      if (simpleHash(JSON.stringify(copy)) !== p.checksum) throw new Error("校验失败：文件可能被修改");
    }
    return p;
  }
  function summarizePayload(p) {
    const e = Array.isArray(p.entities) ? p.entities.length : 0;
    const s = Array.isArray(p.scenarios) ? p.scenarios.length : 0;
    const b = Array.isArray(p.scenarios) ? p.scenarios.filter(x => x.batch).length : 0;
    const pr = p.processData && Array.isArray(p.processData.rows) ? p.processData.rows.length : 0;
    const rd = p.rd && p.rd.candidate ? 1 : 0;
    return `<b>${p.kind === "cjjz-full" ? "全量备份" : "分享包"}</b> · v${esc(p.version || "?")} · ${esc(p.created || "")}<br>
      成分 ${e} 个 · 基酒 ${s - b} 个 · 批次 ${b} 个 · 工艺观察 ${pr} 行 · 研发项目 ${rd} 个<br>
      <span style="color:#7E877C">导入会按下方“冲突策略”处理；全量备份会覆盖本机数据。</span>
      <div style="margin-top:6px"><button class="btn tiny primary" id="asset-apply">应用</button> <button class="btn tiny ghost" id="asset-cancel">取消</button></div>`;
  }
  function handleAssetFile(file) {
    if (!file) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const p = validateAssetPayload(JSON.parse(fr.result));
        S.assetsPending = p;
        const box = $("#asset-pending");
        box.hidden = false;
        box.innerHTML = summarizePayload(p);
        $("#asset-apply").addEventListener("click", applyPending);
        $("#asset-cancel").addEventListener("click", () => { S.assetsPending = null; box.hidden = true; box.innerHTML = ""; });
        toast("已读取：" + (p.kind === "cjjz-full" ? "全量备份" : "分享包"));
      } catch (e) {
        toast("导入失败：" + (e.message || e));
      }
    };
    fr.readAsText(file, "utf-8");
  }
  function mergeEntities(list, policy) {
    const existing = M.exportUserEntities();
    const ids = new Set(existing.map(e => e.id));
    let added = 0, skipped = 0, renamed = 0;
    (list || []).forEach(raw => {
      if (!raw || !raw.name) return;
      if (ids.has(raw.id)) {
        if (policy === "skip") { skipped++; return; }
        if (policy === "rename") {
          const cp = Object.assign({}, raw, { id: undefined, name: raw.name + "（导入）" });
          M.registerEntity(cp); renamed++; added++; return;
        }
      }
      M.registerEntity(raw); added++;
    });
    return { added: added, skipped: skipped, renamed: renamed };
  }
  function mergeScenarios(list, policy) {
    const existing = M.listScenarios().filter(s => s.user);
    const ids = new Set(existing.map(s => s.id));
    const idMap = {};
    const arr = (list || []).slice().sort((a, b) => (a.batch ? 1 : 0) - (b.batch ? 1 : 0));
    let added = 0, skipped = 0, renamed = 0;
    arr.forEach(raw => {
      if (!raw || !raw.name) return;
      const parent = raw.batchOf && idMap[raw.batchOf] ? idMap[raw.batchOf] : raw.batchOf;
      if (ids.has(raw.id)) {
        if (policy === "skip") { idMap[raw.id] = raw.id; skipped++; return; }
        if (policy === "rename") {
          const cp = Object.assign({}, raw, { id: undefined, name: raw.name + "（导入）", batchOf: parent });
          const s = M.registerScenario(cp);
          idMap[raw.id] = s.id; renamed++; added++; return;
        }
      }
      const cp = Object.assign({}, raw, { batchOf: parent });
      const s = M.registerScenario(cp);
      idMap[raw.id] = s.id; added++;
    });
    return { added: added, skipped: skipped, renamed: renamed };
  }
  function applyPending() {
    const p = S.assetsPending;
    if (!p) return;
    if (p.kind === "cjjz-full") {
      if (!confirm("全量恢复会覆盖当前浏览器里的配方、自定义成分、基酒/批次和工艺观察集，继续？")) return;
      safeSet(LS_CUSTOM, p.entities || []);
      safeSet(LS_BASES, p.scenarios || []);
      safeSet(LS_PROCESS, p.processData || null);
      safeSet(LS_RD, p.rd || null);
      safeSet(LS_STATE, p.state || {});
      toast("已恢复，正在刷新…");
      setTimeout(() => location.reload(), 500);
      return;
    }
    const policy = $("#asset-policy").value;
    const er = mergeEntities(p.entities, policy);
    const sr = mergeScenarios(p.scenarios, policy);
    if (p.processData && p.processData.rows) {
      const cur = safeGet(LS_PROCESS, null);
      if (!cur || policy !== "skip") safeSet(LS_PROCESS, p.processData);
    }
    if (p.rd) {
      const cur = safeGet(LS_RD, null);
      if (!cur || policy !== "skip") { safeSet(LS_RD, p.rd); loadRd(); }
    }
    saveCustomStore();
    saveBaseStore();
    syncScenario();
    recompute();
    renderAssets();
    S.assetsPending = null;
    $("#asset-pending").hidden = true;
    $("#asset-pending").innerHTML = "";
    toast(`导入完成：成分 +${er.added}（跳过 ${er.skipped}，重命名 ${er.renamed}）；基酒/批次 +${sr.added}`);
  }
  function clearAssets() {
    if (!confirm("确定清空当前浏览器里的配方、自定义成分、基酒/批次和工艺观察集？此操作不可撤销。")) return;
    [LS_STATE, LS_CUSTOM, LS_BASES, LS_PROCESS, LS_RD, "cjjz_last_backup_v1"].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    toast("已清空，正在刷新…");
    setTimeout(() => location.reload(), 400);
  }
  function openAssets() {
    renderAssets();
    openModal("#modal-assets");
  }

  // ------------------------------------------------------------ init
  function init() {
    loadCustomStore();
    loadBaseStore();
    loadState();
    loadRd();
    $$("#tabs button").forEach(x => x.classList.toggle("active", x.dataset.tab === S.tab));
    $$(".tab-panel").forEach(p => p.classList.toggle("active", p.id === "tab-" + S.tab));
    renderBase();
    renderLibrary();
    syncScenario();

    // scenario（动态基酒列表，事件委托）
    $("#scenario-switch").addEventListener("click", e => {
      const add = e.target.closest("[data-action='new-base']");
      if (add) { openBase(null); return; }
      const b = e.target.closest("[data-scenario]");
      if (!b) return;
      S.scenario = b.dataset.scenario;
      S.paretoCache = null;
      syncScenario();
      recompute();
      toast("已切换到 " + M.scenarioInfo(S.scenario).name);
    });

    // library
    $("#lib-search").addEventListener("input", e => { S.search = e.target.value; renderLibrary(); });
    $$("#lib-seg button").forEach(b => b.addEventListener("click", () => {
      S.filter = b.dataset.filter;
      $$("#lib-seg button").forEach(x => x.classList.toggle("active", x === b));
      renderLibrary();
    }));
    $("#lib-list").addEventListener("click", e => {
      const item = e.target.closest("[data-add]");
      if (item) addCandidate(item.dataset.add);
    });

    // clear
    $("#btn-clear").addEventListener("click", () => {
      if (!S.adds.length) return;
      S.adds = [];
      S.paretoCache = null;
      renderLibrary();
      recompute();
      toast("已清空配方");
    });

    // presets / method / report / custom data
    $("#btn-presets").addEventListener("click", openPresets);
    $("#btn-method").addEventListener("click", openMethod);
    $("#btn-report").addEventListener("click", openReport);
    $("#btn-custom").addEventListener("click", () => openCustom(null));
    $("#btn-base").addEventListener("click", () => openBase(null));
    $("#btn-batch").addEventListener("click", openBatchManager);
    $("#batch-new").addEventListener("click", () => showBatchForm(null));
    $("#bt-save").addEventListener("click", saveBatch);
    $("#bt-cancel").addEventListener("click", () => { $("#batch-form-wrap").hidden = true; });
    $("#bt-fill").addEventListener("click", () => {
      const fam = M.scenarioInfo(S.batchFamily || batchFamilyOf(S.scenario).id);
      fillBatchFormFrom(fam);
      $("#bt-abv").value = fam.abv;
    });
    $("#btn-data").addEventListener("click", openData);
    $("#btn-assets").addEventListener("click", openAssets);
    $("#asset-backup").addEventListener("click", fullBackup);
    $("#asset-share").addEventListener("click", buildShare);
    $("#asset-import-file").addEventListener("change", e => { handleAssetFile(e.target.files[0]); e.target.value = ""; });
    $("#asset-clear").addEventListener("click", clearAssets);
    $("#asset-process-export").addEventListener("click", () => {
      const d = safeGet(LS_PROCESS, null);
      if (!d) { toast("没有工艺观察集"); return; }
      downloadJson(d, "醇境_工艺观察集.json");
      toast("已导出工艺观察集");
    });
    $("#data-parse").addEventListener("click", dataParse);
    $("#data-sample").addEventListener("click", loadDataSample);
    $("#data-import").addEventListener("click", importData);
    $("#data-export").addEventListener("click", exportData);
    $("#data-mode").addEventListener("change", e => {
      S.data.mode = e.target.value;
      if ($("#data-text").value.trim()) dataParse();
    });
    $("#data-file").addEventListener("change", e => {
      const f = e.target.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => { $("#data-text").value = String(fr.result || ""); dataParse(); };
      fr.readAsText(f, "utf-8");
      e.target.value = "";
    });
    $("#data-clear").addEventListener("click", () => {
      $("#data-text").value = "";
      S.data = { mode: $("#data-mode").value, headers: [], rows: [], mapping: [], filled: [], cells: [], stats: null, parsed: false };
      $("#data-mapping").innerHTML = "";
      $("#data-preview").innerHTML = "";
      $("#data-report").innerHTML = "";
      $("#data-status").textContent = "先粘贴表格或载入示例。";
      $("#data-import").disabled = true;
      $("#data-export").disabled = true;
    });
    $("#cu-save").addEventListener("click", saveCustom);
    $("#cu-cancel").addEventListener("click", () => closeModal("#modal-custom"));
    $("#cu-export").addEventListener("click", exportCustom);
    $("#cu-import").addEventListener("change", e => { importCustom(e.target.files[0]); e.target.value = ""; });
    $("#cu-kind").addEventListener("change", updateCustomKind);
    $("#bm-save").addEventListener("click", saveBase);
    $("#bm-fill").addEventListener("click", () => {
      const t = $("#bm-template").value;
      fillBaseFromTemplate(t);
      $("#bm-abv").value = t === "custom" ? "" : M.scenarioInfo(t).abv;
    });
    $("#bm-back").addEventListener("click", () => closeModal("#modal-base"));
    $("#bm-cancel").addEventListener("click", () => closeModal("#modal-base"));
    $("#bm-export").addEventListener("click", exportBase);
    $("#bm-import").addEventListener("change", e => { importBase(e.target.files[0]); e.target.value = ""; });
    $("#bm-template").addEventListener("change", e => {
      const t = e.target.value;
      fillBaseFromTemplate(t);
      $("#bm-abv").value = t === "custom" ? "" : M.scenarioInfo(t).abv;
    });
    $("#process-to-base").addEventListener("click", createBaseFromProcess);
    $("#rd-parse").addEventListener("click", rdParseFeedback);
    $("#rd-scan").addEventListener("click", rdScan);
    $("#rd-goto-process").addEventListener("click", () => activateTab("process"));
    $("#rd-export").addEventListener("click", rdExport);
    $("#rd-save").addEventListener("click", () => { saveRd(); toast("研发项目已保存到本机"); });
    $("#rd-feedback").addEventListener("input", e => { S.rd.feedback = e.target.value; saveRd(); });
    $("#rd-process-note").addEventListener("input", e => { S.rd.processNote = e.target.value; saveRd(); });

    // modal close
    $$("[data-close]").forEach(el => el.addEventListener("click", () => {
      const m = el.closest(".modal");
      if (m) closeModal("#" + m.id);
    }));
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") $$(".modal.open").forEach(m => closeModal("#" + m.id));
    });

    // tabs
    $$("#tabs button").forEach(b => b.addEventListener("click", () => activateTab(b.dataset.tab)));

    // first render
    recompute();

    // deep link ?preset=tmp_ea&tab=mechanism&scenario=W39
    try {
      const params = new URLSearchParams(location.search);
      const pid = params.get("preset");
      const sc = params.get("scenario");
      if (sc && M.listScenarios().some(x => x.id === sc)) S.scenario = sc;
      if (pid) {
        const p = D.presets.find(x => x.id === pid);
        if (p) {
          S.scenario = p.scenario;
          S.adds = p.adds.map(x => ({ id: x.id, dose: x.dose }));
        }
      }
      const dp = params.get("dose");
      if (dp && dp.indexOf(":") > 0) {
        const parts = dp.split(":");
        if (entity(parts[0]) && isFinite(Number(parts[1]))) {
          S.adds = [{ id: parts[0], dose: Number(parts[1]) }];
        }
      }
      const dc = params.get("dosecomp");
      if (dc && entity(dc)) { S.doseComp = dc; S.tab = "dose"; }
      if (params.get("modal") === "method") {
        setTimeout(() => openMethod(), 300);
      }
      if (params.get("modal") === "custom") {
        setTimeout(() => openCustom(null), 300);
      }
      if (params.get("modal") === "base") {
        setTimeout(() => openBase(null), 300);
      }
      if (params.get("modal") === "batch") {
        setTimeout(() => openBatchManager(), 300);
      }
      if (params.get("modal") === "data") {
        setTimeout(() => openData(), 300);
      }
      if (params.get("modal") === "assets") {
        setTimeout(() => openAssets(), 300);
      }
      syncScenario();
      renderLibrary();
      recompute();
      if (dc) activateTab("dose");
      const tab = params.get("tab");
      if (tab && ["dose", "interaction", "uncertainty", "mechanism", "process", "rd", "pareto"].indexOf(tab) >= 0) {
        activateTab(tab);
      }
      if (params.get("report") === "1") {
        openReportWindow();
      }
    } catch (e) {}

    window.addEventListener("resize", () => {
      Object.values(S.charts).forEach(c => { try { c.resize(); } catch (e) {} });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
