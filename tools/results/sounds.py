"""Sounds of the victory and defeat screens -> src/assets/sounds/results/*.mp3 (needs numpy and ffmpeg).

    python3 tools/results/sounds.py

To use your own sound, replace the .mp3 with a file of the same name (.mp3, .wav or .ogg).
Running this script again makes the originals again."""
import os, subprocess, wave
import numpy as np

OUT = os.path.join(os.path.dirname(__file__), '../../src/assets/sounds/results')
SR = 44100
rng = np.random.default_rng(7)


def t(d): return np.arange(int(SR * d)) / SR
def env(x, a, k): return np.minimum(1, x / a) * np.exp(-x * k)


def tone(f, d, k=8, a=.004, parts=((1, 1),), to=None):
    """A note: `parts` are (multiple, loudness), `to` slides the pitch."""
    x = t(d); fr = f * (to / f) ** (x / d) if to else np.full_like(x, f)
    ph = 2 * np.pi * np.cumsum(fr) / SR
    return sum(v * np.sin(ph * m) for m, v in parts) * env(x, a, k)


def noise(d, lo, hi, k=8, a=.004):
    n = int(SR * d); f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(rng.standard_normal(n))
    s[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(s, n)
    return y / np.abs(y).max() * env(t(d), a, k)


def mix(*parts):
    """(start in seconds, loudness, sound)"""
    n = max(int(SR * s) + len(y) for s, _, y in parts); out = np.zeros(n)
    for s, v, y in parts: i = int(SR * s); out[i:i + len(y)] += v * y
    return out


BELL = ((1, 1), (2, .45), (3.01, .22), (4.2, .12))
WOOD = ((1, 1), (2.7, .4), (4.9, .18))
C, E, G, A, C2, E2, G2 = 523.25, 659.25, 783.99, 880, 1046.5, 1318.5, 1568
whoosh = lambda d, lo, hi: noise(d, lo, hi, k=3, a=d * .55)

SOUNDS = {
    'banner-slam': mix((0, .25, whoosh(.18, 400, 2600)), (.16, 1, tone(120, .5, 9, to=42)), (.16, .6, noise(.3, 60, 1400, 14)), (.17, .3, tone(260, .25, 16, parts=WOOD))),
    'hero-pop': mix((0, .8, tone(230, .22, 9, to=760)), (.09, .25, tone(C2, .25, 14, parts=BELL))),
    'star': mix((0, .8, tone(C2, .9, 5, parts=BELL)), (0, .45, tone(150, .12, 28)), (0, .2, noise(.05, 2500, 9000, 60))),
    'coin-fly': mix((0, .5, whoosh(.32, 700, 4200)), (.05, .16, tone(1700, .22, 9, to=2500))),
    'coin-tick': mix((0, .7, tone(1450, .09, 45, a=.001, parts=((1, 1), (2.4, .5)))), (0, .15, noise(.02, 3000, 9000, 120))),
    'xp-tick': mix((0, .7, tone(740, .09, 40, a=.001, parts=((1, 1), (2, .5), (3, .2))))),
    'loot': mix((0, .7, tone(520, .12, 26, parts=WOOD)), (.02, .25, tone(E2, .2, 18))),
    'buttons': mix((0, .6, tone(C, .25, 11, parts=BELL)), (.07, .6, tone(G, .4, 9, parts=BELL))),
    'defeat-drop': mix((0, .3, whoosh(.4, 200, 1400)), (.28, .7, tone(150, .4, 10, to=75)), *[(.2 + i * .17, .35, tone(f, .35, 7, a=.02, parts=((1, 1), (2, .3), (3, .1)))) for i, f in enumerate((392, 349, 294))]),
    'dizzy': mix(*[(i * .13, .5 - i * .06, tone(f, .3, 9, a=.01, parts=((1, 1), (3, .2)), to=f * .82)) for i, f in enumerate((980, 860, 930, 800))]),
    # a full pile of coins, a full XP orb, a handful of gems
    'coins-land': mix((0, .6, tone(1976, .1, 20, parts=BELL)), (.07, .9, tone(2637, .7, 6, parts=BELL)), (0, .35, tone(170, .14, 24, to=90)), *[(.05 + i * .035, .3, tone(f, .12, 34, parts=((1, 1), (2.4, .5)))) for i, f in enumerate((3100, 2700, 3400, 2900, 3600))]),
    'xp-land': mix((0, .4, tone(300, .3, 8, to=900)), *[(.05 + i * .05, .6, tone(f, .5, 7, parts=BELL)) for i, f in enumerate((G, C2, E2))]),
    'gem-tick': mix((0, .7, tone(2093, .16, 24, a=.001, parts=BELL)), (0, .2, tone(3136, .1, 30))),
    'gems-land': mix(*[(i * .045, .7 - i * .08, tone(f, .8, 6, parts=BELL)) for i, f in enumerate((E2, G2, C2 * 2, E2 * 2))], (.02, .12, noise(.4, 5000, 12000, 9))),
}

os.makedirs(OUT, exist_ok=True)
for name, y in SOUNDS.items():
    y = y / np.abs(y).max() * .85; n = int(SR * .012); y[-n:] *= np.linspace(1, 0, n)
    tmp = f'/tmp/{name}.wav'
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-map_metadata', '-1', '-b:a', '80k', f'{OUT}/{name}.mp3'], check=True)
    os.remove(tmp)
