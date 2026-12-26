"""The trains. usage: train.py <package/public/sounds of the npm package game-sound-effects> <folder to write to>

What strikes is real: heavy metal, plates, doors and latches recorded by Kenney ("Impact Sounds", "RPG Audio", CC0 1.0). What rolls, hums and hisses is noise in many bands, each of which swells and fades by itself, sent through a hundred small ringing pieces of steel, nine seconds long, so that nothing in it comes round while you listen. It is hardly ever played faster or slower: a train that speeds up gets louder and brighter, it does not go up like a siren.
"""
import subprocess, sys, wave, numpy as np
from scipy.signal import butter, sosfilt, lfilter, resample
src, D = sys.argv[1:3]; g = np.random.default_rng(11); R, H = 24000, 48000
def band(x, a, b, r=R): return sosfilt(butter(2, [a, b], 'band', fs=r, output='sos'), x)
def low(x, a, r=R): return sosfilt(butter(2, a, 'low', fs=r, output='sos'), x)
def ring(x, f, d, r=R): a = np.exp(-1 / (d * r)); w = 2 * np.pi * f / r; return lfilter([1 - a], [1, -2 * a * np.cos(w), a * a], x)
def unit(x): return x / x.std()
def rec(n, rate=1., r=H):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f'{src}/{n}.mp3', '-ac', '1', '-ar', str(H), '-f', 'f32le', '-'], capture_output=True).stdout, 'f4').astype(float); i = np.argmax(np.abs(x) > .04 * np.abs(x).max()); x = x[max(0, i - 24):]; x = resample(x, int(len(x) / rate * r / H)); return x / np.abs(x).max()
def add(y, x, at, k, r=H): i = int(at * r); m = min(len(x), len(y) - i); y[i:i + m] += x[:m] * k
def save(n, x, r, peak): x = x / np.abs(x).max() * peak; w = wave.open(f'{D}/{n}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(r); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
n, f = R * 9, R; m = n + f + R
def loop(x): x = x[R:]; k = np.sqrt(np.linspace(0, 1, f)); y = x[:n].copy(); y[:f] = y[:f] * k + x[n:n + f] * k[::-1]; return y      # its end runs over into its beginning
def life(hz, much): s = np.repeat(g.standard_normal(m // 400 + 2), 400)[:m]; return np.exp(much * unit(low(s, hz)))      # how one band swells and fades
def bands(L, much=.22): return sum(a * unit(band(g.standard_normal(m), lo, hi)) * life(g.uniform(.4, 3.), much) for lo, hi, a in L)
def steel(k, lo, hi, d, much=.5): q = np.exp(g.uniform(np.log(lo), np.log(hi), k)); return sum(unit(ring(g.standard_normal(m), a, g.uniform(*d))) * (lo / a) ** .35 * life(g.uniform(.5, 5), much) for a in q) / np.sqrt(k)
def loose(x, names, count, k, rate, hi):      # things that are not quite tight
    for _ in range(count): add(x, low(rec(names[g.integers(len(names))], g.uniform(*rate), R), hi), g.uniform(1, 9.6), k * x.std() * g.uniform(.3, 1.) ** 2, R)
    return x
I, K = 'impact-sounds/', 'rpg-audio/'; heavy, plate, mid, soft = [I + f'impactMetal_heavy_00{i}' for i in range(5)], [I + f'impactPlate_heavy_00{i}' for i in range(5)], [I + f'impactMetal_medium_00{i}' for i in (1, 2, 4)], [I + f'impactSoft_heavy_00{i}' for i in range(5)]
# outside: wheels on rails on a bridge of steel. Inside: what of it comes through the floor, and the car itself, which works
x = bands([(45, 120, .55), (110, 230, .80), (220, 420, .85), (400, 800, .62), (780, 1500, .36), (1400, 2800, .16), (2600, 6000, .06)]) + .75 * steel(70, 120, 1700, (.012, .07)); save('loop-rails', loop(loose(x, mid + heavy, 34, 1.5, (.5, .9), 1500)), R, .72)
x = bands([(45, 110, .8), (100, 200, .95), (190, 340, .62), (320, 620, .26), (600, 1300, .09), (1300, 4000, .025)]) + .32 * steel(50, 90, 700, (.015, .06)); save('loop-cabin', loop(loose(x, [K + 'metalLatch', K + 'doorClose_2'] + mid, 30, .55, (.55, .95), 2600)), R, .72)
# the air blown in from the ceiling: steady, with a trace of the fan that blows it
t = np.arange(m) / R; w = np.cumsum(2 * np.pi * (116 + .8 * unit(low(g.standard_normal(m), .6)))) / R; x = bands([(90, 260, .35), (240, 700, .5), (650, 1800, .34), (1700, 4500, .13), (4500, 9000, .04)], .05) + .10 * np.sin(w) + .05 * np.sin(2 * w + 1); save('loop-vent', loop(x), R, .5)
# motors and their gears: teeth that meet, uneven, more grind than tone. This one does go up with the speed, as they do
teeth = 1 + .35 * unit(low(g.standard_normal(m), 40)); x = bands([(150, 420, .55), (400, 1100, .55), (1000, 2600, .22)], .15) * teeth
for q, a in ((236, .34), (472, .30), (519, .16), (708, .20), (1180, .09), (1652, .05)): x += a * unit(ring(g.standard_normal(m) * teeth, q, .045)) * life(3, .3)
save('loop-motor', loop(x), R, .6)
# shoes on wheels: a dry scrape that catches and slips; now and then one of them sings for a moment, never on one note for long
grab = np.clip(unit(low(g.standard_normal(m), 55)), 0, 3) ** 1.5 + .25; x = bands([(500, 1300, .45), (1200, 2800, .60), (2700, 5200, .30), (5000, 9000, .09)], .3) * grab
for q in (1910, 2140, 2680, 3050, 3890, 4420): on = np.clip(unit(low(np.repeat(g.standard_normal(m // 400 + 2), 400)[:m], 1.1)) - .7, 0, 2); x += .42 * unit(ring(g.standard_normal(m), q, .012)) * on * np.sqrt(1900 / q)
save('loop-squeal', loop(x), R, .6)
# one wheel over one gap between two rails: a heavy, short knock, then the girder under it
for i in range(5):
    y = np.zeros(int(.36 * H)); add(y, rec(heavy[i], g.uniform(.62, .8)), 0, 1.); add(y, low(rec(mid[i % 3], g.uniform(.42, .55)), 1500, H), .001, .55); add(y, band(rec(plate[i], g.uniform(.9, 1.15)), 130, 1100, H), .004, .7); e = np.zeros(len(y)); e[:96] = g.standard_normal(96)
    for q, d in ((143, .030), (212, .028), (341, .020), (586, .014)): z = ring(e, q * g.uniform(.95, 1.05), d, H); y += .20 * z / np.abs(z).max()
    y = .5 * y + .9 * band(y, 200, 2600, H); save(f'joint-{i + 1}', y * np.minimum(1, (len(y) - np.arange(len(y))) / 4000), H, .85)
def air(L, a, d, lo, hi): t = np.arange(int(L * H)) / H; x = band(g.standard_normal(len(t)), lo, hi, H); x = unit(x) + .5 * unit(band(g.standard_normal(len(t)), lo * .5, lo * 1.6, H)); return x * np.minimum(1, t / a) * np.exp(-t / d) * np.exp(.12 * unit(low(g.standard_normal(len(t)), 60, H))) * .22
def roll(L): t = np.arange(int(L * H)) / H; x = unit(band(g.standard_normal(len(t)), 140, 620, H)) + .35 * unit(band(g.standard_normal(len(t)), 600, 2400, H)); return x * np.clip(1 + .5 * unit(low(g.standard_normal(len(t)), 28, H)), .1, 3) * np.sin(np.pi * np.clip(t / L, 0, 1)) ** .6 * .13
def fade(y): return y * np.minimum(1, (len(y) - np.arange(len(y))) / (.12 * H))
# the doors: a valve lets the air in, the leaves roll, and meet with rubber between them, or knock on their stops
for i in range(2):
    y = np.zeros(int(1.7 * H)); add(y, rec(K + 'metalLatch', .62), 0, .22); add(y, air(.8, .006, .13, 1500, 7500), .012, 1.); add(y, roll(1.05), .08, 1.); add(y, low(rec(soft[i], .95), 1400, H), 1.06, .55); add(y, low(rec(K + 'doorClose_4', .8), 1800, H), 1.07, .35); add(y, air(.4, .01, .07, 1200, 6000), 1.12, .35); save(f'doors-{i + 1}', fade(y), H, .7)
    y = np.zeros(int(1.8 * H)); add(y, air(.6, .006, .10, 1500, 7500), 0, .8); add(y, roll(1.02), .05, 1.); add(y, low(rec(K + 'doorClose_4', .72), 2600, H), 1.02, .85); add(y, low(rec(soft[i + 2], .85), 1200, H), 1.02, .8); add(y, low(rec(K + 'doorClose_2', .8), 3800, H), 1.09, .30); add(y, rec(K + 'metalLatch', .55), 1.16, .20); add(y, air(.5, .008, .09, 1400, 7000), 1.18, .45); save(f'doorshut-{i + 1}', fade(y), H, .75)
# the brakes let go of their air under the floor
for i in range(2): y = np.zeros(int(1.6 * H)); add(y, low(rec(heavy[i], .9), 1600, H), 0, .30); add(y, air(1.5, .02, .34 + .1 * i, 1100, 6500), .015, 1.); add(y, low(rec(K + 'doorClose_4', 1.1), 1500, H), .62 + .2 * i, .10); save(f'airbrake-{i + 1}', fade(y), H, .7)
