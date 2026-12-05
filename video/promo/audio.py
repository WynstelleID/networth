"""Networth Story soundtrack (22 s): Mixkit #190 (120 BPM) from 12.52 s so its drop (song 16.52 s, measured)
lands on the phone landing at film 4.0 s. SFX placed by measured peak, tail fade, two-pass loudnorm to -14 LUFS."""
import json, subprocess
from pathlib import Path
import numpy as np
import imageio_ffmpeg

HERE = Path(__file__).parent
FF, SR, T = imageio_ffmpeg.get_ffmpeg_exe(), 48000, 22.0
N = int(round(T * SR)); START = 16.52 - 4.0


def load(p):
    raw = subprocess.run([FF, "-v", "quiet", "-i", str(p), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


mix = load(HERE / "assets/audio/m190.mp3")[int(START * SR):][:N].copy() * 0.8
fi = int(0.3 * SR); mix[:fi] *= np.linspace(0, 1, fi)[:, None]
S = {k: load(HERE / f"assets/sfx/{k}.mp3") for k in ["pop", "key", "tick", "click", "check", "impact", "sparkle", "whoosh", "rise"]}
EV = [(0.5, "pop", .12), (1.0, "pop", .12), (1.5, "pop", .12)] + [(1.0 + i * .18, "key", .05) for i in range(6)]
EV += [(3.1, "whoosh", .07), (3.3, "rise", .1), (4.0, "impact", .24)]
EV += [(b - .15, "whoosh", .05) for b in (6, 8, 10, 12, 14, 16, 18)]
EV += [(b + .45, "pop", .07) for b in (4, 6, 8, 12, 14, 16)]
EV += [(10.78, "click", .22), (11.0, "check", .12)]
EV += [(18.0, "sparkle", .1), (18.5, "pop", .07)] + [(19 + i * .5, "tick", .09) for i in range(3)]
for t, name, gain in EV:
    s = S[name] / (np.abs(S[name]).max() + 1e-9) * gain
    i0 = int(round(t * SR)) - int(np.abs(s).sum(1).argmax())
    lo, hi = max(0, i0), min(N, i0 + len(s))
    if hi > lo: mix[lo:hi] += s[lo - i0:hi - i0]
f0 = int(20.6 * SR); mix[f0:] *= np.linspace(1, 0, N - f0)[:, None] ** 1.3
rawp = HERE / "out/raw.wav"; rawp.parent.mkdir(exist_ok=True)
subprocess.run([FF, "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", str(rawp)], input=mix.astype(np.float32).tobytes(), check=True)
m = subprocess.run([FF, "-hide_banner", "-i", str(rawp), "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
j = json.loads(m[m.rindex("{"):m.rindex("}") + 1])
af = (f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}"
      f":measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
subprocess.run([FF, "-v", "error", "-y", "-i", str(rawp), "-af", af, "-ar", str(SR), str(HERE / "out/audio.wav")], check=True)
print("audio ->", HERE / "out/audio.wav")
