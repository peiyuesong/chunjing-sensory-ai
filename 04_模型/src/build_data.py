# -*- coding: utf-8 -*-
"""构建「醇境·醇感智算」模型参数库。

所有数值均标注来源或证据等级：
- E1 可直接回测：有样本级感官/阈值/交互数据；
- E2 可校准：有汇总数据、方向性结论或标准方法；
- E3 仅作机制先验：受体、通道、计算或综述；
- P0 情景先验：基线感官分，非实测 panel 数据。

运行：python build_data.py
输出：data/*.json, data/*.csv
"""
import json, os, csv, math

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
os.makedirs(DATA, exist_ok=True)

def w(name, obj):
    with open(os.path.join(DATA, name), "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)

# ---------------------------------------------------------------- attributes
ATTRS = [
    # id, name, modality, baseline52, baseline39, sigma, emax, exploratory, desc
    ("aroma_fruity", "果香", "嗅觉", 6.20, 5.60, 0.55, 3.2, False, "酯类、果香、菠萝/苹果/香蕉"),
    ("aroma_floral", "花香", "嗅觉", 5.20, 4.80, 0.55, 3.0, False, "萜烯、苯乙醇、β-大马士酮"),
    ("aroma_sweet", "甜香", "嗅觉", 5.80, 5.50, 0.55, 3.0, False, "甜香、蜜香、香草/内酯"),
    ("aroma_roast", "焙烤/坚果香", "嗅觉", 4.80, 4.40, 0.55, 3.0, False, "吡嗪、糠醛、坚果、烘烤"),
    ("aroma_cellar", "窖香/酒香", "嗅觉", 6.80, 5.90, 0.60, 3.0, False, "窖香、陈香、酚类、乙醇感"),
    ("taste_sweet", "甜", "味觉", 5.60, 5.90, 0.50, 2.6, False, "多元醇、糖、甘氨酸、甜味增强"),
    ("taste_sour", "酸", "味觉", 4.80, 4.50, 0.50, 2.8, False, "pH、可滴定酸、乳酸/乙酸"),
    ("taste_bitter", "苦", "味觉", 4.60, 4.40, 0.50, 2.8, False, "TAS2R、高级醇、酚类、苦味肽"),
    ("taste_umami", "鲜", "味觉", 4.20, 4.00, 0.55, 2.8, False, "T1R1/T1R3、氨基酸、肽、核苷酸"),
    ("mouth_burn", "灼烧/刺激", "口感", 7.40, 5.60, 0.55, 3.4, False, "TRPV1/TRPA1、乙醇、酸、醛"),
    ("mouth_astringent", "涩", "口感", 5.20, 4.60, 0.55, 3.0, False, "多酚-唾液蛋白、乙醇、酸"),
    ("mouth_body", "醇厚/饱满", "口感", 6.90, 6.20, 0.60, 3.0, False, "kokumi、肽、多糖、酸、乙醇"),
]
attributes = [{
    "id": a[0], "name": a[1], "modality": a[2],
    "baseline": {"W52": a[3], "W39": a[4]},
    "sigma": a[5], "emax": a[6], "exploratory": a[7], "desc": a[8],
    "unit": "0-10 强度分",
} for a in ATTRS]
w("attributes.json", attributes)
ATTR_IDS = [a["id"] for a in attributes]
ATTR_NAME = {a["id"]: a["name"] for a in attributes}

# ---------------------------------------------------------------- compounds
# base: W52/W39 mg/L. 前 9 个来自《现代风味化学技术比较低度与高度五粮液的风味特征》
# 表 2（mg/100 mL ×10 换算为 mg/L）；其余为文献区间中值/区间，标 P0/E2。
COMPOUNDS = [
    dict(id="ethyl_hexanoate", name="己酸乙酯", en="Ethyl hexanoate", cas="123-66-0", cls="酯类",
         subcls="脂肪酸乙酯", base={"W52": 2086.2, "W39": 1836.1}, base_sigma=0.08,
         base_range=[1800, 2400], t_odor=1.11012, t_taste=500, t_mouth=1000, max_add=800,
         effects={"aroma_fruity": 1.0, "aroma_sweet": 0.5, "aroma_floral": 0.2, "aroma_cellar": 0.3,
                  "taste_sweet": 0.05, "taste_bitter": 0.05, "mouth_burn": 0.10,
                  "mouth_astringent": 0.05, "mouth_body": 0.30},
         receptors={"OR1G1": 0.6, "OR5M3": 0.2}, evidence="E1",
         source="S1;S2", note="五粮液第一骨架酯；53%乙醇阈值 1.110 mg/L"),
    dict(id="ethyl_acetate", name="乙酸乙酯", en="Ethyl acetate", cas="141-78-6", cls="酯类",
         subcls="脂肪酸乙酯", base={"W52": 859.3, "W39": 689.4}, base_sigma=0.08,
         base_range=[650, 1000], t_odor=363.84, t_taste=2000, t_mouth=3000, max_add=500,
         effects={"aroma_fruity": 0.8, "aroma_sweet": 0.3, "aroma_floral": 0.1, "aroma_cellar": 0.2,
                  "taste_sour": 0.10, "mouth_burn": 0.05, "mouth_body": 0.10},
         receptors={"OR1G1": 0.5}, evidence="E1", source="S1;S2", note="53%乙醇阈值 363.84 mg/L"),
    dict(id="ethyl_lactate", name="乳酸乙酯", en="Ethyl lactate", cas="97-64-3", cls="酯类",
         subcls="羟基酯", base={"W52": 720.6, "W39": 592.7}, base_sigma=0.08,
         base_range=[550, 850], t_odor=262.07, t_taste=1000, t_mouth=800, max_add=500,
         effects={"aroma_fruity": 0.4, "aroma_sweet": 0.5, "aroma_floral": 0.1, "aroma_roast": 0.1,
                  "aroma_cellar": 0.2, "taste_sour": 0.05, "taste_bitter": 0.10,
                  "mouth_astringent": 0.10, "mouth_body": 0.40},
         receptors={"OR1G1": 0.3}, evidence="E1", source="S1;S2", note="53%乙醇阈值 262.07 mg/L；可掩蔽吡嗪"),
    dict(id="ethyl_butyrate", name="丁酸乙酯", en="Ethyl butyrate", cas="105-54-4", cls="酯类",
         subcls="脂肪酸乙酯", base={"W52": 174.5, "W39": 143.4}, base_sigma=0.08,
         base_range=[130, 220], t_odor=1.4386, t_taste=50, t_mouth=200, max_add=100,
         effects={"aroma_fruity": 0.9, "aroma_sweet": 0.4, "aroma_floral": 0.1, "aroma_cellar": 0.1,
                  "taste_sour": 0.05, "taste_bitter": 0.05, "mouth_body": 0.20},
         receptors={"OR1G1": 0.7}, evidence="E1", source="S1;S2", note="53%乙醇阈值 1.439 mg/L"),
    dict(id="ethyl_valerate", name="戊酸乙酯", en="Ethyl valerate", cas="539-82-2", cls="酯类",
         subcls="脂肪酸乙酯", base={"W52": 12.0, "W39": 9.0}, base_sigma=0.25,
         base_range=[6, 20], t_odor=0.02, t_taste=100, t_mouth=300, max_add=50,
         effects={"aroma_fruity": 0.8, "aroma_sweet": 0.4, "aroma_floral": 0.2, "mouth_body": 0.2},
         receptors={"OR1G1": 0.6}, evidence="E2", source="S3", note="苹果香；阈值取文献量级"),
    dict(id="ethyl_octanoate", name="辛酸乙酯", en="Ethyl octanoate", cas="106-32-1", cls="酯类",
         subcls="脂肪酸乙酯", base={"W52": 20.0, "W39": 15.0}, base_sigma=0.25,
         base_range=[8, 35], t_odor=0.005, t_taste=200, t_mouth=300, max_add=50,
         effects={"aroma_fruity": 0.7, "aroma_floral": 0.3, "aroma_sweet": 0.3, "mouth_body": 0.2},
         receptors={"OR1G1": 0.4, "OR51E2": 0.3}, evidence="E2", source="S3", note="果香/花香，微量增效"),
    dict(id="ethyl_decanoate", name="癸酸乙酯", en="Ethyl decanoate", cas="110-38-3", cls="酯类",
         subcls="长链脂肪酸乙酯", base={"W52": 8.0, "W39": 6.0}, base_sigma=0.25,
         base_range=[3, 15], t_odor=0.012, t_taste=100, t_mouth=200, max_add=30,
         effects={"aroma_fruity": 0.5, "aroma_sweet": 0.3, "mouth_body": 0.30, "mouth_astringent": 0.05},
         receptors={"OR51E2": 0.5, "GPR120": 0.4}, evidence="E2", source="S3", note="长链酯；GPR120 仅作机制证据"),
    dict(id="tmp", name="三甲基吡嗪", en="Trimethylpyrazine", cas="14667-55-1", cls="吡嗪类",
         subcls="烷基吡嗪", base={"W52": 3.0, "W39": 2.0}, base_sigma=0.35,
         base_range=[0.5, 8], t_odor=20.49, t_taste=50, t_mouth=100, max_add=50,
         effects={"aroma_roast": 1.0, "aroma_sweet": 0.2, "aroma_cellar": 0.2,
                  "taste_bitter": 0.05, "mouth_body": 0.2},
         receptors={"OR5M3": 0.4, "OR1G1": 0.2}, evidence="E1", source="S4", note="53%乙醇阈值 20.49 mg/L；与不同酯交互方向不同"),
    dict(id="tetramethylpyrazine", name="四甲基吡嗪", en="Tetramethylpyrazine", cas="1124-11-4", cls="吡嗪类",
         subcls="烷基吡嗪", base={"W52": 1.5, "W39": 1.0}, base_sigma=0.35,
         base_range=[0.2, 4], t_odor=0.09, t_taste=20, t_mouth=50, max_add=20,
         effects={"aroma_roast": 0.8, "aroma_sweet": 0.2, "taste_bitter": 0.10, "mouth_body": 0.30},
         receptors={"OR5M3": 0.5}, evidence="E2", source="S4", note="46%乙醇阈值 80-100 µg/L"),
    dict(id="beta_damascenone", name="β-大马士酮", en="β-Damascenone", cas="23726-93-4", cls="萜烯类",
         subcls="降异戊二烯", base={"W52": 0.005, "W39": 0.004}, base_sigma=0.40,
         base_range=[0.001, 0.02], t_odor=0.000002, t_taste=1, t_mouth=5, max_add=0.05,
         effects={"aroma_floral": 0.9, "aroma_fruity": 0.8, "aroma_sweet": 0.7,
                  "aroma_roast": 0.1, "mouth_body": 0.1},
         receptors={"OR52": 0.8, "OR5M3": 0.1}, evidence="E2", source="S5", note="极低阈值；与β-紫罗兰酮/花香物协同"),
    dict(id="linalool", name="芳樟醇", en="Linalool", cas="78-70-6", cls="萜烯类",
         subcls="单萜醇", base={"W52": 2.0, "W39": 1.5}, base_sigma=0.30,
         base_range=[0.5, 5], t_odor=0.006, t_taste=100, t_mouth=200, max_add=20,
         effects={"aroma_floral": 1.0, "aroma_sweet": 0.3, "aroma_fruity": 0.2, "mouth_body": 0.1},
         receptors={"OR1G1": 0.7, "OR2AT4": 0.3}, evidence="E2", source="S5", note="花香/柑橘；可能调制TRPV1"),
    dict(id="geraniol", name="香叶醇", en="Geraniol", cas="106-24-1", cls="萜烯类",
         subcls="单萜醇", base={"W52": 0.5, "W39": 0.4}, base_sigma=0.30,
         base_range=[0.1, 2], t_odor=0.02, t_taste=100, t_mouth=200, max_add=10,
         effects={"aroma_floral": 1.0, "aroma_sweet": 0.4, "aroma_fruity": 0.2},
         receptors={"OR1G1": 0.6}, evidence="E2", source="S5", note="玫瑰香"),
    dict(id="four_ethylguaiacol", name="4-乙基愈创木酚", en="4-Ethylguaiacol", cas="2785-89-9", cls="酚类",
         subcls="挥发性酚", base={"W52": 2.0, "W39": 1.2}, base_sigma=0.35,
         base_range=[0.3, 6], t_odor=0.02, t_taste=5, t_mouth=20, max_add=10,
         effects={"aroma_cellar": 1.0, "aroma_roast": 0.5, "aroma_sweet": 0.2,
                  "taste_bitter": 0.20, "mouth_astringent": 0.30, "mouth_body": 0.2},
         receptors={"OR5M3": 0.7, "OR51E2": 0.2, "TAS2R14": 0.3, "TAS2R38": 0.2},
         evidence="E2", source="S5;S8", note="窖香/烟熏；高剂量涩苦风险"),
    dict(id="vanillin", name="香草醛", en="Vanillin", cas="121-33-5", cls="酚类",
         subcls="酚醛", base={"W52": 1.0, "W39": 0.7}, base_sigma=0.35,
         base_range=[0.2, 3], t_odor=0.2, t_taste=100, t_mouth=200, max_add=20,
         effects={"aroma_sweet": 1.0, "aroma_floral": 0.2, "aroma_cellar": 0.2,
                  "taste_bitter": 0.10, "mouth_body": 0.2},
         receptors={"OR5M3": 0.6, "OR1G1": 0.2, "TAS2R14": 0.2},
         evidence="E2", source="S5;S8", note="甜香/香草；与酯类可能协同"),
    dict(id="gamma_EVG", name="γ-谷氨酰-缬氨酰-甘氨酸", en="γ-Glu-Val-Gly", cas="388571-54-5", cls="kokumi肽",
         subcls="γ-谷氨酰肽", base={"W52": 0.0, "W39": 0.0}, base_sigma=0.0,
         base_range=[0, 0], t_odor=1000, t_taste=10, t_mouth=20, max_add=100,
         effects={"taste_umami": 0.40, "taste_sweet": 0.30, "mouth_body": 0.80},
         receptors={"CaSR": 1.0, "GPRC6A": 0.2}, evidence="E3", source="S6",
         note="CaSR 强激动剂；不贡献独立味质，主要增强厚度/持续感"),
    dict(id="glutamate", name="谷氨酸", en="L-Glutamate", cas="56-86-0", cls="氨基酸",
         subcls="酸性氨基酸", base={"W52": 80.0, "W39": 70.0}, base_sigma=0.30,
         base_range=[30, 200], t_odor=1000, t_taste=300, t_mouth=500, max_add=1000,
         effects={"taste_umami": 1.0, "taste_sweet": 0.2, "taste_sour": 0.1, "mouth_body": 0.40},
         receptors={"TAS1R1_TAS1R3": 1.0, "CaSR": 0.3, "mGluR4": 0.4}, evidence="E2", source="S7",
         note="鲜味主配体；与5'-核苷酸协同"),
    dict(id="aspartate", name="天冬氨酸", en="L-Aspartate", cas="56-84-8", cls="氨基酸",
         subcls="酸性氨基酸", base={"W52": 30.0, "W39": 25.0}, base_sigma=0.30,
         base_range=[10, 80], t_odor=1000, t_taste=500, t_mouth=800, max_add=500,
         effects={"taste_umami": 0.8, "taste_sour": 0.3, "mouth_body": 0.30},
         receptors={"TAS1R1_TAS1R3": 0.8}, evidence="E2", source="S7", note="鲜味/酸味氨基酸"),
    dict(id="glycine", name="甘氨酸", en="Glycine", cas="56-40-6", cls="氨基酸",
         subcls="甜味氨基酸", base={"W52": 20.0, "W39": 18.0}, base_sigma=0.30,
         base_range=[8, 50], t_odor=1000, t_taste=1000, t_mouth=1500, max_add=500,
         effects={"taste_sweet": 0.6, "taste_umami": 0.4, "mouth_body": 0.30},
         receptors={"TAS1R2_TAS1R3": 0.4, "TAS1R1_TAS1R3": 0.3}, evidence="E2", source="S7",
         note="甜味/鲜味氨基酸；高剂量有异味风险"),
    dict(id="lactic_acid", name="乳酸", en="Lactic acid", cas="50-21-5", cls="有机酸",
         subcls="羟基酸", base={"W52": 120.0, "W39": 100.0}, base_sigma=0.30,
         base_range=[50, 250], t_odor=1000, t_taste=100, t_mouth=200, max_add=500,
         effects={"taste_sour": 0.8, "taste_umami": 0.1, "taste_bitter": 0.05,
                  "mouth_astringent": 0.10, "mouth_body": 0.40},
         receptors={"ASIC1a": 0.6, "PKD2L1": 0.5}, evidence="E2", source="S9",
         note="酸味/醇厚；高剂量压果香"),
    dict(id="acetic_acid", name="乙酸", en="Acetic acid", cas="64-19-7", cls="有机酸",
         subcls="短链脂肪酸", base={"W52": 50.0, "W39": 40.0}, base_sigma=0.30,
         base_range=[20, 100], t_odor=100, t_taste=20, t_mouth=100, max_add=300,
         effects={"taste_sour": 1.0, "taste_bitter": 0.10, "mouth_burn": 0.40, "mouth_body": 0.10},
         receptors={"ASIC1a": 0.7, "TRPV1": 0.2}, evidence="E2", source="S9",
         note="酸味/刺激；过量尖酸"),
]
DOSE_DEFAULT = {
    "ethyl_hexanoate": 200, "ethyl_acetate": 150, "ethyl_lactate": 150, "ethyl_butyrate": 30,
    "ethyl_valerate": 5, "ethyl_octanoate": 5, "ethyl_decanoate": 3,
    "tmp": 10, "tetramethylpyrazine": 2, "beta_damascenone": 0.005,
    "linalool": 3, "geraniol": 2, "four_ethylguaiacol": 1, "vanillin": 2,
    "gamma_EVG": 30, "glutamate": 300, "aspartate": 150, "glycine": 200,
    "lactic_acid": 100, "acetic_acid": 30,
}
for c in COMPOUNDS:
    c["unit"] = "mg/L"
    c["dose_default"] = DOSE_DEFAULT.get(c["id"], round(min(c["max_add"] * 0.2, 10.0), 4))
w("compounds.json", COMPOUNDS)

# ---------------------------------------------------------------- extracts
EXTRACTS = [
    dict(id="chenpi", name="陈皮提取物", en="Citrus reticulata peel extract", part="果皮",
         dose_min=0.5, dose_max=5.0, dose_unit="g/L", unknown=0.35, batch_cv=0.25,
         effects={"aroma_fruity": 0.6, "aroma_floral": 0.4, "aroma_sweet": 0.2,
                  "taste_sour": 0.1, "taste_bitter": 0.5, "mouth_astringent": 0.4, "mouth_body": 0.2},
         markers=[{"name": "川陈皮素", "conc_mg_g": 1.0, "receptor": "TAS2R14"},
                  {"name": "橙皮苷", "conc_mg_g": 10.0, "receptor": "TAS2R14/TAS2R39"},
                  {"name": "柠檬苦素", "conc_mg_g": 0.3, "receptor": "TAS2R38"}],
         receptor={"TAS2R14": 0.5, "TAS2R38": 0.3}, evidence="E2", source="S10;S11",
         compliance="陈皮（橘皮）属食药物质目录；需核验原料基原、部位、提取溶剂与产品类别",
         note="柑橘香+苦/涩风险；候选剂量区间需先过合规闸门后再定"),
    dict(id="foshou", name="佛手提取物", en="Citrus medica var. sarcodactylis extract", part="果实",
         dose_min=0.5, dose_max=4.0, dose_unit="g/L", unknown=0.30, batch_cv=0.25,
         effects={"aroma_fruity": 0.7, "aroma_floral": 0.5, "aroma_sweet": 0.2,
                  "taste_bitter": 0.3, "mouth_astringent": 0.2, "mouth_body": 0.1},
         markers=[{"name": "柠檬烯", "conc_mg_g": 3.0, "receptor": "OR1G1"},
                  {"name": "佛手柑内酯", "conc_mg_g": 0.05, "receptor": "TAS2R14"}],
         receptor={"OR1G1": 0.4, "TAS2R14": 0.3}, evidence="E2", source="S10",
         compliance="佛手属食药物质目录；需核验具体制品与使用范围",
         note="清香/花香；苦味低于陈皮"),
    dict(id="shanzha", name="山楂提取物", en="Crataegus extract", part="果实",
         dose_min=1.0, dose_max=8.0, dose_unit="g/L", unknown=0.30, batch_cv=0.30,
         effects={"aroma_fruity": 0.5, "aroma_sweet": 0.1, "taste_sour": 0.9,
                  "taste_bitter": 0.2, "mouth_astringent": 0.7, "mouth_body": 0.2},
         markers=[{"name": "原花青素", "conc_mg_g": 25.0, "receptor": "唾液蛋白"},
                  {"name": "绿原酸", "conc_mg_g": 2.0, "receptor": "TAS2R14"}],
         receptor={"TAS2R14": 0.3, "protein_binding": 0.8}, evidence="E2", source="S10;S12",
         compliance="山楂属食药物质目录；注意酸度、色泽与涩感",
         note="酸/涩突出；适合低度酒但需控制剂量"),
    dict(id="luohanguo", name="罗汉果提取物", en="Siraitia grosvenorii extract", part="果实",
         dose_min=0.2, dose_max=2.0, dose_unit="g/L", unknown=0.20, batch_cv=0.20,
         effects={"aroma_sweet": 0.05, "taste_sweet": 1.0, "taste_bitter": -0.6,
                  "taste_umami": 0.2, "mouth_body": 0.2},
         markers=[{"name": "罗汉果苷V", "conc_mg_g": 40.0, "receptor": "TAS1R2/TAS1R3"}],
         receptor={"TAS1R2_TAS1R3": 0.8, "TAS2R14": -0.3}, evidence="E3", source="S10;S13",
         compliance="罗汉果属食药物质目录；甜苷剂量需按产品类别核验",
         note="甜味/掩苦；高剂量有后苦与药感"),
    dict(id="gouqi", name="枸杞提取物", en="Lycium barbarum extract", part="果实",
         dose_min=1.0, dose_max=6.0, dose_unit="g/L", unknown=0.35, batch_cv=0.25,
         effects={"aroma_fruity": 0.1, "taste_sweet": 0.4, "taste_umami": 0.3,
                  "taste_bitter": 0.1, "mouth_astringent": 0.2, "mouth_body": 0.6},
         markers=[{"name": "枸杞多糖", "conc_mg_g": 35.0, "receptor": "黏度/口感"},
                  {"name": "甜菜碱", "conc_mg_g": 5.0, "receptor": "TAS1R2/TAS1R3"}],
         receptor={"TAS1R2_TAS1R3": 0.3}, evidence="E3", source="S10",
         compliance="枸杞属食药物质目录；注意农残、重金属与色泽",
         note="醇厚/甘润；香气贡献弱，适合做口感改良"),
]
EXTRACT_DEFAULT = {"chenpi": 1.5, "foshou": 1.5, "shanzha": 3.0, "luohanguo": 0.8, "gouqi": 3.0}
for e in EXTRACTS:
    e["dose_default"] = EXTRACT_DEFAULT.get(e["id"], round(e["dose_min"] * 2.0, 2))
w("extracts.json", EXTRACTS)

# ---------------------------------------------------------------- specific pairs
PAIRS = [
    # a, b, attr, R, label, source, note
    ("tmp", "ethyl_acetate", "aroma_roast", 0.42, "synergy", "S4", "Feller R=0.26（协同）；OAV R=0.67（加成）；几何均值 0.42"),
    ("tmp", "ethyl_butyrate", "aroma_roast", 0.41, "synergy", "S4", "R=0.41，协同"),
    ("tmp", "ethyl_hexanoate", "aroma_roast", 0.66, "additive", "S4", "R=0.66，加成"),
    ("tmp", "ethyl_lactate", "aroma_roast", 1.30, "masking", "S4", "Feller R=1.55；OAV R=1.12；几何均值 1.30"),
    ("four_ethylguaiacol", "ethyl_hexanoate", "aroma_fruity", 1.10, "masking", "S8", "酚类掩蔽果香"),
    ("vanillin", "ethyl_hexanoate", "aroma_sweet", 0.85, "synergy", "S5", "甜香协同"),
    ("beta_damascenone", "linalool", "aroma_floral", 0.80, "synergy", "S5", "花香协同"),
    ("gamma_EVG", "glutamate", "taste_umami", 0.75, "synergy", "S6;S7", "kokumi 增强鲜味"),
    ("gamma_EVG", "ethyl_lactate", "mouth_body", 0.85, "synergy", "S6", "厚度增强"),
    ("lactic_acid", "ethyl_acetate", "aroma_fruity", 1.40, "masking", "S9", "乳酸对乙酸乙酯果香掩蔽率最高35%"),
    ("acetic_acid", "ethyl_acetate", "aroma_fruity", 1.35, "masking", "S9", "尖酸压低果香"),
    ("luohanguo", "four_ethylguaiacol", "taste_bitter", 0.60, "masking", "S13", "甜苷掩苦（机制演示）"),
]
pairs = [{"a": p[0], "b": p[1], "attr": p[2], "R": p[3], "label": p[4],
          "source": p[5], "note": p[6]} for p in PAIRS]
ASSUMPTION_PAIRS = {
    ("gamma_EVG", "glutamate"): "机制演示值：CaSR 增强鲜味，不是实测 R",
    ("gamma_EVG", "ethyl_lactate"): "机制演示值：kokumi 增强厚度，不是实测 R",
    ("luohanguo", "four_ethylguaiacol"): "机制演示值：甜苷掩苦，不是实测 R",
}
for p in pairs:
    p["kind"] = "assumption" if (p["a"], p["b"]) in ASSUMPTION_PAIRS else "literature"
    p["R_sd"] = 0.10
    if p["kind"] == "assumption":
        p["source"] = "assumption"
        p["note"] = ASSUMPTION_PAIRS[(p["a"], p["b"])]
# 方法间不一致时保留区间：OAV 与 S 曲线可能给出不同 R
R_OVERRIDE = {
    ("tmp", "ethyl_acetate"): (0.42, 0.18, "Feller R=0.26（协同）；OAV R=0.67（加成）；几何均值 0.42±0.18"),
    ("tmp", "ethyl_lactate"): (1.30, 0.18, "Feller R=1.55；OAV R=1.12；几何均值 1.30±0.18"),
    ("tmp", "ethyl_butyrate"): (0.41, 0.08, "OAV R=0.41；S曲线 R=0.21，协同稳健"),
    ("tmp", "ethyl_hexanoate"): (0.66, 0.10, "OAV R=0.66；S曲线 R=0.66，加成"),
}
for p in pairs:
    key = (p["a"], p["b"])
    if key in R_OVERRIDE:
        p["R"], p["R_sd"], p["note"] = R_OVERRIDE[key]
w("pairs.json", pairs)

# ---------------------------------------------------------------- validation cases
# 习酒 30 组二元（S14 表 4）：实际阈值、理论阈值、R、标签
XI = [
    ("乙酸乙酯", "丙硫醇", 71186.89, 128056.02, 0.56, "additive", 2, 1),
    ("乙酸丙酯", "丙硫醇", 16699.37, 8448.90, 1.98, "masking", 3, 1),
    ("丙酸乙酯", "丙硫醇", 93325.43, 52468.66, 1.78, "masking", 3, 1),
    ("丁酸乙酯", "丙硫醇", 26902.96, 31434.03, 0.86, "additive", 4, 1),
    ("己酸乙酯", "丙硫醇", 22382.06, 31203.26, 0.72, "additive", 6, 1),
    ("苯乙酸乙酯", "丙硫醇", 22599.56, 56428.69, 0.40, "synergy", 8, 1),
    ("乙酸乙酯", "二甲基三硫醚", 9126.41, 6201.55, 1.47, "masking", 2, 2),
    ("乙酸丙酯", "二甲基三硫醚", 168344.91, 188148.17, 0.89, "additive", 3, 2),
    ("丙酸乙酯", "二甲基三硫醚", 423058.09, 803711.16, 0.53, "additive", 3, 2),
    ("丁酸乙酯", "二甲基三硫醚", 1761.16, 390.48, 4.51, "masking", 4, 2),
    ("己酸乙酯", "二甲基三硫醚", 46.72, 118.80, 0.39, "synergy", 6, 2),
    ("苯乙酸乙酯", "二甲基三硫醚", 461.21, 639.15, 0.72, "additive", 8, 2),
    ("乙酸乙酯", "2-甲基-3-呋喃硫醇", 1188.23, 816.02, 1.46, "masking", 2, 3),
    ("丙酸乙酯", "2-甲基-3-呋喃硫醇", 5390.14, 13711.97, 0.39, "synergy", 3, 3),
    ("乙酸丙酯", "2-甲基-3-呋喃硫醇", 461.96, 852.90, 0.54, "additive", 3, 3),
    ("丁酸乙酯", "2-甲基-3-呋喃硫醇", 390.75, 498.65, 0.78, "additive", 4, 3),
    ("己酸乙酯", "2-甲基-3-呋喃硫醇", 439.24, 698.07, 0.63, "additive", 6, 3),
    ("苯乙酸乙酯", "2-甲基-3-呋喃硫醇", 1241.65, 726.61, 1.71, "masking", 8, 3),
    ("乙酸乙酯", "3-巯基己基乙酸酯", 6274.80, 3599.98, 1.74, "masking", 2, 4),
    ("乙酸丙酯", "3-巯基己基乙酸酯", 22977.35, 34922.07, 0.66, "additive", 3, 4),
    ("丙酸乙酯", "3-巯基己基乙酸酯", 168577.65, 214338.41, 0.79, "additive", 3, 4),
    ("丁酸乙酯", "3-巯基己基乙酸酯", 150210.40, 116359.01, 1.29, "masking", 4, 4),
    ("己酸乙酯", "3-巯基己基乙酸酯", 41419.04, 57358.79, 0.72, "additive", 6, 4),
    ("苯乙酸乙酯", "3-巯基己基乙酸酯", 36467.00, 26779.35, 1.36, "masking", 8, 4),
    ("乙酸乙酯", "3-巯基-1-己醇", 1600.66, 3775.72, 0.42, "synergy", 2, 5),
    ("乙酸丙酯", "3-巯基-1-己醇", 19883.83, 42963.53, 0.46, "synergy", 3, 5),
    ("丙酸乙酯", "3-巯基-1-己醇", 51617.86, 34056.50, 1.52, "masking", 3, 5),
    ("丁酸乙酯", "3-巯基-1-己醇", 12811.50, 17758.24, 0.72, "additive", 4, 5),
    ("己酸乙酯", "3-巯基-1-己醇", 12879.53, 19989.41, 0.64, "additive", 6, 5),
    ("苯乙酸乙酯", "3-巯基-1-己醇", 19045.83, 27612.14, 0.69, "additive", 8, 5),
]
cases = []
for i, (e, s, ta, tt, R, lab, ec, st) in enumerate(XI, 1):
    cases.append(dict(id=f"XI{i:02d}", study="习酒30组二元", a=e, b=s, a_class="酯类",
                      b_class="含硫化合物", t_actual=ta, t_theory=tt, R=R, label=lab,
                      ester_carbons=ec, sulfur_type=st, matrix="酱香型白酒", source="S14"))
# 三甲基吡嗪 4 组（S4）：R 来自 Feller/OAV；阈值与浓度见 source
TMP = [
    ("三甲基吡嗪", "乙酸乙酯", 0.26, "synergy", 0.43, 0.64),
    ("三甲基吡嗪", "丁酸乙酯", 0.21, "synergy", 79.40, 193.06),
    ("三甲基吡嗪", "己酸乙酯", 0.66, "additive", 99.37, 148.95),
    ("三甲基吡嗪", "乳酸乙酯", 1.55, "masking", 0.49, 0.44),
]
for i, (a, b, R, lab, oavt, oave) in enumerate(TMP, 1):
    cases.append(dict(id=f"TMP{i}", study="三甲基吡嗪×4酯", a=a, b=b, a_class="吡嗪类",
                      b_class="酯类", t_actual=None, t_theory=None, R=R, label=lab,
                      ester_carbons=None, sulfur_type=0, matrix="53%乙醇水溶液",
                      source="S4", oav_theory=oavt, oav_experiment=oave))
w("cases.json", cases)

# ---------------------------------------------------------------- matrix / crossmodal
matrix = {
    "abv": {"W52": 52.0, "W39": 39.0},
    "ethanol_density": 0.789,
    "threshold_ethanol_alpha": 5.0,
    "burn_per_abv": 0.185,
    "astringency_per_abv": 0.020,
    "body_per_abv": 0.015,
    "sweet_per_abv": -0.010,
    "temp_ref": 20.0,
    "temp_aroma_per_c": 0.035,
    "temp_burn_per_c": 0.030,
    "ph_ref": 4.5,
    "sour_per_ph": 0.45,
    "acid_masking_strength": 0.22,
    "nonvolatile_body": 0.12,
}
w("matrix.json", matrix)

crossmodal = {
    "aroma_to_taste": {
        "aroma_fruity": {"taste_sweet": 0.12, "taste_sour": -0.02, "taste_bitter": 0.03, "taste_umami": 0.02},
        "aroma_floral": {"taste_sweet": 0.08, "taste_sour": 0.00, "taste_bitter": 0.02, "taste_umami": 0.00},
        "aroma_sweet": {"taste_sweet": 0.10, "taste_sour": 0.00, "taste_bitter": 0.03, "taste_umami": 0.02},
        "aroma_roast": {"taste_sweet": 0.03, "taste_sour": 0.00, "taste_bitter": -0.02, "taste_umami": 0.08},
        "aroma_cellar": {"taste_sweet": 0.02, "taste_sour": 0.00, "taste_bitter": 0.02, "taste_umami": 0.06},
    },
    "taste_to_mouth": {
        "taste_sweet": {"mouth_body": 0.08, "mouth_burn": -0.03},
        "taste_sour": {"mouth_astringent": 0.05, "mouth_burn": 0.04},
        "taste_bitter": {"mouth_astringent": 0.10, "mouth_body": -0.02},
        "taste_umami": {"mouth_body": 0.10, "mouth_astringent": -0.02},
    },
    "kokumi_gain": {"taste_sweet": 0.12, "taste_umami": 0.15, "mouth_body": 0.20, "mouth_astringent": -0.03},
}
w("crossmodal.json", crossmodal)

# ---------------------------------------------------------------- receptors
RECEPTORS = [
    dict(id="OR51E2", name="OR51E2", family="嗅觉受体 OR", type="Class A GPCR",
         ligand="丙酸、短链脂肪酸", structure="PDB 8F76（2023，约3.1 Å）", role="羧酸类识别模板",
         evidence="E3", source="S15"),
    dict(id="OR5M3", name="OR5M3", family="嗅觉受体 OR", type="Class A GPCR",
         ligand="呋喃酮、愈创木酚、香草醛、吡嗪", structure="同源模型/AlphaFold", role="焙烤/甜香/烟熏",
         evidence="E3", source="S16"),
    dict(id="OR1G1", name="OR1G1", family="嗅觉受体 OR", type="Class A GPCR",
         ligand="宽谱：酯、醇、萜烯", structure="同源模型", role="果香/花香广谱受体",
         evidence="E3", source="S17"),
    dict(id="OR2AT4", name="OR2AT4", family="嗅觉受体 OR", type="Class A GPCR",
         ligand="檀香醇、木质香", structure="同源模型", role="木质/檀香",
         evidence="E3", source="S18"),
    dict(id="OR52", name="OR52 家族", family="嗅觉受体 OR", type="Class A GPCR",
         ligand="β-大马士酮", structure="同源模型", role="花香协同（机制假设）",
         evidence="E3", source="S19"),
    dict(id="TAS1R2_TAS1R3", name="TAS1R2/TAS1R3", family="味觉受体 T1R", type="Class C GPCR 异源二聚体",
         ligand="糖、甜味剂、甘氨酸、罗汉果苷", structure="2025 冷冻电镜（三氯蔗糖结合态）", role="甜味",
         evidence="E3", source="S20"),
    dict(id="TAS1R1_TAS1R3", name="TAS1R1/TAS1R3", family="味觉受体 T1R", type="Class C GPCR 异源二聚体",
         ligand="谷氨酸、天冬氨酸、5'-核苷酸", structure="同源模型/冷冻电镜", role="鲜味",
         evidence="E3", source="S21"),
    dict(id="TAS2R14", name="TAS2R14", family="苦味受体 TAS2R", type="Class A GPCR",
         ligand="川陈皮素、柚皮素、黄芩苷、绿原酸", structure="AlphaFold/同源模型", role="苦味（多配体）",
         evidence="E3", source="S10;S22"),
    dict(id="TAS2R38", name="TAS2R38", family="苦味受体 TAS2R", type="Class A GPCR",
         ligand="PROP/PTC、柠檬苦素", structure="AlphaFold/同源模型", role="苦味（个体差异大）",
         evidence="E3", source="S22"),
    dict(id="TAS2R10", name="TAS2R10", family="苦味受体 TAS2R", type="Class A GPCR",
         ligand="莲心碱、苦味生物碱", structure="AlphaFold/同源模型", role="苦味（生物碱）",
         evidence="E3", source="S22"),
    dict(id="TAS2R16", name="TAS2R16", family="苦味受体 TAS2R", type="Class A GPCR",
         ligand="β-葡萄糖苷、水杨苷", structure="AlphaFold/同源模型", role="苦味；可被鲜味物质抑制",
         evidence="E3", source="S23"),
    dict(id="CaSR", name="CaSR", family="kokumi 受体", type="Class C GPCR",
         ligand="γ-Glu-Val-Gly、Ca²⁺、氨基酸", structure="2025 冷冻电镜（γ-EVG 复合物，3.55 Å）", role="kokumi/厚度/持续感",
         evidence="E3", source="S24"),
    dict(id="GPRC6A", name="GPRC6A", family="kokumi 受体", type="Class C GPCR",
         ligand="鸟氨酸、碱性氨基酸", structure="同源模型", role="kokumi（第二受体）",
         evidence="E3", source="S25"),
    dict(id="TRPV1", name="TRPV1", family="三叉神经通道", type="TRP 离子通道（非 GPCR）",
         ligand="乙醇、辣椒素、酸、热", structure="冷冻电镜", role="灼烧/辛辣",
         evidence="E3", source="S26"),
    dict(id="TRPA1", name="TRPA1", family="三叉神经通道", type="TRP 离子通道（非 GPCR）",
         ligand="芥末油、丙烯醛、冷刺激", structure="冷冻电镜", role="刺麻/刺痛",
         evidence="E3", source="S27"),
    dict(id="TRPM5", name="TRPM5/TRPM4", family="味觉下游通道", type="TRP 离子通道（非 GPCR）",
         ligand="细胞内 Ca²⁺", structure="冷冻电镜", role="甜/苦/鲜共同下游，不作独立受体",
         evidence="E3", source="S28"),
    dict(id="GPR120", name="GPR120", family="脂肪感知", type="Class A GPCR",
         ligand="长链脂肪酸", structure="冷冻电镜", role="油脂感/醇厚（增强子，非独立触发器）",
         evidence="E3", source="S29"),
    dict(id="CD36", name="CD36", family="脂肪感知", type="清道夫受体（非 GPCR）",
         ligand="长链脂肪酸", structure="冷冻电镜", role="口腔脂肪感知",
         evidence="E3", source="S30"),
    dict(id="ASIC1a", name="ASIC1a/PKD2L1", family="酸味通道", type="离子通道（非 GPCR）",
         ligand="H⁺、有机酸", structure="冷冻电镜", role="酸味",
         evidence="E3", source="S31"),
    dict(id="protein_binding", name="唾液蛋白结合", family="涩感机制", type="胶体/界面（非受体）",
         ligand="多酚、单宁、乙醇", structure="—", role="涩感/收敛",
         evidence="E3", source="S12"),
]
w("receptors.json", RECEPTORS)

# ---------------------------------------------------------------- sources
SOURCES = [
    dict(id="S1", cite="彭智辅, 赵东, 郑佳, 等. 现代风味化学技术比较低度与高度五粮液的风味特征[J]. 酿酒科技, 2018(12): 1915-1920.", doi="", note="表2：35/39/45/52%vol 五粮液骨架成分 mg/100mL"),
    dict(id="S2", cite="范文来, 徐岩. 白酒风味物质研究进展[J]. 酿酒, 2011.", doi="", note="骨架成分与阈值背景"),
    dict(id="S3", cite="3种不同年份五粮液酒的关键香气成分分析[J]. 食品科学, 2017, 38(18): 126-131.", doi="10.7506/spkx1002-6630-201718020", note="30种香气物、FD、浓度"),
    dict(id="S4", cite="白酒中吡嗪类化合物分析及与酯的感知交互作用[J]. 现代食品科技, 2024, 40(11): 348-359.", doi="10.13982/j.mfst.1673-9078.2024.11.1141", note="TMP×4酯；53%乙醇阈值"),
    dict(id="S5", cite="Key aroma compounds and their perceptual interaction effects on floral note of Chinese Baijiu.", doi="", note="花香协同/β-大马士酮"),
    dict(id="S6", cite="Ohsu T, et al. Involvement of the calcium-sensing receptor in human taste perception. J Biol Chem, 2010.", doi="", note="CaSR/γ-EVG kokumi"),
    dict(id="S7", cite="Advances in structure-activity relationships of food-derived umami peptides.", doi="", note="T1R1/T1R3 鲜味"),
    dict(id="S8", cite="Influences of Non-Volatile Components on the Aroma of Strong-Aroma Baijiu by GC-O.", doi="", note="Rec A/Rec B 非挥发物"),
    dict(id="S9", cite="Impact of Alcohol Content on Alcohol–Ester Interactions in Qingxiangxing Baijiu. Foods, 2025.", doi="10.3390/foods14244290", note="16组醇-酯掩蔽；42% vs 53%"),
    dict(id="S10", cite="中药苦味呈现机制、掩味技术及其评价方法研究进展[J]. 中草药, 2024.", doi="", note="陈皮/佛手/山楂/枸杞；TAS2R配体"),
    dict(id="S11", cite="BitterDB 2024 update on bitter ligands and taste receptors.", doi="", note="TAS2R配体库"),
    dict(id="S12", cite="Linking astringency and bitterness perception to oral physiology.", doi="10.1016/j.foodqual.2025.105805", note="唾液/涩感"),
    dict(id="S13", cite="A review on natural sweeteners, sweet taste modulators and bitter masking compounds.", doi="", note="罗汉果苷/甜味抑制苦味"),
    dict(id="S14", cite="基于GC-O、OAV及Feller加和模型对酱香型习酒特征香气成分的分析[J]. 食品科学, 2023.", doi="", note="表4：30组酯-含硫化合物"),
    dict(id="S15", cite="Billesbølle C B, et al. Structural basis of odorant recognition by a human odorant receptor. Nature, 2023.", doi="10.1038/s41586-023-05798-4", note="OR51E2/8F76"),
    dict(id="S16", cite="A sensory-computational framework to decipher and predict binary aroma interactions.", doi="10.1016/j.fochx.2026.103806", note="OR5M3/呋喃酮体系"),
    dict(id="S17", cite="How broadly tuned olfactory receptors equally recognize their agonists: human OR1G1.", doi="", note="OR1G1 广谱"),
    dict(id="S18", cite="OR2AT4 sandalwood receptor", doi="", note="OR2AT4"),
    dict(id="S19", cite="Sweet Aroma Synergistic Enhancement Mechanism of β-Damascenone in Dry Red Wine.", doi="", note="β-大马士酮协同"),
    dict(id="S20", cite="Structure and activation mechanism of human sweet taste receptor. Nature, 2025.", doi="10.1038/s41586-025-09302-6", note="TAS1R2/TAS1R3 结构"),
    dict(id="S21", cite="Pharmacology of the umami taste receptor.", doi="", note="T1R1/T1R3"),
    dict(id="S22", cite="Bitter taste receptor research comes of age: from characterization to modulation of TAS2Rs.", doi="", note="TAS2R"),
    dict(id="S23", cite="Suppression of hTAS2R16 signaling by umami substances.", doi="", note="鲜味抑制苦味"),
    dict(id="S24", cite="Cryo-EM structure of the calcium-sensing receptor complexed with kokumi substance γ-glutamyl-valyl-glycine.", doi="10.1038/s41598-025-87999-1", note="CaSR/γ-EVG 3.55 Å"),
    dict(id="S25", cite="GPRC6A as a second kokumi receptor.", doi="", note="GPRC6A"),
    dict(id="S26", cite="Trevisani M, et al. Ethanol elicits and potentiates nociceptor responses via the vanilloid receptor-1. Nat Neurosci, 2002.", doi="", note="TRPV1/乙醇"),
    dict(id="S27", cite="Schwann cells expressing nociceptive channel TRPA1 orchestrate ethanol-evoked neuropathic pain.", doi="", note="TRPA1/乙醇"),
    dict(id="S28", cite="Dutta Banik D, et al. TRPM4 and TRPM5 are both required for normal signaling in taste receptor cells. PNAS, 2018.", doi="", note="TRPM4/5"),
    dict(id="S29", cite="G protein-coupled receptors in human fat taste perception.", doi="", note="GPR120/CD36"),
    dict(id="S30", cite="Rôle de CD36 lingual dans la perception orosensorielle des lipides.", doi="", note="CD36"),
    dict(id="S31", cite="The receptors and cells for mammalian taste. Nature, 2006.", doi="", note="酸/咸通道"),
    dict(id="S32", cite="Ma Y, et al. 222 binary mixtures of key odorants. Food Chemistry, 2021, 353: 129483.", doi="10.1016/j.foodchem.2021.129483", note="54.3/44.8/0.9；73.9/21.7"),
    dict(id="S33", cite="四川省大学生酒类创新创意大赛酒类创新赛道方案（附件3）.", doi="", note="赛道定位、10页说明书格式、评分规则"),
    dict(id="S34", cite="GB 2760—2024 食品安全国家标准 食品添加剂使用标准.", doi="", note="合规查询"),
    dict(id="S35", cite="GB/T 17204—2021 饮料酒术语和分类.", doi="", note="露酒/配制酒分类"),
    dict(id="S36", cite="宜宾产区五粮浓香型白酒风味轮构建及不同浓香型白酒感官差异的解析[J]. 食品与发酵工业, 2024.", doi="10.13995/j.cnki.11-1802/ts.044282", note="95项风味轮术语"),
    dict(id="S37", cite="全二维气相色谱飞行时间质谱解析五粮液原酒中挥发性组分的特征研究[J]. 酿酒科技, 2022.", doi="10.13746/j.njkj.2022198", note="513种挥发物"),
    dict(id="S38", cite="五粮液原酒GC-O/AEDA：132个气味区域、126种鉴定物质.", doi="10.1021/jf052635t", note="FD"),
]
w("sources.json", SOURCES)

# ---------------------------------------------------------------- CSV exports for reading
def dump_csv(name, rows, fields):
    with open(os.path.join(DATA, name), "w", encoding="utf-8-sig", newline="") as f:
        wr = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        wr.writeheader()
        for r in rows:
            wr.writerow(r)

dump_csv("attributes.csv", attributes, ["id", "name", "modality", "baseline", "sigma", "emax", "exploratory", "desc"])
dump_csv("compounds.csv", [{
    "id": c["id"], "name": c["name"], "en": c["en"], "cas": c["cas"], "cls": c["cls"],
    "W52": c["base"]["W52"], "W39": c["base"]["W39"], "t_odor": c["t_odor"],
    "t_taste": c["t_taste"], "t_mouth": c["t_mouth"], "max_add": c["max_add"],
    "evidence": c["evidence"], "note": c["note"],
} for c in COMPOUNDS], ["id", "name", "en", "cas", "cls", "W52", "W39", "t_odor", "t_taste", "t_mouth", "max_add", "evidence", "note"])
dump_csv("cases.csv", cases, ["id", "study", "a", "b", "a_class", "b_class", "t_actual", "t_theory", "R", "label", "matrix", "source"])
dump_csv("extracts.csv", [{
    "id": e["id"], "name": e["name"], "part": e["part"], "dose_min": e["dose_min"], "dose_max": e["dose_max"],
    "unknown": e["unknown"], "batch_cv": e["batch_cv"], "evidence": e["evidence"], "compliance": e["compliance"],
} for e in EXTRACTS], ["id", "name", "part", "dose_min", "dose_max", "unknown", "batch_cv", "evidence", "compliance"])

manifest = {
    "version": "0.1.0",
    "name": "醇境·醇感智算",
    "generated": "2026-11-14",
    "attributes": len(attributes),
    "compounds": len(COMPOUNDS),
    "extracts": len(EXTRACTS),
    "pairs": len(pairs),
    "cases": len(cases),
    "note": "E1/E2/E3/P0 证据分级见 README；基线感官分为情景先验，不是实测 panel 数据",
}
w("manifest.json", manifest)
print("OK", manifest)
