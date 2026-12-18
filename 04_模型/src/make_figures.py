# -*- coding: utf-8 -*-
"""生成技术路线/申报书/PPT 用的图（PIL，无 matplotlib 依赖）。"""
import os, math
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FIG = os.path.join(ROOT, "01_最终技术路线", "figures")
os.makedirs(FIG, exist_ok=True)

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\simhei.ttf", r"C:\Windows\Fonts\simsun.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/System/Library/Fonts/PingFang.ttc",
]
SERIF_CANDIDATES = [
    r"C:\Windows\Fonts\simsun.ttc", r"C:\Windows\Fonts\msyh.ttc",
    "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
    "/System/Library/Fonts/Songti.ttc",
]

def _load_font(candidates, size):
    for p in candidates:
        if p and os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()

def f(size, bold=False, serif=False):
    if serif:
        return _load_font(SERIF_CANDIDATES, size)
    # 粗体优先用 msyhbd/simhei；找不到就退回常规字体
    if bold:
        return _load_font([r"C:\Windows\Fonts\msyhbd.ttc", r"C:\Windows\Fonts\simhei.ttf"] + FONT_CANDIDATES, size)
    return _load_font(FONT_CANDIDATES, size)

IVORY = (246, 241, 230)
CARD = (255, 253, 248)
INK = (30, 42, 36)
INK2 = (70, 83, 75)
MUTED = (126, 135, 124)
LINE = (223, 214, 197)
JADE = (46, 107, 94)
JADE2 = (63, 138, 121)
JADE3 = (220, 234, 228)
GOLD = (169, 133, 75)
GOLD2 = (201, 168, 106)
CINNABAR = (180, 74, 53)
BLUE = (76, 110, 138)

def rr(d, box, r, fill=CARD, outline=LINE, width=2):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)

def text(d, xy, s, font, fill=INK, anchor="la", spacing=8):
    d.multiline_text(xy, s, font=font, fill=fill, anchor=anchor, spacing=spacing)

def center(d, box, s, font, fill=INK, spacing=8):
    x = (box[0] + box[2]) / 2
    y = (box[1] + box[3]) / 2
    d.multiline_text((x, y), s, font=font, fill=fill, anchor="mm", spacing=spacing, align="center")

def arrow(d, x, y1, y2, color=JADE, width=4):
    d.line([(x, y1), (x, y2 - 14)], fill=color, width=width)
    d.polygon([(x - 11, y2 - 16), (x + 11, y2 - 16), (x, y2)], fill=color)

def chip(d, box, s, font, fill=JADE3, outline=(201, 223, 214), color=JADE):
    rr(d, box, 14, fill=fill, outline=outline, width=1)
    center(d, box, s, font, color)

# ============================================================ fig1 architecture
W, H = 2400, 1500
img = Image.new("RGB", (W, H), IVORY)
d = ImageDraw.Draw(img)
# 细纹
for y in range(0, H, 6):
    d.line([(0, y), (W, y)], fill=(242, 237, 226), width=1)
d.rectangle([28, 28, W - 28, H - 28], outline=(214, 203, 183), width=2)

d.text((100, 58), "醇境·醇感智算｜总体技术架构", font=f(58, True, True), fill=INK)
d.text((102, 138), "基酒锚定 · 12 属性增量 · 二元交互优先 · 乙醇/非挥发物基质 · 跨模态 · 不确定性",
       font=f(25), fill=INK2)
d.line([(100, 188), (2300, 188)], fill=LINE, width=2)

# main stack
LX, LW = 100, 1560
layers = [
    (210, 185, "L0", "基酒数字孪生", [
        "52% / 45% / 39% 五粮液\n骨架酯 · 醇 · 酸 · 吡嗪 · 酚",
        "乙醇矩阵 + pH\n阈值随酒度调制",
        "12 属性基线（P0）\n带区间，不是实测 panel"]),
    (435, 170, "L1", "单体剂量—反应", [
        "阈值 T(ABV)\n53% 乙醇实测优先",
        "log-OAV + tanh\n边际效应递减",
        "f_kj = 相对基酒增量"]),
    (645, 215, "L2", "二元交互引擎", [
        "特定组合 R（12 组）\nTMP×4酯、酸×酯、甜苷×苦酚…",
        "类别先验 + 222 通用先验\n54.3 / 44.8 / 0.9",
        "协同 / 加成 / 掩蔽\n目标属性优先，同模态约束"]),
    (900, 170, "L3", "基质 + 跨模态", [
        "乙醇 / 酸 / 多酚 / 多糖\n非挥发物校正",
        "气味→味觉→口感\nkokumi CaSR 增益",
        "蒙特卡洛 240–2000 次\n参数区间 + 域外"]),
    (1110, 210, "OUT", "可解释的感官增量卡片", [
        "12 属性 Δ + 参数区间",
        "交互类别 + R + 概率",
        "机制分解 + 风险/合规 + Pareto"]),
]
for (y, h, tag, title, subs) in layers:
    rr(d, (LX, y, LX + LW, y + h), 22, CARD, LINE, 2)
    # left label
    d.rounded_rectangle((LX, y, LX + 190, y + h), radius=22, fill=JADE if tag != "OUT" else GOLD)
    d.rectangle((LX + 150, y, LX + 190, y + h), fill=JADE if tag != "OUT" else GOLD)
    center(d, (LX, y, LX + 190, y + h - 30), tag, f(30, True), (247, 241, 227))
    center(d, (LX, y + 30, LX + 190, y + h), title, f(17, True), (247, 241, 227), 4)
    # sub boxes
    n = len(subs)
    avail = LW - 220
    gap = 18
    bw = (avail - gap * (n - 1)) / n
    for i, s in enumerate(subs):
        bx = LX + 210 + i * (bw + gap)
        by = y + 24
        rr(d, (bx, by, bx + bw, y + h - 24), 14, (250, 247, 239), (232, 224, 210), 1)
        center(d, (bx, by, bx + bw, y + h - 24), s, f(19), INK2, 8)

# arrows
for y1, y2 in [(395, 435), (605, 645), (860, 900), (1070, 1110)]:
    arrow(d, LX + LW / 2, y1, y2, JADE, 4)

# right panel
PX, PW = 1710, 590
rr(d, (PX, 210, PX + PW, 1320), 24, CARD, LINE, 2)
d.text((PX + 32, 236), "为什么不是黑箱", font=f(30, True, True), fill=INK)
d.line([(PX + 32, 286), (PX + PW - 32, 286)], fill=LINE, width=2)

metrics = [
    ("4 / 4", "三甲基吡嗪 × 4 酯\n方向一致（参数回读）", JADE),
    ("1.0 / 54.9 / 44.2%", "222 通用先验（实现检查）\n文献 0.9 / 54.3 / 44.8%", GOLD),
    ("41.2% < 47.1%", "34 组交互回归严格 LOO\n不胜出 → 不上线黑箱", CINNABAR),
    ("8 / 8", "场景方向自检通过（同源）\nTMP、陈皮、γ-EVG、乳酸…", BLUE),
]
yy = 310
for big, small, col in metrics:
    rr(d, (PX + 30, yy, PX + PW - 30, yy + 205), 16, (250, 247, 239), (232, 224, 210), 1)
    d.text((PX + 52, yy + 18), big, font=f(38, True), fill=col)
    d.multiline_text((PX + 52, yy + 82), small, font=f(20), fill=INK2, spacing=8)
    yy += 225

rr(d, (PX + 30, 1240, PX + PW - 30, 1300), 12, (243, 238, 227), LINE, 1)
d.multiline_text((PX + 48, 1250), "证据分级 E1 / E2 / E3 / P0\n输出为相对基酒增量，不是绝对品质/喜好",
                 font=f(17), fill=MUTED, spacing=5)

d.text((100, 1370), "图 1  基酒锚定的外加成分感官增量预测总体框架（v1.7，2026-11-15）",
       font=f(21, True), fill=MUTED)
d.text((100, 1405), "注：L2 的 R 为实验阈值/理论阈值；特定组合优先，类别先验其次，未知组合用 222 组通用先验。",
       font=f(18), fill=MUTED)

img.save(os.path.join(FIG, "fig1_architecture.png"), quality=95)
print("saved fig1", os.path.join(FIG, "fig1_architecture.png"))

# ============================================================ fig2 validation dashboard
W2, H2 = 2200, 1150
im2 = Image.new("RGB", (W2, H2), IVORY)
d2 = ImageDraw.Draw(im2)
d2.rectangle([24, 24, W2 - 24, H2 - 24], outline=(214, 203, 183), width=2)
d2.text((80, 56), "文献回算：哪些是验证、哪些不是", font=f(46, True, True), fill=INK)
d2.text((82, 124), "没有自有 panel。4/4、1.0/54.9/44.2、8/8、88.2% 分别是参数回读、先验实现检查、同源自检、残差内部覆盖。",
        font=f(20), fill=INK2)

# panel 1: specific rules
x1, y1, w1, h1 = 80, 190, 620, 780
rr(d2, (x1, y1, x1 + w1, y1 + h1), 22, CARD, LINE, 2)
d2.text((x1 + 30, y1 + 24), "① 特定组合规则回读", font=f(25, True), fill=JADE)
d2.text((x1 + 30, y1 + 74), "4 / 4", font=f(60, True), fill=JADE)
d2.text((x1 + 30, y1 + 150), "与文献方向一致（参数来源）", font=f(20), fill=MUTED)
rows = [
    ("TMP × 乙酸乙酯", "0.42", "协同"),
    ("TMP × 丁酸乙酯", "0.41", "协同"),
    ("TMP × 己酸乙酯", "0.66", "加成"),
    ("TMP × 乳酸乙酯", "1.30", "掩蔽"),
]
yy = y1 + 205
for a, b, c in rows:
    d2.line([(x1 + 30, yy + 54), (x1 + w1 - 30, yy + 54)], fill=(234, 226, 212), width=1)
    d2.text((x1 + 30, yy + 12), a, font=f(19), fill=INK2)
    d2.text((x1 + 355, yy + 12), b, font=f(19, True), fill=INK)
    col = JADE if c == "协同" else (GOLD if c == "加成" else CINNABAR)
    d2.text((x1 + 465, yy + 12), c, font=f(19, True), fill=col)
    yy += 58
d2.text((x1 + 30, y1 + h1 - 96), "R 值本身就是模型参数来源：\n参数回读，不是独立验证。", font=f(18), fill=MUTED, spacing=6)

# panel 2: 222 prior
x2, y2, w2, h2 = 740, 190, 660, 780
rr(d2, (x2, y2, x2 + w2, y2 + h2), 22, CARD, LINE, 2)
d2.text((x2 + 30, y2 + 24), "② 222 先验实现检查", font=f(25, True), fill=GOLD)
d2.text((x2 + 30, y2 + 70), "按文献比例抽样 → 模拟", font=f(19), fill=MUTED)
d2.rectangle([x2 + w2 - 210, y2 + 78, x2 + w2 - 188, y2 + 98], fill=JADE2)
d2.text((x2 + w2 - 180, y2 + 72), "模拟", font=f(18), fill=INK2)
d2.rectangle([x2 + w2 - 108, y2 + 78, x2 + w2 - 86, y2 + 98], fill=GOLD2)
d2.text((x2 + w2 - 78, y2 + 72), "文献", font=f(18), fill=INK2)
cats = [("协同", 1.0, 0.9), ("独立", 54.9, 54.3), ("掩蔽", 44.2, 44.8)]
base_y = y2 + 600
maxv = 60
for i, (name, sim, lit) in enumerate(cats):
    cx = x2 + 120 + i * 180
    h_sim = sim / maxv * 420
    h_lit = lit / maxv * 420
    d2.rectangle([cx, base_y - h_sim, cx + 46, base_y], fill=JADE2)
    d2.rectangle([cx + 58, base_y - h_lit, cx + 104, base_y], fill=GOLD2)
    d2.text((cx + 23, base_y - h_sim - 30), f"{sim:.1f}%", font=f(18, True), fill=JADE, anchor="ma")
    d2.text((cx + 81, base_y - h_lit - 30), f"{lit:.1f}%", font=f(18), fill=GOLD, anchor="ma")
    d2.text((cx + 52, base_y + 16), name, font=f(20), fill=INK2, anchor="ma")
d2.text((x2 + 30, y2 + h2 - 92), "模拟只是按设定分布工作：\n先验实现检查，不是独立测试。", font=f(18), fill=MUTED, spacing=6)

# panel 3: regression negative result
x3, y3, w3, h3 = 1430, 190, 690, 780
rr(d2, (x3, y3, x3 + w3, y3 + h3), 22, CARD, LINE, 2)
d2.text((x3 + 30, y3 + 24), "③ 34 组交互回归（负结果）", font=f(25, True), fill=CINNABAR)
d2.text((x3 + 30, y3 + 70), "严格留一；R²=−0.382，Spearman=−0.182", font=f(18), fill=MUTED)
bars = [("准确率", 41.2, 47.1), ("宏 F1×100", 24.1, 21.3), ("掩蔽召回%", 9.1, None)]
base_y = y3 + 560
for i, (name, a, b) in enumerate(bars):
    cx = x3 + 80 + i * 205
    h1 = a / 60 * 330
    d2.rectangle([cx, base_y - h1, cx + 58, base_y], fill=CINNABAR)
    d2.text((cx + 29, base_y - h1 - 32), f"{a:.1f}", font=f(21, True), fill=CINNABAR, anchor="ma")
    if b is not None:
        h2 = b / 60 * 330
        d2.rectangle([cx + 72, base_y - h2, cx + 130, base_y], fill=(190, 198, 190))
        d2.text((cx + 101, base_y - h2 - 32), f"{b:.1f}", font=f(21), fill=MUTED, anchor="ma")
    d2.text((cx + 65, base_y + 16), name, font=f(18), fill=INK2, anchor="ma")
d2.text((x3 + 30, y3 + h3 - 150), "协同召回 0/7；掩蔽召回 1/11；留一研究 25.0%。\n88.2% 只是 34 组残差内部覆盖，\n不是 12 属性输出区间校准。", font=f(17), fill=MUTED, spacing=6)

# bottom strip
d2.line([(80, 1010), (W2 - 80, 1010)], fill=LINE, width=2)
d2.text((80, 1030), "结论：规则模型可解释、可追溯，但 12 属性输出未经人体 panel 校准；黑箱交互不胜出，所以不上线。",
        font=f(22, True), fill=INK)
d2.text((80, 1078), "图 2  文献回算与模型选择依据（不是验证；数据 S4 / S14 / S32；脚本 fit_validate.py、validate_all.py）",
        font=f(18), fill=MUTED)
im2.save(os.path.join(FIG, "fig2_validation.png"), quality=95)
print("saved fig2", os.path.join(FIG, "fig2_validation.png"))

# ============================================================ fig3 scenario contrast
W3, H3 = 2000, 1000
im3 = Image.new("RGB", (W3, H3), IVORY)
d3 = ImageDraw.Draw(im3)
d3.rectangle([24, 24, W3 - 24, H3 - 24], outline=(214, 203, 183), width=2)
d3.text((80, 54), "同一成分，换一个搭档：交互方向反转", font=f(46, True, True), fill=INK)
d3.text((82, 120), "三甲基吡嗪 10 mg/L + 乙酸乙酯 150 vs 乳酸乙酯 150（52%vol 基酒，模型中位）",
        font=f(21), fill=INK2)

# 左：配对贡献（直接看交互）
d3.rectangle([150, 178, 176, 202], fill=JADE)
d3.text((186, 174), "TMP + 乙酸乙酯（R=0.42）", font=f(19), fill=INK2)
d3.rectangle([560, 178, 586, 202], fill=CINNABAR)
d3.text((596, 174), "TMP + 乳酸乙酯（R=1.30）", font=f(19), fill=INK2)
d3.text((150, 232), "配对贡献（对焙烤/坚果香）", font=f(26, True), fill=INK)
zero_y = 650
d3.line([(150, zero_y), (1080, zero_y)], fill=(190, 182, 168), width=2)
# bar 1 +0.25
x1, bw = 320, 150
h1 = 0.25 / 0.35 * 380
d3.rectangle([x1, zero_y - h1, x1 + bw, zero_y], fill=JADE)
d3.text((x1 + bw / 2, zero_y - h1 - 44), "+0.25", font=f(34, True), fill=JADE, anchor="ma")
# bar 2 -0.12
x2 = 680
h2 = 0.12 / 0.35 * 380
d3.rectangle([x2, zero_y, x2 + bw, zero_y + h2], fill=CINNABAR)
d3.text((x2 + bw / 2, zero_y + h2 + 16), "−0.12", font=f(34, True), fill=CINNABAR, anchor="ma")

# 右：总量表
rr(d3, (1200, 200, 1900, 830), 22, CARD, LINE, 2)
d3.text((1232, 230), "总量 Δ 也受搭档自身效应影响", font=f(27, True), fill=INK)
d3.text((1232, 286), "属性", font=f(23, True), fill=MUTED)
d3.text((1520, 286), "+ 乙酸乙酯", font=f(23, True), fill=JADE)
d3.text((1700, 286), "+ 乳酸乙酯", font=f(23, True), fill=CINNABAR)
rows = [("焙烤/坚果", "+1.58", "+1.73"), ("果香", "+0.34", "+0.27"), ("甜香", "+0.38", "+0.56"), ("醇厚", "+0.08", "+0.15")]
yy = 340
for name, a, b in rows:
    d3.line([(1232, yy + 52), (1868, yy + 52)], fill=(234, 226, 212), width=1)
    d3.text((1232, yy + 12), name, font=f(22), fill=INK2)
    d3.text((1520, yy + 12), a, font=f(22, True), fill=JADE)
    d3.text((1700, yy + 12), b, font=f(22, True), fill=CINNABAR)
    yy += 66
d3.multiline_text((1232, 640),
    "乳酸乙酯自身带甜香/醇厚，所以总量不一定下降；\n但配对项从 +0.25 翻成 −0.12，\n交互方向确实反转。",
    font=f(20), fill=MUTED, spacing=8)
d3.text((80, 930), "图 3  组合特异性演示：同一吡嗪、同一剂量，换一个酯，交互方向反转（52%vol；TMP 10 mg/L，乙酸乙酯/乳酸乙酯各 150 mg/L）",
        font=f(18), fill=MUTED)
im3.save(os.path.join(FIG, "fig3_scenario.png"), quality=95)
print("saved fig3", os.path.join(FIG, "fig3_scenario.png"))
