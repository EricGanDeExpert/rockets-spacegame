# 路演 PPT v2: 三主色 (深海军蓝 / 橙 / 奶白), 少字多图, 每页最多 3 点
import sys, os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from PIL import Image
SP, OUT = sys.argv[1], sys.argv[2]
NAME = os.environ.get('GAME_NAME', '火箭太空探险2')
TEAM = [t.split('|') for t in sys.argv[3:]] or [['成员 1 姓名', '负责:讲解'], ['成员 2 姓名', '负责:演示'], ['成员 3 姓名', '负责:(待补充)']]
NAVY = RGBColor(0x0B, 0x14, 0x37); NAVY2 = RGBColor(0x16, 0x23, 0x55)       # 主色 1: 深海军蓝 (+ 同色系浅一档)
ORANGE = RGBColor(0xFF, 0x8C, 0x3A)                                         # 主色 2: 橙
CREAM = RGBColor(0xF5, 0xF0, 0xE6); CREAM2 = RGBColor(0xB9, 0xBE, 0xD3)     # 主色 3: 奶白 (+ 次级文字)
FONT = 'Microsoft YaHei'
prs = Presentation(); prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)
TOTAL = 8; page = [0]
def S2(n):
    src = os.path.join(SP, 'stills2', n + '.png'); dst = os.path.join(SP, 'stills2_jpg', n + '.jpg')
    if not os.path.exists(dst):
        os.makedirs(os.path.dirname(dst), exist_ok=True); im = Image.open(src).convert('RGB')
        if im.width > 1500: im = im.resize((1500, int(im.height * 1500 / im.width)))
        im.save(dst, quality=88)
    return dst
def rect(s, x, y, w, h, color, shape=MSO_SHAPE.RECTANGLE, radius=None):
    r = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h)); r.fill.solid(); r.fill.fore_color.rgb = color; r.line.fill.background()
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE: r.adjustments[0] = radius
    r.shadow.inherit = False; return r
def text(s, x, y, w, h, t, size=22, color=CREAM, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=0.5):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)); tf = tb.text_frame; tf.word_wrap = True; tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(0.05)
    for i, l in enumerate(t if isinstance(t, list) else [t]):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph(); p.alignment = align
        r = p.add_run(); r.text = l; r.font.size = Pt(size); r.font.bold = bold; r.font.color.rgb = color; r.font.name = FONT
        if i: p.space_before = Pt(size * spacing)
    return tb
def base(title, sub=None):
    s = prs.slides.add_slide(prs.slide_layouts[6]); page[0] += 1
    s.background.fill.solid(); s.background.fill.fore_color.rgb = NAVY
    rect(s, 0, 0, 0.18, 7.5, ORANGE)                                              # 左侧橙色竖条
    rect(s, 10.9, -2.2, 4.4, 4.4, NAVY2, MSO_SHAPE.OVAL)                          # 右上角大圆 (同色系)
    text(s, 0.65, 0.35, 8, 0.4, 'AICAMP  燎野黑客松 · Day2', 13, ORANGE, True)
    text(s, 0.65, 0.78, 9.5, 1.0, title, 38, CREAM, True)
    if sub: text(s, 0.65, 1.62, 9.5, 0.5, sub, 19, CREAM2)
    text(s, 11.6, 7.0, 1.3, 0.3, f'{page[0]:02d} / {TOTAL:02d}', 12, CREAM2, False, PP_ALIGN.RIGHT)
    return s
def pic(s, name, x, y, w, glow=True):
    path = S2(name); im = Image.open(path); h = w * im.height / im.width
    if glow: rect(s, x + 0.1, y + 0.1, w, h, ORANGE)                              # 橙色错位底板
    p = s.shapes.add_picture(path, Inches(x), Inches(y), Inches(w)); p.line.color.rgb = CREAM; p.line.width = Pt(2.5); return h
def points(s, x, y, w, items, size=22, gap=1.12, h=0.95):
    for i, t in enumerate(items):
        rect(s, x, y + i * gap, w, h, NAVY2, MSO_SHAPE.ROUNDED_RECTANGLE, 0.18)
        rect(s, x + 0.18, y + i * gap + (h - 0.6) / 2, 0.6, 0.6, ORANGE, MSO_SHAPE.OVAL)
        text(s, x + 0.18, y + i * gap + (h - 0.6) / 2, 0.6, 0.6, str(i + 1), 22, NAVY, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)
        text(s, x + 0.95, y + i * gap, w - 1.1, h, t, size, CREAM, False, PP_ALIGN.LEFT, MSO_ANCHOR.MIDDLE)

# 1 封面
s = prs.slides.add_slide(prs.slide_layouts[6]); page[0] += 1
s.background.fill.solid(); s.background.fill.fore_color.rgb = NAVY
w = 6.4; im = Image.open(S2('cockpit_countdown')); tw = int(im.height * w / 7.5); x0 = (im.width - tw) // 2 + 60
crop = os.path.join(SP, 'stills2_jpg', 'cover_crop.jpg'); im.crop((x0, 0, x0 + tw, im.height)).save(crop, quality=90)
s.shapes.add_picture(crop, Inches(13.333 - w), Inches(0), Inches(w), Inches(7.5))                    # 右侧整幅图 (裁成竖版)
rect(s, 0, 0, 0.18, 7.5, ORANGE); rect(s, 0.7, 2.0, 1.2, 0.09, ORANGE)
text(s, 0.65, 0.5, 8, 0.4, 'AICAMP  燎野黑客松 · Day2', 14, ORANGE, True)
text(s, 0.65, 2.25, 6.5, 1.6, NAME, 52, CREAM, True)
text(s, 0.65, 4.05, 6.0, 1.4, ['在浏览器里亲手造火箭,', '飞遍整个太阳系'], 26, CREAM2)
text(s, 0.65, 6.2, 6, 0.5, '电脑 · 手机 · 和朋友一起玩', 18, ORANGE, True)
# 2 团队介绍
s = base('团队介绍', '谁讲解、谁演示,一人一项')
for i, (n, d) in enumerate(TEAM[:3]):
    x = 0.65 + i * 4.1
    rect(s, x, 2.5, 3.8, 3.7, NAVY2, MSO_SHAPE.ROUNDED_RECTANGLE, 0.08); rect(s, x, 2.5, 3.8, 0.12, ORANGE)
    rect(s, x + 1.2, 3.0, 1.4, 1.4, ORANGE, MSO_SHAPE.OVAL); text(s, x + 1.2, 3.0, 1.4, 1.4, n[:1], 44, NAVY, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)
    text(s, x + 0.2, 4.6, 3.4, 0.7, n, 26, CREAM, True, PP_ALIGN.CENTER); text(s, x + 0.2, 5.3, 3.4, 0.8, d, 18, CREAM2, False, PP_ALIGN.CENTER)
text(s, 0.65, 6.55, 10, 0.4, '项目介绍:由 AI 读取项目后整理', 14, CREAM2)
# 3 为什么做
s = base('为什么做 · 给谁用')
points(s, 0.65, 2.0, 6.0, ['想让人像玩《我的世界》一样,亲手体验“造火箭、飞出去”', '给爱玩游戏的同学,和对太空好奇的朋友', '打开网页就能玩,不用装软件,手机也行'], 21, 1.5, 1.2)
h1 = pic(s, 'earth_walk', 7.4, 1.9, 4.7); pic(s, 'mobile', 7.4, 1.9 + h1 + 0.3, 4.7)
# 4 功能一
s = base('主要功能 ①  挖矿 · 合成 · 造火箭')
points(s, 0.65, 2.0, 5.2, ['挖矿、做工具、烧金属', '材料收集齐,火箭自己造好', '配方书告诉你还缺什么'], 22, 1.5, 1.2)
pic(s, 'inventory', 6.4, 1.9, 6.3); pic(s, 'assembly', 6.4, 4.75, 3.05); pic(s, 'rocket_ready', 9.65, 4.75, 3.05)
# 5 功能二
s = base('主要功能 ②  飞向太阳系')
points(s, 0.65, 2.0, 5.2, ['8 个星球,各有各的样子和危险', '看着地图,2–3 分钟飞到下一颗', '拿到 ★ 关键物品,才能去下一颗'], 22, 1.5, 1.2)
pic(s, 'space_cruise', 6.4, 1.9, 3.05); pic(s, 'landed_moon', 9.65, 1.9, 3.05); pic(s, 'planet_mars', 6.4, 4.2, 3.05); pic(s, 'planet_jupiter', 9.65, 4.2, 3.05)
# 6 功能三
s = base('主要功能 ③  和朋友一起玩')
points(s, 0.65, 2.0, 5.2, ['输入同一个房间号,进同一个世界', '任务进度全队共享,还能互相丢东西', '手机也能玩,有摇杆和按钮'], 22, 1.5, 1.2)
pic(s, 'multi', 6.4, 1.9, 6.0); pic(s, 'mobile', 6.4, 4.6, 3.7)
# 7 作品展示
s = base('作品展示', '现场点“观看火箭飞行演示”,火箭会自己起飞、飞到别的星球')
shots = ['menu', 'earth_water', 'cockpit_sky', 'space_leave', 'planet_venus', 'planet_uranus']
for i, n in enumerate(shots): pic(s, n, 0.65 + (i % 3) * 4.1, 2.35 + (i // 3) * 2.3, 3.75)
# 8 后续改进
s = base('后续改进')
points(s, 0.65, 2.2, 6.4, ['每颗星球加一个“大怪物”,再加更多星球和空间站', '加入成就和排行榜,比谁飞得快', '增加英文等更多语言,让更多人能玩'], 22, 1.5, 1.2)
pic(s, 'planet_saturn', 8.0, 1.9, 4.3); pic(s, 'planet_neptune', 8.0, 4.5, 4.3)
prs.save(OUT); print('saved', OUT)
