# -*- coding: utf-8 -*-
"""交互层的小样本校准与验证。

数据：
  - 习酒 30 组酯×含硫化合物二元体系（S14 表4）：实际阈值/理论阈值/R/标签
  - 三甲基吡嗪×4 酯（S4）：Feller R 与 OAV 结果

任务：
  1) 用 30 组习酒数据做留一法（LOO）岭回归，预测 log10(R)；
  2) 留一研究（leave-one-study-out）：习酒训练 -> 三甲基吡嗪外部测试；
  3) 三分类（协同/加成/掩蔽）混淆矩阵与宏平均 F1；
  4) 90% 预测区间覆盖率；
  5) 与“多数类基线”“类别先验基线”对比。
"""
import json, math, os, sys, io
import numpy as np

if __name__ == "__main__":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
OUT = os.path.join(ROOT, "outputs")
os.makedirs(OUT, exist_ok=True)

with open(os.path.join(DATA, "cases.json"), "r", encoding="utf-8") as f:
    CASES = json.load(f)

T_TMP = 20.49 * 1000.0  # µg/L
T_ESTER = {"乙酸乙酯": 363.84e3, "丁酸乙酯": 1.4386e3, "己酸乙酯": 1.11012e3, "乳酸乙酯": 262.07e3}
EC = {"乙酸乙酯": 2, "乙酸丙酯": 3, "丙酸乙酯": 3, "丁酸乙酯": 4, "己酸乙酯": 6, "苯乙酸乙酯": 8,
      "丁酸乙酯": 4, "乳酸乙酯": 3}

def features(c):
    if c["study"].startswith("习酒"):
        ec = float(c["ester_carbons"])
        st = float(c["sulfur_type"])
        hp = 0.0
        hs = 1.0
        lt = math.log10(max(c["t_theory"], 1.0))
    else:
        ec = float(EC.get(c["b"], 3))
        st = 0.0
        hp = 1.0
        hs = 0.0
        lt = math.log10(math.sqrt(T_TMP * T_ESTER[c["b"]]))
    # 硫类型 one-hot（1-5）；线性数值会错误假设单调性
    oh = [1.0 if st == k else 0.0 for k in range(1, 6)]
    return [ec, hp, hs, lt, ec * hp, lt * hs] + oh

def design(cases):
    X = np.array([features(c) for c in cases], dtype=float)
    y = np.array([math.log10(c["R"]) for c in cases], dtype=float)
    return X, y

def ridge_fit(X, y, lam):
    mu = X.mean(axis=0)
    sd = X.std(axis=0)
    sd[sd < 1e-9] = 1.0
    Xs = (X - mu) / sd
    ym = y.mean()
    A = Xs.T @ Xs + lam * np.eye(Xs.shape[1])
    w = np.linalg.solve(A, Xs.T @ (y - ym))
    return {"mu": mu, "sd": sd, "w": w, "ym": ym}

def ridge_pred(model, X):
    Xs = (X - model["mu"]) / model["sd"]
    return Xs @ model["w"] + model["ym"]

def label_of(logr):
    R = 10 ** logr
    if R < 0.5:
        return "synergy"
    if R <= 1.0:
        return "additive"
    return "masking"

def macro_f1(y_true, y_pred, labels=("synergy", "additive", "masking")):
    f1s = []
    for lab in labels:
        tp = sum(1 for t, p in zip(y_true, y_pred) if t == lab and p == lab)
        fp = sum(1 for t, p in zip(y_true, y_pred) if t != lab and p == lab)
        fn = sum(1 for t, p in zip(y_true, y_pred) if t == lab and p != lab)
        prec = tp / (tp + fp) if tp + fp else 0.0
        rec = tp / (tp + fn) if tp + fn else 0.0
        f1s.append(2 * prec * rec / (prec + rec) if prec + rec else 0.0)
    return float(np.mean(f1s)), f1s

def confusion(y_true, y_pred, labels=("synergy", "additive", "masking")):
    return [[sum(1 for t, p in zip(y_true, y_pred) if t == a and p == b) for b in labels] for a in labels]

def evaluate(y_true_log, y_pred_log, tag):
    mae = float(np.mean(np.abs(y_true_log - y_pred_log)))
    rmse = float(np.sqrt(np.mean((y_true_log - y_pred_log) ** 2)))
    ss_res = float(np.sum((y_true_log - y_pred_log) ** 2))
    ss_tot = float(np.sum((y_true_log - np.mean(y_true_log)) ** 2))
    r2 = 1 - ss_res / ss_tot if ss_tot > 0 else float("nan")
    try:
        from scipy.stats import spearmanr
        rho = float(spearmanr(y_true_log, y_pred_log).correlation)
    except Exception:
        # numpy rank correlation
        rt = np.argsort(np.argsort(y_true_log))
        rp = np.argsort(np.argsort(y_pred_log))
        rho = float(np.corrcoef(rt, rp)[0, 1])
    yt = [label_of(v) for v in y_true_log]
    yp = [label_of(v) for v in y_pred_log]
    acc = float(np.mean([a == b for a, b in zip(yt, yp)]))
    f1, f1s = macro_f1(yt, yp)
    return {"tag": tag, "n": len(yt), "mae_logR": mae, "rmse_logR": rmse, "r2": r2,
            "spearman": rho, "class_accuracy": acc, "macro_f1": f1, "f1_each": f1s,
            "confusion": confusion(yt, yp), "labels": ["synergy", "additive", "masking"],
            "y_true": yt, "y_pred": yp}

def loo_ridge(X, y, lam):
    preds = np.zeros_like(y)
    for i in range(len(y)):
        idx = [j for j in range(len(y)) if j != i]
        m = ridge_fit(X[idx], y[idx], lam)
        preds[i] = ridge_pred(m, X[i:i+1])[0]
    return preds

def main():
    X, y = design(CASES)
    # 选择 lambda（LOO MAE 最小）
    grid = [0.003, 0.01, 0.03, 0.1, 0.3, 1.0, 3.0, 10.0]
    best = None
    for lam in grid:
        p = loo_ridge(X, y, lam)
        mae = float(np.mean(np.abs(y - p)))
        if best is None or mae < best[0]:
            best = (mae, lam, p)
    mae, lam, p_loo = best
    ev_loo = evaluate(y, p_loo, "LOO-34")
    # 残差标准差与 90% PI 覆盖率
    resid = y - p_loo
    sd = float(np.std(resid, ddof=1))
    cover = float(np.mean(np.abs(resid) <= 1.645 * sd))
    ev_loo["pi90_coverage"] = cover
    ev_loo["resid_sd"] = sd
    ev_loo["lambda"] = lam

    # 留一研究：习酒 30 训练 -> TMP 4 测试
    idx_xi = [i for i, c in enumerate(CASES) if c["study"].startswith("习酒")]
    idx_tmp = [i for i, c in enumerate(CASES) if not c["study"].startswith("习酒")]
    m_xi = ridge_fit(X[idx_xi], y[idx_xi], lam)
    p_tmp = ridge_pred(m_xi, X[idx_tmp])
    ev_tmp = evaluate(y[idx_tmp], p_tmp, "LOSO-XI->TMP")
    ev_tmp["pi90_coverage"] = float(np.mean(np.abs(y[idx_tmp] - p_tmp) <= 1.645 * sd))

    # 基线：多数类
    yt = [label_of(v) for v in y]
    majority = max(set(yt), key=yt.count)
    base_pred = [majority] * len(yt)
    base_acc = float(np.mean([a == b for a, b in zip(yt, base_pred)]))
    base_f1, _ = macro_f1(yt, base_pred)
    # 基线：只用类别先验（无特征）
    prior_pred = [label_of(float(np.median(y)))] * len(yt)
    prior_acc = float(np.mean([a == b for a, b in zip(yt, prior_pred)]))
    prior_f1, _ = macro_f1(yt, prior_pred)

    metrics = {
        "n_cases": len(CASES),
        "loo": ev_loo,
        "loso": ev_tmp,
        "baselines": {"majority_class": majority, "majority_accuracy": base_acc,
                      "majority_macro_f1": base_f1, "prior_accuracy": prior_acc,
                      "prior_macro_f1": prior_f1},
        "ridge_coef": {k: (v.tolist() if isinstance(v, np.ndarray) else v) for k, v in m_xi.items()},
        "notes": [
            "R = 实验阈值 / 理论阈值；R<0.5 协同，0.5-1 加成，>1 掩蔽。",
            "习酒 30 组标签以原文表4为准：15 加成、5 协同、10 掩蔽。",
            "TMP 4 组采用 Feller/S 曲线 R：0.26、0.21、0.66、1.55；OAV 法给出 0.67、0.41、0.67、1.12，方法间有分歧。",
            "样本量小，指标只说明“文献一致性”，不构成人体感官验证。",
        ],
    }
    # 保存预测明细
    rows = []
    for i, c in enumerate(CASES):
        rows.append({"id": c["id"], "study": c["study"], "a": c["a"], "b": c["b"],
                     "R_obs": c["R"], "logR_obs": y[i], "logR_loo": p_loo[i],
                     "R_loo": 10 ** p_loo[i], "label_obs": label_of(y[i]),
                     "label_pred": label_of(p_loo[i])})
    with open(os.path.join(OUT, "interaction_validation.csv"), "w", encoding="utf-8-sig", newline="") as f:
        import csv
        wr = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        wr.writeheader(); wr.writerows(rows)
    with open(os.path.join(OUT, "metrics.json"), "w", encoding="utf-8") as f:
        json.dump(metrics, f, ensure_ascii=False, indent=2)
    # 报告
    def recall_of(lab):
        i = ev_loo["labels"].index(lab)
        row = ev_loo["confusion"][i]
        return row[i], sum(row)

    syn_r, syn_n = recall_of("synergy")
    add_r, add_n = recall_of("additive")
    mask_r, mask_n = recall_of("masking")
    lines = []
    lines.append("# 交互层文献回测报告（负结果）\n")
    lines.append(f"- 样本：{len(CASES)} 组二元体系（习酒 30 + 三甲基吡嗪 4）")
    lines.append(f"- 岭回归正则化 λ={lam:g}（按 LOO MAE 选择）")
    lines.append(f"- LOO-34：MAE(log10 R)={ev_loo['mae_logR']:.3f}，R²={ev_loo['r2']:.3f}，"
                 f"Spearman={ev_loo['spearman']:.3f}，三分类准确率={ev_loo['class_accuracy']:.3f}，"
                 f"宏平均F1={ev_loo['macro_f1']:.3f}")
    lines.append(f"- 分类召回：协同 {syn_r}/{syn_n}（{syn_r/max(syn_n,1):.1%}）、"
                 f"加成 {add_r}/{add_n}、掩蔽 {mask_r}/{mask_n}（{mask_r/max(mask_n,1):.1%}）。")
    lines.append(f"- 34 组残差内部覆盖检查（非独立校准）：{ev_loo['pi90_coverage']:.1%}（残差SD={sd:.3f}）；"
                 f"留一研究覆盖仅 {ev_tmp['pi90_coverage']:.1%}。")
    lines.append(f"- 留一研究（习酒→TMP）：MAE={ev_tmp['mae_logR']:.3f}，R²={ev_tmp['r2']:.3f}，"
                 f"Spearman={ev_tmp['spearman']:.3f}，三分类准确率={ev_tmp['class_accuracy']:.3f}，"
                 f"宏平均F1={ev_tmp['macro_f1']:.3f}")
    lines.append(f"- 基线：多数类（{majority}）准确率={base_acc:.3f}，宏平均F1={base_f1:.3f}\n")
    lines.append("**结论：数据驱动交互模型的类别泛化明显失败。协同 7 组全部未召回，掩蔽 11 组仅中 1 组；"
                 "R² 为负、Spearman 为负；跨香型留一研究准确率 25.0%。因此它不进入主模型。**\n")
    lines.append("## 混淆矩阵（行=真实，列=预测；顺序：协同/加成/掩蔽）\n")
    lines.append("```")
    for row in ev_loo["confusion"]:
        lines.append("  ".join(f"{v:3d}" for v in row))
    lines.append("```\n")
    lines.append("## 外部测试（习酒训练→TMP 测试）\n")
    lines.append("| 组合 | R 观测 | R 预测 | 标签观测 | 标签预测 |")
    lines.append("|---|---|---|---|---|")
    for i, j in enumerate(idx_tmp):
        c = CASES[j]
        lines.append(f"| {c['a']}×{c['b']} | {c['R']:.2f} | {10**p_tmp[i]:.2f} | {label_of(y[j])} | {label_of(p_tmp[i])} |")
    lines.append("\n## 解释边界\n")
    lines.append("- 该模型只用于说明“小样本交互学习不可靠”，不替代 12 属性感官增量规则模型。")
    lines.append("- 30 组来自酱香型习酒，4 组来自 53% 乙醇水溶液；跨香型/跨基质迁移失败。")
    lines.append("- 88.2% 只是 34 组残差区间的内部覆盖，不是 12 属性主模型输出区间的独立校准。")
    lines.append("- 4/4 规则回读、222 先验实现检查、8/8 情景方向自检都不是独立验证。")
    with open(os.path.join(OUT, "interaction_validation_report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("\n".join(lines))
    print("\nmetrics saved:", os.path.join(OUT, "metrics.json"))

if __name__ == "__main__":
    main()
