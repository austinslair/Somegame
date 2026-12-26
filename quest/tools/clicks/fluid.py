# The sounds of the bench where web fluid is made, worked out from what makes them: air bubbles closing in a liquid ring like little bells, higher the smaller they are; a stirring bar rattling round on glass; a small pump. Writes loop-pour, loop-stir, loop-fill
import os, wave, numpy as np
R = 24000; rng = np.random.default_rng(11); HERE = os.path.dirname(os.path.abspath(__file__))
def out(name, x, peak):
    x = x / np.abs(x).max(); x = np.tanh(x * 1.3) / np.tanh(1.3) * peak; w = wave.open(os.path.join(HERE, f'loop-{name}.wav'), 'wb'); w.setparams((1, 2, R, 0, 'NONE', '')); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
def bubbles(T, per, lo, hi, rise=.9):                                          # laid round a circle of T seconds, so the loop has no seam
    N = int(T * R); o = np.zeros(N)
    for _ in range(int(T * per)):
        r = np.exp(rng.uniform(np.log(lo), np.log(hi))); f = 3.26 / r; d = .13 * f + .0072 * f ** 1.5; n = int(min(.09, 6 / d) * R); t = np.arange(n) / R; x = np.exp(-d * t) * np.sin(2 * np.pi * f * (t + rise * rng.uniform(0, 1) * d * t * t * .1)) * np.minimum(1, t / .0004); a = rng.uniform(.1, 1) ** 2 * (r / hi) ** .75; np.add.at(o, (rng.integers(N) + np.arange(n)) % N, x * a)
    return o
def noise(T, lo, hi):
    N = int(T * R); X = np.fft.rfft(rng.normal(size=N)); f = np.fft.rfftfreq(N, 1 / R); return np.fft.irfft(X * (f / lo) ** 2 / (1 + (f / lo) ** 2) / (1 + (f / hi) ** 4) ** .5, N)
def cup(x, f0, q, g): N = len(x); f = np.fft.rfftfreq(N, 1 / R); return np.fft.irfft(np.fft.rfft(x) * (1 + g / (1 + ((f - f0) / (f0 / q)) ** 2)), N)      # the glass it falls into has a pitch of its own
T = 3.0; x = bubbles(T, 420, .0008, .0045) + .05 * noise(T, 900, 5000); out('pour', cup(x, 1150, 5, 1.6), .62)
T = 2.0; N = int(T * R); o = np.zeros(N)
for k in range(28):                                                            # fourteen turns a second: the bar touches the glass twice each
    n = int(.05 * R); t = np.arange(n) / R; x = sum(a * np.exp(-t / d) * np.sin(2 * np.pi * f * t) for f, a, d in ((3150, .5, .006), (5480, .35, .004), (7900, .2, .003), (640, .7, .012))); np.add.at(o, (int((k + rng.normal(0, .05)) * N / 28) + np.arange(n)) % N, x * rng.uniform(.45, 1))
t = np.arange(N) / R; hum = sum(a * np.sin(2 * np.pi * f * t + a) for f, a in ((60, .10), (120, .16), (180, .05), (240, .06), (420, .03))); out('stir', o * .30 + hum + .05 * noise(T, 300, 1800) + .16 * bubbles(T, 60, .001, .004), .55)
T = 2.0; N = int(T * R); t = np.arange(N) / R; beat = .5 + .5 * np.sin(2 * np.pi * 11 * t); out('fill', noise(T, 180, 900) * beat ** 2 * .10 + .20 * np.sin(2 * np.pi * 110 * t) * beat + .06 * np.sin(2 * np.pi * 330 * t) * beat + .30 * bubbles(T, 90, .0009, .003), .5)
