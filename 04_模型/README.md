# 醇境·醇感智算｜模型包 v0.1

> 五粮液基酒外加成分感官增量预测与调控系统
> 版本：0.1.0 ｜ 日期：2026-11-15 ｜ 证据边界：纯公开文献标定 + 文献回算，无自有感官 panel / 化学定量 / 受体湿实验

## 1. 这是什么

给定：

- 基酒情景：`W52`（52%vol 第八代五粮液）或 `W39`（39%vol 五粮液）
- 一种或多种外加成分及剂量（单体 mg/L；提取物 g/L）

输出：

- 12 个感官属性相对基酒的增量 Δ（果香、花香、甜香、焙烤/坚果、窖香/酒香、甜、酸、苦、鲜、灼烧/刺激、涩、醇厚/饱满）
- 参数传播区间（5%/95% 分位）、P(上升)/P(下降)
- 二元交互类别（协同/加成/掩蔽）、R 值、贡献
- 机制分解（OR / TAS1R / TAS2R / CaSR / TRPV1 / 唾液蛋白 / 基质）
- 风险与合规提示、域外警告
- 候选 Pareto 排序（不输出绝对喜好分）

## 2. 目录

```
04_模型/
├── README.md                 # 本文件
├── 模型卡_ModelCard.md        # 适用范围、失效边界、伦理与合规
├── requirements.txt          # 精确版本：numpy/python-docx/python-pptx/Pillow/pypdf/pypdfium2
├── 环境与复现.md              # 版本、一键复现范围、已知差异
├── run_all.py                # 一键重建数据、验证、导出；加 --with-docs 重建 docx/pptx
├── data/
│   ├── attributes.json       # 12 属性与 52/39 基线
│   ├── compounds.json        # 20 个单体：浓度、阈值、效应谱、受体谱
│   ├── extracts.json         # 5 个提取物：标志物、剂量、未知组分、批次 CV
│   ├── pairs.json            # 12 组特定交互（R、来源、方法分歧）
│   ├── cases.json            # 34 组文献回测案例
│   ├── matrix.json           # 乙醇/温度/pH 校正
│   ├── crossmodal.json       # 气味→味觉→口感矩阵
│   ├── receptors.json        # 20 个受体/通道/机制条目
│   ├── sources.json          # S1–S38 文献与标准
│   └── *.csv                 # 便于阅读的扁平表
├── src/
│   ├── build_data.py         # 生成 data/*
│   ├── model.py              # 核心模型（Python）
│   ├── fit_validate.py       # 34 组交互回归 + LOO/LOSO
│   ├── validate_all.py       # 规则一致性、222 先验、场景、敏感性、MC 收敛
│   └── export_app_data.py    # 导出 05_交互程序/assets/data.js
└── outputs/
    ├── metrics.json
    ├── interaction_validation.csv
    ├── interaction_validation_report.md
    ├── validation_report.md
    ├── validation_metrics.json
    ├── sensitivity.csv
    ├── scenario_checks.csv
    └── mc_convergence.csv
```

## 3. 运行

```bash
# 需要 Python 3.10+ 与 numpy
python src/build_data.py
python src/fit_validate.py
python src/validate_all.py
python src/export_app_data.py
```

或：

```bash
python run_all.py
```

## 4. 核心方程

对属性 \(k\)、成分 \(j\)：

\[
OAV_j=\frac{c_j}{T_{jk}(ABV)},\qquad
f_{jk}=E_{\max,k}\cdot e_{jk}\cdot
\tanh\!\left(2\left[\log_{10}(1+OAV_j^{(1)})-\log_{10}(1+OAV_j^{(0)})\right]\right)
\]

- \(T_{jk}(ABV)\)：属性相关阈值；乙醇按 `exp(alpha*(ABV-52)/100)` 调制（香气 alpha=5，味觉 1.5，口感 0.5）。
- \(e_{jk}\)：成分 \(j\) 在属性 \(k\) 上的归一化效应（-1..1）。
- 只算“从基酒到加后”的差，避免把绝对浓度误当感官强度。

二元交互：

\[
R=\frac{T_{\text{实验}}}{T_{\text{理论}}},\qquad
g_{jl}=
\begin{cases}
+|1-R|\cdot0.9\cdot\sqrt{f_j w_l}, & R<1\ (\text{协同/加成})\\
-|1-R|\cdot0.9\cdot\min(f_j,w_l), & R>1\ (\text{掩蔽})
\end{cases}
\]

- 特定组合优先（`pairs.json`）；否则类别先验；未知组合用 222 组数据校准的通用先验（54.3% 独立 / 44.8% 掩蔽 / 0.9% 协同）。
- \(w_l\) 只在同一模态内取最大感知量；酸对香气作为跨模态例外。

总输出：

\[
y_k=y_{0k}+\sum_j f_{jk}+\sum_{j<l}g_{jlk}+h_k^{\text{matrix}}+h_k^{\text{cross}}+\varepsilon_k
\]

蒙特卡洛：基酒浓度、阈值、效能、R、面板噪声、提取物批次/未知组分共同抽样，输出中位数与 参数传播区间（5–95%）。

## 5. 证据与失效（详见 `outputs/validation_report.md`）

| 项目 | 结果 | 说明 |
|---|---|---|
| 三甲基吡嗪 × 4 酯 | 4/4 方向一致 | **参数回读**：R 值本身来自同一批文献，不是独立验证 |
| 222 组通用先验 | 1.0% / 54.9% / 44.2% | **先验实现检查**：按文献比例抽样，不是独立测试 |
| 8 个场景方向检查 | 8/8 通过 | **同源方向自检**：预期方向由同一套参数设定 |
| 34 组交互回归 LOO | 准确率 41.2%，宏 F1 0.241，R²=−0.382 | 低于多数类 47.1% → **不进入主模型**；协同召回 0/7，掩蔽召回 1/11 |
| 留一研究（习酒→TMP） | 准确率 25.0%，R²=−1.300 | 跨香型迁移失败，全部判为掩蔽 → 非特定组合标“域外” |
| 34 组残差内部覆盖 | 88.2% | **不是 12 属性输出区间校准**；留一研究仅 50% |
| MC 收敛 | 1000 vs 2000 中位差 <0.02 | 240 次交互够用，报告用 600–2000 |

**负结果是主动保留的交付物**：34 组、单一研究、酱香型基质不足以训练跨香型交互模型；主模型因此用可解释规则，而不是黑箱。**但规则模型的 12 属性输出同样没有经过人体 panel 校准；4/4、222、8/8、88.2% 都不是独立验证。**

**必须显式标注的模型假设**：39% 香气阈值因子 0.52、各属性 Emax/效应系数、类别先验、跨模态系数、提取物标志物/批次 CV/感官效能、γ-EVG×谷氨酸等组合 R、12 属性 P0 基线。详见 `模型卡_ModelCard.md`。

## 6. 怎么加一个新成分

1. 在 `build_data.py` 的 `COMPOUNDS` 里加一条：CAS、类别、52/39 浓度、阈值、最大剂量、12 属性效应（-1..1）、受体谱、证据等级、来源。
2. 若有特定交互，在 `PAIRS` 里加 `(a,b,attr,R,label,source,note)`。
3. 运行 `python src/build_data.py && python src/export_app_data.py`。
4. 在 `outputs/validation_report.md` 里补一条场景方向检查。

## 7. 引用与证据

- 数据来源见 `data/sources.json`（S1–S38），正文引用格式 `S1`、`S4`。
- 关键数字：
  - 52/39%vol 五粮液骨架酯：S1 表 2
  - 53% 乙醇阈值与 TMP×4 酯：S4
  - 习酒 30 组二元：S14 表 4
  - 222 组开放数据：S32
  - 宜宾风味轮 95 项：S36
  - 五粮液原酒 513 种挥发物：S37
  - OR51E2 结构 8F76：S15
  - TAS1R2/TAS1R3 结构：S20
  - CaSR/γ-EVG：S24
  - TRPV1/乙醇：S26
- 合规：GB 2760—2024（S34）、GB/T 17204—2021（S35）。

## 8. 许可与声明

仅用于教学、科研与竞赛演示。输出不构成食品安全、法规合规、医疗或商业配方结论。任何实际添加必须先完成原料身份、制备等价性、使用范围/剂量、产品类别的逐项核验，并以训练 panel 与目标消费者测试为准。
