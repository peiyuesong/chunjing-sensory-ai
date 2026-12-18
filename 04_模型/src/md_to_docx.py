# -*- coding: utf-8 -*-
"""把项目 Markdown 转成排版良好的 Word（A4，中文宋体/黑体，三线表，图注，页码）。"""
import os, re, sys
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

JADE = RGBColor(0x2E, 0x6B, 0x5E)
INK = RGBColor(0x1E, 0x2A, 0x24)
MUTED = RGBColor(0x7E, 0x87, 0x7C)
GOLD = RGBColor(0xA9, 0x85, 0x4B)
CINNABAR = RGBColor(0xB4, 0x4A, 0x35)

def font_run(run, east="宋体", ascii_="Times New Roman", size=12, bold=None, color=None, italic=None):
    run.font.name = ascii_
    run._element.rPr.rFonts.set(qn("w:eastAsia"), east)
    run.font.size = Pt(size)
    if bold is not None: run.bold = bold
    if italic is not None: run.italic = italic
    if color is not None: run.font.color.rgb = color

def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hexcolor)
    tcPr.append(shd)

def cell_margins(table, top=40, bottom=40, left=80, right=80):
    tblPr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for k, v in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        el = OxmlElement("w:" + k)
        el.set(qn("w:w"), str(v)); el.set(qn("w:type"), "dxa")
        mar.append(el)
    tblPr.append(mar)

def add_page_number(section):
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("第 ")
    font_run(run, size=9, color=MUTED)
    fld1 = OxmlElement("w:fldChar"); fld1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText"); instr.set(qn("xml:space"), "preserve"); instr.text = "PAGE"
    fld2 = OxmlElement("w:fldChar"); fld2.set(qn("w:fldCharType"), "end")
    run2 = p.add_run(); run2._r.append(fld1); run2._r.append(instr); run2._r.append(fld2)
    font_run(run2, size=9, color=MUTED)
    run3 = p.add_run(" 页")
    font_run(run3, size=9, color=MUTED)

def add_header(section, text):
    h = section.header
    p = h.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = p.add_run(text)
    font_run(r, size=8, color=MUTED)
    # 细线
    pPr = p._p.get_or_add_pPr()
    pbdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single"); bottom.set(qn("w:sz"), "4")
    bottom.set(qn("w:space"), "1"); bottom.set(qn("w:color"), "DFD6C5")
    pbdr.append(bottom); pPr.append(pbdr)

TOKEN = re.compile(r"(\*\*.*?\*\*|`.*?`|\[[^\]]+\]\([^)]+\))")

def _group(s, i):
    """s[i] == '{'，返回 (内容, 结束后的下标)。"""
    depth = 0; out = []
    for k in range(i, len(s)):
        ch = s[k]
        if ch == "{":
            depth += 1
            if depth == 1:
                continue
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return "".join(out), k + 1
        out.append(ch)
    return "".join(out), len(s)

def latex_to_text(s):
    """把常见的 LaTeX 片段转成 Word 里可读的纯文本。"""
    if not s:
        return s
    s = s.replace("\\[", "").replace("\\]", "").replace("\\(", "").replace("\\)", "")
    # \frac{a}{b} -> (a)/(b)
    guard = 0
    while "\\frac{" in s and guard < 50:
        guard += 1
        i = s.find("\\frac{")
        a, j = _group(s, i + 5)
        b, k = _group(s, j)
        s = s[:i] + "(" + latex_to_text(a) + ")/(" + latex_to_text(b) + ")" + s[k:]
    # \text{...}, \mathrm{...}, \operatorname{...}
    for cmd in ("\\text{", "\\mathrm{", "\\operatorname{"):
        guard = 0
        while cmd in s and guard < 50:
            guard += 1
            i = s.find(cmd)
            a, j = _group(s, i + len(cmd) - 1)
            s = s[:i] + a + s[j:]
    reps = [
        ("\\le", "≤"), ("\\leq", "≤"), ("\\ge", "≥"), ("\\geq", "≥"),
        ("\\times", "×"), ("\\cdot", "·"), ("\\pm", "±"),
        ("\\sum", "Σ"), ("\\prod", "Π"), ("\\Delta", "Δ"), ("\\delta", "δ"),
        ("\\varepsilon", "ε"), ("\\epsilon", "ε"), ("\\theta", "θ"),
        ("\\bar y", "ȳ"), ("\\bar", ""), ("\\hat", ""),
        ("\\left", ""), ("\\right", ""), ("\\,", ""), ("\\;", ""), ("\\!", ""),
        ("\\%", "%"), ("\\ ", " "),
    ]
    for a, b in reps:
        s = s.replace(a, b)
    s = re.sub(r"_\{([^{}]*)\}", r"_\1", s)
    s = re.sub(r"\^\{([^{}]*)\}", r"^\1", s)
    s = re.sub(r"\\([A-Za-z]+)", r"\1", s)
    s = s.replace("{", "").replace("}", "")
    return s

def add_inline(p, text, size=12, color=INK, east="宋体", base_bold=False):
    text = latex_to_text(text)
    for tok in TOKEN.split(text):
        if not tok:
            continue
        if tok.startswith("**") and tok.endswith("**") and len(tok) > 4:
            r = p.add_run(tok[2:-2]); font_run(r, east=east, size=size, bold=True, color=color)
        elif tok.startswith("`") and tok.endswith("`") and len(tok) > 2:
            r = p.add_run(tok[1:-1]); font_run(r, east=east, ascii_="Consolas", size=max(size - 1.5, 8), color=RGBColor(0x46, 0x53, 0x4B))
        else:
            m = re.fullmatch(r"\[([^\]]+)\]\(([^)]+)\)", tok)
            if m:
                r = p.add_run(m.group(1)); font_run(r, east=east, size=size, color=JADE, bold=base_bold)
                r2 = p.add_run("（" + m.group(2) + "）"); font_run(r2, east=east, size=max(size - 2, 7), color=MUTED)
            else:
                r = p.add_run(tok); font_run(r, east=east, size=size, bold=base_bold, color=color)

def set_three_line(table):
    tblPr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "bottom"):
        el = OxmlElement("w:" + edge)
        el.set(qn("w:val"), "single"); el.set(qn("w:sz"), "8")
        el.set(qn("w:space"), "0"); el.set(qn("w:color"), "000000")
        borders.append(el)
    for edge in ("left", "right", "insideH", "insideV"):
        el = OxmlElement("w:" + edge)
        el.set(qn("w:val"), "nil")
        borders.append(el)
    tblPr.append(borders)
    for cell in table.rows[0].cells:
        tcPr = cell._tc.get_or_add_tcPr()
        tcB = OxmlElement("w:tcBorders")
        bottom = OxmlElement("w:bottom")
        bottom.set(qn("w:val"), "single"); bottom.set(qn("w:sz"), "6")
        bottom.set(qn("w:space"), "0"); bottom.set(qn("w:color"), "000000")
        tcB.append(bottom); tcPr.append(tcB)

def add_table(doc, rows, header=True, font_size=8.5, three_line=False):
    if not rows:
        return
    ncol = max(len(r) for r in rows)
    rows = [r + [""] * (ncol - len(r)) for r in rows]
    t = doc.add_table(rows=len(rows), cols=ncol)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    if three_line:
        t.autofit = False
        t.width = Cm(17.0)
        for i in range(ncol):
            t.columns[i].width = Cm(17.0 / ncol)
    else:
        t.autofit = True
    cell_margins(t)
    for i, row in enumerate(rows):
        for j, val in enumerate(row):
            cell = t.cell(i, j)
            cell.text = ""
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.0
            add_inline(p, val, size=font_size, color=INK)
            if header and i == 0:
                if not three_line:
                    shade(cell, "E8F1EC")
                for r in p.runs:
                    r.bold = True
            elif i % 2 == 0 and not three_line:
                shade(cell, "FBF7EE")
    if three_line:
        set_three_line(t)
    # 表头重复
    if header:
        trPr = t.rows[0]._tr.get_or_add_trPr()
        tblHeader = OxmlElement("w:tblHeader")
        tblHeader.set(qn("w:val"), "true")
        trPr.append(tblHeader)
    # 表后留 4 磅空隙，避免空段落吃掉一整行 24 磅
    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(0)
    sp.paragraph_format.line_spacing = Pt(4)

def add_caption(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(8)
    r = p.add_run(text)
    font_run(r, size=9, color=MUTED, italic=False)

def add_image(doc, path, width_cm=16.2):
    if not os.path.exists(path):
        return False
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    # 固定行距 24 磅会把 inline 图片裁成一条：图片段落必须用单倍行距
    p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
    p.paragraph_format.line_spacing = 1.0
    run = p.add_run()
    run.add_picture(path, width=Cm(width_cm))
    return True

def convert(md_path, docx_path, title, subtitle, header_text, start_marker=None, cover=True,
            page_break_marker=None, body_size=12, line_spacing=1.5, image_width=16.2, table_size=8.5,
            section_break=True, margin_tb=2.5, margin_lr=2.0,
            no_header=False, exact_line_spacing=False, three_line_tables=False, heading_color=None):
    with open(md_path, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Cm(21.0); sec.page_height = Cm(29.7)
    sec.top_margin = Cm(margin_tb); sec.bottom_margin = Cm(margin_tb)
    sec.left_margin = Cm(margin_lr); sec.right_margin = Cm(margin_lr)
    add_header(sec, header_text) if not no_header else None
    add_page_number(sec)

    # Normal 样式
    st = doc.styles["Normal"]
    st.font.name = "Times New Roman"
    st.font.size = Pt(12)
    st.element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
    st.paragraph_format.line_spacing = line_spacing
    st.paragraph_format.space_after = Pt(4)
    if exact_line_spacing:
        st.paragraph_format.line_spacing_rule = WD_LINE_SPACING.EXACTLY
        st.paragraph_format.line_spacing = Pt(24)
    for name, size, color in (("Heading 1", 16, JADE), ("Heading 2", 13.5, JADE), ("Heading 3", 12, INK)):
        hs = doc.styles[name]
        hs.font.name = "Times New Roman"
        hs.font.size = Pt(size)
        hs.font.bold = True
        hs.font.color.rgb = color
        hs.element.rPr.rFonts.set(qn("w:eastAsia"), "黑体")
        hs.paragraph_format.space_before = Pt(12 if name == "Heading 1" else 8)
        hs.paragraph_format.space_after = Pt(5)

    if cover:
        for _ in range(3):
            doc.add_paragraph()
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(title); font_run(r, east="黑体", size=24, bold=True, color=INK)
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(10)
        r = p.add_run(subtitle); font_run(r, east="黑体", size=13, color=INK)
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(18)
        r = p.add_run("基酒锚定  ·  12 属性增量  ·  二元交互优先  ·  不确定性即输出")
        font_run(r, east="宋体", size=11, color=JADE)
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(60)
        r = p.add_run("版本 v1.0 ｜ 2026-11-14 ｜ 四川省大学生酒类创新创意大赛 · 酒类创新赛道")
        font_run(r, size=9.5, color=MUTED)
        doc.add_page_break()

    started = start_marker is None
    first_section = True
    i = 0
    while i < len(lines):
        line = lines[i]
        if not started:
            if line.strip().startswith(start_marker):
                started = True
            else:
                i += 1; continue
        s = line.rstrip()
        if s.strip() == "":
            i += 1; continue
        if s.strip() == "---":
            i += 1; continue
        # 页码分隔（申报书）
        if page_break_marker and re.match(r"^【第\d+页", s):
            if section_break and not first_section:
                doc.add_page_break()
            first_section = False
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(8)
            r = p.add_run(s); font_run(r, east="黑体", size=11.5, bold=True, color=JADE)
            i += 1; continue
        # 图片
        m = re.fullmatch(r"!\[(.*?)\]\((.*?)\)", s.strip())
        if m:
            cap, rel = m.group(1), m.group(2)
            path = os.path.join(os.path.dirname(md_path), rel)
            if add_image(doc, path, width_cm=image_width):
                add_caption(doc, cap)
            i += 1; continue
        # 代码块
        if s.startswith("```"):
            i += 1
            block = []
            while i < len(lines) and not lines[i].startswith("```"):
                block.append(lines[i]); i += 1
            i += 1
            if block and "┌" in block[0]:
                continue  # ASCII 架构图已由图 1 替代
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Cm(0.4)
            p.paragraph_format.line_spacing = 1.0
            for j, b in enumerate(block):
                r = p.add_run(b)
                font_run(r, east="宋体", ascii_="Consolas", size=8, color=RGBColor(0x46, 0x53, 0x4B))
                if j < len(block) - 1:
                    r.add_break()
            continue
        # 表格
        if s.startswith("|") and i + 1 < len(lines) and re.match(r"^\|?[\s:|-]+\|", lines[i + 1]):
            rows = []
            header_row = [c.strip() for c in s.strip().strip("|").split("|")]
            rows.append(header_row)
            i += 2
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            add_table(doc, rows, font_size=table_size, three_line=three_line_tables)
            continue
        # 标题
        if s.strip() == "@@PAGEBREAK@@":
            doc.add_page_break()
            i += 1
            continue
        if s.startswith("@@TABLE@@"):
            cap = s[len("@@TABLE@@"):].strip()
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(5)
            p.paragraph_format.space_after = Pt(2)
            r = p.add_run(latex_to_text(cap))
            font_run(r, east="宋体", size=10.5, bold=True, color=INK)
            i += 1
            continue
        if s.startswith("### "):
            p = doc.add_heading(level=3); r = p.add_run(latex_to_text(s[4:])); font_run(r, east="黑体", size=12, bold=True, color=heading_color or INK)
            i += 1; continue
        if s.startswith("## "):
            p = doc.add_heading(level=2); r = p.add_run(latex_to_text(s[3:])); font_run(r, east="黑体", size=14, bold=True, color=heading_color or JADE)
            i += 1; continue
        if s.startswith("# "):
            p = doc.add_heading(level=1); r = p.add_run(latex_to_text(s[2:])); font_run(r, east="黑体", size=16, bold=True, color=heading_color or JADE)
            i += 1; continue
        # 引用
        if s.startswith("> "):
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Cm(0.6)
            p.paragraph_format.space_before = Pt(2)
            add_inline(p, s[2:], size=10.5, color=RGBColor(0x46, 0x53, 0x4B))
            i += 1; continue
        # 列表
        if re.match(r"^[-*] ", s):
            p = doc.add_paragraph(style="List Bullet")
            p.paragraph_format.line_spacing = 1.4
            add_inline(p, s[2:], size=11.5)
            i += 1; continue
        if re.match(r"^\d+\. ", s):
            p = doc.add_paragraph(style="List Number")
            p.paragraph_format.line_spacing = 1.4
            add_inline(p, re.sub(r"^\d+\. ", "", s), size=11.5)
            i += 1; continue
        # 普通段落（合并到空行/特殊行为止）
        buf = [s]
        i += 1
        while i < len(lines):
            nxt = lines[i].rstrip()
            if nxt.strip() == "" or nxt.startswith(("#", "|", "```", "> ", "- ", "* ")) or re.match(r"^\d+\. ", nxt) or re.fullmatch(r"!\[.*?\]\(.*?\)", nxt.strip()):
                break
            buf.append(nxt); i += 1
        text = "".join(buf)
        p = doc.add_paragraph()
        p.paragraph_format.first_line_indent = Cm(0.74)
        add_inline(p, text, size=body_size)
    doc.core_properties.title = title
    doc.core_properties.author = "醇境团队（占位）"
    doc.core_properties.subject = subtitle
    doc.save(docx_path)
    print("saved", docx_path)

if __name__ == "__main__":
    BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    md = sys.argv[1] if len(sys.argv) > 1 else os.path.join(BASE, "01_最终技术路线", "醇境_最终技术路线_v1.0.md")
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(BASE, "01_最终技术路线", "醇境_最终技术路线_v1.0.docx")
    title = sys.argv[3] if len(sys.argv) > 3 else "「醇境·醇感智算」最终技术路线"
    subtitle = sys.argv[4] if len(sys.argv) > 4 else "五粮液基酒外加成分感官增量预测与调控系统"
    start = sys.argv[5] if len(sys.argv) > 5 else "## 0. 一页结论"
    convert(md, out, title, subtitle, "醇境·醇感智算｜最终技术路线 v1.0", start_marker=start)
