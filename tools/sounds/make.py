"""
Makes the game's sound effects from plain tones, so there is nothing to license.

    python tools/sounds/make.py

writes apps/mobile/assets/sounds/*.wav (16-bit mono). Change a recipe here and
run it again, or drop a recorded .wav of the same name over any of them: the
game only knows the file names.
"""
import math
import os
import random
import struct
import wave

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'mobile', 'assets', 'sounds')


def tone(freq, seconds, decay=18.0, to=None, harmonics=(1.0,), attack=0.004, shape='sine'):
    """A note that fades out. `to` slides the pitch; `harmonics` are the strengths of the overtones."""
    count = int(RATE * seconds)
    out = []
    phase = 0.0
    for i in range(count):
        t = i / RATE
        f = freq if to is None else freq + (to - freq) * (i / count)
        phase += 2 * math.pi * f / RATE
        value = sum(strength * math.sin(phase * (n + 1)) for n, strength in enumerate(harmonics))
        if shape == 'buzz':
            value = max(-0.6, min(0.6, value * 3))
        envelope = min(1.0, t / attack) * math.exp(-decay * t)
        out.append(value * envelope)
    return out


def noise(seconds, rise=0.5, smooth=0.15):
    """A soft rush of air: noise that swells and dies, with the hiss taken off."""
    rng = random.Random(7)
    count = int(RATE * seconds)
    out = []
    last = 0.0
    for i in range(count):
        x = i / count
        envelope = (x / rise) if x < rise else (1 - x) / (1 - rise)
        last += smooth * (rng.uniform(-1, 1) - last)
        out.append(last * envelope * 1.6)
    return out


def at(seconds, samples):
    return [0.0] * int(RATE * seconds) + samples


def mix(*tracks):
    length = max(len(t) for t in tracks)
    return [sum(t[i] for t in tracks if i < len(t)) for i in range(length)]


def save(name, samples, loudness=0.5):
    peak = max(1e-9, max(abs(s) for s in samples))
    # A few milliseconds of fade at the end, so nothing clicks when it stops.
    fade = int(RATE * 0.006)
    for i in range(min(fade, len(samples))):
        samples[-1 - i] *= i / fade
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s / peak * loudness)) * 32767)) for s in samples))
    print(f'{name}.wav  {len(samples) / RATE * 1000:.0f} ms')


BELL = (1.0, 0.35, 0.12)
C5, E5, G5, A5, C6, E6 = 523.25, 659.25, 783.99, 880.0, 1046.5, 1318.5

# A touch on the map or a button.
save('tap', tone(950, 0.05, decay=70), 0.3)
# A building lifted off the ground, and set down again.
save('pickup', tone(520, 0.08, decay=30, to=820), 0.35)
save('drop', tone(240, 0.12, decay=26, to=140, harmonics=(1.0, 0.3)), 0.5)
# Something new stands: a thump and the knock of a hammer.
save('build', mix(tone(170, 0.14, decay=24, to=110, harmonics=(1.0, 0.4)), at(0.07, tone(1250, 0.06, decay=60)), at(0.13, tone(1500, 0.06, decay=60))), 0.5)
# Two buildings become a better one: three notes going up.
save('merge', mix(tone(C5, 0.35, decay=9, harmonics=BELL), at(0.07, tone(E5, 0.35, decay=9, harmonics=BELL)), at(0.14, tone(G5, 0.5, decay=7, harmonics=BELL))), 0.5)
# Cloud blown clear of the ground, and a note for what was under it.
save('clear', mix(noise(0.32), at(0.2, tone(A5, 0.45, decay=8, harmonics=BELL))), 0.45)
# A crate opened.
save('crate', mix(tone(300, 0.07, decay=40, to=520), at(0.06, tone(G5, 0.3, decay=10, harmonics=BELL)), at(0.14, tone(C6, 0.45, decay=8, harmonics=BELL))), 0.45)
# No: two short low buzzes.
save('refuse', mix(tone(150, 0.07, decay=14, shape='buzz'), at(0.11, tone(130, 0.09, decay=14, shape='buzz'))), 0.35)
# A reward claimed, an island landed on or joined: a small fanfare.
save('fanfare', mix(tone(C5, 0.3, decay=8, harmonics=BELL), at(0.1, tone(G5, 0.3, decay=8, harmonics=BELL)), at(0.2, tone(C6, 0.4, decay=7, harmonics=BELL)), at(0.32, tone(E6, 0.7, decay=5, harmonics=BELL))), 0.5)
