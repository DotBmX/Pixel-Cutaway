#!/usr/bin/env python3
"""Measure the reference reels in reference/*.mp4: length, scene cuts, tempo,
the speed ramp (motion per second), pixel block size and palette over time.
Prints a text report; run by .github/workflows/analyze.yml."""
import glob
import io
import os
import re
import subprocess

import numpy as np
from PIL import Image


def run(args):
    return subprocess.run(args, capture_output=True, check=True)


def text(args):
    return run(args).stdout.decode("utf-8", "replace")


def duration(path):
    return float(text(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                       "-of", "csv=p=0", path]))


def stream_info(path):
    return text(["ffprobe", "-v", "error", "-show_entries",
                 "stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels",
                 "-of", "compact=nk=0", path]).strip().replace("\n", " | ")


def cuts(path):
    err = run(["ffmpeg", "-hide_banner", "-i", path, "-vf",
               "select='gt(scene,0.3)',showinfo", "-f", "null", "-"]).stderr.decode("utf-8", "replace")
    return [round(float(x), 2) for x in re.findall(r"pts_time:([0-9.]+)", err)]


def audio_tempo(path):
    raw = run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "22050",
               "-f", "f32le", "-"]).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    hop, win, sr = 512, 1024, 22050
    n = (len(x) - win) // hop
    frames = np.lib.stride_tricks.sliding_window_view(x, win)[::hop][:n]
    spec = np.abs(np.fft.rfft(frames * np.hanning(win), axis=1))
    flux = np.maximum(0, np.diff(spec, axis=0)).sum(axis=1)
    flux = flux - flux.mean()
    fps = sr / hop
    ac = np.correlate(flux, flux, mode="full")[len(flux) - 1:]
    lo, hi = int(fps * 60 / 200), int(fps * 60 / 60)
    lag = lo + int(np.argmax(ac[lo:hi]))
    onset = int(np.argmax(flux > flux.std() * 3)) * hop / sr
    return round(60 * fps / lag, 1), round(onset, 3)


def motion(path, fps=4):
    w, h = 270, 480
    raw = run(["ffmpeg", "-v", "error", "-i", path, "-vf",
               f"fps={fps},scale={w}:{h}:flags=neighbor", "-f", "rawvideo",
               "-pix_fmt", "gray", "-"]).stdout
    f = np.frombuffer(raw, dtype=np.uint8).reshape(-1, h, w).astype(np.int16)
    return np.abs(np.diff(f, axis=0)).mean(axis=(1, 2))


def frame_at(path, t):
    png = run(["ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", path, "-frames:v", "1",
               "-f", "image2pipe", "-vcodec", "png", "-"]).stdout
    return Image.open(io.BytesIO(png)).convert("RGB")


def pixel_blocks(img):
    a = np.asarray(img).astype(np.int16)
    runs = []
    for row in a[::8]:
        idx = np.flatnonzero(np.any(np.diff(row, axis=0) != 0, axis=1))
        runs.extend(np.diff(idx).tolist())
    if not runs:
        return "none"
    vals, counts = np.unique(np.array(runs), return_counts=True)
    top = np.argsort(counts)[::-1][:3]
    return ",".join(f"{vals[i]}px x{counts[i]}" for i in top)


def palette(img, k=10):
    q = img.quantize(colors=k, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()
    total = img.width * img.height
    out = []
    for count, idx in sorted(q.getcolors(), reverse=True)[:k]:
        r, g, b = pal[idx * 3:idx * 3 + 3]
        out.append(f"#{r:02x}{g:02x}{b:02x}:{100 * count / total:.0f}%")
    return " ".join(out)


def contact_sheet(path, out_path, step=0.5, cols=8, w=135, h=240):
    """One frame every `step` seconds, tiled left to right, top to bottom, so the
    whole reel can be looked at as a single picture."""
    dur = duration(path)
    times = np.arange(0, max(dur - 0.6, 0.0), step)
    rows = int(np.ceil(len(times) / cols))
    sheet = Image.new("RGB", (cols * w, rows * h), (0, 0, 0))
    for i, t in enumerate(times):
        try:
            img = frame_at(path, float(t)).resize((w, h), Image.NEAREST)
        except Exception:
            continue
        sheet.paste(img, ((i % cols) * w, (i // cols) * h))
    sheet.save(out_path)


def main():
    os.makedirs("out", exist_ok=True)
    for path in sorted(glob.glob("reference/*.mp4")):
        name = os.path.splitext(os.path.basename(path))[0]
        print("=" * 70)
        print(os.path.basename(path))
        try:
            dur = duration(path)
            print(f"length {dur:.2f}s | {stream_info(path)}")
            print("cuts (s):", cuts(path))
            print("tempo (bpm, first onset s):", audio_tempo(path))
            per = {}
            for i, v in enumerate(motion(path)):
                per.setdefault(int(i / 4), []).append(v)
            print("motion per second:",
                  " ".join(f"{s}:{np.mean(v):.1f}" for s, v in sorted(per.items())))
            t = 0.0
            while t < dur:
                img = frame_at(path, t)
                print(f"t={t:5.2f} blocks[{pixel_blocks(img)}] palette {palette(img)}")
                t += 2.0
            contact_sheet(path, f"out/{name}-sheet.png")
        except Exception as e:
            print("error:", e, getattr(e, "stderr", b"")[-400:])


if __name__ == "__main__":
    main()
