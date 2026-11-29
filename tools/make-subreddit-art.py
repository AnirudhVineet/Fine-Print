"""Draws r/FinePrintGame banner + icon in the game's paper/ink style. Run: python tools/make-subreddit-art.py"""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'subreddit')
F = 'C:/Windows/Fonts/'
PAPER, DESK, INK, MUTED, RULE, RED = '#FFFDF7', '#EFE8DC', '#1E1A15', '#6A6156', '#D9CFBF', '#C4302B'

def font(name, size): return ImageFont.truetype(F + name, size)

def stamp(text, size, w, h, color=RED, angle=-8, fsize=None):
    """Rubber-stamp: double rounded border + text, rotated, on transparent layer."""
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6, 6, w - 6, h - 6], radius=14, outline=color, width=size)
    d.rounded_rectangle([6 + size * 2, 6 + size * 2, w - 6 - size * 2, h - 6 - size * 2], radius=10, outline=color, width=max(2, size // 2))
    f = font('courbd.ttf', fsize or int(h * 0.42))
    tw, th = d.textbbox((0, 0), text, font=f)[2:]
    d.text(((w - tw) / 2, (h - th) / 2 - th * 0.12), text, font=f, fill=color)
    return img.rotate(angle, expand=True, resample=Image.BICUBIC)

def banner(W=1920, H=384):
    img = Image.new('RGB', (W, H), DESK)
    d = ImageDraw.Draw(img)
    # paper sheet
    d.rectangle([60, 28, W - 60, H - 28], fill=PAPER, outline=RULE, width=2)
    for y in range(92, H - 40, 34):  # ruled lines
        d.line([(120, y), (W - 120, y)], fill='#F1EADD', width=1)
    d.line([(110, 40), (110, H - 40)], fill='#EBC9C4', width=2)  # margin line
    # title + tagline
    d.text((160, 70), 'FINE PRINT', font=font('courbd.ttf', 118), fill=INK)
    d.text((166, 206), 'Write the rule. Find the loophole.', font=font('cour.ttf', 40), fill=INK)
    d.text((166, 262), 'A new case every day at 00:00 UTC', font=font('cour.ttf', 26), fill=MUTED)
    # signature line
    d.text((166, 306), 'x', font=font('courbd.ttf', 28), fill=MUTED)
    d.line([(196, 334), (640, 334)], fill=MUTED, width=2)
    # stamp
    s = stamp('CASE OPEN', 7, 520, 150)
    img.paste(s, (W - 120 - s.width, (H - s.height) // 2), s)
    # tiny guest-token row (plain circles, no emoji fonts needed)
    for i, c in enumerate(['#2A5BA6', '#B9800F', '#2E7A4E', '#C4302B', '#6A6156']):
        cx = 760 + i * 58
        d.ellipse([cx - 20, 306 - 20 + 14, cx + 20, 306 + 20 + 14], outline=c, width=4)
    img.save(os.path.join(OUT, 'banner-1920x384.png'))

def icon(S=256):
    img = Image.new('RGB', (S, S), PAPER)
    d = ImageDraw.Draw(img)
    d.ellipse([14, 14, S - 14, S - 14], outline=RED, width=10)
    d.ellipse([34, 34, S - 34, S - 34], outline=RED, width=4)
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    f = font('courbd.ttf', 96)
    l, t, r, b = ld.textbbox((0, 0), '§', font=f)
    ld.text(((S - (r - l)) / 2 - l, 58 - t), '§', font=f, fill=INK)
    f2 = font('courbd.ttf', 21)
    l2, t2, r2, b2 = ld.textbbox((0, 0), 'FINE PRINT', font=f2)
    ld.text(((S - (r2 - l2)) / 2 - l2, 170 - t2), 'FINE PRINT', font=f2, fill=RED)
    ld.line([(78, 160), (S - 78, 160)], fill=RED, width=2)
    layer = layer.rotate(-8, resample=Image.BICUBIC)
    img.paste(layer, (0, 0), layer)
    img.save(os.path.join(OUT, 'icon-256.png'))

os.makedirs(OUT, exist_ok=True)
banner(); icon()
print('ok')
