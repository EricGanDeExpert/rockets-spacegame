# 路演 PPT (AICAMP 燎野黑客松 格式): 6-8 页, 每页最多 3 点, 少字多图, 无技术用语
import sys, os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from PIL import Image
SP, OUT = sys.argv[1], sys.argv[2]
TEAM = [t.split('|') for t in sys.argv[3:]] or [['成员 1 姓名', '分工:负责讲解'], ['成员 2 姓名', '分工:负责演示'], ['成员 3 姓名', '分工:(待补充)']]
BG = RGBColor(0xEE, 0xF1, 0xFF); INK = RGBColor(0x14, 0x1B, 0x33); BLUE = RGBColor(0x1A, 0x4D, 0xB8); DIM = RGBColor(0x4A, 0x55, 0x75)
CARDS = [RGBColor(0xC9, 0xDD, 0xF7), RGBColor(0xE0, 0xD6, 0xF5), RGBColor(0xCF, 0xEE, 0xF2)]
FONT = 'Microsoft YaHei'
prs = Presentation(); prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)
TOTAL = 8; page = [0]
F = lambda *p: os.path.join(SP, *p)
def text(s, x, y, w, h, t, size=24, color=INK, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)); tf = tb.text_frame; tf.word_wrap = True; tf.vertical_anchor = anchor
    for i, l in enumerate(t if isinstance(t, list) else [t]):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph(); p.alignment = align
        r = p.add_run(); r.text = l; r.font.size = Pt(size); r.font.bold = bold; r.font.color.rgb = color; r.font.name = FONT
        if i: p.space_before = Pt(size * 0.6)
    return tb
def slide(title, sub=None, tag=None):
    s = prs.slides.add_slide(prs.slide_layouts[6]); page[0] += 1
    s.background.fill.solid(); s.background.fill.fore_color.rgb = BG
    text(s, 0.6, 0.3, 8, 0.4, 'AICAMP  燎野黑客松 · Day2', 14, BLUE, True)
    if tag: text(s, 9.3, 0.3, 3.5, 0.4, tag, 14, DIM, False, PP_ALIGN.RIGHT)
    text(s, 0.6, 0.8, 12, 0.9, title, 38, INK, True)
    if sub: text(s, 0.6, 1.65, 12, 0.5, sub, 20, DIM)
    text(s, 11.3, 7.0, 1.5, 0.3, f'{page[0]:02d} / {TOTAL:02d}', 12, DIM, False, PP_ALIGN.RIGHT)
    return s
def card(s, x, y, w, h, i=0):
    r = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h)); r.adjustments[0] = 0.07
    r.fill.solid(); r.fill.fore_color.rgb = CARDS[i % 3]; r.line.fill.background(); return r
_cache = {}
def S2(n):
    src = os.path.join(SP, 'stills2', n + '.png'); dst = os.path.join(SP, 'stills2_jpg', n + '.jpg')
    if not os.path.exists(dst):
        os.makedirs(os.path.dirname(dst), exist_ok=True); im = Image.open(src).convert('RGB')
        if im.width > 1500: im = im.resize((1500, int(im.height * 1500 / im.width)))
        im.save(dst, quality=88)
    return dst
def pic(s, path, x, y, w=None, h=None):
    if not os.path.exists(path): return
    p = s.shapes.add_picture(path, Inches(x), Inches(y), Inches(w) if w else None, Inches(h) if h else None); p.line.color.rgb = RGBColor(0xFF, 0xFF, 0xFF); p.line.width = Pt(3)
def points(s, x, y, w, items, size=24, gap=0.95):
    for i, t in enumerate(items):
        card(s, x, y + i * gap, w, 0.8, i)
        text(s, x + 0.25, y + i * gap, w - 0.4, 0.8, f'{i + 1}   {t}', size, INK, False, PP_ALIGN.LEFT, MSO_ANCHOR.MIDDLE)

# 1 封面
s = slide('火箭太空探险', '在浏览器里亲手造火箭,飞遍整个太阳系 —— 电脑、手机都能玩', '路演 PPT')
pic(s, S2('cockpit_countdown'), 6.6, 2.5, w=6.2); pic(s, S2('space_cruise'), 0.6, 2.9, w=5.6)
text(s, 0.6, 6.5, 8, 0.5, '作品名称:火箭太空探险', 20, BLUE, True)
# 2 团队介绍
s = slide('团队介绍', '谁讲解、谁演示,一人一项', '路演 PPT')
for i, (n, d) in enumerate(TEAM[:3]):
    x = 0.6 + i * 4.15; card(s, x, 2.5, 3.9, 3.4, i)
    text(s, x + 0.2, 3.0, 3.5, 0.8, n, 28, INK, True, PP_ALIGN.CENTER); text(s, x + 0.2, 4.1, 3.5, 1.4, d, 22, DIM, False, PP_ALIGN.CENTER)
text(s, 0.6, 6.3, 12, 0.5, '项目介绍:由 AI 读取项目后整理', 16, DIM)
# 3 为什么做 / 给谁用
s = slide('为什么做 · 给谁用', None, '路演 PPT')
points(s, 0.6, 2.0, 6.4, ['想让人像玩《我的世界》一样,亲手体验“造火箭、飞出去”', '给爱玩游戏的同学,和对太空好奇的朋友们', '打开网页就能玩,不用装软件,手机也行'], 21)
pic(s, S2('earth_walk'), 7.6, 1.9, w=5.2); pic(s, S2('mobile'), 7.6, 4.35, w=5.2)
# 4 功能一
s = slide('主要功能 ①  挖矿 · 合成 · 造火箭', None, '路演 PPT')
points(s, 0.6, 2.0, 5.2, ['挖矿、做工具、烧金属', '材料收集齐,火箭自己造好', '配方书告诉你还缺什么'], 22)
pic(s, S2('inventory'), 6.1, 1.9, w=6.7); pic(s, S2('assembly'), 6.1, 4.6, w=3.2); pic(s, S2('rocket_ready'), 9.6, 4.6, w=3.2)
# 5 功能二
s = slide('主要功能 ②  飞向太阳系', None, '路演 PPT')
points(s, 0.6, 2.0, 5.2, ['8 个星球,各有各的样子和危险', '看着地图,2–3 分钟飞到下一颗', '拿到 ★ 关键物品,才能去下一颗'], 22)
pic(s, S2('space_cruise'), 6.1, 1.9, w=3.25); pic(s, S2('landed_moon'), 9.55, 1.9, w=3.25)
pic(s, S2('planet_mars'), 6.1, 4.3, w=3.25); pic(s, S2('planet_jupiter'), 9.55, 4.3, w=3.25)
# 6 功能三
s = slide('主要功能 ③  和朋友一起玩', None, '路演 PPT')
points(s, 0.6, 2.0, 5.2, ['输入同一个房间号,进同一个世界', '任务进度全队共享,还能互相丢东西', '手机也能玩,有摇杆和按钮'], 22)
pic(s, S2('multi'), 6.1, 1.9, w=6.7); pic(s, S2('mobile'), 6.1, 4.65, w=4.0)
# 7 作品展示
s = slide('作品展示', '现场点“自动演示”,火箭会自己起飞、飞到别的星球', '路演 PPT')
shots = [S2('menu'), S2('earth_water'), S2('cockpit_sky'), S2('space_leave'), S2('planet_venus'), S2('planet_uranus')]
for i, p_ in enumerate(shots): pic(s, p_, 0.6 + (i % 3) * 4.15, 2.3 + (i // 3) * 2.3, w=3.85)
# 8 后续改进
s = slide('后续改进', None, '路演 PPT')
points(s, 0.6, 2.2, 7.2, ['每颗星球加一个“大怪物”和更多星球、空间站', '加入成就和排行榜,比谁飞得快', '增加英文等更多语言,更多人能玩'], 24, 1.2)
pic(s, S2('planet_saturn'), 8.4, 2.1, w=4.4); pic(s, S2('planet_neptune'), 8.4, 4.45, w=4.4)
prs.save(OUT); print('saved', OUT, len(prs.slides._sldIdLst), 'slides')
