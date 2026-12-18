# -*- coding: utf-8 -*-
"""醇境·醇感智算 —— 核心感官增量模型 v0.1

结构：
  基酒状态 x0 -> 单体剂量-反应 f -> 二元交互 g -> 基质校正 h -> 跨模态 k -> 输出 y
  y_k = y0_k + sum_j f_kj + sum_{j<l} g_kjl + h_k + k_k + eps

设计原则：
  1) 只预测“相对基酒的增量”，不预测绝对品质/喜好；
  2) 交互层是一等公民，特定组合优先于类别先验；
  3) GPCR/通道/唾液机制只作为可解释特征与机制分解，不替代感官标签；
  4) 所有输出带蒙特卡洛区间、交互类别概率、证据等级与域外警告。
"""
from __future__ import annotations
import json, math, os, copy
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

# 类别先验：R = 实验阈值 / 理论阈值；R<0.5 协同，0.5-1 加成，>1 掩蔽
CLASS_PRIOR = {
    ("酯类", "酯类"): (0.94, "aroma_fruity"),
    ("酯类", "吡嗪类"): (0.86, "aroma_roast"),
    ("酯类", "萜烯类"): (0.84, "aroma_floral"),
    ("酯类", "酚类"): (1.10, "aroma_fruity"),
    ("酯类", "有机酸"): (1.45, "aroma_fruity"),
    ("酯类", "氨基酸"): (0.96, "mouth_body"),
    ("酯类", "kokumi肽"): (0.90, "mouth_body"),
    ("吡嗪类", "吡嗪类"): (0.90, "aroma_roast"),
    ("吡嗪类", "萜烯类"): (0.95, "aroma_roast"),
    ("吡嗪类", "酚类"): (1.05, "aroma_roast"),
    ("萜烯类", "萜烯类"): (0.84, "aroma_floral"),
    ("萜烯类", "酚类"): (1.05, "aroma_floral"),
    ("酚类", "酚类"): (1.04, "aroma_cellar"),
    ("酚类", "有机酸"): (1.08, "aroma_cellar"),
    ("有机酸", "有机酸"): (1.00, "taste_sour"),
    ("有机酸", "氨基酸"): (0.95, "taste_umami"),
    ("氨基酸", "氨基酸"): (0.94, "taste_umami"),
    ("kokumi肽", "氨基酸"): (0.80, "taste_umami"),
    ("kokumi肽", "有机酸"): (0.95, "mouth_body"),
    ("kokumi肽", "酚类"): (0.90, "mouth_body"),
}
DEFAULT_PRIOR = (1.00, None)

# 提取物类别先验（提取物 id -> 与化合物类别的 R）
EXTRACT_PRIOR = {
    "chenpi": {"酯类": 1.05, "酚类": 0.98, "萜烯类": 0.98, "有机酸": 1.04, "吡嗪类": 1.00},
    "foshou": {"酯类": 0.98, "酚类": 1.00, "萜烯类": 0.94, "有机酸": 1.02, "吡嗪类": 0.98},
    "shanzha": {"酯类": 1.15, "酚类": 1.05, "萜烯类": 1.05, "有机酸": 0.96, "吡嗪类": 1.06},
    "luohanguo": {"酯类": 0.98, "酚类": 0.70, "萜烯类": 0.96, "有机酸": 1.00, "吡嗪类": 0.92},
    "gouqi": {"酯类": 0.96, "酚类": 0.98, "萜烯类": 0.98, "有机酸": 0.92, "吡嗪类": 0.98},
}

# 属性 -> 证据/机制家族
ATTR_FAMILY = {
    "aroma_fruity": "OR", "aroma_floral": "OR", "aroma_sweet": "OR",
    "aroma_roast": "OR", "aroma_cellar": "OR",
    "taste_sweet": "TAS1R", "taste_umami": "TAS1R/CaSR",
    "taste_sour": "ASIC/PKD", "taste_bitter": "TAS2R",
    "mouth_burn": "TRPV1/TRPA1", "mouth_astringent": "唾液蛋白",
    "mouth_body": "CaSR/基质",
}

@dataclass
class Entity:
    id: str
    name: str
    kind: str  # compound / extract
    cls: str
    effects: Dict[str, float]
    t_odor: float = 1e9
    t_taste: float = 1e9
    t_mouth: float = 1e9
    max_add: float = 0.0
    base: Dict[str, float] = field(default_factory=dict)
    base_sigma: float = 0.0
    base_range: Optional[List[float]] = None
    dose_min: float = 0.0
    dose_max: float = 0.0
    dose_default: float = 0.0
    batch_cv: float = 0.0
    unknown: float = 0.0
    receptors: Dict[str, float] = field(default_factory=dict)
    evidence: str = "E3"
    source: str = ""
    note: str = ""
    compliance: str = ""
    markers: List[dict] = field(default_factory=list)

class SensoryModel:
    def __init__(self, data_dir: str = DATA, seed: int = 20261114):
        self.data_dir = data_dir
        self.rng = np.random.default_rng(seed)
        self.attributes = self._load("attributes.json")
        self.attr_ids = [a["id"] for a in self.attributes]
        self.attr = {a["id"]: a for a in self.attributes}
        self.compounds = self._load("compounds.json")
        self.extracts = self._load("extracts.json")
        self.pairs = self._load("pairs.json")
        self.matrix = self._load("matrix.json")
        self.crossmodal = self._load("crossmodal.json")
        self.cases = self._load("cases.json")
        self.entities: Dict[str, Entity] = {}
        for c in self.compounds:
            self.entities[c["id"]] = Entity(
                id=c["id"], name=c["name"], kind="compound", cls=c["cls"],
                effects=c["effects"], t_odor=c["t_odor"], t_taste=c["t_taste"], t_mouth=c["t_mouth"],
                max_add=c["max_add"], base=c["base"], base_sigma=c["base_sigma"],
                base_range=c.get("base_range"), dose_default=c.get("dose_default", 0.0),
                receptors=c.get("receptors", {}),
                evidence=c["evidence"], source=c["source"], note=c["note"])
        for e in self.extracts:
            self.entities[e["id"]] = Entity(
                id=e["id"], name=e["name"], kind="extract", cls="提取物",
                effects=e["effects"], dose_min=e["dose_min"], dose_max=e["dose_max"],
                dose_default=e.get("dose_default", e["dose_min"] * 2.0),
                batch_cv=e["batch_cv"], unknown=e["unknown"], receptors=e.get("receptor", {}),
                evidence=e["evidence"], source=e["source"], note=e["note"],
                compliance=e["compliance"], markers=e.get("markers", []))
        # 特定组合索引（双向）
        self.pair_index = {}
        for p in self.pairs:
            self.pair_index[(p["a"], p["b"])] = p
            self.pair_index[(p["b"], p["a"])] = p
        self.RESP_K = 2.0          # tanh 响应斜率
        self._current_abv = 52.0
        self.INTERACTION_SCALE = 0.90
        self.PAIR_SIGMA_SPECIFIC = 0.10
        self.PAIR_SIGMA_CLASS = 0.22
        self.PANEL_SIGMA = 0.28
        self.BASE_SIGMA = 0.45

    def _load(self, name):
        with open(os.path.join(self.data_dir, name), "r", encoding="utf-8") as f:
            return json.load(f)

    # ------------------------------------------------------------ base state
    def base_concentration(self, e: Entity, scenario: str, rng=None) -> float:
        rng = rng or self.rng
        if e.kind != "compound":
            return 0.0
        c = e.base.get(scenario, 0.0)
        if c <= 0:
            return 0.0
        if e.base_range and e.base_range[0] > 0 and e.base_range[1] > e.base_range[0]:
            lo, hi = e.base_range
            # 以表中值为中心，在区间内对数正态采样；表值精度高时收窄
            span = math.log(hi / lo) / 2.0
            return float(c * math.exp(rng.normal(0, min(span / 2.0, 0.35))))
        return float(max(0.0, c * math.exp(rng.normal(0, e.base_sigma))))

    def baseline(self, scenario: str, rng=None) -> Dict[str, float]:
        rng = rng or self.rng
        return {a: float(self.attr[a]["baseline"][scenario] + rng.normal(0, self.BASE_SIGMA))
                for a in self.attr_ids}

    # ------------------------------------------------------------ single effect
    def _threshold(self, e: Entity, attr: str) -> float:
        abv = getattr(self, "_current_abv", 52.0)
        if attr.startswith("aroma"):
            base = max(e.t_odor, 1e-12)
            factor = math.exp(5.0 * (abv - 52.0) / 100.0)
        elif attr.startswith("taste"):
            base = max(e.t_taste, 1e-12)
            factor = math.exp(1.5 * (abv - 52.0) / 100.0)
        else:
            base = max(e.t_mouth, 1e-12)
            factor = math.exp(0.5 * (abv - 52.0) / 100.0)
        return max(base * factor, 1e-12)

    def single_effect(self, e: Entity, c0: float, dose: float, attr: str) -> float:
        """单体从 c0 增加到 c0+dose 对属性 attr 的增量（0-10 分）。"""
        eff = e.effects.get(attr, 0.0)
        if abs(eff) < 1e-9:
            return 0.0
        T = self._threshold(e, attr)
        o0 = max(c0, 0.0) / T
        o1 = max(c0 + dose, 0.0) / T
        delta = math.log10(1.0 + o1) - math.log10(1.0 + o0)
        emax = self.attr[attr]["emax"]
        return float(emax * eff * math.tanh(self.RESP_K * delta))

    def perceptual_weight(self, e: Entity, c0: float, attr: str) -> float:
        """基酒中已有成分在 attr 上的感知权重（非增量），用于“添加物 × 基酒”交互。"""
        eff = abs(e.effects.get(attr, 0.0))
        if eff < 1e-9:
            return 0.0
        T = self._threshold(e, attr)
        o = max(c0, 0.0) / T
        emax = self.attr[attr]["emax"]
        return float(emax * eff * math.tanh(self.RESP_K * math.log10(1.0 + o)) * 0.55)

    # ------------------------------------------------------------ interaction
    def generic_R(self, rng) -> float:
        """通用未知组合先验：按 222 组开放数据校准（54.3% 独立、44.8% 掩蔽、0.9% 协同）。"""
        u = rng.random()
        if u < 0.543:
            return 1.0
        if u < 0.991:
            return float(math.exp(rng.normal(math.log(1.30), 0.10)))
        return float(math.exp(rng.normal(math.log(0.65), 0.10)))

    def pair_R(self, a: Entity, b: Entity, attr: Optional[str] = None, rng=None) -> Tuple[float, str, str]:
        """返回 (R, target_attr, source)。R<1 协同/加成，>1 掩蔽。"""
        rng = rng or self.rng
        p = self.pair_index.get((a.id, b.id))
        if p is not None:
            sigma = p.get("R_sd", self.PAIR_SIGMA_SPECIFIC)
            R = float(p["R"] * math.exp(rng.normal(0, sigma)))
            return max(0.2, min(3.0, R)), p["attr"], "specific:" + p.get("source", "")
        # 类别先验
        known = False
        if a.kind == "extract" or b.kind == "extract":
            ex, co = (a, b) if a.kind == "extract" else (b, a)
            tab = EXTRACT_PRIOR.get(ex.id, {})
            R0 = tab.get(co.cls, 1.0)
            src = "extract-prior"
            known = co.cls in tab
        else:
            key = (a.cls, b.cls) if (a.cls, b.cls) in CLASS_PRIOR else ((b.cls, a.cls) if (b.cls, a.cls) in CLASS_PRIOR else None)
            if key:
                R0 = CLASS_PRIOR[key][0]
                src = "class-prior"
                known = True
            else:
                R0 = 1.0
                src = "generic-222"
        # 若调用方指定 attr，优先；否则按效应乘积选
        if attr is None:
            best, bestv = None, -1.0
            for k in self.attr_ids:
                v = abs(a.effects.get(k, 0.0) * b.effects.get(k, 0.0))
                if v > bestv:
                    best, bestv = k, v
            attr = best or "aroma_fruity"
        if not known:
            return max(0.2, min(3.0, self.generic_R(rng))), attr, src
        R = float(R0 * math.exp(rng.normal(0, self.PAIR_SIGMA_CLASS)))
        return max(0.2, min(3.0, R)), attr, src

    @staticmethod
    def R_to_label(R: float) -> str:
        if R < 0.5:
            return "synergy"
        if R <= 1.0:
            return "additive"
        return "masking"

    def interaction_contribution(self, f_a: float, f_b: float, R: float, base_pair: bool = False) -> float:
        """由 R 计算交互对目标属性的增量。f_a 为目标属性上的效应，f_b 为另一方的感知权重。"""
        I = max(-0.60, min(0.60, (1.0 - R) * self.INTERACTION_SCALE))
        if abs(I) < 1e-6:
            return 0.0
        if I > 0:  # 协同/加成
            g = I * math.sqrt(max(0.0, abs(f_a) * abs(f_b)))
            if f_a * f_b < 0:
                return 0.0
            if base_pair:
                g *= 0.55
            return g
        # 掩蔽：削弱目标一方
        g = -abs(I) * min(abs(f_a), abs(f_b))
        if base_pair:
            g *= 0.65
        return g

    def presence(self, e: Entity, c0: float, dose: float, attr: str) -> float:
        """实体在 attr 上的“感知存在量”：添加物用增量，基酒成分用感知权重。"""
        if dose > 0:
            return abs(self.single_effect(e, c0, dose, attr))
        return self.perceptual_weight(e, c0, attr)

    def partner_weight(self, e: Entity, c0: float, dose: float, attr: str) -> float:
        """交互搭档的总体感知强度：只在同一模态内取值；酸对香气作为跨模态例外。"""
        modality = attr.split("_")[0]
        vals = []
        for a in self.attr_ids:
            if a.split("_")[0] != modality:
                continue
            vals.append(abs(self.single_effect(e, c0, dose, a)) if dose > 0 else self.perceptual_weight(e, c0, a))
        m = max(vals) if vals else 0.0
        if modality == "aroma" and e.cls == "有机酸":
            v = abs(self.single_effect(e, c0, dose, "taste_sour")) if dose > 0 else self.perceptual_weight(e, c0, "taste_sour")
            m = max(m, v)
        return m

    # ------------------------------------------------------------ matrix
    def matrix_delta(self, additions: List[dict]) -> Dict[str, float]:
        acid = 0.0
        polyphenol = 0.0
        polysaccharide = 0.0
        for ad in additions:
            e = self.entities[ad["id"]]
            if e.kind == "compound":
                if e.id in ("lactic_acid", "acetic_acid"):
                    acid += ad["dose"]
            else:
                if e.id == "shanzha":
                    acid += 0.35 * ad["dose"] * 1000.0 / 1000.0  # g/L -> 等效酸度
                    polyphenol += ad["dose"] * 25.0
                elif e.id == "chenpi":
                    polyphenol += ad["dose"] * 6.0
                elif e.id == "fushou":
                    polyphenol += ad["dose"] * 2.0
                elif e.id == "gouqi":
                    polysaccharide += ad["dose"] * 35.0
        d = {}
        d["taste_sour"] = 0.30 * math.log10(1.0 + acid / 100.0) + 0.15 * math.log10(1.0 + polyphenol / 100.0)
        d["mouth_burn"] = min(0.45, 0.18 * math.log10(1.0 + acid / 100.0))
        d["mouth_astringent"] = 0.22 * math.log10(1.0 + polyphenol / 80.0) + 0.08 * math.log10(1.0 + acid / 100.0)
        d["mouth_body"] = 0.16 * math.log10(1.0 + acid / 100.0) + 0.10 * math.log10(1.0 + polysaccharide / 100.0)
        return d

    # ------------------------------------------------------------ predict
    def predict(self, scenario: str, additions: List[dict], n_mc: int = 1, seed: Optional[int] = None) -> dict:
        """additions: [{"id": "tmp", "dose": 20}, ...]；提取物 dose 单位 g/L。"""
        if n_mc <= 1:
            rng = np.random.default_rng(seed) if seed is not None else self.rng
            return self._predict_once(scenario, additions, rng, mc=False)
        rng = np.random.default_rng(seed) if seed is not None else self.rng
        runs = [self._predict_once(scenario, additions, rng, mc=True) for _ in range(n_mc)]
        return self._aggregate(runs, scenario, additions)

    def _predict_once(self, scenario: str, additions: List[dict], rng, mc: bool) -> dict:
        self._current_abv = 52.0 if scenario == "W52" else 39.0
        # 1) 基酒状态
        c0 = {e.id: self.base_concentration(e, scenario, rng) for e in self.entities.values() if e.kind == "compound"}
        y0 = self.baseline(scenario, rng)
        delta = {a: 0.0 for a in self.attr_ids}
        contributions = {a: [] for a in self.attr_ids}

        # 2) 单体主效应
        f_add = {}  # (id, attr) -> f
        for ad in additions:
            e = self.entities[ad["id"]]
            dose = float(ad["dose"])
            if e.kind == "extract":
                # 提取物饱和曲线
                x = max(0.0, dose / max(e.dose_max, 1e-9))
                sat = (x ** 0.7) / (x ** 0.7 + 0.28 ** 0.7) if x > 0 else 0.0
                dose_eff = dose * math.exp(rng.normal(0, e.batch_cv)) if mc else dose
                x2 = max(0.0, dose_eff / max(e.dose_max, 1e-9))
                sat = (x2 ** 0.7) / (x2 ** 0.7 + 0.28 ** 0.7) if x2 > 0 else 0.0
                for a in self.attr_ids:
                    eff = e.effects.get(a, 0.0)
                    if abs(eff) < 1e-9:
                        continue
                    if mc and e.unknown > 0:
                        eff *= 1.0 + rng.normal(0, 0.35 * e.unknown)
                    f = self.attr[a]["emax"] * eff * sat
                    f_add[(e.id, a)] = f
                    delta[a] += f
                    contributions[a].append({"id": e.id, "name": e.name, "value": f, "kind": "extract"})
                continue
            c = c0.get(e.id, 0.0)
            for a in self.attr_ids:
                eff = e.effects.get(a, 0.0)
                if abs(eff) < 1e-9:
                    continue
                if mc:
                    eff_s = eff * (1.0 + rng.normal(0, 0.08))
                else:
                    eff_s = eff
                # 临时替换 effects 以采样效能
                old = e.effects.get(a, 0.0)
                e.effects[a] = eff_s
                f = self.single_effect(e, c, dose, a)
                e.effects[a] = old
                f_add[(e.id, a)] = f
                delta[a] += f
                contributions[a].append({"id": e.id, "name": e.name, "value": f, "kind": "compound"})

        # 3) 二元交互：添加-添加 + 添加-基酒活跃成分
        add_dose = {ad["id"]: float(ad["dose"]) for ad in additions}
        active_base = []
        for e in self.entities.values():
            if e.kind != "compound" or e.id in add_dose:
                continue
            o = max((c0.get(e.id, 0.0) / self._threshold(e, a)) for a in self.attr_ids)
            if o > 0.25:
                active_base.append(e)
        active_base = active_base[:16]
        pair_terms = []

        def add_pair(ea: Entity, eb: Entity, base_pair: bool):
            R, attr, src = self.pair_R(ea, eb, rng=rng)
            da, db = add_dose.get(ea.id, 0.0), add_dose.get(eb.id, 0.0)
            pa = self.presence(ea, c0.get(ea.id, 0.0), da, attr)
            pb = self.presence(eb, c0.get(eb.id, 0.0), db, attr)
            if pa < 1e-6 and pb < 1e-6:
                return
            if pa >= pb and pa > 1e-6:
                target = pa
                partner = self.partner_weight(eb, c0.get(eb.id, 0.0), db, attr)
            else:
                target = pb
                partner = self.partner_weight(ea, c0.get(ea.id, 0.0), da, attr)
            if target < 1e-6 or partner < 1e-6:
                return
            g = self.interaction_contribution(target, partner, R, base_pair=base_pair)
            if abs(g) < 0.005:
                return
            delta[attr] += g
            pair_terms.append({"a": ea.name, "b": eb.name, "attr": attr, "R": R,
                               "label": self.R_to_label(R), "g": g, "src": src + ("/base" if base_pair else "")})
            contributions[attr].append({"id": f"pair:{ea.id}+{eb.id}", "name": f"{ea.name}×{eb.name}",
                                         "value": g, "kind": "interaction"})

        for i in range(len(additions)):
            for j in range(i + 1, len(additions)):
                add_pair(self.entities[additions[i]["id"]], self.entities[additions[j]["id"]], False)
        for ad in additions:
            ea = self.entities[ad["id"]]
            for eb in active_base:
                add_pair(ea, eb, True)

        # 4) 基质校正
        md = self.matrix_delta(additions)
        for a, v in md.items():
            delta[a] += v
            if abs(v) > 0.02:
                contributions[a].append({"id": "matrix", "name": "基质校正", "value": v, "kind": "matrix"})

        # 5) 跨模态
        aroma_d = {a: delta[a] for a in self.attr_ids if a.startswith("aroma")}
        for a, v in aroma_d.items():
            for t, c in self.crossmodal["aroma_to_taste"].get(a, {}).items():
                delta[t] += c * v
        taste_d = {a: delta[a] for a in self.attr_ids if a.startswith("taste")}
        for a, v in taste_d.items():
            for m, c in self.crossmodal["taste_to_mouth"].get(a, {}).items():
                delta[m] += c * v
        # kokumi 增益
        kok = 0.0
        for ad in additions:
            e = self.entities[ad["id"]]
            if e.receptors.get("CaSR", 0) > 0:
                kok += e.receptors.get("CaSR", 0) * min(1.0, ad["dose"] / max(e.max_add or e.dose_max, 1e-9))
        if kok > 0:
            for a, c in self.crossmodal["kokumi_gain"].items():
                delta[a] += c * kok
        # 面板噪声
        for a in self.attr_ids:
            if mc:
                delta[a] += rng.normal(0, self.PANEL_SIGMA)
        # 6) 输出
        out = {}
        for a in self.attr_ids:
            y = float(np.clip(y0[a] + delta[a], 0.0, 10.0))
            out[a] = {"base": float(y0[a]), "value": y, "delta": y - y0[a],
                      "contributions": contributions[a][:12]}
        # 风险：单次运行只保留域外；感官风险在聚合后按中位数/概率判定
        risks = []
        for ad in additions:
            e = self.entities[ad["id"]]
            lim = e.max_add if e.kind == "compound" else e.dose_max
            if ad["dose"] > lim:
                risks.append({"level": "domain", "msg": f"{e.name} 剂量 {ad['dose']:g} 超出文献/校准上限 {lim:g}"})
        return {"scenario": scenario, "attributes": out, "pairs": pair_terms, "risks": risks,
                "domain": self.domain_check(additions)}

    def domain_check(self, additions: List[dict]) -> dict:
        reasons = []
        for ad in additions:
            e = self.entities[ad["id"]]
            lim = e.max_add if e.kind == "compound" else e.dose_max
            if lim and ad["dose"] > lim:
                reasons.append(f"{e.name} {ad['dose']:g} 超出上限 {lim:g}")
        return {"flagged": bool(reasons), "reasons": reasons}

    def _aggregate(self, runs: List[dict], scenario: str, additions: List[dict]) -> dict:
        out = {"scenario": scenario, "n_mc": len(runs), "attributes": {}, "pairs": [], "risks": []}
        for a in self.attr_ids:
            vals = np.array([r["attributes"][a]["value"] for r in runs])
            dels = np.array([r["attributes"][a]["delta"] for r in runs])
            out["attributes"][a] = {
                "base": float(np.median([r["attributes"][a]["base"] for r in runs])),
                "value": float(np.median(vals)),
                "delta": float(np.median(dels)),
                "p05": float(np.percentile(dels, 5)),
                "p95": float(np.percentile(dels, 95)),
                "sd": float(np.std(dels)),
                "prob_up": float(np.mean(dels > 0.25)),
                "prob_down": float(np.mean(dels < -0.25)),
                "prob_big_up": float(np.mean(dels > 0.75)),
                "prob_big_down": float(np.mean(dels < -0.75)),
            }
            cagg = {}
            for r in runs:
                for c in r["attributes"][a]["contributions"]:
                    cagg.setdefault(c["id"], {"id": c["id"], "name": c["name"], "kind": c["kind"], "vals": []})["vals"].append(c["value"])
            out["attributes"][a]["contributions"] = sorted(
                [{"id": v["id"], "name": v["name"], "kind": v["kind"], "value": float(np.median(v["vals"]))} for v in cagg.values()],
                key=lambda x: -abs(x["value"]))[:12]
        # 交互项汇总（按组合去重，取中位 R）
        agg = {}
        for r in runs:
            for p in r["pairs"]:
                key = (p["a"], p["b"], p["attr"])
                agg.setdefault(key, []).append(p)
        for (a, b, attr), ps in agg.items():
            Rs = np.array([p["R"] for p in ps])
            gs = np.array([p["g"] for p in ps])
            out["pairs"].append({"a": a, "b": b, "attr": attr, "R": float(np.median(Rs)),
                                 "g": float(np.median(gs)), "label": self.R_to_label(float(np.median(Rs))),
                                 "p_synergy": float(np.mean(Rs < 0.5)),
                                 "p_additive": float(np.mean((Rs >= 0.5) & (Rs <= 1.0))),
                                 "p_masking": float(np.mean(Rs > 1.0)),
                                 "src": ps[0]["src"]})
        out["pairs"].sort(key=lambda x: -abs(x["g"]))
        # 风险：按聚合后的中位数与方向概率判定
        def add_risk(level, msg):
            if all(not (r["level"] == level and r["msg"] == msg) for r in out["risks"]):
                out["risks"].append({"level": level, "msg": msg})
        at = out["attributes"]
        if at["taste_bitter"]["delta"] > 0.6 and at["taste_bitter"]["prob_up"] > 0.55:
            add_risk("high", "苦味增量较大，建议先做掩苦/降苦复配")
        elif at["taste_bitter"]["delta"] > 0.35 and at["taste_bitter"]["prob_up"] > 0.6:
            add_risk("medium", "苦味有上升趋势，建议先做合规核验与小剂量验证")
        if at["mouth_astringent"]["delta"] > 0.6 and at["mouth_astringent"]["prob_up"] > 0.55:
            add_risk("high", "涩感增量较大，注意多酚/酸与唾液蛋白作用")
        elif at["mouth_astringent"]["delta"] > 0.35 and at["mouth_astringent"]["prob_up"] > 0.6:
            add_risk("medium", "涩感有上升趋势，建议同步做唾液/涩感小试验证")
        if at["mouth_burn"]["delta"] > 0.6 and at["mouth_burn"]["prob_up"] > 0.55:
            add_risk("medium", "灼烧/刺激上升，需核对酒度与酸度")
        if at["taste_sour"]["delta"] > 0.8 and at["taste_sour"]["prob_up"] > 0.6:
            add_risk("medium", "酸感上升明显，注意与甜/果香的平衡")
        for ad in additions:
            e = self.entities[ad["id"]]
            lim = e.max_add if e.kind == "compound" else e.dose_max
            if ad["dose"] > lim:
                add_risk("domain", f"{e.name} 剂量 {ad['dose']:g} 超出文献/校准上限 {lim:g}")
            if e.kind == "extract":
                if e.unknown > 0.3:
                    add_risk("medium", f"{e.name} 未知组分比例 {e.unknown:.0%}，预测区间已扩张")
                if e.compliance:
                    add_risk("compliance", f"{e.name}：{e.compliance}")
        if not out["risks"]:
            out["risks"].append({"level": "ok", "msg": "未触发主要风险阈值；仍需以感官小试验证为准"})
        # 配方
        out["recipe"] = [{"id": ad["id"], "name": self.entities[ad["id"]].name,
                          "dose": ad["dose"], "unit": "g/L" if self.entities[ad["id"]].kind == "extract" else "mg/L"}
                         for ad in additions]
        out["domain"] = self.domain_check(additions)
        return out

    # ------------------------------------------------------------ mechanism
    def mechanism_share(self, result: dict, attr: str) -> List[dict]:
        """把某属性的贡献分解到机制家族（启发式份额，不是因果分解）。"""
        shares = {}
        for c in result["attributes"][attr]["contributions"]:
            if c["kind"] == "matrix":
                fam = "基质/乙醇"
            elif c["kind"] == "interaction":
                fam = ATTR_FAMILY.get(attr, "其他")
            else:
                e = self.entities.get(c["id"])
                if e is None:
                    fam = "其他"
                elif e.kind == "extract":
                    fam = "TAS2R" if attr == "taste_bitter" else ("TAS1R" if attr == "taste_sweet" else ATTR_FAMILY.get(attr, "其他"))
                else:
                    rec = e.receptors
                    if rec:
                        fam = max(rec.items(), key=lambda kv: abs(kv[1]))[0]
                        fam = self._family_of_receptor(fam)
                    else:
                        fam = ATTR_FAMILY.get(attr, "其他")
            shares[fam] = shares.get(fam, 0.0) + abs(c["value"])
        tot = sum(shares.values()) or 1.0
        return sorted([{"family": k, "share": v / tot, "abs": v} for k, v in shares.items()],
                      key=lambda x: -x["share"])

    @staticmethod
    def _family_of_receptor(rid: str) -> str:
        if rid.startswith("OR"):
            return "OR"
        if rid.startswith("TAS1R"):
            return "TAS1R"
        if rid.startswith("TAS2R"):
            return "TAS2R"
        if rid in ("CaSR", "GPRC6A"):
            return "CaSR"
        if rid.startswith("TRP"):
            return "TRPV1/TRPA1"
        if rid in ("GPR120", "CD36"):
            return "GPR120/CD36"
        if rid in ("ASIC1a", "PKD2L1"):
            return "ASIC/PKD"
        if rid == "protein_binding":
            return "唾液蛋白"
        return "其他"

    # ------------------------------------------------------------ helpers
    def default_dose(self, eid: str) -> float:
        e = self.entities[eid]
        if e.dose_default > 0:
            return e.dose_default
        if e.kind == "extract":
            return round(min(e.dose_max, e.dose_min * 2.5), 2)
        # 取“约 1-3 倍阈值”的剂量，且不超过上限的 40%
        T = min(e.t_odor, e.t_taste, e.t_mouth)
        d = max(T * 1.5, e.max_add * 0.05)
        return round(min(d, e.max_add * 0.4), 4)

    def list_candidates(self):
        out = []
        for e in self.entities.values():
            out.append({"id": e.id, "name": e.name, "kind": e.kind, "cls": e.cls,
                        "dose_default": self.default_dose(e.id),
                        "dose_max": e.max_add if e.kind == "compound" else e.dose_max,
                        "unit": "mg/L" if e.kind == "compound" else "g/L",
                        "evidence": e.evidence, "note": e.note})
        return out


if __name__ == "__main__":
    m = SensoryModel()
    print("attributes", len(m.attr_ids), "entities", len(m.entities))
    for scen in ("W52", "W39"):
        r = m.predict(scen, [{"id": "tmp", "dose": 30}, {"id": "ethyl_acetate", "dose": 200}], n_mc=400)
        print("\n", scen, "TMP+EA")
        for a in ("aroma_roast", "aroma_fruity", "taste_bitter", "mouth_body"):
            d = r["attributes"][a]
            print(f"  {m.attr[a]['name']}: Δ={d['delta']:+.2f} [{d['p05']:+.2f},{d['p95']:+.2f}]")
        for p in r["pairs"][:6]:
            print("   pair", p["a"], p["b"], p["label"], round(p["R"], 2), round(p["g"], 2))
