# -*- coding: utf-8 -*-
"""BGM (approved: 6th attempt, option "harp"): original bright waltz rendered with real sampled instruments.

Composition: original (not based on any existing song).
Instruments: FluidR3_GM soundfont (MIT license) via FluidSynth.

usage: python3 tools/make-bgm.py OUT_DIR [harp,xylo]   (app uses: harp)
needs: fluidsynth, fluid-soundfont-gm, ffmpeg, python: mido numpy scipy soundfile pyloudnorm
"""
import os, sys, random, subprocess
import numpy as np
import mido, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfilt

SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
SR = 44100
BPM = 120                      # 60e6/120 = 500000 us -> exact integer timing
TPB = 480                      # ticks per beat
BAR = 3 * TPB                  # 3/4

# ---------- harmony (G major, bright; chord tones low -> high) ----------
# C2=36 D2=38 E2=40 G2=43 A2=45 B2=47 C3=48 D3=50 E3=52 F#3=54 G3=55 A3=57 B3=59 C4=60 C#4=61 D4=62 E4=64
CH = {
    'G':     (43, [50, 55, 59, 62]),
    'Gmaj7': (43, [50, 54, 59, 62]),
    'Em7':   (40, [50, 55, 59, 62]),
    'Am7':   (45, [52, 55, 60, 64]),
    'D7':    (38, [54, 57, 60, 62]),
    'D':     (38, [50, 54, 57, 62]),
    'Cmaj7': (36, [52, 55, 59, 64]),
    'C':     (36, [52, 55, 60, 64]),
    'Bm7':   (47, [50, 54, 57, 62]),
}

# ---------- melody: per bar list of (midi, beats), sum = 3 ----------
# G4=67 A4=69 B4=71 C5=72 D5=74 E5=76 F#5=78 G5=79 A5=81
A1 = [
    ('G',     [(74, 2), (71, 1)]),
    ('Cmaj7', [(76, 1.5), (74, .5), (72, 1)]),
    ('G',     [(71, 2), (67, 1)]),
    ('D7',    [(69, 1), (71, 1), (72, 1)]),
    ('Em7',   [(74, 2), (79, 1)]),
    ('Am7',   [(76, 1.5), (74, .5), (72, 1)]),
    ('D7',    [(72, 1), (71, 1), (69, 1)]),
    ('D',     [(69, 3)]),
]
A2 = [
    ('G',     [(74, 2), (71, 1)]),
    ('Cmaj7', [(76, 1.5), (79, .5), (76, 1)]),
    ('Bm7',   [(74, 2), (78, 1)]),
    ('Em7',   [(79, 3)]),
    ('Cmaj7', [(81, 1.5), (79, .5), (76, 1)]),
    ('Am7',   [(76, 1.5), (74, .5), (72, 1)]),
    ('D7',    [(72, 1), (71, 1), (69, 1)]),
    ('G',     [(67, 3)]),
]
B1 = [
    ('C',     [(72, 1), (76, 1), (79, 1)]),
    ('G',     [(79, 2), (74, 1)]),
    ('Am7',   [(76, 1), (79, 1), (81, 1)]),
    ('Em7',   [(79, 3)]),
    ('Cmaj7', [(76, 1.5), (74, .5), (72, 1)]),
    ('G',     [(74, 1.5), (71, .5), (67, 1)]),
    ('Am7',   [(69, 1), (72, 1), (76, 1)]),
    ('D7',    [(74, 3)]),
]
B2 = [
    ('C',     [(76, 2), (72, 1)]),
    ('D',     [(74, 2), (78, 1)]),
    ('Bm7',   [(78, 1.5), (76, .5), (74, 1)]),
    ('Em7',   [(71, 2), (76, 1)]),
    ('Am7',   [(76, 1.5), (74, .5), (72, 1)]),
    ('D7',    [(72, 1), (74, 1), (78, 1)]),
    ('Gmaj7', [(79, 3)]),
    ('D7',    [(78, 1), (76, 1), (72, 1)]),
]
SECTIONS = [('A1', A1), ('A2', A2), ('B1', B1), ('B2', B2), ('A3', A1)]
NBARS = sum(len(s) for _, s in SECTIONS)

# channels / GM programs
PIANO, ACC, HARP, XYLO = 0, 3, 4, 5   # no strings / cello (parents: too heavy)
PROG = {PIANO: 0, ACC: 21, HARP: 46, XYLO: 13}
VOL = {PIANO: 100, ACC: 50, HARP: 92, XYLO: 58}
REV = {PIANO: 75, ACC: 65, HARP: 85, XYLO: 80}
OPTS = set()   # 'harp': harp plays the broken chords, 'xylo': soft xylophone in the bright middle part


def events_one_loop():
    """Return list of (tick, msg) for one loop. Same every repetition."""
    rnd = random.Random(7)
    ev = []

    def note(ch, n, t0, dur, vel):
        ev.append((t0, mido.Message('note_on', channel=ch, note=n, velocity=vel)))
        ev.append((t0 + dur, mido.Message('note_off', channel=ch, note=n, velocity=0)))

    bar = 0
    for name, sec in SECTIONS:
        for i, (chord, mel) in enumerate(sec):
            t = bar * BAR
            root, tones = CH[chord]
            # phrase shape: softer at phrase start, gentle rise to the middle
            arc = [0, 2, 4, 5, 5, 4, 2, 0][i]
            # --- piano melody (soft touch, legato) ---
            mt = t
            for k, (n, b) in enumerate(mel):
                d = int(b * TPB)
                v = 54 + arc + (4 if k == 0 else 0) + rnd.randint(-3, 3)
                note(PIANO, n, mt + rnd.randint(0, 6), int(d * 0.98), v)
                mt += d
            # --- piano left hand: flowing broken chord (root, 5th/3rd, upper) ---
            lh = [root + 12, tones[1], tones[2], tones[3], tones[2], tones[1]]
            for k, n in enumerate(lh):
                v = (40 if k == 0 else 30) + rnd.randint(-2, 2)
                if 'harp' in OPTS:
                    note(HARP, n + (12 if k else 0), t + k * TPB // 2 + rnd.randint(0, 5), BAR, v + 22)
                else:
                    note(PIANO, n, t + k * TPB // 2 + rnd.randint(0, 5), TPB // 2 + 120, v)
            # sustain pedal per bar (lift just before the next bar)
            ev.append((t + 4, mido.Message('control_change', channel=PIANO, control=64, value=100)))
            ev.append((t + BAR - 20, mido.Message('control_change', channel=PIANO, control=64, value=0)))
            # --- xylophone: soft, melody notes on the beat in the B part only ---
            if 'xylo' in OPTS and name in ('B1', 'B2'):
                mt = t
                for n, b in mel:
                    d = int(b * TPB)
                    if b >= 1:
                        note(XYLO, n, mt, TPB, 50 + rnd.randint(-3, 3))
                    mt += d
            # --- accordion: a touch. long counter-notes in B, soft doubling in A2 ---
            if name in ('B1', 'B2') and i % 2 == 0:
                note(ACC, tones[3], t, 2 * BAR - 40, 44)
            if name == 'A2':
                mt = t
                for n, b in mel:
                    d = int(b * TPB)
                    note(ACC, n - 12, mt, int(d * 0.95), 34)
                    mt += d
            bar += 1
    return ev


def build_midi(path, repeats):
    mid = mido.MidiFile(ticks_per_beat=TPB)
    tr = mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(BPM), time=0))
    tr.append(mido.MetaMessage('time_signature', numerator=3, denominator=4, time=0))
    allev = []
    for ch in PROG:
        allev.append((0, mido.Message('program_change', channel=ch, program=PROG[ch])))
        allev.append((0, mido.Message('control_change', channel=ch, control=7, value=VOL[ch])))
        allev.append((0, mido.Message('control_change', channel=ch, control=91, value=REV[ch])))
        allev.append((0, mido.Message('control_change', channel=ch, control=93, value=0)))
    one = events_one_loop()
    L = NBARS * BAR
    for r in range(repeats):
        allev += [(t + r * L + TPB, m) for t, m in one]   # 1 beat lead-in
    allev.append((repeats * L + TPB + 8 * TPB, mido.MetaMessage('end_of_track')))
    # note_off before note_on at the same tick
    allev.sort(key=lambda e: (e[0], 0 if e[1].type == 'note_off' else 1))
    last = 0
    for t, m in allev:
        tr.append(m.copy(time=t - last)); last = t
    mid.save(path)


def main(out):
    os.makedirs(out, exist_ok=True)
    midp = os.path.join(out, 'bgm.mid')
    raw = os.path.join(out, '_raw.wav')
    build_midi(midp, 3)
    subprocess.run(['fluidsynth', '-ni', '-q', '-r', str(SR), '-g', '0.6', '-C', '0', '-R', '1',
                    '-o', 'synth.reverb.room-size=0.55', '-o', 'synth.reverb.damp=0.5',
                    '-o', 'synth.reverb.width=0.8', '-o', 'synth.reverb.level=0.6',
                    '-F', raw, SF2, midp], check=True)
    x, sr = sf.read(raw, always_2d=True)
    os.remove(raw)
    # warmth: gentle cut of harsh highs, remove sub rumble (applied before cutting = seamless)
    x = sosfilt(butter(2, 7000, 'low', fs=sr, output='sos'), x, axis=0)
    x = sosfilt(butter(2, 45, 'high', fs=sr, output='sos'), x, axis=0)
    beat = int(round(60 / BPM * sr))
    L = NBARS * 3 * beat                                    # samples per loop (exact)
    start = beat + L                                        # middle repetition
    loop = x[start:start + L]
    # loudness ~ -16 LUFS, peak <= -1 dBFS (single gain -> loop stays seamless)
    meter = pyln.Meter(sr)
    lufs = meter.integrated_loudness(np.concatenate([loop, loop]))
    g = 10 ** ((-16 - lufs) / 20)
    peak = np.max(np.abs(loop)) * g
    if peak > 10 ** (-1 / 20):
        g *= 10 ** (-1 / 20) / peak
    loop = loop * g
    sf.write(os.path.join(out, 'bgm-loop.wav'), loop, sr, subtype='PCM_16')
    sf.write(os.path.join(out, 'bgm-preview-x2.wav'), np.concatenate([loop, loop]), sr, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(out, 'bgm-preview-x2.wav'),
                    '-c:a', 'aac', '-b:a', '160k', os.path.join(out, 'bgm-preview-x2.m4a')], check=True)
    print('bars=%d bpm=%d loop=%.2fs lufs(before)=%.1f gain=%.2fdB peak=%.2fdBFS final_lufs=%.1f' % (
        NBARS, BPM, L / sr, lufs, 20 * np.log10(g), 20 * np.log10(np.max(np.abs(loop))),
        meter.integrated_loudness(np.concatenate([loop, loop]))))


if __name__ == '__main__':
    # usage: make-bgm.py OUT_DIR [harp,xylo]
    if len(sys.argv) > 2:
        OPTS.update(o for o in sys.argv[2].split(',') if o)
    main(sys.argv[1] if len(sys.argv) > 1 else 'bgm-out')
