"""Render "เมื่อผมแฮ็กได้ทุกอย่างในโรงเรียน" - a 60s 9:16 cartoon clip.

Usage: python3 make_clip.py out.mp4 [seconds_limit]
Draws every frame with Pillow (2x supersampled) and pipes raw frames to ffmpeg.
Output is silent; voiceover script lives in voiceover.md.
"""
import math
import random
import subprocess
import sys
from multiprocessing import Pool

from PIL import Image, ImageDraw, ImageFont

W, H, FPS, DUR, S = 576, 1024, 30, 60, 2
FONT = "/usr/share/fonts/opentype/tlwg/Loma-Bold.otf"
_fonts = {}


def font(sz):
    if sz not in _fonts:
        _fonts[sz] = ImageFont.truetype(FONT, int(sz * S))
    return _fonts[sz]


# ---------- palette ----------
RED = (200, 30, 40)
BLUE = (60, 110, 190)
SKY = (140, 200, 240)
INK = (20, 20, 25)
WHITE = (250, 250, 250)
FLOOR_A, FLOOR_B = (190, 190, 200), (150, 150, 165)


class D:
    """Tiny drawing wrapper that works in logical (576x1024) units."""

    def __init__(self):
        self.im = Image.new("RGB", (W * S, H * S), WHITE)
        self.d = ImageDraw.Draw(self.im)

    def rect(self, x0, y0, x1, y1, fill=None, outline=None, w=3):
        self.d.rectangle([x0 * S, y0 * S, x1 * S, y1 * S], fill=fill,
                         outline=outline, width=int(w * S) if outline else 0)

    def rrect(self, x0, y0, x1, y1, r=12, fill=None, outline=None, w=3):
        self.d.rounded_rectangle([x0 * S, y0 * S, x1 * S, y1 * S], r * S,
                                 fill=fill, outline=outline,
                                 width=int(w * S) if outline else 0)

    def ell(self, cx, cy, rx, ry, fill=None, outline=INK, w=3):
        self.d.ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S],
                       fill=fill, outline=outline, width=int(w * S) if outline else 0)

    def poly(self, pts, fill=None, outline=INK, w=3):
        p = [(x * S, y * S) for x, y in pts]
        self.d.polygon(p, fill=fill)
        if outline:
            self.d.line(p + [p[0]], fill=outline, width=int(w * S), joint="curve")

    def line(self, pts, fill=INK, w=4):
        self.d.line([(x * S, y * S) for x, y in pts], fill=fill, width=int(w * S), joint="curve")

    def text(self, x, y, s, sz=40, fill=WHITE, stroke=INK, sw=4, anchor="mm"):
        self.d.text((x * S, y * S), s, font=font(sz), fill=fill, anchor=anchor,
                    stroke_width=int(sw * S), stroke_fill=stroke)


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


# ---------- characters ----------
def char(d, cx, by, s=1.0, kind="hero", t=0.0, mouth="smile", arms="down", look=0, bob=True):
    """cx = centre x, by = ground y. Round white head, tiny body, stick legs."""
    off = math.sin(t * 6 + cx) * 3 * s if bob else 0
    hy = by - 215 * s + off  # head centre
    suit = {"teacher": (40, 40, 60), "principal": (30, 40, 90)}.get(kind)
    shirt = suit or WHITE
    pants = suit or BLUE
    # legs
    for dx in (-14, 14):
        d.line([(cx + dx * s, by - 70 * s), (cx + dx * s, by)], fill=INK, w=7 * s)
        d.ell(cx + dx * s + 5 * s, by, 12 * s, 5 * s, fill=INK, outline=None)
    # body
    d.rrect(cx - 34 * s, by - 150 * s + off, cx + 34 * s, by - 62 * s, 10 * s, fill=shirt)
    if kind in ("teacher", "principal"):
        d.poly([(cx - 6 * s, by - 150 * s + off), (cx + 6 * s, by - 150 * s + off),
                (cx + 3 * s, by - 100 * s), (cx - 3 * s, by - 100 * s)], fill=RED, w=2)
    else:
        d.rrect(cx - 34 * s, by - 90 * s, cx + 34 * s, by - 62 * s, 6 * s, fill=pants)
    # arms
    ay = by - 138 * s + off
    if arms == "down":
        d.line([(cx - 34 * s, ay), (cx - 42 * s, ay + 60 * s)], w=6 * s)
        d.line([(cx + 34 * s, ay), (cx + 42 * s, ay + 60 * s)], w=6 * s)
    elif arms == "up":
        a = math.sin(t * 10) * 10 * s
        d.line([(cx - 34 * s, ay), (cx - 60 * s, ay - 70 * s + a)], w=6 * s)
        d.line([(cx + 34 * s, ay), (cx + 60 * s, ay - 70 * s - a)], w=6 * s)
    elif arms == "type":
        a = math.sin(t * 25) * 5 * s
        d.line([(cx - 34 * s, ay), (cx - 30 * s, ay + 55 * s + a)], w=6 * s)
        d.line([(cx + 34 * s, ay), (cx + 30 * s, ay + 55 * s - a)], w=6 * s)
    elif arms == "point":
        d.line([(cx - 34 * s, ay), (cx - 42 * s, ay + 60 * s)], w=6 * s)
        d.line([(cx + 34 * s, ay), (cx + 85 * s, ay + 10 * s)], w=6 * s)
    # hair behind head
    if kind == "girl":
        d.ell(cx, hy + 6 * s, 70 * s, 66 * s, fill=INK)
    # head
    d.ell(cx, hy, 62 * s, 56 * s, fill=WHITE)
    # hair front
    if kind == "hero":
        d.ell(cx, hy - 54 * s, 40 * s, 16 * s, fill=INK)
        d.ell(cx + 6 * s, hy - 74 * s, 12 * s, 14 * s, fill=INK)
    elif kind == "girl":
        d.ell(cx, hy - 40 * s, 60 * s, 22 * s, fill=INK, outline=None)
        d.ell(cx, hy, 62 * s, 56 * s, fill=None)
    elif kind in ("teacher", "principal"):
        d.ell(cx, hy - 48 * s, 48 * s, 14 * s, fill=(170, 170, 175))
    # eyes
    ex = look * 6 * s
    blink = (int(t * 2.2 + cx) % 7 == 0) and (t * 2.2 % 1 < 0.15)
    for dx in (-22, 22):
        if mouth == "sleep" or blink:
            d.line([(cx + dx * s - 9 * s, hy - 4 * s), (cx + dx * s + 9 * s, hy - 4 * s)], w=3 * s)
        elif mouth == "o":
            d.ell(cx + dx * s + ex, hy - 4 * s, 9 * s, 12 * s, fill=INK, outline=None)
            d.ell(cx + dx * s + ex, hy - 8 * s, 3 * s, 4 * s, fill=WHITE, outline=None)
        else:
            d.ell(cx + dx * s + ex, hy - 4 * s, 8 * s, 10 * s, fill=INK, outline=None)
    if kind in ("teacher", "principal"):
        for dx in (-22, 22):
            d.ell(cx + dx * s, hy - 4 * s, 18 * s, 16 * s, fill=None, w=3)
        d.line([(cx - 4 * s, hy - 4 * s), (cx + 4 * s, hy - 4 * s)], w=3)
    # mouth
    my = hy + 26 * s
    if mouth == "smile":
        d.d.arc([(cx - 18 * s) * S, (my - 16 * s) * S, (cx + 18 * s) * S, (my + 12 * s) * S],
                10, 170, fill=INK, width=int(4 * S))
    elif mouth == "o":
        d.ell(cx, my, 11 * s, 15 * s, fill=INK, outline=None)
    elif mouth == "flat":
        d.line([(cx - 14 * s, my), (cx + 14 * s, my)], w=4 * s)
    elif mouth == "worry":
        d.d.arc([(cx - 16 * s) * S, (my - 2 * s) * S, (cx + 16 * s) * S, (my + 22 * s) * S],
                190, 350, fill=INK, width=int(4 * S))
    elif mouth == "grin":
        d.rrect(cx - 22 * s, my - 6 * s, cx + 22 * s, my + 14 * s, 8 * s, fill=WHITE, w=3)
        d.line([(cx - 22 * s, my + 4 * s), (cx + 22 * s, my + 4 * s)], w=2)
    elif mouth == "sleep":
        d.ell(cx, my + 4 * s, 8 * s, 6 * s, fill=INK, outline=None)
    if mouth == "worry":
        d.ell(cx + 56 * s, hy - 24 * s + (t * 40 % 30) * s, 6 * s, 9 * s, fill=(120, 190, 240), w=2)
    return hy


# ---------- backgrounds ----------
def bg_building(d, t, zoom=1.0):
    d.rect(0, 0, W, H, fill=SKY)
    d.rect(0, 700, W, H, fill=(90, 90, 100), outline=None)
    bw = 420 * zoom
    x0 = W / 2 - bw / 2
    top = 80 - (zoom - 1) * 300
    d.rect(x0, top, x0 + bw, 760, fill=(235, 235, 245))
    d.rect(x0, top + 60, x0 + bw, top + 110, fill=RED)
    rows = int((760 - top - 140) // 70)
    for r in range(rows):
        for c in range(5):
            wx = x0 + 20 + c * (bw - 40) / 5
            wy = top + 140 + r * 70
            d.rect(wx, wy, wx + (bw - 70) / 5, wy + 48, fill=BLUE)
    d.rect(W / 2 - 55, 640, W / 2 + 55, 760, fill=(60, 60, 80))
    d.ell(W / 2, 600, 55, 55, fill=RED)  # school emblem
    d.text(W / 2, 600, "ร.ร.", 34, fill=WHITE)
    # roundabout
    d.ell(W / 2, 860, 150, 40, fill=(70, 140, 70))
    d.ell(W / 2, 860, 150, 40, fill=None, outline=RED, w=8)


def bg_room(d, t, board=True):
    d.rect(0, 0, W, 650, fill=(205, 205, 215))
    d.rect(0, 650, W, H, fill=FLOOR_A)
    for r in range(8):
        for c in range(10):
            if (r + c) % 2 == 0:
                d.rect(c * 58, 650 + r * 48, c * 58 + 58, 650 + r * 48 + 48, fill=FLOOR_B, outline=None)
    d.rect(0, 640, W, 652, fill=(110, 110, 125))
    # ceiling light
    d.rect(180, 20, 400, 36, fill=WHITE)
    if board:
        d.rect(60, 120, 516, 400, fill=(245, 245, 235), outline=INK, w=6)


def desk(d, x, y, w=220):
    d.rect(x, y, x + w, y + 24, fill=(150, 90, 60))
    d.rect(x + 10, y + 24, x + 22, y + 120, fill=(110, 70, 50))
    d.rect(x + w - 22, y + 24, x + w - 10, y + 120, fill=(110, 70, 50))


def laptop(d, x, y, t, code=True, scale=1.0):
    w, h = 190 * scale, 120 * scale
    d.rrect(x - w / 2, y - h, x + w / 2, y, 8, fill=(30, 30, 38))
    if code:
        rnd = random.Random(int(t * 12))
        for i in range(9):
            ln = rnd.randint(3, 11)
            d.rect(x - w / 2 + 12, y - h + 10 + i * 11 * scale,
                   x - w / 2 + 12 + ln * 12 * scale, y - h + 16 + i * 11 * scale,
                   fill=(60, 255, 120), outline=None)
    d.rect(x - w / 2 - 14, y, x + w / 2 + 14, y + 10, fill=(90, 90, 100))


def note(d, x, y):
    d.ell(x, y, 12, 9, fill=(255, 230, 80))
    d.line([(x + 11, y), (x + 11, y - 40)], w=4)
    d.line([(x + 11, y - 40), (x + 28, y - 30)], w=4)


# ---------- scenes ----------
def sc_intro(d, t, p):
    bg_building(d, t, zoom=1 + 0.12 * p)


def sc_hack(d, t, p):
    d.rect(0, 0, W, H, fill=(15, 20, 25))
    rnd = random.Random(7)
    for i in range(26):  # matrix rain
        x = 12 + i * 22
        y0 = (t * 220 * (0.5 + rnd.random()) + rnd.random() * 1000) % 1100 - 100
        for j in range(8):
            c = 255 - j * 28
            d.text(x, y0 - j * 26, rnd.choice("01ABXZ"), 22, fill=(40, c, 90), stroke=None, sw=0)
    desk(d, 130, 700, 320)
    laptop(d, 290, 700, t, scale=1.5)
    char(d, 290, 880, 1.3, "hero", t, "grin", "type")
    d.rect(0, 0, W, 0)


def sc_grades(d, t, p):
    bg_room(d, t)
    d.text(W / 2, 160, "ผลสอบ", 36, fill=INK, stroke=None, sw=0)
    subs = ["คณิต", "ฟิสิกส์", "อังกฤษ", "เคมี", "สังคม"]
    shown = int(p * 9) + 1
    for i, sname in enumerate(subs):
        y = 205 + i * 38
        d.text(110, y, sname, 26, fill=INK, stroke=None, sw=0, anchor="lm")
        if i < shown:
            d.text(400, y, "F", 30, fill=(160, 160, 160), stroke=None, sw=0, anchor="lm")
            if shown - i > 1 or (p * 9) % 1 > 0.4:
                d.line([(388, y - 14), (420, y + 14)], fill=RED, w=3)
                d.text(450, y, "4.00", 30, fill=(20, 150, 50), stroke=None, sw=0, anchor="lm")
    desk(d, 150, 700, 280)
    laptop(d, 290, 700, t, scale=1.3)
    char(d, 290, 900, 1.2, "hero", t, "grin", "type")


def sc_friend(d, t, p):
    bg_room(d, t)
    d.rect(100, 160, 476, 380, fill=(30, 60, 40), outline=(120, 80, 50), w=8)
    d.text(W / 2, 220, "อันดับ 1", 40, fill=WHITE, stroke=None, sw=0)
    d.text(W / 2, 290, "ผม  (4.00)", 48, fill=(255, 230, 80), stroke=None, sw=0)
    char(d, 140, 960, 1.35, "girl", t, "o", "up", look=1)
    char(d, 430, 960, 1.35, "hero", t, "grin", "down", look=-1)
    d.text(140, 560, "?!", 60, fill=(255, 230, 80))


def sc_speaker(d, t, p):
    bg_room(d, t, board=False)
    d.rect(180, 120, 400, 330, fill=(60, 60, 70), outline=INK, w=6)
    d.ell(290, 225, 75, 75, fill=(35, 35, 40))
    d.ell(290, 225, 25 + math.sin(t * 20) * 6, 25 + math.sin(t * 20) * 6, fill=(90, 90, 100))
    for i in range(5):  # music notes
        nx = 70 + i * 105
        ny = 120 + ((t * 120 + i * 90) % 260)
        note(d, nx, 450 - ny + 100)
    d.rect(0, 700, W, H, fill=(40, 40, 60), outline=None)
    d.rrect(120, 740, 456, 1000, 12, fill=(120, 80, 50), outline=INK)
    char(d, 290, 960, 1.35, "principal", t, "o", "up", look=1)


def sc_canteen(d, t, p):
    bg_room(d, t, board=False)
    d.rrect(60, 80, 516, 260, 18, fill=(255, 200, 40), outline=INK, w=6)
    d.text(W / 2, 140, "โรงอาหาร", 52, fill=INK, stroke=None, sw=0)
    d.text(W / 2, 215, "ฟรีทุกเมนู!!", 56, fill=RED, stroke=None, sw=0)
    d.rect(40, 640, 536, 700, fill=(190, 190, 200), outline=INK)
    for i, c in enumerate([(240, 180, 60), (200, 60, 50), (90, 170, 80)]):
        d.ell(120 + i * 170, 625, 50, 18, fill=c)
    for i, x in enumerate((110, 290, 470)):
        char(d, x, 980 - (i % 2) * 20, 1.1, ["hero", "girl", "hero"][i], t + i, "grin", "up", look=0)


def sc_timetable(d, t, p):
    bg_room(d, t, board=False)
    d.rect(40, 120, 536, 600, fill=WHITE, outline=INK, w=6)
    days = ["จ", "อ", "พ", "พฤ", "ศ"]
    for c in range(5):
        d.text(115 + c * 90, 150, days[c], 26, fill=INK, stroke=None, sw=0)
    for r in range(5):
        for c in range(5):
            x, y = 70 + c * 90, 175 + r * 82
            filled = (r * 5 + c) < int(p * 30) + 1
            d.rect(x, y, x + 84, y + 76, fill=(120, 220, 130) if filled else (235, 235, 235), outline=INK, w=2)
            if filled:
                d.text(x + 42, y + 38, "พละ", 26, fill=INK, stroke=None, sw=0)
    char(d, 290, 960, 1.2, "hero", t, "grin", "up")


def sc_run(d, t, p):
    d.rect(0, 0, W, 600, fill=SKY)
    d.rect(0, 600, W, H, fill=(190, 70, 50))
    for i in range(6):
        d.line([(0, 640 + i * 70), (W, 640 + i * 70)], fill=WHITE, w=4)
    for i in range(5):
        x = (W + 100) - ((t * 160 + i * 130) % (W + 200))
        char(d, x, 760 + (i % 2) * 120, 0.7, ["hero", "girl"][i % 2], t * 1.5 + i, "grin", "up")
    d.rrect(60, 60, 516, 200, 14, fill=(80, 150, 80), outline=INK)
    d.text(W / 2, 130, "คาบ พละ", 56, fill=WHITE)
    d.rect(150, 880, 430, 900, fill=(150, 90, 60))
    char(d, 290, 900, 1.2, "hero", t, "smile", "down")


def sc_teacher(d, t, p):
    bg_room(d, t, board=False)
    desk(d, 130, 700, 320)
    laptop(d, 250, 700, t, scale=1.3)
    char(d, 250, 900, 1.25, "hero", t, "grin", "type")
    tx = 700 - ease(p * 1.6) * 330
    char(d, tx, 1010, 1.5, "teacher", t, "flat", "down", look=-1)
    if p > 0.6:
        d.text(tx - 40, 380, "…", 80, fill=RED)


def sc_close(d, t, p):
    bg_room(d, t, board=False)
    desk(d, 130, 700, 320)
    lid = ease(p * 3)
    d.rrect(165, 580 + lid * 120, 335, 700, 8, fill=(30, 30, 38))
    d.rect(150, 700, 350, 710, fill=(90, 90, 100))
    char(d, 250, 900, 1.25, "hero", t, "worry", "down", look=1)
    char(d, 470, 1010, 1.5, "teacher", t, "flat", "down", look=-1)
    note(d, 90, 470)
    note(d, 140, 440)


def sc_wake(d, t, p):
    bg_room(d, t, board=False)
    d.rect(0, 120, W, 400, fill=(245, 245, 235), outline=INK, w=6)
    d.text(W / 2, 250, "1 + 1 = ?", 64, fill=INK, stroke=None, sw=0)
    desk(d, 100, 700, 360)
    awake = p > 0.55
    if not awake:
        for i in range(3):
            d.text(400 + i * 40, 560 - i * 55 - (t * 30 % 30), "Z", 40 + i * 14, fill=(80, 90, 160), stroke=WHITE, sw=3)
        char(d, 290, 960 + 50, 1.25, "hero", t, "sleep", "down", bob=False)
    else:
        char(d, 290, 960, 1.25, "hero", t, "o", "up")
        d.text(430, 560, "!", 100, fill=RED)
    tx = 120 if p < 0.55 else 90
    char(d, 90, 1010, 1.5, "teacher", t, "flat", "point")
    if p > 0.3:
        d.text(300, 460 + (1 if int(t * 8) % 2 else 0) * 6, "ก๊อก ก๊อก", 38, fill=RED)


def sc_end(d, t, p):
    bg_building(d, t, zoom=1.15 - 0.1 * p)
    x = 120 + ease(p) * 160
    char(d, x, 880, 1.0 - 0.25 * ease(p), "hero", t * 2, "smile", "down")
    d.rrect(60, 360, 516, 500, 20, fill=(0, 0, 0, ), outline=WHITE, w=4)
    d.text(W / 2, 430, "ฝันก็ยังดี…", 66, fill=(255, 230, 80), stroke=None, sw=0)


SCENES = [
    (0, 2, sc_intro), (2, 5, sc_hack), (5, 9, sc_grades), (9, 13, sc_friend),
    (13, 18, sc_speaker), (18, 23, sc_canteen), (23, 28, sc_timetable),
    (28, 34, sc_run), (34, 40, sc_teacher), (40, 46, sc_close),
    (46, 54, sc_wake), (54, 60, sc_end),
]

# (start, end, text) -- on-screen subtitles, mirrors voiceover.md
CAPS = [
    (0, 2, "โรงเรียนนี้..."),
    (2, 5, "วันหนึ่งผมแฮ็กได้ทุกอย่าง"),
    (5, 9, "เริ่มจาก... แก้เกรด"),
    (9, 13, "เพื่อนถามว่า ทำได้ไง"),
    (13, 18, "ต่อมา... เสียงตามสาย"),
    (18, 23, "โรงอาหารฟรีทั้งโรงเรียน"),
    (23, 28, "ตารางเรียน เหลือแต่พละ"),
    (28, 34, "ทุกคนมีความสุข"),
    (34, 40, "ยกเว้นครูฝ่ายปกครอง"),
    (40, 46, "แต่ผมเนียนมาก"),
    (46, 50, "...แล้วผมก็ตื่น"),
    (50, 54, "ครูเคาะโต๊ะ"),
    (54, 60, "พรุ่งนี้... ลองใหม่"),
]
TITLE = "เมื่อผมแฮ็กได้ทุกอย่างในโรงเรียน"


def render(n):
    t = n / FPS
    d = D()
    for a, b, fn in SCENES:
        if a <= t < b or (n == FPS * DUR - 1 and b == DUR):
            fn(d, t, (t - a) / (b - a))
            break
    # title banner (persistent)
    d.rrect(20, 30, W - 20, 110, 16, fill=(0, 0, 0), outline=(255, 230, 80), w=4)
    d.text(W / 2, 70, TITLE, 30, fill=(255, 230, 80), stroke=None, sw=0)
    for a, b, s in CAPS:
        if a <= t < b:
            pop = 1 + 0.08 * max(0, 1 - (t - a) * 8)
            d.text(W / 2, 600, s, int(46 * pop), fill=WHITE, stroke=INK, sw=6)
    # scene-change flash
    for a, _, _ in SCENES[1:]:
        if 0 <= t - a < 0.12:
            ov = Image.new("RGB", d.im.size, WHITE)
            d.im = Image.blend(d.im, ov, 0.6 * (1 - (t - a) / 0.12))
    return d.im.resize((W, H), Image.LANCZOS).tobytes()


if __name__ == "__main__":
    out = sys.argv[1]
    secs = float(sys.argv[2]) if len(sys.argv) > 2 else DUR
    total = int(secs * FPS)
    ff = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264",
         "-pix_fmt", "yuv420p", "-crf", "20", out], stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for i, fr in enumerate(pool.imap(render, range(total), chunksize=8)):
            ff.stdin.write(fr)
            if i % 150 == 0:
                print(f"frame {i}/{total}", flush=True)
    ff.stdin.close()
    ff.wait()
