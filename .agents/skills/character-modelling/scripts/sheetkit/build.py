"""Other proportions for the same drawing: from a table of heights and widths to a change of places for the pen (Ink(warp=...))."""
import numpy as np


class Frame:
    """top, chin, eye: heights in the drawing; h, drop: new height of the head and share of it from the eyes to the chin; wide: [(height in the drawing, factor of the width), ...] from the ground to the neck; hair: width of the hair against the head; low: what the legs and the trunk keep of their height (1: the neck ends where the new chin is)."""
    def __init__(s, top, chin, eye, h, drop, wide, hair=1., long=1.):
        s.h, s.chin = h, top - h; s.eye = s.chin + drop * h; k = h / (top - chin) * hair; z = np.linspace(-.1, top + .3, 900)
        s.z0 = z; s.z1 = np.interp(z, [-.1, 0, chin, eye, top, top + .3], [-.1, 0, s.chin, s.eye, top, top + .3 * h / (top - chin)]); a = [v for v, _ in wide] + [chin - .02, chin + .02, top + .3]; b = [v for _, v in wide] + [k, k, k]; n = 21; w = np.interp(z, a, b); g = np.hanning(n + 2)[1:-1]; g /= g.sum(); f = lambda v: np.convolve(np.pad(v, n // 2, 'reflect', reflect_type='odd'), g, 'valid'); s.z1, s.w = f(s.z1), f(w)

    def __call__(s, p): x, z = p[:, 0], p[:, 1]; return np.stack([x * np.interp(z, s.z0, s.w), np.interp(z, s.z0, s.z1)], 1)
