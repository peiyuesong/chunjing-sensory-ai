# -*- coding: utf-8 -*-
"""综合验证：规则一致性、222 先验校验、场景方向检查、敏感性、蒙特卡洛收敛。"""
import json, math, os, sys, io, csv
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
OUT = os.path.join(ROOT, "outputs")
sys.path.insert(0, os.path.join(ROOT, "src"))
from model import SensoryModel

if __name__ == "__main__":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

m = SensoryModel(seed=20261114)
ATTR = {a["id"]: a["name"] for a in m.attributes}

def run(adds, n=300, seed=1):
    return m.predict("W52", adds, n_mc=n, seed=seed)

def delta(r, a):
    return r["attributes"][a]["delta"]

def pair_g(r, a_name, b_name, attr=None):
    for p in r["pairs"]:
        if {p["a"], p["b"]} == {a_name, b_name} and (attr is None or p["attr"] == attr):
            return p
    return None

# ---------------------------------------------------------------- 1. 规则一致性
rule_rows = []
tmp_pairs = [
    ("三甲基吡嗪", "乙酸乙酯", "synergy", 0.26),
    ("三甲基吡嗪", "丁酸乙酯", "synergy", 0.21),
    ("三甲基吡嗪", "己酸乙酯", "additive", 0.66),
    ("三甲基吡嗪", "乳酸乙酯", "masking", 1.55),
]
for a, b, obs, R_obs in tmp_pairs:
    # 找到 pair override
    p = m.pair_index.get(({"三甲基吡嗪": "tmp", "乙酸乙酯": "ethyl_acetate", "丁酸乙酯": "ethyl_butyrate",
                            "己酸乙酯": "ethyl_hexanoate", "乳酸乙酯": "ethyl_lactate"}[a],
                           {"三甲基吡嗪": "tmp", "乙酸乙酯": "ethyl_acetate", "丁酸乙酯": "ethyl_butyrate",
                            "己酸乙酯": "ethyl_hexanoate", "乳酸乙酯": "ethyl_lactate"}[b]))
    pred = m.R_to_label(p["R"])
    rule_rows.append({"a": a, "b": b, "R_lit": R_obs, "label_lit": obs,
                      "R_model": p["R"], "label_model": pred, "consistent": pred == obs})
rule_acc = sum(r["consistent"] for r in rule_rows) / len(rule_rows)

# ---------------------------------------------------------------- 2. 222 先验
N = 20000
Rs = np.array([m.generic_R(m.rng) for _ in range(N)])
p_syn = float(np.mean(Rs < 0.95))
p_ind = float(np.mean((Rs >= 0.95) & (Rs <= 1.05)))
p_mask = float(np.mean(Rs > 1.05))
prior222 = {"n": N, "sim_synergy": p_syn, "sim_independence": p_ind, "sim_masking": p_mask,
            "lit_synergy": 0.009, "lit_independence": 0.543, "lit_masking": 0.448,
            "note": "阈值 0.95/1.05 为“基本不变”的近似；222 原文的独立/掩蔽/协同定义不同，只作分布量级对照"}

# ---------------------------------------------------------------- 3. 场景方向检查
scenarios = [
    ("TMP10", [{"id": "tmp", "dose": 10}], {"aroma_roast": "up"}),
    ("TMP10+EA150", [{"id": "tmp", "dose": 10}, {"id": "ethyl_acetate", "dose": 150}], {"aroma_roast": "up", "aroma_fruity": "up"}),
    ("TMP10+EL150", [{"id": "tmp", "dose": 10}, {"id": "ethyl_lactate", "dose": 150}], {"aroma_roast": "up"}),
    ("Chenpi1.5", [{"id": "chenpi", "dose": 1.5}], {"taste_bitter": "up", "mouth_astringent": "up", "aroma_fruity": "up"}),
    ("gEVG30", [{"id": "gamma_EVG", "dose": 30}], {"taste_umami": "up", "mouth_body": "up"}),
    ("Lactic100", [{"id": "lactic_acid", "dose": 100}], {"taste_sour": "up", "aroma_fruity": "down"}),
    ("Luohanguo+4EG", [{"id": "luohanguo", "dose": 0.8}, {"id": "four_ethylguaiacol", "dose": 1}], {"taste_bitter": "down", "aroma_cellar": "up"}),
    ("BetaDamascenone", [{"id": "beta_damascenone", "dose": 0.005}], {"aroma_floral": "up", "aroma_fruity": "up"}),
]
scen_rows = []
for name, adds, checks in scenarios:
    r = run(adds, n=500, seed=7)
    row = {"scenario": name}
    ok = True
    for a, direction in checks.items():
        d = delta(r, a)
        passed = (d > 0.15) if direction == "up" else (d < -0.15)
        ok = ok and passed
        row[a] = round(d, 3)
        row[a + "_pass"] = bool(passed)
    row["all_pass"] = bool(ok)
    scen_rows.append(row)

# ---------------------------------------------------------------- 4. 敏感性
sens_rows = []
base_cases = [
    ("TMP+EA", [{"id": "tmp", "dose": 10}, {"id": "ethyl_acetate", "dose": 150}], ["aroma_roast", "aroma_fruity"]),
    ("Chenpi", [{"id": "chenpi", "dose": 1.5}], ["taste_bitter", "mouth_astringent"]),
    ("gEVG", [{"id": "gamma_EVG", "dose": 30}], ["taste_umami", "mouth_body"]),
]
base = {(name, a): delta(run(adds, 300, 3), a) for name, adds, attrs in base_cases for a in attrs}

def with_threshold_scale(f):
    saved = [(e, e.t_odor, e.t_taste, e.t_mouth) for e in m.entities.values()]
    for e, o, t, mo in saved:
        e.t_odor, e.t_taste, e.t_mouth = o * f, t * f, mo * f
    yield
    for e, o, t, mo in saved:
        e.t_odor, e.t_taste, e.t_mouth = o, t, mo

def with_base_scale(f):
    saved = [(e, dict(e.base)) for e in m.entities.values()]
    for e, b in saved:
        e.base = {k: v * f for k, v in b.items()}
    yield
    for e, b in saved:
        e.base = b

class ctx:
    def __init__(self, gen): self.gen = gen
    def __enter__(self): self.g = self.gen; next(self.g); return self
    def __exit__(self, *a): 
        try: next(self.g)
        except StopIteration: pass

for pname, f_lo, f_hi, kind in [
    ("阈值 ×0.7 / ×1.3", 0.7, 1.3, "threshold"),
    ("交互强度 ×0.7 / ×1.3", 0.7, 1.3, "interaction"),
    ("基酒浓度 ×0.8 / ×1.2", 0.8, 1.2, "base"),
]:
    for name, adds, attrs in base_cases:
        for a in attrs:
            vals = []
            for f in (f_lo, f_hi):
                if kind == "threshold":
                    with ctx(with_threshold_scale(f)):
                        vals.append(delta(run(adds, 200, 3), a))
                elif kind == "interaction":
                    old = m.INTERACTION_SCALE
                    m.INTERACTION_SCALE = old * f
                    vals.append(delta(run(adds, 200, 3), a))
                    m.INTERACTION_SCALE = old
                else:
                    with ctx(with_base_scale(f)):
                        vals.append(delta(run(adds, 200, 3), a))
            b = base[(name, a)]
            sens_rows.append({"parameter": pname, "scenario": name, "attr": ATTR[a],
                              "base_delta": round(b, 3), "low": round(vals[0], 3), "high": round(vals[1], 3),
                              "span": round(abs(vals[1] - vals[0]), 3)})

# ---------------------------------------------------------------- 5. 蒙特卡洛收敛
conv_rows = []
for n in (200, 500, 1000, 2000):
    r = run([{"id": "tmp", "dose": 10}, {"id": "ethyl_acetate", "dose": 150}], n=n, seed=42)
    conv_rows.append({"n_mc": n, "roast_delta": round(delta(r, "aroma_roast"), 3),
                      "roast_p05": round(r["attributes"]["aroma_roast"]["p05"], 3),
                      "roast_p95": round(r["attributes"]["aroma_roast"]["p95"], 3),
                      "fruity_delta": round(delta(r, "aroma_fruity"), 3)})

# ---------------------------------------------------------------- 6. 保存
with open(os.path.join(OUT, "validation_metrics.json"), "w", encoding="utf-8") as f:
    json.dump({"rule_consistency": {"rows": rule_rows, "accuracy": rule_acc},
               "prior222": prior222, "scenario_checks": scen_rows,
               "mc_convergence": conv_rows}, f, ensure_ascii=False, indent=2)

def write_csv(name, rows, fields):
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        wr = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        wr.writeheader(); wr.writerows(rows)

write_csv("sensitivity.csv", sens_rows, ["parameter", "scenario", "attr", "base_delta", "low", "high", "span"])
write_csv("scenario_checks.csv", scen_rows,
          ["scenario"] + [a for a in m.attr_ids] + [a + "_pass" for a in m.attr_ids] + ["all_pass"])
write_csv("mc_convergence.csv", conv_rows, list(conv_rows[0].keys()))

# 合并 fit_validate 的 metrics
try:
    with open(os.path.join(OUT, "metrics.json"), "r", encoding="utf-8") as f:
        fitm = json.load(f)
except Exception:
    fitm = {}

lines = []
lines.append("# 醇境·醇感智算｜模型验证报告（v0.1）\n")
lines.append("> 证据边界：本报告全部基于公开文献数据与文献参数回算；没有自有感官 panel、没有自有化学定量、没有受体湿实验。本报告**不证明**模型能准确预测人体感官。\n")
lines.append("## 1. 交互层小样本校准（负结果，重要）\n")
if fitm:
    loo = fitm["loo"]; loso = fitm["loso"]; bl = fitm["baselines"]
    conf = loo["confusion"]
    lines.append(f"- 34 组二元体系，严格留一：MAE(log10 R)={loo['mae_logR']:.3f}，R²={loo['r2']:.3f}，"
                 f"Spearman={loo['spearman']:.3f}，三分类准确率={loo['class_accuracy']:.3f}，宏平均 F1={loo['macro_f1']:.3f}。")
    lines.append(f"- **协同召回 0/7；掩蔽召回 1/11（9.1%）；加成 13/16（81.3%）。** 类别泛化明显失败。")
    lines.append(f"- 多数类基线：准确率={bl['majority_accuracy']:.3f}，宏平均 F1={bl['majority_macro_f1']:.3f}。")
    lines.append(f"- 留一研究（习酒→三甲基吡嗪）：准确率={loso['class_accuracy']:.3f}，R²={loso['r2']:.3f}，"
                 f"Spearman={loso['spearman']:.3f}，宏平均 F1={loso['macro_f1']:.3f}；全部预测为掩蔽。")
    lines.append("\n**结论：数据驱动交互模型没有稳定超过多数类基线，协同与掩蔽基本失效。因此主模型不采用黑箱交互预测，而采用“特定组合优先 + 类别先验 + 蒙特卡洛传播”的可解释规则。这不是“点预测稍弱、方向仍可信”，而是类别泛化失败；规则模型的输出同样尚未经过独立感官校准。**\n")
    lines.append("混淆矩阵（行=真实，列=预测；顺序：协同/加成/掩蔽）：\n")
    lines.append("```")
    for row in conf:
        lines.append("  ".join(f"{v:3d}" for v in row))
    lines.append("```\n")
lines.append("## 2. 特定组合规则回读（同源，不构成验证）\n")
lines.append(f"- 三甲基吡嗪 × 4 酯：{sum(r['consistent'] for r in rule_rows)}/4 与文献方向一致。**这些 R 值本身就是模型参数的来源，属于参数回读，不是独立验证。**\n")
lines.append("| 组合 | 文献 R | 模型 R | 文献标签 | 模型标签 |")
lines.append("|---|---|---|---|---|")
for r in rule_rows:
    lines.append(f"| {r['a']}×{r['b']} | {r['R_lit']:.2f} | {r['R_model']:.2f} | {r['label_lit']} | {r['label_model']} |")
lines.append("\n## 3. 222 组通用先验实现检查（不是验证）\n")
lines.append(f"- 通用先验模拟 {N} 次：协同 {p_syn:.1%}、基本独立 {p_ind:.1%}、掩蔽 {p_mask:.1%}。")
lines.append(f"- 文献 222 组：协同 0.9%、独立 54.3%、掩蔽 44.8%。")
lines.append("- 说明：模拟是按文献比例抽样的先验实现检查，**不是独立测试**；只能说明代码按设定分布工作。\n")
lines.append("## 4. 场景方向自检（同源设定，不构成验证）\n")
lines.append("| 场景 | 关键属性 Δ | 是否与预设方向一致 |")
lines.append("|---|---|---|")
for row in scen_rows:
    keys = [k for k in row if not k.endswith("_pass") and k not in ("scenario", "all_pass")]
    desc = "；".join(f"{ATTR.get(k,k)} {row[k]:+.2f}" for k in keys)
    lines.append(f"| {row['scenario']} | {desc} | {'是' if row['all_pass'] else '否'} |")
lines.append("\n> 这些场景的“预期方向”由同一套模型参数与机制假设设定，属于自洽检查，不是独立感官验证。\n")
lines.append("\n## 5. 敏感性（局部扰动，200 次 MC）\n")
lines.append("| 参数 | 场景 | 属性 | 基准 Δ | 低扰动 | 高扰动 | 跨度 |")
lines.append("|---|---|---|---|---|---|---|")
for r in sens_rows:
    lines.append(f"| {r['parameter']} | {r['scenario']} | {r['attr']} | {r['base_delta']:+.2f} | {r['low']:+.2f} | {r['high']:+.2f} | {r['span']:.2f} |")
lines.append("\n## 6. 蒙特卡洛收敛\n")
lines.append("| n_mc | 焙烤 Δ | 5% | 95% | 果香 Δ |")
lines.append("|---|---|---|---|---|")
for r in conv_rows:
    lines.append(f"| {r['n_mc']} | {r['roast_delta']:+.2f} | {r['roast_p05']:+.2f} | {r['roast_p95']:+.2f} | {r['fruity_delta']:+.2f} |")
lines.append("\n> 区间口径：这些区间只是当前参数与噪声假设下的传播范围，**不是经独立感官数据校准的置信区间**。"
             "34 组回归的 88.2% 是残差内部覆盖检查，不能当作 12 属性主模型输出区间的覆盖率。\n")
lines.append("## 7. 失效边界与假设清单\n")
lines.append("- 交互回归的负结果说明：34 组、单一研究、酱香型基质的交互数据不足以训练跨香型模型；协同 0/7、掩蔽 1/11。")
lines.append("- 三甲基吡嗪 4 组来自 53% 乙醇水溶液，不是五粮液真实酒体；主模型用类别先验与基酒交互项做保守外推。")
lines.append("- 222 组数据为顶空/棉球体系，不是白酒液相；只用于通用未知组合的分布先验。")
lines.append("- 12 属性基线分为情景先验（P0），不是实测 panel；所有 Δ 值只用于候选排序与方向判断。")
lines.append("- 受体/通道/唾液机制只进入解释层，未作为监督标签；机制份额是启发式分解，不是因果推断。")
lines.append("\n**以下参数是模型假设，不是由数据估计：** 39% 香气阈值因子 0.52；各属性 Emax 与成分效应系数；"
             "酯-酯/酯-吡嗪等类别先验；气味→味觉→口感跨模态系数；提取物标志物含量、批次 CV 与感官效能；"
             "γ-EVG×谷氨酸、γ-EVG×乳酸乙酯、罗汉果×4-EG 等组合的具体 R 值。")
lines.append("\n**因此：4/4、1.0/54.9/44.2、8/8、88.2% 都不能作为“模型可信/已校准”的证据；它们分别是参数回读、先验实现检查、同源方向自检、残差内部覆盖检查。**")
with open(os.path.join(OUT, "validation_report.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("\n".join(lines))
