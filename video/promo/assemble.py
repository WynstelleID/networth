"""Splice re-rendered 1 s parts with untouched frames of the earlier chunks into the final master."""
import subprocess
segs = [("out/part_0.mp4", 0, 60), ("out/part_1.mp4", 0, 60), ("out/old_part_0.mp4", 120, 240)]
segs += [(f"out/part_{k}.mp4", 0, 60) for k in range(4, 20)] + [("out/big_part_2.mp4", 320, 440)]
assert sum(b - a for _, a, b in segs) == 1320
args, fc = [], []
for i, (f, a, b) in enumerate(segs):
    args += ["-i", f]; fc.append(f"[{i}:v]trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS[v{i}]")
fc.append("".join(f"[v{i}]" for i in range(len(segs))) + f"concat=n={len(segs)}:v=1,scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p[v]")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args, "-i", "out/audio.wav", "-filter_complex", ";".join(fc), "-map", "[v]", "-map", f"{len(segs)}:a",
                "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-crf", "16",
                "-preset", "slow", "-c:a", "aac", "-b:a", "256k", "-t", "22", "-movflags", "+faststart", "out/networth-promo.mp4"], check=True)
print("assembled")
