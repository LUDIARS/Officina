"""Character sheets of the samples: three views on one scale and one ground line, the face, the way of the hair, details, colours.
    sheet_fine.py stargazer|courier|lamplighter out_folder [anime|manga|real] [sheet|views|face]
Writes NAME_sheet.png and the three views by themselves (NAME_front.png, _side.png, _back.png: 1000 pixels per metre, the same places in each).
The figures are drawn from outlines in metres (*_art.py), not from a model, so that comparing a model with them means something."""
import importlib
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), *q) for q in (['..', 'scripts', 'sheetkit'], ['.'])]
from ink import Ink, curve, even, printed, rgb, solid  # noqa: E402
import heads  # noqa: E402

MODE, F = 'anime', None                                                                                          # the way of drawing and its proportions
STYLE = dict(anime='', manga='　【漫画より】', real='　【リアルより】')
LINE = dict(anime=.78, manga=.95, real=.78)
put = lambda x, z: (x, z) if F is None else tuple(F(np.array([[x, z]], float))[0])                                # where a place of the drawing stands now

FONT = next((f for f in (os.environ.get('SHEET_FONT', ''), '/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 'C:/Windows/Fonts/meiryo.ttc') if f and os.path.exists(f)), None)
font = lambda s: ImageFont.truetype(FONT, s) if FONT else ImageFont.load_default(s)
PAPER, CARD, INK, SOFT = '#f4f6fa', '#ffffff', '#33364a', '#8b90a8'


def view(m, name, w, h, px, x, z, ss=2, line=None):
    """Picture of a view: px pixels per metre, the place (x, z) in the middle."""
    p = Ink(w, h, px, w / 2 - x * px, h / 2 + z * px, ss=ss, line=line or LINE[MODE], mode=MODE, warp=F); getattr(m, name)(p); return p


def paste(im, p, x, y, back): im.paste(p.image(back), (x, y))


def flow(m, w):
    """The head from above: parting, whorl and the way of the locks."""
    p = Ink(w, w, w / .40, w / 2, w / 2, ss=2, mode=MODE, line=LINE[MODE]); h = m.HAIR; az, (a0, a1) = m.PART; R = lambda a: np.array([np.sin(a) * .135, -np.cos(a) * (.150 if np.cos(a) > 0 else .165)]); a = np.linspace(0, 2 * np.pi, 60, endpoint=False); O = np.array([R(t) for t in a]); p.inkc = h.ink
    with p.form(O, h.root, 2., h.ink, h.dark, (-.02, .015), raw=True):
        f, k = R(np.radians(az)) * .78, np.array([0, .050]); n = 26
        for i in range(n):
            t = (i + .5) / n; g = np.radians(az + t * 360); e = R(g) * 1.02; u = np.clip(1 - abs(((np.degrees(g) - az + 180) % 360) - 180) / 150, 0, 1); s = k + (f - k) * u; d = abs(np.sin(g - np.radians(az))) * np.array([1 if np.sin(g - np.radians(az)) > 0 else -1, 0]); p.stroke([s, s + (e - s) * .35 + d * .020 * u, e], 1.0 if i % 3 else 1.5, h.light if h.root.sum() < .5 else h.line if i % 3 else h.ink, (.3, .4))
        p.stroke([f, (f + k) / 2 + [.002, 0], k], 3.2, h.light, (.2, .2)); p.dot(*k, .006, None, h.light)
    return p


def sheet(m, key, out):
    chin = m.CHIN if F is None else F.chin; hh_ = m.H if F is None else F.h; eye = m.EYE if F is None else F.eye
    W, H, base = 6300, 3300, 3010; top = m.TALL; im = Image.new('RGB', (W, H), PAPER); d = ImageDraw.Draw(im); left, room = 210, 3960; k = dict(anime=1., manga=1.10, real=1.)[MODE] if m.WHO == 'lamp' else 1.; wide = (m.WIDE * k, .62, m.WIDE * k); PX = int(min(room / sum(wide), (base - 360) / (top + .06)))
    d.text((left - 60, 90), m.NAME, INK, font(120)); d.text((left - 60 + d.textlength(m.NAME, font(120)) + 50, 148), f'身長 {top * 100:.0f} cm　{top / (top - chin):.1f} 頭身　{m.ABOUT}{STYLE[MODE]}', SOFT, font(54))
    for n, z in [*m.LINES, ('地面', 0.)]:
        z = put(0, z)[1]
        y = base - z * PX
        for x in range(left - 20, 4160, 26): d.line((x, y, x + 13, y), fill='#cfd5e4', width=3)
        d.text((36, y - 44), n, SOFT, font(34)); d.text((36, y - 6), f'{abs(z) * 100:.0f} cm', '#a9afc4', font(28))
    hh = int((top + .12) * PX)
    x = left + int(room - sum(wide) * PX) // 2
    for i, (v, n) in enumerate((('front', '正面'), ('side', '横'), ('back', '後ろ'))):
        cw = int(wide[i] * PX); p = view(m, v, cw, hh, PX, .02 if v == 'side' else 0, hh / 2 / PX - 40 / PX, 2); q = p.image(PAPER); a = Image.fromarray((np.clip(p.a, 0, 1) * 255).astype(np.uint8)).resize(q.size, Image.LANCZOS); im.paste(q, (x, base + 40 - hh), a); d.text((x + cw / 2, H - 190), n, INK, font(60), 'ma'); x += cw
    # face
    x0, y0, w = 4260, 90, 1980; card = lambda x, y, w, h: d.rounded_rectangle((x, y, x + w, y + h), 36, CARD, '#dfe3ee', 3); head = top - chin; s = 1320
    card(x0, y0, s, s); paste_in(im, view(m, 'front', s - 16, s - 16, s / (head * 1.34), 0, chin + head * .50, 2), x0 + 8, y0 + 8); d.text((x0 + 36, y0 + s - 76), '顔', INK, font(50))
    card(x0 + s + 30, y0, w - s - 30, 640); paste_in(im, flow(m, 560), x0 + s + 70, y0 + 14); d.text((x0 + s + 60, y0 + 560), '髪の流れ（上から）', INK, font(40)); e = heads.EYE.get((m.WHO, MODE), m.EYES)
    card(x0 + s + 30, y0 + 670, w - s - 30, 650); paste_in(im, view(m, 'front', 600, 560, 600 / (e.w * hh_ * 1.55), -heads.EYEX.get((m.WHO, MODE), m.EYEX) * hh_, eye, 2), x0 + s + 45, y0 + 690); d.text((x0 + s + 60, y0 + 1240), '目', INK, font(40))
    # details
    g = 636; y1 = y0 + s + 40
    for i, (n, v, x, z, r) in enumerate(m.DETAILS): X, Y = x0 + (g + 36) * (i % 3), y1 + (g + 36) * (i // 3); card(X, Y, g, g); paste_in(im, view(m, v, g - 12, g - 12, (g - 12) / r, *put(x, z), 2), X + 6, Y + 6); d.text((X + 28, Y + g - 62), n, INK, font(40), stroke_width=6, stroke_fill=CARD)
    y2 = y1 + (g + 36) * 2 + 24; n = len(m.COLORS); cwid = w / 6
    for i, (t, c) in enumerate(m.COLORS):
        if MODE == 'manga': c = '#' + ''.join(f'{int(v * 255 + .5):02x}' for v in np.clip(printed(solid(dict([('#37364f', '#191720')]).get(c, c))), 0, 1))
        X, Y = x0 + cwid * (i % 6), y2 + 190 * (i // 6); d.rounded_rectangle((X, Y, X + 96, Y + 96), 20, c, '#c9cede', 3); d.text((X + 112, Y + 4), t, INK, font(34)); d.text((X + 112, Y + 52), c, SOFT, font(30)); 
    im.save(os.path.join(out, key + '_sheet.png'))


def paste_in(im, p, x, y):
    q = p.image(CARD); r = Image.new('L', q.size); ImageDraw.Draw(r).rounded_rectangle((0, 0, q.width - 1, q.height - 1), 30, 255); im.paste(q, (x, y), r)


def face(m, w=1300, tall=1.34):
    """The face panel by itself."""
    chin = m.CHIN if F is None else F.chin; h = m.TALL - chin; return view(m, 'front', w, w, w / (h * tall), 0, chin + h * .50, 2).image(CARD)


def use(who, mode):
    global MODE, F
    MODE, F = mode, heads.frame(who, mode)


if __name__ == '__main__':
    key, out = sys.argv[1:3]; mode = sys.argv[3] if len(sys.argv) > 3 else 'anime'; what = sys.argv[4] if len(sys.argv) > 4 else 'sheet views'; m = importlib.import_module(key + '_art'); os.makedirs(out, exist_ok=True); use(m.WHO, mode); heads.to_print() if mode == 'manga' else None
    if 'face' in what: face(m).save(os.path.join(out, f'{key}_face.png'))
    for v in ('front', 'side', 'back') if 'views' in what else (): view(m, v, 1300, 1900, 1000, 0, .89, 2).image(PAPER).save(os.path.join(out, f'{key}_{v}.png'))
    if 'sheet' in what: sheet(m, key, out)
    print(key, mode)
