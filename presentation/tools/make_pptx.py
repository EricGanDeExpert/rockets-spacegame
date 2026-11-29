import sys, os
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from PIL import Image
SP = sys.argv[1]; OUT = sys.argv[2]
BG = RGBColor(0x07, 0x0b, 0x1a); PANEL = RGBColor(0x14, 0x1d, 0x45); ACC = RGBColor(0xff, 0xb3, 0x47); ACC2 = RGBColor(0x5a, 0xd1, 0xff); TXT = RGBColor(0xf2, 0xf5, 0xff); DIM = RGBColor(0x9f, 0xb0, 0xd8); OK = RGBColor(0x6f, 0xe0, 0x6f)
prs = Presentation(); prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)
blank = prs.slide_layouts[6]
def bg(s):
    f = s.background.fill; f.solid(); f.fore_color.rgb = BG
    import random; r = random.Random(3)
    for _ in range(28):
        d = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(r.random() * 13.2), Inches(r.random() * 7.4), Inches(0.03 + r.random() * 0.05), Inches(0.03 + r.random() * 0.05))
        d.fill.solid(); d.fill.fore_color.rgb = RGBColor(0xdd, 0xe6, 0xff); d.line.fill.background()
def text(s, x, y, w, h, t, size=24, color=TXT, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, font='Microsoft YaHei'):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)); tf = tb.text_frame; tf.word_wrap = True; tf.vertical_anchor = anchor
    lines = t if isinstance(t, list) else [t]
    for i, l in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph(); p.alignment = align
        r = p.add_run(); r.text = l; r.font.size = Pt(size); r.font.bold = bold; r.font.color.rgb = color; r.font.name = font
        if i: p.space_before = Pt(size * 0.45)
    return tb
def title(s, kicker, t):
    text(s, 0.7, 0.45, 12, 0.4, kicker.upper(), 16, ACC, True); text(s, 0.7, 0.85, 12, 1.0, t, 38, TXT, True)
def img(s, path, x, y, w=None, h=None):
    if not os.path.exists(path): return None
    pic = s.shapes.add_picture(path, Inches(x), Inches(y), Inches(w) if w else None, Inches(h) if h else None)
    pic.line.color.rgb = RGBColor(0x44, 0x55, 0x88); pic.line.width = Pt(2); return pic
def card(s, x, y, w, h, head, body, col=ACC):
    r = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h)); r.fill.solid(); r.fill.fore_color.rgb = PANEL; r.line.color.rgb = col; r.line.width = Pt(2); r.adjustments[0] = 0.08
    text(s, x + 0.2, y + 0.15, w - 0.4, 0.6, head, 22, col, True); text(s, x + 0.2, y + 0.8, w - 0.4, h - 0.9, body, 19, TXT)
def notes(s, t): s.notes_slide.notes_text_frame.text = t
def bullets(s, x, y, w, items, size=22):
    text(s, x, y, w, 5, ['•  ' + i for i in items], size, TXT)
F = lambda *p: os.path.join(SP, *p)

# 1 title
s = prs.slides.add_slide(blank); bg(s)
text(s, 0.9, 1.7, 11, 0.5, '黑客松项目', 20, ACC, True)
text(s, 0.9, 2.2, 11, 1.6, 'ROCKETS', 88, TXT, True); text(s, 0.9, 3.7, 11, 1.0, '火箭太空探险', 54, ACC, True, font='Microsoft YaHei')
text(s, 0.9, 5.0, 10, 1.2, ['亲手造火箭,飞遍太阳系。', '像《我的世界》的 3D 方块游戏 —— 浏览器能玩,手机也能玩。'], 24, DIM)
img(s, F('frames', 'demo', 'f00180.jpg'), 8.6, 1.3, w=4.3)
notes(s, '开场:这是《火箭太空探险》,一款完全在浏览器里运行的 3D 方块太空探索游戏。你接下来看到的一切,都是在和 Claude Code 的一次长对话里做出来的。')

# 2 idea
s = prs.slides.add_slide(blank); bg(s); title(s, '创意', '生存 · 合成 · 发射')
card(s, 0.7, 2.3, 3.9, 3.6, '⛏  地球上的沙盒', ['地下 3–4 格挖矿', '做工具、炼金属', '收集材料 —— 火箭自己组装'])
card(s, 4.75, 2.3, 3.9, 3.6, '🚀  太空飞行', ['重力、燃料、氧气、太阳高温', '太阳系地图和自动航行', '每趟约 2–3 分钟'], ACC2)
card(s, 8.8, 2.3, 3.9, 3.6, '🪐  8 个不同的世界', ['月球、火星、金星、木星、土星、天王星、海王星', '各有各的样子、危险和目标'], OK)
text(s, 0.7, 6.3, 12, 0.6, '完整中文界面 · 先做单人,再做实时联机和手机操作', 20, DIM)
notes(s, '一页讲清楚:像《我的世界》的循环(挖、合成、建造),通向一枚火箭,和一个真的能飞过去的太阳系。')

# 3 loop
s = prs.slides.add_slide(blank); bg(s); title(s, '玩法循环', '从一小块草地到海王星')
steps = [('挖矿', '矿脉里的矿'), ('合成', '工具和零件'), ('组装', '火箭自己造'), ('发射', '第一人称升空'), ('飞行', '地图+自动航行'), ('降落', '存检查点'), ('解锁', '★ 关键物品')]
for i, (a, b) in enumerate(steps):
    x = 0.55 + i * 1.8
    r = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(2.9), Inches(1.6), Inches(1.6)); r.fill.solid(); r.fill.fore_color.rgb = PANEL; r.line.color.rgb = ACC if i % 2 == 0 else ACC2; r.line.width = Pt(3)
    text(s, x, 3.1, 1.6, 0.5, a, 18, TXT, True, PP_ALIGN.CENTER); text(s, x + 0.05, 3.7, 1.5, 0.7, b, 14, DIM, False, PP_ALIGN.CENTER)
    if i < len(steps) - 1: text(s, x + 1.55, 3.35, 0.4, 0.5, '→', 26, ACC, True)
text(s, 0.7, 5.3, 12, 1.2, ['路线:地球 → 月球 → 火星 / 金星 → 木星 → 土星 → 天王星 → 海王星', '每颗星球都藏着一个 ★ 关键物品,拿到它才能解锁下一个世界。'], 22, TXT)
notes(s, '用关键物品控制进度,引导玩家按顺序飞遍太阳系;火星和金星先后顺序不限。')

# 4 earth
s = prs.slides.add_slide(blank); bg(s); title(s, '地球', '方块风格的沙盒')
img(s, F('frames', 'earth', 'f00030.jpg'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['程序生成的地形、树木、云朵', '环境光遮蔽、碎片粒子、手持物品', '按住挖、单击放', '第一 / 第三人称 (F5)', '调快了走路和挖掘,节奏更好'], 20)
notes(s, '展示:地形由噪声生成,贴图图集在启动时用画布画出来,没有任何图片素材。')

# 5 crafting
s = prs.slides.add_slide(blank); bg(s); title(s, '合成', '会告诉你还缺什么的配方书')
img(s, F('stills', 'inventory.png'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['配方书显示缺少的材料', '拖动平分物品', '工作台和熔炉', '可携带的工作台和熔炉', '按 H:可搜索的手册,写明每种方块的具体深度'], 20)
notes(s, '每个界面提示都来自试玩反馈:玩家总在问东西在哪里找,所以手册里写明了具体深度。')

# 6 assembly
s = prs.slides.add_slide(blank); bg(s); title(s, '造火箭', '收集材料 —— 火箭自己造好')
img(s, F('stills', 'assembly.png'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['三种蓝图:基础、标准、远征', '明确的清单:要挖什么、要烧什么', '发射控制台检查引擎、推力与重力、燃料、宇航服和氧气'], 20)
notes(s, '根据“游戏太长”的反馈,我们把一块一块手动搭火箭改成了自动组装。')

# 7 space
s = prs.slides.add_slide(blank); bg(s); title(s, '太空飞行', '轨道、自动航行、高温、氧气')
img(s, F('frames', 'demo', 'f00380.jpg'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['可缩放的太阳系地图', '自动航行会绕开太阳', '长途可以加速时间', '被太阳烤死 —— 在上次降落点重生', '第一人称驾驶舱起飞和降落'], 20)
notes(s, '电影感的发射是第一人称,有驾驶舱舷窗和烟雾;飞行用的是简化但有物理味道的轨道。')

# 8 worlds
s = prs.slides.add_slide(blank); bg(s); title(s, '八个世界', '每颗星球玩法都不同')
rows = [('月球', '没有空气 · 冰在地下 3–4 格', '★ 氦-3'), ('火星', '红沙 · 敌对爬虫', '★ 古迹核心'), ('金星', '酷热 + 岩浆湖', '★ 火山晶核'), ('木星', '2 倍重力 · 32 格高塔', '★ 金属氢'), ('土星', '金沙 · 冰丘', '★ 环晶矿'), ('天王星', '冰封世界', '★ 钻石'), ('海王星', '冰冷深海 · 孤岛', '★ 深渊晶矿')]
for i, (a, b, c) in enumerate(rows):
    y = 2.0 + i * 0.68
    text(s, 0.8, y, 2.0, 0.5, a, 22, ACC, True); text(s, 2.9, y, 5.6, 0.5, b, 20, TXT); text(s, 8.7, y, 3.5, 0.5, c, 20, ACC2, True)
notes(s, '资源只出现在合理的地方:铁和铜只有地球有,所以离开前必须囤够。')

# 9 multiplayer
s = prs.slides.add_slide(blank); bg(s); title(s, '多人联机', '一个房间号 → 实时共享的世界')
img(s, F('frames', 'multi', 'f00075.jpg'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['合作或对战房间', '实时角色、聊天、共同建造', '全队共享任务进度', '可以互相丢东西、传递物品', '队友可以在不同星球', '后加入的人能看到当前世界'], 20)
notes(s, '联机代码是一个很薄的 WebSocket 中转:以客户端为准,服务器只在房间内转发消息。')

# 10 mobile
s = prs.slides.add_slide(blank); bg(s); title(s, '手机', '手机直接玩 —— 不用安装')
img(s, F('frames', 'mobile', 'f00050.jpg'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['浮动摇杆 + 拖动转视角', '挖 / 放 / 跳 按钮', '太空飞行按钮', '自动识别触屏设备', '降低渲染分辨率,更流畅'], 20)
notes(s, '触屏操作一次做完:虚拟摇杆、转视角区域、长按按钮,以及自适应面板。')

# 11 tech + deploy
s = prs.slides.add_slide(blank); bg(s); title(s, '技术与部署', '技术栈很小,哪里都能跑')
card(s, 0.7, 2.2, 5.8, 3.8, '客户端', ['Three.js + Vite,全部程序生成', '贴图和音频都由代码生成', '分块方块网格、隐藏面剔除、环境光遮蔽', '触屏 + 键盘鼠标'], ACC2)
card(s, 6.8, 2.2, 5.8, 3.8, '服务器(可选)', ['一个 Node 文件:网页 + WebSocket 房间', '没有数据库,不存任何数据', '可跑在 Render 或亚洲的云服务器', '中国也能访问'], OK)
text(s, 0.7, 6.3, 12, 0.6, '约 5,000 行游戏代码 · 视频用 Remotion 制作 · 由 Claude Code 构建', 18, DIM)
notes(s, '我们把托管的实时服务换成了自己的中转,这样整套东西可以放在新加坡或香港,中国玩家也能访问。')

# 12 demo
s = prs.slides.add_slide(blank); bg(s)
text(s, 0.9, 2.4, 11.5, 1.2, '接下来:6 分钟演示视频', 60, TXT, True); text(s, 0.9, 3.8, 11.5, 1.0, '画面均录自真实游戏 · 配乐由代码合成', 26, DIM)
notes(s, '这里播放 Remotion 视频 (rockets-demo.mp4)。')

# 13 thanks
s = prs.slides.add_slide(blank); bg(s)
text(s, 0.9, 1.9, 11, 1.2, '谢谢大家!', 80, TXT, True); text(s, 0.9, 3.3, 11, 0.8, '火箭太空探险', 44, ACC, True, font='Microsoft YaHei')
text(s, 0.9, 4.5, 11.5, 1.8, ['在线玩: rockets-spacegame.vercel.app', '代码: github.com/EricGanDeExpert/rockets-spacegame', '有问题?进个房间,一起飞吧。'], 24, TXT)
prs.save(OUT); print('saved', OUT, len(prs.slides._sldIdLst), 'slides')
