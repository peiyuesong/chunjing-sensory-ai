# -*- coding: utf-8 -*-
"""把模型参数、验证结果和演示配方导出为离线 Web App 可直接加载的 data.js。"""
import json, os, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
OUT = os.path.join(ROOT, "..", "05_交互程序", "assets")
os.makedirs(OUT, exist_ok=True)

def load(name):
    with open(os.path.join(DATA, name), "r", encoding="utf-8") as f:
        return json.load(f)

attributes = load("attributes.json")
compounds = load("compounds.json")
extracts = load("extracts.json")
pairs = load("pairs.json")
cases = load("cases.json")
receptors = load("receptors.json")
sources = load("sources.json")
matrix = load("matrix.json")
crossmodal = load("crossmodal.json")

metrics = {}
for name in ("metrics.json", "validation_metrics.json"):
    try:
        with open(os.path.join(ROOT, "outputs", name), "r", encoding="utf-8") as f:
            metrics[name.replace(".json", "")] = json.load(f)
    except Exception:
        pass

# 类别先验与模型常量（与 model.py 保持一致）
CLASS_PRIOR = [
    ["酯类", "酯类", 0.94, "aroma_fruity"],
    ["酯类", "吡嗪类", 0.86, "aroma_roast"],
    ["酯类", "萜烯类", 0.84, "aroma_floral"],
    ["酯类", "酚类", 1.10, "aroma_fruity"],
    ["酯类", "有机酸", 1.45, "aroma_fruity"],
    ["酯类", "氨基酸", 0.96, "mouth_body"],
    ["酯类", "kokumi肽", 0.90, "mouth_body"],
    ["吡嗪类", "吡嗪类", 0.90, "aroma_roast"],
    ["吡嗪类", "萜烯类", 0.95, "aroma_roast"],
    ["吡嗪类", "酚类", 1.05, "aroma_roast"],
    ["萜烯类", "萜烯类", 0.84, "aroma_floral"],
    ["萜烯类", "酚类", 1.05, "aroma_floral"],
    ["酚类", "酚类", 1.04, "aroma_cellar"],
    ["酚类", "有机酸", 1.08, "aroma_cellar"],
    ["有机酸", "有机酸", 1.00, "taste_sour"],
    ["有机酸", "氨基酸", 0.95, "taste_umami"],
    ["氨基酸", "氨基酸", 0.94, "taste_umami"],
    ["kokumi肽", "氨基酸", 0.80, "taste_umami"],
    ["kokumi肽", "有机酸", 0.95, "mouth_body"],
    ["kokumi肽", "酚类", 0.90, "mouth_body"],
]
EXTRACT_PRIOR = {
    "chenpi": {"酯类": 1.05, "酚类": 0.98, "萜烯类": 0.98, "有机酸": 1.04, "吡嗪类": 1.00},
    "foshou": {"酯类": 0.98, "酚类": 1.00, "萜烯类": 0.94, "有机酸": 1.02, "吡嗪类": 0.98},
    "shanzha": {"酯类": 1.15, "酚类": 1.05, "萜烯类": 1.05, "有机酸": 0.96, "吡嗪类": 1.06},
    "luohanguo": {"酯类": 0.98, "酚类": 0.70, "萜烯类": 0.96, "有机酸": 1.00, "吡嗪类": 0.92},
    "gouqi": {"酯类": 0.96, "酚类": 0.98, "萜烯类": 0.98, "有机酸": 0.92, "吡嗪类": 0.98},
}

presets = [
    {"id": "tmp_ea", "title": "同一吡嗪，不同搭档 A", "sub": "三甲基吡嗪 10 + 乙酸乙酯 150",
     "scenario": "W52", "adds": [{"id": "tmp", "dose": 10}, {"id": "ethyl_acetate", "dose": 150}],
     "note": "与乙酸乙酯：配对贡献 +0.25，类别协同/加成；焙烤香上升，果香也被带起来。"},
    {"id": "tmp_el", "title": "同一吡嗪，不同搭档 B", "sub": "三甲基吡嗪 10 + 乳酸乙酯 150",
     "scenario": "W52", "adds": [{"id": "tmp", "dose": 10}, {"id": "ethyl_lactate", "dose": 150}],
     "note": "与乳酸乙酯：配对贡献翻成 −0.12，类别协同→掩蔽；但乳酸乙酯自身带焙烤/甜香，总量不一定下降——看交互方向要看配对项。"},
    {"id": "chenpi", "title": "陈皮：香气与苦涩的权衡", "sub": "陈皮提取物 1.5 g/L",
     "scenario": "W52", "adds": [{"id": "chenpi", "dose": 1.5}],
     "note": "柑橘/花香上升，但 TAS2R 苦味与多酚涩感同步上升；这是“增益型”而非纯掩盖。"},
    {"id": "kokumi", "title": "γ-EVG：不添味，只加厚度", "sub": "γ-谷氨酰-缬氨酰-甘氨酸 30 mg/L",
     "scenario": "W52", "adds": [{"id": "gamma_EVG", "dose": 30}],
     "note": "CaSR 路线：鲜、甜、醇厚上升，香气几乎不变；适合做“无香增益”。"},
    {"id": "floral", "title": "β-大马士酮：极低剂量的花香", "sub": "β-大马士酮 0.005 mg/L",
     "scenario": "W52", "adds": [{"id": "beta_damascenone", "dose": 0.005}],
     "note": "阈值极低，0.005 mg/L 即可抬花香/果香；过量会腻。"},
    {"id": "lowalc", "title": "39 度低度化：补酸补甜补厚度", "sub": "乳酸 100 + 甘氨酸 200",
     "scenario": "W39", "adds": [{"id": "lactic_acid", "dose": 100}, {"id": "glycine", "dose": 200}],
     "note": "低度酒香气阈值更低、灼烧更弱；用酸/甜/肽补回酒体，但注意酸涩平衡。"},
    {"id": "bitter_mask", "title": "罗汉果掩苦：甜苷路线", "sub": "罗汉果 0.8 g/L + 4-乙基愈创木酚 1 mg/L",
     "scenario": "W52", "adds": [{"id": "luohanguo", "dose": 0.8}, {"id": "four_ethylguaiacol", "dose": 1}],
     "note": "甜苷把苦味压下去，但 4-EG 的窖香/烟熏同时上来；掩苦不是免费的。"},
]

payload = {
    "meta": {
        "name": "醇境·醇感智算",
        "subtitle": "五粮液基酒外加成分感官增量预测与调控系统",
        "version": "1.9.0",
        "date": "2026-11-19",
        "scenarios": {"W52": "52%vol 第八代五粮液", "W39": "39%vol 五粮液"},
        "disclaimer": "本工具输出的是相对基酒的感官增量方向、区间与交互类别，不是绝对品质/喜好预测；所有结果需以小试与训练 panel 验证。",
        "evidence_note": "E1 可直接回测；E2 可校准；E3 机制先验；P0 情景先验。",
    },
    "attributes": attributes,
    "compounds": compounds,
    "extracts": extracts,
    "pairs": pairs,
    "cases": cases,
    "receptors": receptors,
    "sources": sources,
    "matrix": matrix,
    "crossmodal": crossmodal,
    "class_prior": CLASS_PRIOR,
    "extract_prior": EXTRACT_PRIOR,
    "params": {
        "resp_k": 2.0,
        "interaction_scale": 0.90,
        "pair_sigma_specific": 0.10,
        "pair_sigma_class": 0.22,
        "panel_sigma": 0.28,
        "base_sigma": 0.45,
        "generic": {"p_independent": 0.543, "p_masking": 0.448, "p_synergy": 0.009,
                    "mask_mean": 1.30, "mask_sd": 0.10, "syn_mean": 0.65, "syn_sd": 0.10},
    },
    "presets": presets,
    "validation": {
        "interaction_loo": metrics.get("metrics", {}).get("loo", {}),
        "interaction_loso": metrics.get("metrics", {}).get("loso", {}),
        "baselines": metrics.get("metrics", {}).get("baselines", {}),
        "rule_consistency": metrics.get("validation_metrics", {}).get("rule_consistency", {}),
        "prior222": metrics.get("validation_metrics", {}).get("prior222", {}),
        "scenario_checks": metrics.get("validation_metrics", {}).get("scenario_checks", []),
        "mc_convergence": metrics.get("validation_metrics", {}).get("mc_convergence", []),
    },
}

js = "/* 自动生成，请勿手改；源：04_模型/src/export_app_data.py */\n"
js += "(function(root){ root.APP_DATA = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "; })(typeof window!=='undefined'?window:globalThis);\n"
with open(os.path.join(OUT, "data.js"), "w", encoding="utf-8") as f:
    f.write(js)
print("wrote", os.path.join(OUT, "data.js"), len(js), "chars")
