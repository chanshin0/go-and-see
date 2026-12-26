"""뽑은 그림을 화면에 쓸 크기로 줄여 src/art/에 놓는다(AVIF와 WebP). 크기와 붉은 글씨의 자리는 size.json에 적는다.
  uv run --with pillow --with numpy python art/pack.py <뽑은 폴더>
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art'); os.makedirs(OUT, exist_ok=True)
total = 0
J = os.path.join(OUT, 'size.json'); SIZE = json.load(open(J)) if os.path.exists(J) else {}
SIZE = {k: v for k, v in SIZE.items() if k.endswith('-at') or os.path.exists(os.path.join(OUT, k + '.avif'))} # 없앤 그림은 목록에서도 뺀다
def save(im, name, q, webp=True):
    global total; SIZE[name] = list(im.size)
    f = os.path.join(OUT, name); im.save(f + '.avif', quality=q, speed=2); size = [os.path.getsize(f + '.avif')]
    if webp: im.save(f + '.webp', quality=min(q + 14, 86), method=6); size.append(os.path.getsize(f + '.webp'))
    total += sum(size); print(name, im.size, ' '.join(f'{s / 1024:.0f}KB' for s in size))
def load(n):
    f = os.path.join(SRC, n + '.png'); return Image.open(f) if os.path.exists(f) else None

for cam, w in (('phone', 1000), ('wide', 2200)):
    for t in ('night', 'morning', 'dusk'):
        im = load(f'{cam}-{t}-w')
        if not im: continue
        im = im.convert('RGB'); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        blank = load(f'{cam}-{t}')
        if blank: # 밤 그림은 빈 줄로 두고, 붉은 글씨만 같은 크기의 투명한 판에 따로 뽑아 그 위에 쓴다
            b = blank.convert('RGB').resize(im.size, Image.LANCZOS); a, c = np.asarray(im, float), np.asarray(b, float)
            d = np.abs(a - c).max(2); d = np.where(d > 16, 255, 0).astype('uint8'); m = Image.fromarray(d).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2)); x0, y0, x1, y1 = m.getbbox()
            ink = im.convert('RGBA'); ink.putalpha(m); save(ink, f'{cam}-ink', 38)
            SIZE[f'{cam}-ink-at'] = [round(v * 100, 2) for v in (x0 / im.width, y0 / im.height, (x1 - x0) / im.width, (y1 - y0) / im.height)]
            print(f'  붉은 글씨 자리: left {x0 / im.width * 100:.2f}% top {y0 / im.height * 100:.2f}% width {(x1 - x0) / im.width * 100:.2f}% height {(y1 - y0) / im.height * 100:.2f}%')
            im = b
        save(im, f'{cam}-{t}', 74 if cam == 'phone' else 70)
def clean(im):
    """오려 낸 물건의 바탕에 옅게 깔린 그늘을 걷고, 그림자가 가장자리에서 네모나게 끊기지 않게 푼다. 물건 자체는 그대로 둔다."""
    a = np.asarray(im.convert('RGBA')).copy(); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; v = a[..., 3].astype(float)
    v = np.clip((v - 13) / 242, 0, 1); edge = np.clip(np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) / (w * .24), 0, 1); edge = edge * edge * (3 - 2 * edge)
    solid = np.clip((v - .8) / .15, 0, 1); a[..., 3] = (v * (solid + (1 - solid) * edge) * 255).astype('uint8'); return Image.fromarray(a)
for n in sorted(os.listdir(SRC)):
    if not n.startswith('still-') or not n.endswith('.png'): continue
    save(clean(Image.open(os.path.join(SRC, n))), n[6:-4], 72)
# 공유 그림의 바탕: 밤은 식탁, 낮은 종이빛 위의 물건
def shade(im, color, a, b):
    """왼쪽은 글이 놓일 단색, 오른쪽으로 가며 그림이 드러난다."""
    x = np.linspace(0, 1, im.width)[None, :, None]; k = np.clip((x - a) / (b - a), 0, 1); return Image.fromarray((np.asarray(im, float) * k + np.array(color, float) * (1 - k)).astype('uint8'))
im = load('wide-night-w')
if im:
    h = im.height; w = round(h * 1200 / 630); im = im.convert('RGB').crop((im.width - w - round(im.width * .074), 0, im.width - round(im.width * .074), h)).resize((1200, 630), Image.LANCZOS); shade(im, (35, 41, 42), .24, .66).save(os.path.join(OUT, 'og-night.jpg'), quality=86)
im = load('still-visit')
if im:
    bg = Image.new('RGB', (1200, 630), (243, 236, 220)); im = clean(im); w = 640; im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS); bg.paste(im, (1200 - w + 6, 160), im); bg.save(os.path.join(OUT, 'og-day.jpg'), quality=88)
json.dump(SIZE, open(J, 'w'), indent=0, sort_keys=True); print(f'모두 {total / 1024:.0f}KB')
