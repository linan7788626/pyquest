#!/usr/bin/env python3
"""
PyQuest Step 9 — 7-Track Orchestral-Chiptune Music Suite Generator
Synthesizes 7 seamlessly looping stereo themes inspired by Link's Awakening (Switch)
& Octopath Traveler using physical-modeled Karplus-Strong harp, breathy vibrato flute,
detuned orchestral strings, wooden marimba/celesta, warm brass horn, timpani/percussion,
hybrid retro sparkle, and circular-wrapped stereo hall reverb, then encodes compact OGGs.
"""
import math
import subprocess
import tempfile
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 32000  # crisp 16 kHz Nyquist, fast synthesis, tiny Opus/Vorbis OGG footprint
OUT_DIR = Path('/Users/uranus/Developer/GitHub/pyquest/public/audio/music')
OUT_DIR.mkdir(parents=True, exist_ok=True)


def midi_hz(m):
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def lowpass(sig, cutoff, order=2):
    nyq = SR * 0.5
    wn = max(0.002, min(0.96, cutoff / nyq))
    sos = butter(order, wn, btype='low', output='sos')
    return sosfilt(sos, sig)


def highpass(sig, cutoff, order=2):
    nyq = SR * 0.5
    wn = max(0.002, min(0.96, cutoff / nyq))
    sos = butter(order, wn, btype='high', output='sos')
    return sosfilt(sos, sig)


def add_stereo_circular(buf_l, buf_r, mono, start_s, pan=0.0, gain=1.0):
    """Mix mono note into circular stereo loop buffer so tails wrap seamlessly."""
    n = len(buf_l)
    m = len(mono)
    i0 = int(round(start_s * SR)) % n
    gl = gain * math.cos((pan + 1.0) * math.pi * 0.25)
    gr = gain * math.sin((pan + 1.0) * math.pi * 0.25)
    idx = (np.arange(m) + i0) % n
    np.add.at(buf_l, idx, mono * gl)
    np.add.at(buf_r, idx, mono * gr)


# ---------- Expressive Instrument Synthesizers ----------

def synth_harp(midi, dur, vel=1.0):
    """Karplus-Strong plucked orchestral harp with warm body resonance."""
    freq = midi_hz(midi)
    total_s = max(dur + 0.85, 1.1)
    n = int(total_s * SR)
    p = max(2, int(round(SR / freq)))
    rng = np.random.default_rng(int(midi * 131 + dur * 1000))
    noise = lowpass(rng.uniform(-1.0, 1.0, p * 2), min(5200, freq * 7.5), 2)[-p:]
    ring = noise.copy()
    out = np.zeros(n, dtype=np.float64)
    damp = 0.9945 if midi < 66 else 0.9915
    pos = 0
    for i in range(n):
        nxt = (pos + 1) % p
        val = 0.5 * (ring[pos] + ring[nxt]) * damp
        out[i] = val
        ring[pos] = val
        pos = nxt
    t = np.arange(n) / SR
    env = np.minimum(1.0, t / 0.004) * np.exp(-t / max(0.45, dur * 1.45))
    return lowpass(out * env, min(6800, freq * 8.0), 2) * (0.34 * vel)


def synth_flute(midi, dur, vel=1.0, vibrato=0.011):
    """Warm breathy wooden flute / ocarina with delayed vibrato & air transient."""
    freq = midi_hz(midi)
    n = int((dur + 0.14) * SR)
    t = np.arange(n) / SR
    vib_depth = vibrato * np.clip((t - 0.14) / 0.22, 0.0, 1.0)
    phase = 2.0 * np.pi * np.cumsum(freq * (1.0 + vib_depth * np.sin(2.0 * np.pi * 5.3 * t))) / SR
    tone = 0.72 * np.sin(phase) + 0.20 * np.sin(2.0 * phase + 0.2) + 0.06 * np.sin(3.0 * phase)
    rng = np.random.default_rng(int(midi * 97 + dur * 500))
    breath = highpass(lowpass(rng.normal(0, 1, n), 3800, 2), 1100, 2) * 0.032 * np.exp(-t / 0.18)
    att = np.minimum(1.0, t / 0.045)
    rel = np.clip((dur + 0.12 - t) / 0.12, 0.0, 1.0)
    return (tone + breath) * att * rel * (0.28 * vel)


def synth_strings(midi, dur, vel=1.0, bright=1.0):
    """Lush detuned bowed string section (Octopath-style warm ensemble)."""
    freq = midi_hz(midi)
    n = int((dur + 0.28) * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n, dtype=np.float64)
    for det, ph in ((-0.0038, 0.0), (0.0, 1.1), (0.0041, 2.3)):
        f = freq * (1.0 + det)
        w = 2.0 * np.pi * f * t + ph + 0.006 * np.sin(2.0 * np.pi * 4.8 * t)
        # Band-limited sawtooth via additive harmonics (up to 7 harmonics)
        for k in range(1, 8):
            if f * k < SR * 0.42:
                sig += (1.0 / (k ** 1.12)) * np.sin(k * w)
    sig /= 3.2
    att = np.minimum(1.0, t / min(0.16, dur * 0.35))
    rel = np.clip((dur + 0.26 - t) / 0.26, 0.0, 1.0)
    return lowpass(sig, min(5200, (1800 + freq * 2.2) * bright), 2) * att * rel * (0.20 * vel)


def synth_marimba(midi, dur, vel=1.0, bell=False):
    """Wooden marimba (or sparkling celesta when bell=True)."""
    freq = midi_hz(midi)
    n = int((dur + 0.55) * SR)
    t = np.arange(n) / SR
    if bell:
        sig = (
            0.70 * np.sin(2.0 * np.pi * freq * t) * np.exp(-t / 0.55)
            + 0.24 * np.sin(2.0 * np.pi * freq * 2.0 * t) * np.exp(-t / 0.28)
            + 0.12 * np.sin(2.0 * np.pi * freq * 3.0 * t) * np.exp(-t / 0.14)
        )
    else:
        sig = (
            0.78 * np.sin(2.0 * np.pi * freq * t) * np.exp(-t / 0.28)
            + 0.20 * np.sin(2.0 * np.pi * freq * 3.98 * t) * np.exp(-t / 0.055)
            + 0.08 * np.sin(2.0 * np.pi * freq * 2.0 * t) * np.exp(-t / 0.12)
        )
    att = np.minimum(1.0, t / 0.003)
    return sig * att * (0.30 * vel)


def synth_brass(midi, dur, vel=1.0):
    """Heroic French horn / orchestral brass with bright attack bloom."""
    freq = midi_hz(midi)
    n = int((dur + 0.18) * SR)
    t = np.arange(n) / SR
    w = 2.0 * np.pi * freq * t
    sig = np.zeros(n, dtype=np.float64)
    weights = [1.0, 0.72, 0.52, 0.34, 0.22, 0.14, 0.08]
    for k, wt in enumerate(weights, start=1):
        if freq * k < SR * 0.42:
            sig += wt * np.sin(k * w + 0.15 * k)
    sig /= 2.4
    att = np.minimum(1.0, t / 0.055)
    rel = np.clip((dur + 0.16 - t) / 0.16, 0.0, 1.0)
    return lowpass(sig, min(4200, freq * 5.2), 2) * att * rel * (0.24 * vel)


def synth_chip_sparkle(midi, dur, vel=1.0):
    """Soft retro Game Boy 25% pulse-triangle hybrid accent (nostalgic Link's Awakening shimmer)."""
    freq = midi_hz(midi)
    n = int((dur + 0.08) * SR)
    t = np.arange(n) / SR
    w = 2.0 * np.pi * freq * t
    sig = 0.58 * np.sin(w) + 0.32 * np.sin(2.0 * w) + 0.18 * np.sin(3.0 * w) + 0.08 * np.sin(5.0 * w)
    att = np.minimum(1.0, t / 0.008)
    rel = np.clip((dur + 0.06 - t) / 0.07, 0.0, 1.0)
    return lowpass(sig, 3400, 2) * att * rel * (0.15 * vel)


def synth_bass(midi, dur, vel=1.0, pizz=False):
    """Warm acoustic double-bass / cello bass foundation."""
    freq = midi_hz(midi)
    n = int((dur + 0.24) * SR)
    t = np.arange(n) / SR
    w = 2.0 * np.pi * freq * t
    sig = 0.72 * np.sin(w) + 0.24 * np.sin(2.0 * w) + 0.10 * np.sin(3.0 * w)
    if pizz:
        env = np.minimum(1.0, t / 0.006) * np.exp(-t / max(0.18, dur * 0.65))
    else:
        env = np.minimum(1.0, t / 0.03) * np.clip((dur + 0.20 - t) / 0.20, 0.0, 1.0)
    return lowpass(sig * env, 980, 2) * (0.36 * vel)


def synth_perc(kind, vel=1.0, midi=45):
    """Orchestral timpani, crisp brush snare, or light wood-block/shaker."""
    rng = np.random.default_rng(int(vel * 999 + midi * 17 + len(kind) * 53))
    if kind == 'timpani':
        n = int(0.55 * SR)
        t = np.arange(n) / SR
        f0 = midi_hz(midi)
        f = f0 * (1.0 + 0.16 * np.exp(-t / 0.035))
        ph = 2.0 * np.pi * np.cumsum(f) / SR
        sig = (0.80 * np.sin(ph) + 0.22 * np.sin(1.5 * ph)) * np.exp(-t / 0.24)
        return lowpass(sig, 520, 2) * (0.48 * vel)
    if kind == 'snare':
        n = int(0.16 * SR)
        t = np.arange(n) / SR
        noise = highpass(lowpass(rng.normal(0, 1, n), 5800, 2), 1400, 2)
        body = np.sin(2.0 * np.pi * 195 * t) * np.exp(-t / 0.04)
        return (noise * np.exp(-t / 0.055) * 0.55 + body * 0.35) * (0.28 * vel)
    # shaker / tambourine
    n = int(0.085 * SR)
    t = np.arange(n) / SR
    noise = highpass(lowpass(rng.normal(0, 1, n), 8600, 2), 3600, 2)
    return noise * np.minimum(1.0, t / 0.006) * np.exp(-t / 0.028) * (0.14 * vel)


def circular_reverb(l, r, wet=0.22):
    """Seamless circular-wrapped stereo hall reverb (zero click at loop point!)."""
    n = len(l)
    wl = np.zeros(n, dtype=np.float64)
    wr = np.zeros(n, dtype=np.float64)
    taps_l = [(0.031, 0.36), (0.057, 0.28), (0.093, 0.21), (0.141, 0.15), (0.211, 0.10), (0.293, 0.06)]
    taps_r = [(0.037, 0.36), (0.063, 0.28), (0.101, 0.21), (0.153, 0.15), (0.223, 0.10), (0.311, 0.06)]
    for dt, g in taps_l:
        wl += np.roll(l, int(dt * SR)) * g + np.roll(r, int((dt + 0.013) * SR)) * (g * 0.35)
    for dt, g in taps_r:
        wr += np.roll(r, int(dt * SR)) * g + np.roll(l, int((dt + 0.011) * SR)) * (g * 0.35)
    wl = lowpass(wl, 3600, 2)
    wr = lowpass(wr, 3600, 2)
    return l * (1.0 - wet * 0.35) + wl * wet, r * (1.0 - wet * 0.35) + wr * wet


def render_track(name, bpm, total_beats, events_fn, reverb_wet=0.24):
    beat_s = 60.0 / bpm
    total_s = total_beats * beat_s
    n = int(round(total_s * SR))
    buf_l = np.zeros(n, dtype=np.float64)
    buf_r = np.zeros(n, dtype=np.float64)

    def emit(beat, mono, pan=0.0, gain=1.0):
        add_stereo_circular(buf_l, buf_r, mono, beat * beat_s, pan=pan, gain=gain)

    events_fn(emit, beat_s)

    l, r = circular_reverb(buf_l, buf_r, wet=reverb_wet)
    # Warm soft-clip master limiter & normalize to -1.5 dBFS
    l = np.tanh(l * 1.08)
    r = np.tanh(r * 1.08)
    peak = max(float(np.max(np.abs(l))), float(np.max(np.abs(r))), 1e-6)
    scale = 0.84 / peak
    stereo = np.stack([l * scale, r * scale], axis=1)
    pcm16 = np.clip(np.round(stereo * 32767.0), -32768, 32767).astype(np.int16)

    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp:
        wav_path = Path(tmp.name)
    wavfile.write(wav_path, SR, pcm16)
    out_ogg = OUT_DIR / f'{name}.ogg'
    cmd = [
        'ffmpeg', '-y', '-loglevel', 'error',
        '-i', str(wav_path),
        '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on',
        str(out_ogg),
    ]
    res = subprocess.run(cmd)
    if res.returncode != 0:
        cmd = [
            'ffmpeg', '-y', '-loglevel', 'error',
            '-i', str(wav_path),
            '-c:a', 'libvorbis', '-q:a', '3',
            str(out_ogg),
        ]
        subprocess.run(cmd, check=True)
    wav_path.unlink(missing_ok=True)
    kb = out_ogg.stat().st_size / 1024.0
    print(f'  ✓ {out_ogg.name:16s} {total_s:5.1f}s @ {bpm} BPM -> {kb:5.1f} KB')


# ---------- 7 Original Cohesive Themes (A + B sections) ----------

def compose_title(emit, bs):
    # D Major 3/4 Starlight Waltz (24 bars = 72 beats @ 94 BPM ≈ 46.0s)
    chords = [
        # A section (8 bars): D - A/C# - Bm - F#m - G - D/F# - Em7 - A7
        [50, 57, 62, 66], [49, 57, 61, 64], [47, 54, 59, 62], [42, 49, 54, 57],
        [43, 50, 55, 59], [42, 50, 54, 57], [40, 47, 52, 55], [45, 52, 55, 61],
        # A' section (8 bars)
        [50, 57, 62, 66], [49, 57, 61, 64], [47, 54, 59, 62], [45, 52, 57, 61],
        [43, 50, 55, 59], [45, 52, 57, 61], [47, 54, 59, 62], [45, 52, 55, 61],
        # B section (8 bars): G - A - F#m - Bm - Em - A - D - A7
        [43, 50, 55, 59], [45, 52, 57, 61], [42, 49, 54, 57], [47, 54, 59, 62],
        [40, 47, 52, 55], [45, 52, 55, 61], [50, 57, 62, 66], [45, 52, 57, 61],
    ]
    for bar, ch in enumerate(chords):
        b0 = bar * 3
        emit(b0, synth_bass(ch[0] - 12, bs * 2.8, 0.82), pan=-0.1)
        for j, note in enumerate(ch[1:]):
            emit(b0, synth_strings(note + 12, bs * 2.9, 0.45), pan=(-0.35 + j * 0.35))
        # Flowing harp waltz arpeggio
        arp = [ch[0], ch[1], ch[2], ch[3], ch[2], ch[1]]
        for k, n in enumerate(arp):
            emit(b0 + k * 0.5, synth_harp(n + 12, bs * 0.9, 0.65), pan=-0.25 + (k % 3) * 0.22)
        if bar % 2 == 0:
            emit(b0, synth_marimba(ch[3] + 24, bs * 1.2, 0.42, bell=True), pan=0.35)

    melody = [
        # A: lyrical rising Starlight motif
        (0, 74, 2.0), (2, 78, 1.0), (3, 81, 2.0), (5, 79, 1.0),
        (6, 78, 1.5), (7.5, 74, 0.5), (8, 76, 1.0), (9, 73, 2.5),
        (12, 71, 2.0), (14, 74, 1.0), (15, 78, 2.0), (17, 76, 1.0),
        (18, 74, 1.5), (19.5, 71, 0.5), (20, 73, 1.0), (21, 76, 2.5),
        # A': soaring answer
        (24, 74, 2.0), (26, 78, 1.0), (27, 81, 1.5), (28.5, 83, 0.5), (29, 86, 1.0),
        (30, 83, 2.0), (32, 81, 1.0), (33, 78, 2.5),
        (36, 79, 2.0), (38, 78, 1.0), (39, 76, 2.0), (41, 74, 1.0),
        (42, 74, 2.5), (45, 73, 2.5),
        # B: cosmic bridge
        (48, 83, 2.0), (50, 81, 1.0), (51, 85, 2.0), (53, 81, 1.0),
        (54, 81, 1.5), (55.5, 78, 0.5), (56, 76, 1.0), (57, 74, 2.5),
        (60, 76, 2.0), (62, 79, 1.0), (63, 78, 1.5), (64.5, 76, 0.5), (65, 73, 1.0),
        (66, 74, 3.0), (69, 76, 2.2),
    ]
    for bt, m, d in melody:
        emit(bt, synth_flute(m, d * bs, 0.92), pan=0.08)
        if bt >= 24:
            emit(bt, synth_marimba(m + 12, d * bs * 0.7, 0.26, bell=True), pan=-0.28)


def compose_village(emit, bs):
    # G Major 4/4 Cozy Mabe-Village Morning (16 bars = 64 beats @ 106 BPM ≈ 36.2s -> 20 bars = 80 beats ≈ 45.3s)
    chords = [
        [43, 55, 59, 62], [47, 55, 59, 62], [48, 55, 60, 64], [50, 57, 62, 66],
        [43, 55, 59, 62], [40, 52, 55, 59], [45, 52, 57, 60], [50, 57, 60, 66],
        [43, 55, 59, 62], [47, 55, 59, 62], [48, 55, 60, 64], [50, 57, 62, 66],
        [40, 52, 55, 59], [48, 55, 60, 64], [50, 57, 60, 66], [43, 55, 59, 62],
        # Sunny B-section bridge (4 bars)
        [48, 55, 60, 64], [43, 55, 59, 62], [45, 52, 57, 60], [50, 57, 60, 66],
    ]
    for bar, ch in enumerate(chords):
        b0 = bar * 4
        # Bouncy pastoral pizzicato bass
        emit(b0, synth_bass(ch[0], bs * 0.9, 0.85, pizz=True), pan=-0.12)
        emit(b0 + 2, synth_bass(ch[0] + 7, bs * 0.9, 0.68, pizz=True), pan=-0.12)
        # Warm wooden marimba off-beat chord bounce
        for k, off in enumerate((0.5, 1.5, 2.5, 3.5)):
            note = ch[1 + (k % 3)]
            emit(b0 + off, synth_marimba(note + 12, bs * 0.55, 0.52), pan=0.28 - (k % 2) * 0.55)
        # Gentle harp pluck on beats 0 & 2
        emit(b0, synth_harp(ch[2] + 12, bs * 1.4, 0.50), pan=-0.3)
        emit(b0 + 2, synth_harp(ch[3] + 12, bs * 1.4, 0.45), pan=0.3)
        # Soft shaker pulse
        for s in (0, 1, 2, 3):
            emit(b0 + s + 0.5, synth_perc('shaker', 0.42 if s % 2 == 0 else 0.28), pan=0.35)
        # Warm strings pad in bars 8..19
        if bar >= 8:
            emit(b0, synth_strings(ch[2] + 12, bs * 3.8, 0.34), pan=-0.2)

    mel = [
        # Bar 0-3
        (0, 71, 0.75), (0.75, 74, 0.75), (1.5, 79, 1.0), (2.5, 78, 0.5), (3.0, 74, 1.0),
        (4, 71, 1.0), (5, 74, 0.5), (5.5, 76, 0.5), (6, 74, 1.5), (7.5, 71, 0.5),
        (8, 72, 1.0), (9, 76, 1.0), (10, 79, 1.0), (11, 76, 1.0),
        (12, 74, 2.5), (15, 76, 0.5), (15.5, 74, 0.5),
        # Bar 4-7
        (16, 71, 0.75), (16.75, 74, 0.75), (17.5, 79, 1.0), (18.5, 81, 0.5), (19.0, 79, 1.0),
        (20, 76, 1.5), (21.5, 74, 0.5), (22, 71, 1.5),
        (24, 72, 1.0), (25, 74, 0.5), (25.5, 76, 0.5), (26, 74, 1.0), (27, 72, 1.0),
        (28, 74, 3.0),
        # Bar 8-15 (playful harmonic variation)
        (32, 79, 1.0), (33, 78, 0.5), (33.5, 79, 0.5), (34, 83, 1.5), (35.5, 81, 0.5),
        (36, 79, 1.0), (37, 74, 1.0), (38, 76, 1.5), (39.5, 74, 0.5),
        (40, 76, 1.0), (41, 79, 1.0), (42, 81, 1.0), (43, 79, 1.0),
        (44, 78, 2.5), (47, 74, 1.0),
        (48, 76, 1.0), (49, 79, 1.0), (50, 76, 1.0), (51, 74, 1.0),
        (52, 72, 1.0), (53, 74, 0.5), (53.5, 76, 0.5), (54, 79, 1.5),
        (56, 78, 1.5), (57.5, 76, 0.5), (58, 74, 1.0), (59, 78, 1.0),
        (60, 79, 3.0),
        # Bar 16-19 (sunlit B bridge)
        (64, 84, 1.5), (65.5, 83, 0.5), (66, 81, 1.0), (67, 79, 1.0),
        (68, 83, 1.5), (69.5, 81, 0.5), (70, 79, 1.0), (71, 74, 1.0),
        (72, 76, 1.0), (73, 79, 1.0), (74, 81, 1.5), (75.5, 79, 0.5),
        (76, 78, 2.0), (78, 74, 1.5),
    ]
    for bt, m, d in mel:
        emit(bt, synth_flute(m, d * bs, 0.88), pan=0.05)
        if bt >= 32:
            emit(bt, synth_chip_sparkle(m, d * bs * 0.65, 0.34), pan=-0.22)


def compose_field(emit, bs):
    # C Major / A Minor Heroic Overworld Adventure (24 bars = 96 beats @ 120 BPM = 48.0s)
    chords = [
        [48, 55, 60, 64], [43, 55, 59, 62], [45, 52, 57, 60], [40, 52, 55, 59],
        [41, 53, 57, 60], [48, 55, 60, 64], [41, 53, 57, 60], [43, 55, 59, 62],
        [48, 55, 60, 64], [43, 55, 59, 62], [45, 52, 57, 60], [41, 53, 57, 60],
        [48, 55, 60, 64], [43, 55, 59, 62], [45, 52, 57, 60], [43, 55, 59, 62],
        # Heroic B-section modulation (F - G - Em - Am - Dm - G - C - G)
        [41, 53, 57, 60], [43, 55, 59, 62], [40, 52, 55, 59], [45, 52, 57, 60],
        [50, 57, 62, 65], [43, 55, 59, 62], [48, 55, 60, 64], [43, 55, 59, 62],
    ]
    for bar, ch in enumerate(chords):
        b0 = bar * 4
        # Driving adventure bass
        for step, mult in ((0, 0.9), (1.5, 0.65), (2.0, 0.8), (3.0, 0.7)):
            emit(b0 + step, synth_bass(ch[0], bs * 0.6, mult, pizz=True), pan=-0.15)
        # Marching adventure percussion
        emit(b0, synth_perc('timpani', 0.45, ch[0]), pan=-0.2)
        emit(b0 + 1, synth_perc('snare', 0.34), pan=0.22)
        emit(b0 + 3, synth_perc('snare', 0.38), pan=0.22)
        if bar % 2 == 1:
            emit(b0 + 3.5, synth_perc('snare', 0.26), pan=0.22)
        # Rhythmic harp / string ostinato
        for k in range(8):
            note = ch[1 + (k % 3)]
            emit(b0 + k * 0.5, synth_harp(note + 12, bs * 0.55, 0.48), pan=-0.32 + (k % 2) * 0.64)
        emit(b0, synth_strings(ch[2] + 12, bs * 3.8, 0.42), pan=0.0)

    mel = [
        # A theme: bold Zelda/Octopath overworld motif
        (0, 72, 1.5), (1.5, 76, 0.5), (2, 79, 1.0), (3, 84, 1.0),
        (4, 83, 1.5), (5.5, 79, 0.5), (6, 74, 2.0),
        (8, 76, 1.5), (9.5, 79, 0.5), (10, 81, 1.0), (11, 79, 1.0),
        (12, 76, 2.5), (15, 74, 1.0),
        (16, 77, 1.5), (17.5, 81, 0.5), (18, 79, 1.0), (19, 77, 1.0),
        (20, 76, 1.5), (21.5, 72, 0.5), (22, 76, 1.5),
        (24, 74, 1.0), (25, 77, 1.0), (26, 76, 1.0), (27, 74, 1.0),
        (28, 79, 3.0),
        # A' theme: higher triumphant answer
        (32, 72, 1.5), (33.5, 76, 0.5), (34, 79, 1.0), (35, 84, 1.0),
        (36, 86, 1.5), (37.5, 84, 0.5), (38, 83, 2.0),
        (40, 81, 1.5), (41.5, 84, 0.5), (42, 83, 1.0), (43, 81, 1.0),
        (44, 77, 1.5), (45.5, 81, 0.5), (46, 79, 2.0),
        (48, 76, 1.5), (49.5, 79, 0.5), (50, 84, 1.5), (51.5, 83, 0.5),
        (52, 79, 1.5), (53.5, 74, 0.5), (54, 79, 2.0),
        (56, 81, 2.0), (58, 79, 1.0), (59, 76, 1.0),
        (60, 74, 3.0),
        # B section: soaring brass + flute adventure bridge
        (64, 81, 2.0), (66, 84, 1.0), (67, 81, 1.0),
        (68, 79, 2.0), (70, 83, 1.0), (71, 79, 1.0),
        (72, 76, 1.5), (73.5, 79, 0.5), (74, 83, 1.5), (75.5, 79, 0.5),
        (76, 81, 3.0),
        (80, 86, 1.5), (81.5, 84, 0.5), (82, 81, 1.0), (83, 77, 1.0),
        (84, 79, 1.5), (85.5, 83, 0.5), (86, 86, 1.5), (87.5, 83, 0.5),
        (88, 84, 3.0), (92, 79, 3.0),
    ]
    for bt, m, d in mel:
        if bt >= 64:
            emit(bt, synth_brass(m - 12, d * bs, 0.72), pan=-0.18)
        emit(bt, synth_flute(m, d * bs, 0.85), pan=0.14)
        emit(bt, synth_chip_sparkle(m, d * bs * 0.75, 0.36), pan=0.25)


def compose_dungeon(emit, bs):
    # D Dorian Mysterious Temple (20 bars = 80 beats @ 94 BPM ≈ 51.1s)
    chords = [
        [38, 50, 53, 57], [38, 50, 53, 57], [40, 52, 55, 59], [38, 50, 53, 57],
        [43, 50, 55, 59], [41, 53, 57, 60], [40, 52, 55, 57], [38, 50, 53, 57],
        [38, 50, 53, 57], [46, 53, 58, 62], [45, 52, 57, 60], [38, 50, 53, 57],
        [43, 50, 55, 59], [45, 52, 57, 61], [38, 50, 53, 57], [45, 52, 55, 61],
        [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61], [38, 50, 53, 57],
    ]
    for bar, ch in enumerate(chords):
        b0 = bar * 4
        emit(b0, synth_bass(ch[0], bs * 3.5, 0.78), pan=0.0)
        emit(b0, synth_strings(ch[1] + 12, bs * 3.8, 0.36, bright=0.65), pan=-0.28)
        emit(b0, synth_strings(ch[2] + 12, bs * 3.8, 0.32, bright=0.65), pan=0.28)
        # Echoing celesta & harp temple arpeggio
        seq = [ch[1], ch[2], ch[3], ch[2], ch[1] + 12, ch[3], ch[2], ch[1]]
        for k, n in enumerate(seq):
            emit(b0 + k * 0.5, synth_harp(n + 12, bs * 0.85, 0.44), pan=-0.35 + (k % 4) * 0.22)
        if bar % 2 == 0:
            emit(b0 + 1.5, synth_marimba(ch[3] + 24, bs * 1.4, 0.38, bell=True), pan=0.32)
        # Deep temple heartbeat timpani
        emit(b0, synth_perc('timpani', 0.48, ch[0]), pan=-0.1)
        emit(b0 + 2.5, synth_perc('timpani', 0.32, ch[0] + 7), pan=0.1)

    mel = [
        (4, 69, 2.0), (6, 72, 1.0), (7, 74, 1.0), (8, 71, 2.5), (11, 69, 1.0),
        (12, 65, 2.0), (14, 69, 2.0),
        (16, 71, 1.5), (17.5, 74, 0.5), (18, 72, 1.5), (19.5, 69, 0.5),
        (20, 69, 2.0), (22, 67, 2.0), (24, 64, 2.0), (26, 67, 1.0), (27, 65, 1.0),
        (28, 62, 3.5),
        (36, 74, 2.0), (38, 77, 1.0), (39, 76, 1.0), (40, 72, 2.5), (43, 69, 1.0),
        (44, 74, 3.0),
        (48, 71, 1.5), (49.5, 74, 0.5), (50, 76, 2.0), (52, 73, 2.5), (55, 69, 1.0),
        (56, 74, 3.0), (60, 73, 3.0),
        (64, 74, 1.5), (65.5, 77, 0.5), (66, 79, 2.0), (68, 76, 1.5), (69.5, 74, 0.5), (70, 72, 2.0),
        (72, 73, 2.5), (75, 76, 1.0), (76, 74, 3.5),
    ]
    for bt, m, d in mel:
        emit(bt, synth_flute(m, d * bs, 0.78, vibrato=0.015), pan=-0.06)


def compose_boss(emit, bs):
    # E Minor High-Energy Octopath-Style Boss Duel (24 bars = 96 beats @ 142 BPM ≈ 40.6s)
    chords = [
        [40, 52, 55, 59], [40, 52, 55, 59], [36, 48, 52, 55], [38, 50, 54, 57],
        [40, 52, 55, 59], [36, 48, 52, 55], [38, 50, 54, 57], [47, 54, 59, 63],
        [40, 52, 55, 59], [43, 55, 59, 62], [36, 48, 52, 55], [38, 50, 54, 57],
        [40, 52, 55, 59], [36, 48, 52, 55], [45, 52, 57, 60], [47, 54, 59, 63],
        # Dramatic B-section modulation (C - D - G - Em - Am - B7 - Em - B7)
        [36, 48, 52, 55], [38, 50, 54, 57], [43, 55, 59, 62], [40, 52, 55, 59],
        [45, 52, 57, 60], [47, 54, 59, 63], [40, 52, 55, 59], [47, 54, 59, 63],
    ]
    for bar, ch in enumerate(chords):
        b0 = bar * 4
        # Urgent 8th-note cello/bass ostinato
        for k in range(8):
            n = ch[0] if k % 2 == 0 else ch[0] + 12
            emit(b0 + k * 0.5, synth_bass(n, bs * 0.35, 0.88 if k % 2 == 0 else 0.58, pizz=True), pan=-0.12)
        # Driving orchestral percussion
        for k in (0, 1.5, 2.0):
            emit(b0 + k, synth_perc('timpani', 0.72 if k == 0 else 0.50, ch[0]), pan=-0.18)
        emit(b0 + 1, synth_perc('snare', 0.64), pan=0.2)
        emit(b0 + 3, synth_perc('snare', 0.68), pan=0.2)
        emit(b0 + 3.5, synth_perc('snare', 0.42), pan=0.2)
        # Dramatic brass stab on beat 0
        emit(b0, synth_brass(ch[1], bs * 0.75, 0.68), pan=-0.35)
        emit(b0, synth_brass(ch[2], bs * 0.75, 0.62), pan=0.35)
        # Fast harp/string pulse
        for k in range(8):
            emit(b0 + k * 0.5, synth_harp(ch[1 + (k % 3)] + 12, bs * 0.38, 0.42), pan=-0.4 + (k % 2) * 0.8)

    mel = [
        # Intense A riff
        (0, 76, 1.0), (1, 79, 0.5), (1.5, 81, 0.5), (2, 83, 1.0), (3, 79, 1.0),
        (4, 76, 0.5), (4.5, 79, 0.5), (5, 81, 1.0), (6, 78, 2.0),
        (8, 79, 1.0), (9, 81, 0.5), (9.5, 83, 0.5), (10, 84, 1.0), (11, 83, 1.0),
        (12, 81, 1.5), (13.5, 79, 0.5), (14, 78, 2.0),
        (16, 76, 1.0), (17, 79, 0.5), (17.5, 83, 0.5), (18, 86, 1.0), (19, 83, 1.0),
        (20, 84, 1.5), (21.5, 83, 0.5), (22, 81, 1.0), (23, 79, 1.0),
        (24, 78, 1.0), (25, 81, 1.0), (26, 79, 1.0), (27, 78, 1.0),
        (28, 75, 1.5), (29.5, 78, 0.5), (30, 83, 2.0),
        # A' octave climb
        (32, 83, 1.0), (33, 86, 0.5), (33.5, 88, 0.5), (34, 86, 1.0), (35, 83, 1.0),
        (36, 86, 1.5), (37.5, 83, 0.5), (38, 79, 2.0),
        (40, 84, 1.0), (41, 83, 0.5), (41.5, 81, 0.5), (42, 79, 1.0), (43, 81, 1.0),
        (44, 78, 1.5), (45.5, 81, 0.5), (46, 86, 2.0),
        (48, 88, 1.5), (49.5, 86, 0.5), (50, 83, 1.0), (51, 79, 1.0),
        (52, 84, 1.5), (53.5, 83, 0.5), (54, 79, 2.0),
        (56, 81, 1.0), (57, 83, 1.0), (58, 84, 1.0), (59, 81, 1.0),
        (60, 83, 3.0),
        # Heroic B counter-theme (soaring violin + brass)
        (64, 84, 2.0), (66, 83, 1.0), (67, 79, 1.0),
        (68, 86, 2.0), (70, 83, 1.0), (71, 81, 1.0),
        (72, 83, 1.5), (73.5, 86, 0.5), (74, 88, 2.0),
        (76, 83, 2.0), (78, 79, 2.0),
        (80, 81, 1.5), (81.5, 84, 0.5), (82, 83, 1.0), (83, 81, 1.0),
        (84, 78, 1.5), (85.5, 81, 0.5), (86, 83, 2.0),
        (88, 88, 2.5), (91, 86, 1.0),
        (92, 83, 2.0), (94, 78, 2.0),
    ]
    for bt, m, d in mel:
        emit(bt, synth_strings(m, d * bs, 0.92, bright=1.35), pan=-0.12)
        emit(bt, synth_chip_sparkle(m, d * bs * 0.8, 0.52), pan=0.22)
        if bt >= 64:
            emit(bt, synth_brass(m - 12, d * bs, 0.64), pan=0.0)


def compose_final_boss(emit, bs):
    # C Minor Epic Final Boss Anthem (24 bars = 96 beats @ 148 BPM ≈ 38.9s -> 28 bars = 112 beats ≈ 45.4s)
    chords = [
        [36, 48, 51, 55], [44, 51, 56, 60], [46, 53, 58, 62], [43, 50, 55, 59],
        [36, 48, 51, 55], [41, 48, 53, 56], [44, 51, 56, 60], [43, 50, 55, 59],
        [36, 48, 51, 55], [39, 51, 55, 58], [44, 51, 56, 60], [46, 53, 58, 62],
        [41, 48, 53, 56], [43, 50, 55, 59], [36, 48, 51, 55], [43, 50, 55, 59],
        # Dramatic heroic bridge (Eb - Bb - Cm - Gm - Ab - Bb - C - G7)
        [39, 51, 55, 58], [46, 53, 58, 62], [36, 48, 51, 55], [43, 50, 55, 58],
        [44, 51, 56, 60], [46, 53, 58, 62], [48, 55, 60, 64], [43, 50, 55, 59],
        # Climactic coda return
        [36, 48, 51, 55], [44, 51, 56, 60], [41, 48, 53, 56], [43, 50, 55, 59],
    ]
    for bar, ch in enumerate(chords):
        b0 = bar * 4
        for k in range(8):
            emit(b0 + k * 0.5, synth_bass(ch[0] + (12 if k % 4 == 2 else 0), bs * 0.34, 0.92 if k % 2 == 0 else 0.62, pizz=True), pan=-0.1)
        emit(b0, synth_strings(ch[1] + 12, bs * 3.8, 0.62, bright=1.25), pan=-0.35)
        emit(b0, synth_strings(ch[2] + 12, bs * 3.8, 0.58, bright=1.25), pan=0.35)
        emit(b0, synth_brass(ch[1], bs * 1.4, 0.78), pan=-0.28)
        emit(b0 + 2, synth_brass(ch[2], bs * 1.4, 0.68), pan=0.28)
        # Rapid orchestral harp cascade
        for k in range(8):
            emit(b0 + k * 0.5, synth_harp(ch[1 + (k % 3)] + 24, bs * 0.42, 0.36), pan=-0.45 + (k / 7.0) * 0.9)
        # Epic timpani + snare pattern
        for k in (0, 0.75, 1.5, 2.0):
            emit(b0 + k, synth_perc('timpani', 0.78 if k == 0 else 0.52, ch[0]), pan=-0.15)
        emit(b0 + 1, synth_perc('snare', 0.70), pan=0.18)
        emit(b0 + 3, synth_perc('snare', 0.74), pan=0.18)
        emit(b0 + 3.5, synth_perc('snare', 0.48), pan=0.18)

    mel = [
        (0, 72, 1.5), (1.5, 75, 0.5), (2, 79, 1.5), (3.5, 80, 0.5),
        (4, 80, 1.5), (5.5, 79, 0.5), (6, 75, 2.0),
        (8, 77, 1.0), (9, 79, 1.0), (10, 82, 1.5), (11.5, 80, 0.5),
        (12, 79, 2.5), (15, 74, 1.0),
        (16, 75, 1.5), (17.5, 79, 0.5), (18, 84, 1.5), (19.5, 82, 0.5),
        (20, 80, 1.5), (21.5, 77, 0.5), (22, 80, 2.0),
        (24, 79, 1.0), (25, 80, 1.0), (26, 79, 1.0), (27, 75, 1.0),
        (28, 74, 2.0), (30, 79, 2.0),
        # Repeat with heroic octave climb
        (32, 84, 1.5), (33.5, 87, 0.5), (34, 86, 1.0), (35, 84, 1.0),
        (36, 82, 1.5), (37.5, 79, 0.5), (38, 82, 2.0),
        (40, 80, 1.5), (41.5, 84, 0.5), (42, 82, 1.0), (43, 80, 1.0),
        (44, 79, 1.5), (45.5, 82, 0.5), (46, 86, 2.0),
        (48, 89, 1.5), (49.5, 87, 0.5), (50, 84, 1.0), (51, 80, 1.0),
        (52, 83, 1.5), (53.5, 86, 0.5), (54, 83, 2.0),
        (56, 84, 2.5), (59, 82, 1.0), (60, 79, 3.0),
        # Bridge: transcendent starlight resolve
        (64, 87, 2.0), (66, 86, 1.0), (67, 82, 1.0),
        (68, 86, 2.0), (70, 82, 1.0), (71, 79, 1.0),
        (72, 84, 1.5), (73.5, 86, 0.5), (74, 87, 2.0),
        (76, 82, 2.0), (78, 79, 2.0),
        (80, 80, 1.5), (81.5, 84, 0.5), (82, 87, 2.0),
        (84, 86, 1.5), (85.5, 82, 0.5), (86, 86, 2.0),
        (88, 88, 3.0), (92, 86, 2.0), (94, 83, 2.0),
        # Climactic coda
        (96, 84, 1.5), (97.5, 87, 0.5), (98, 91, 2.0),
        (100, 87, 1.5), (101.5, 84, 0.5), (102, 80, 2.0),
        (104, 84, 1.0), (105, 86, 1.0), (106, 87, 1.0), (107, 84, 1.0),
        (108, 86, 2.0), (110, 79, 2.0),
    ]
    for bt, m, d in mel:
        emit(bt, synth_strings(m, d * bs, 0.88, bright=1.4), pan=-0.1)
        emit(bt, synth_flute(m, d * bs, 0.65), pan=0.12)
        emit(bt, synth_chip_sparkle(m, d * bs * 0.78, 0.48), pan=0.25)


def compose_victory(emit, bs):
    # F Major Triumphant Fanfare + Pastoral Celebration Loop (16 bars = 64 beats @ 118 BPM ≈ 32.5s)
    chords = [
        [41, 53, 57, 60], [46, 53, 58, 62], [48, 55, 60, 64], [41, 53, 57, 60],
        [46, 53, 58, 62], [41, 53, 57, 60], [43, 55, 58, 62], [48, 55, 60, 64],
        [41, 53, 57, 60], [45, 52, 57, 60], [46, 53, 58, 62], [48, 55, 60, 64],
        [50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [41, 53, 57, 60],
    ]
    for bar, ch in enumerate(chords):
        b0 = bar * 4
        emit(b0, synth_bass(ch[0], bs * 1.8, 0.86), pan=-0.1)
        emit(b0 + 2, synth_bass(ch[0] + 7, bs * 1.8, 0.72), pan=-0.1)
        emit(b0, synth_strings(ch[2] + 12, bs * 3.8, 0.55), pan=0.0)
        for k in range(4):
            emit(b0 + k, synth_harp(ch[1 + (k % 3)] + 12, bs * 1.0, 0.55), pan=-0.3 + k * 0.2)
        emit(b0, synth_perc('timpani', 0.52, ch[0]), pan=-0.2)
        emit(b0 + 2, synth_perc('shaker', 0.40), pan=0.3)
        if bar % 2 == 0:
            emit(b0, synth_marimba(ch[3] + 24, bs * 1.1, 0.46, bell=True), pan=0.32)

    mel = [
        # Fanfare opening
        (0, 77, 0.5), (0.5, 77, 0.5), (1, 77, 0.5), (1.5, 81, 0.5), (2, 84, 2.0),
        (4, 82, 1.5), (5.5, 81, 0.5), (6, 77, 2.0),
        (8, 79, 1.0), (9, 81, 1.0), (10, 84, 1.5), (11.5, 82, 0.5),
        (12, 81, 3.0),
        # Joyful reprise
        (16, 82, 1.5), (17.5, 86, 0.5), (18, 84, 1.0), (19, 82, 1.0),
        (20, 81, 1.5), (21.5, 77, 0.5), (22, 81, 2.0),
        (24, 79, 1.0), (25, 82, 1.0), (26, 81, 1.0), (27, 79, 1.0),
        (28, 84, 3.0),
        (32, 81, 1.5), (33.5, 84, 0.5), (34, 89, 2.0),
        (36, 88, 1.5), (37.5, 84, 0.5), (38, 81, 2.0),
        (40, 82, 1.0), (41, 84, 1.0), (42, 86, 1.5), (43.5, 84, 0.5),
        (44, 84, 3.0),
        (48, 86, 1.5), (49.5, 89, 0.5), (50, 86, 1.0), (51, 82, 1.0),
        (52, 84, 1.5), (53.5, 81, 0.5), (54, 77, 2.0),
        (56, 79, 1.5), (57.5, 81, 0.5), (58, 82, 1.0), (59, 84, 1.0),
        (60, 81, 3.5),
    ]
    for bt, m, d in mel:
        emit(bt, synth_brass(m - 12, d * bs, 0.72 if bt < 16 else 0.50), pan=-0.16)
        emit(bt, synth_flute(m, d * bs, 0.88), pan=0.14)
        emit(bt, synth_marimba(m + 12, d * bs * 0.6, 0.30, bell=True), pan=0.28)


if __name__ == '__main__':
    print('Composing 7 orchestral-chiptune PyQuest themes...')
    render_track('title', 94, 72, compose_title, reverb_wet=0.28)
    render_track('village', 106, 80, compose_village, reverb_wet=0.22)
    render_track('field', 120, 96, compose_field, reverb_wet=0.22)
    render_track('dungeon', 94, 80, compose_dungeon, reverb_wet=0.32)
    render_track('boss', 142, 96, compose_boss, reverb_wet=0.20)
    render_track('final_boss', 148, 112, compose_final_boss, reverb_wet=0.24)
    render_track('victory', 118, 64, compose_victory, reverb_wet=0.26)
    total_kb = sum(p.stat().st_size for p in OUT_DIR.glob('*.ogg')) / 1024.0
    print(f'Done! Total music suite size: {total_kb:.1f} KB ({total_kb/1024:.2f} MB)')
