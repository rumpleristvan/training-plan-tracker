"""Generate PWA icons: rising weekly bars (planned in pale violet, done in white) with a check mark."""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
VIOLET, PLAN, WHITE, GREEN = (74, 47, 158), (134, 112, 208), (255, 255, 255), (96, 211, 130)

def icon(size, maskable=False):
    S = size * 4
    im = Image.new('RGB', (S, S), VIOLET)
    d = ImageDraw.Draw(im)
    pad = S * (0.23 if maskable else 0.14)
    w = S - 2 * pad
    base, bar, r = S - pad, w * 0.19, w * 0.035
    for i, (plan, done) in enumerate([(0.34, 0.34), (0.52, 0.46), (0.72, 0.72), (1.0, 0)]):
        x = pad + i * (w - bar) / 3
        d.rounded_rectangle([x, base - w * plan, x + bar, base], radius=r, fill=PLAN)
        if done:
            d.rounded_rectangle([x, base - w * done, x + bar, base], radius=r, fill=WHITE)
    t = int(w * 0.09)
    pts = [(pad + w * 0.06, pad + w * 0.22), (pad + w * 0.2, pad + w * 0.36), (pad + w * 0.48, pad + w * 0.04)]
    d.line(pts, fill=GREEN, width=t, joint='curve')
    for x, y in (pts[0], pts[2]):
        d.ellipse([x - t / 2, y - t / 2, x + t / 2, y + t / 2], fill=GREEN)
    return im.resize((size, size), Image.LANCZOS)

os.makedirs(OUT, exist_ok=True)
for s in (192, 512):
    icon(s).save(os.path.join(OUT, f'icon-{s}.png'))
    icon(s, True).save(os.path.join(OUT, f'icon-maskable-{s}.png'))
icon(180).save(os.path.join(OUT, 'apple-touch-icon.png'))
icon(64).save(os.path.join(OUT, 'favicon.png'))
print('icons written')
