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
def text(s, x, y, w, h, t, size=24, color=TXT, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, font='Arial'):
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
text(s, 0.9, 1.7, 11, 0.5, 'HACKATHON PROJECT', 20, ACC, True)
text(s, 0.9, 2.2, 11, 1.6, 'ROCKETS', 88, TXT, True); text(s, 0.9, 3.7, 11, 1.0, '火箭太空探险', 54, ACC, True, font='Microsoft YaHei')
text(s, 0.9, 5.0, 10, 1.2, ['Build a rocket. Fly the solar system.', 'A Minecraft-style voxel game in your browser — and on your phone.'], 24, DIM)
img(s, F('frames', 'demo', 'f00180.jpg'), 8.6, 1.3, w=4.3)
notes(s, 'Intro: this is Rockets, a 3D voxel space-exploration game that runs entirely in the browser. Everything you will see was built in a single long conversation with Claude Code.')

# 2 idea
s = prs.slides.add_slide(blank); bg(s); title(s, 'The idea', 'Survive. Craft. Launch.')
card(s, 0.7, 2.3, 3.9, 3.6, '⛏  Sandbox on Earth', ['Mine ores 3–4 blocks underground', 'Craft tools, smelt metal', 'Gather materials — the rocket assembles itself'])
card(s, 4.75, 2.3, 3.9, 3.6, '🚀  Space flight', ['Gravity, fuel, oxygen, sun heat', 'Solar-system map & autopilot', '2–3 minutes per trip'], ACC2)
card(s, 8.8, 2.3, 3.9, 3.6, '🪐  8 different worlds', ['Moon, Mars, Venus, Jupiter, Saturn, Uranus, Neptune', 'Unique looks, hazards and goals'], OK)
text(s, 0.7, 6.3, 12, 0.6, 'Full Chinese UI · single-player first, then real-time multiplayer and mobile', 20, DIM)
notes(s, 'The pitch in one slide: a Minecraft-like loop (mine, craft, build) that leads to a rocket and a solar system you can actually fly through.')

# 3 loop
s = prs.slides.add_slide(blank); bg(s); title(s, 'Gameplay loop', 'From a patch of grass to Neptune')
steps = [('Mine', 'ores in veins'), ('Craft', 'tools & parts'), ('Assemble', 'rocket builds itself'), ('Launch', 'first-person ascent'), ('Fly', 'map + autopilot'), ('Land', 'checkpoint'), ('Unlock', '★ key item')]
for i, (a, b) in enumerate(steps):
    x = 0.55 + i * 1.8
    r = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(2.9), Inches(1.6), Inches(1.6)); r.fill.solid(); r.fill.fore_color.rgb = PANEL; r.line.color.rgb = ACC if i % 2 == 0 else ACC2; r.line.width = Pt(3)
    text(s, x, 3.1, 1.6, 0.5, a, 18, TXT, True, PP_ALIGN.CENTER); text(s, x + 0.05, 3.7, 1.5, 0.7, b, 14, DIM, False, PP_ALIGN.CENTER)
    if i < len(steps) - 1: text(s, x + 1.55, 3.35, 0.4, 0.5, '→', 26, ACC, True)
text(s, 0.7, 5.3, 12, 1.2, ['Route: Earth → Moon → Mars / Venus → Jupiter → Saturn → Uranus → Neptune', 'Every planet hides a ★ key item; bring it home to unlock the next world.'], 22, TXT)
notes(s, 'Progression is gated by key items so players are guided through the solar system in order, but Mars and Venus can be done in either order.')

# 4 earth
s = prs.slides.add_slide(blank); bg(s); title(s, 'Earth', 'Minecraft-style sandbox')
img(s, F('frames', 'earth', 'f00030.jpg'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['Procedural terrain, trees, clouds', 'Ambient occlusion, break particles, held items', 'Hold to mine, click to place', 'First / third-person (F5)', 'Faster walking & mining tuned for pacing'], 20)
notes(s, 'Show: terrain generated from noise, texture atlas generated on a canvas at startup, no image assets.')

# 5 crafting
s = prs.slides.add_slide(blank); bg(s); title(s, 'Crafting', 'Recipe book that tells you what is missing')
img(s, F('stills', 'inventory.png'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['Recipe book shows missing ingredients', 'Drag to split stacks', 'Crafting table & furnace', 'Portable table + furnace', 'Press H: searchable manual with exact depths for every block'], 20)
notes(s, 'Every UI hint was driven by playtesting feedback: players kept asking where to find things, so the manual lists exact depths.')

# 6 assembly
s = prs.slides.add_slide(blank); bg(s); title(s, 'Rocket building', 'Collect materials — the rocket builds itself')
img(s, F('stills', 'assembly.png'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['Three plans: basic, standard, expedition', 'Explicit to-do list: what to mine, what to smelt', 'Launch console checks engines, thrust vs gravity, fuel, suit and oxygen'], 20)
notes(s, 'We replaced manual block-by-block building with auto-assembly after feedback that the game was too long.')

# 7 space
s = prs.slides.add_slide(blank); bg(s); title(s, 'Space flight', 'Orbits, autopilot, heat, oxygen')
img(s, F('frames', 'demo', 'f00380.jpg'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['Solar-system map with zoom', 'Autopilot steers around the Sun', 'Time-warp for long legs', 'Sun heat kills — respawn at last landing', 'First-person cockpit launch & landing'], 20)
notes(s, 'The cinematic launch is first-person with cockpit windows and smoke; flight uses simplified but physically-flavoured orbits.')

# 8 worlds
s = prs.slides.add_slide(blank); bg(s); title(s, 'Eight worlds', 'Each planet plays differently')
rows = [('Moon', 'No air · ice 3–4 blocks down', '★ Helium-3'), ('Mars', 'Red sand · hostile critters', '★ Relic core'), ('Venus', 'Heat + lava lakes', '★ Volcano crystal'), ('Jupiter', '2× gravity · 32-block tower', '★ Metallic hydrogen'), ('Saturn', 'Golden sand · ice mound', '★ Ring crystal'), ('Uranus', 'Frozen world', '★ Diamond'), ('Neptune', 'Freezing sea · islands', '★ Abyss crystal')]
for i, (a, b, c) in enumerate(rows):
    y = 2.0 + i * 0.68
    text(s, 0.8, y, 2.0, 0.5, a, 22, ACC, True); text(s, 2.9, y, 5.6, 0.5, b, 20, TXT); text(s, 8.7, y, 3.5, 0.5, c, 20, ACC2, True)
notes(s, 'Resources are only useful where they make sense: iron and copper exist only on Earth, so you must stock up before leaving.')

# 9 multiplayer
s = prs.slides.add_slide(blank); bg(s); title(s, 'Multiplayer', 'Room code → shared world, in real time')
img(s, F('frames', 'multi', 'f00075.jpg'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['Co-op or PVP rooms', 'Live avatars, chat, shared block edits', 'Shared team progress', 'Players can be on different planets', 'Late joiners get the current world'], 20)
notes(s, 'Netcode is a thin WebSocket relay: clients are authoritative, the server only forwards messages inside a room.')

# 10 mobile
s = prs.slides.add_slide(blank); bg(s); title(s, 'Mobile', 'Play on a phone — no install')
img(s, F('frames', 'mobile', 'f00050.jpg'), 0.7, 2.0, w=7.6)
bullets(s, 8.6, 2.2, 4.3, ['Floating joystick + drag-to-look', 'Mine / place / jump buttons', 'Space-flight buttons', 'Auto-detects touch devices', 'Lower render resolution for smoothness'], 20)
notes(s, 'Touch controls were added in one pass: virtual joystick, look zone, hold buttons, and responsive panels.')

# 11 tech + deploy
s = prs.slides.add_slide(blank); bg(s); title(s, 'Tech & deployment', 'Small stack, runs anywhere')
card(s, 0.7, 2.2, 5.8, 3.8, 'Client', ['Three.js + Vite, all procedural', 'Textures and audio generated in code', 'Chunked voxel meshing, face culling, AO', 'Touch + keyboard/mouse'], ACC2)
card(s, 6.8, 2.2, 5.8, 3.8, 'Server (optional)', ['One Node file: static files + WebSocket rooms', 'No database, nothing stored', 'Runs on Render / a VPS in Asia', 'Reachable from China'], OK)
text(s, 0.7, 6.3, 12, 0.6, '~5,000 lines of game code · video made with Remotion · built with Claude Code', 18, DIM)
notes(s, 'We moved from a hosted realtime service to our own relay so the whole thing can be hosted in Singapore or Hong Kong for players in China.')

# 12 demo
s = prs.slides.add_slide(blank); bg(s)
text(s, 0.9, 2.4, 11.5, 1.2, 'Now: the 6-minute demo', 60, TXT, True); text(s, 0.9, 3.8, 11.5, 1.0, 'Gameplay recorded from the real game · soundtrack synthesized in code', 26, DIM)
notes(s, 'Play the Remotion video here (rockets-demo.mp4).')

# 13 thanks
s = prs.slides.add_slide(blank); bg(s)
text(s, 0.9, 1.9, 11, 1.2, 'Thank you!', 80, TXT, True); text(s, 0.9, 3.3, 11, 0.8, '火箭太空探险', 44, ACC, True, font='Microsoft YaHei')
text(s, 0.9, 4.5, 11.5, 1.8, ['Play: rockets-spacegame.vercel.app', 'Code: github.com/EricGanDeExpert/rockets-spacegame', 'Questions? Join a room and fly with us.'], 24, TXT)
prs.save(OUT); print('saved', OUT, len(prs.slides._sldIdLst), 'slides')
