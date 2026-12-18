# -*- coding: utf-8 -*-
"""一键重建：数据 → 交互验证 → 综合验证 → 前端数据 → 图表。"""
import os, subprocess, sys

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "src")
STEPS = [
    ("build_data.py", "重建参数库"),
    ("fit_validate.py", "34 组交互回归 + LOO/LOSO"),
    ("validate_all.py", "规则/222 先验/场景/敏感性/MC 收敛"),
    ("export_app_data.py", "导出 05_交互程序/assets/data.js"),
    ("make_figures.py", "生成图 1–3"),
]

for script, desc in STEPS:
    path = os.path.join(SRC, script)
    print(f"\n=== {desc}｜{script} ===")
    subprocess.check_call([sys.executable, path], cwd=SRC)

print("\n全部完成。输出在 04_模型/outputs/、05_交互程序/assets/data.js 与 01_最终技术路线/figures/。")
