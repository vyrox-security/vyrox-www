"""Check a render against the delivery spec and pull frames to look at.

Usage: check.py renders/<name>.mp4

It fails (exit 1) unless the file is 35-60 s, 1920x1080, 30 fps H.264 with an AAC track that
actually carries sound. The site's How it works section is a short loop, not a film, so
anything past a minute is a script problem. It also prints the loudness, and writes one PNG per moment in
build/project/review.json to renders/<name>-frames/, so a person (or an agent with an image
viewer) can check the captions, cards and zooms without scrubbing.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

from script import BUILD

MIN_S, MAX_S = 35, 60


def probe(path: Path) -> dict:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def loudness(path: Path) -> tuple[float, float]:
    """Integrated loudness (LUFS) and true peak (dBTP), from ffmpeg's EBU R128 meter."""
    log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-map", "0:a:0",
                          "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    summary = log.rsplit("Summary:", 1)[-1]
    lufs = float(re.search(r"I:\s+(-?[\d.]+|-inf) LUFS", summary).group(1))
    peak = float(re.search(r"Peak:\s+(-?[\d.]+|-inf) dBFS", summary).group(1))
    return lufs, peak


def main() -> None:
    """Check the render named on the command line and pull its review frames. Raises
    SystemExit with the reason on the first thing that is out of spec."""
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    path = Path(sys.argv[1])
    info = probe(path)
    video = next(s for s in info["streams"] if s["codec_type"] == "video")
    audio = [s for s in info["streams"] if s["codec_type"] == "audio"]
    duration = float(info["format"]["duration"])

    problems = []
    if not MIN_S <= duration <= MAX_S:
        problems.append(f"duration {duration:.2f}s is outside {MIN_S}-{MAX_S}s")
    if (video["width"], video["height"]) != (1920, 1080):
        problems.append(f"size {video['width']}x{video['height']}, want 1920x1080")
    if video["r_frame_rate"] != "30/1":
        problems.append(f"frame rate {video['r_frame_rate']}, want 30/1")
    if video["codec_name"] != "h264":
        problems.append(f"video codec {video['codec_name']}, want h264")
    if not audio:
        problems.append("no audio track")
    elif audio[0]["codec_name"] != "aac":
        problems.append(f"audio codec {audio[0]['codec_name']}, want aac")
    lufs = peak = None
    if audio:
        lufs, peak = loudness(path)
        if lufs < -40:
            problems.append(f"the audio track is near silent ({lufs} LUFS)")
        if peak > -0.5:
            problems.append(f"the audio peaks at {peak} dBFS; it may clip")

    print(f"check: {path}")
    print(f"  {duration:.2f}s  {video['width']}x{video['height']}  {video['r_frame_rate']} fps  "
          f"{video['codec_name']} {video.get('pix_fmt', '')}  "
          f"audio {audio[0]['codec_name'] + ' ' + audio[0]['sample_rate'] + ' Hz' if audio else 'NONE'}  "
          f"{int(info['format']['size']) / 1e6:.1f} MB")
    if lufs is not None:
        print(f"  loudness {lufs} LUFS integrated, peak {peak} dBFS")

    review = json.loads((BUILD / "project" / "review.json").read_text())
    frames = path.with_name(path.stem + "-frames")
    frames.mkdir(exist_ok=True)
    # The names carry the timestamp, which moves when the voice does, so I clear the old frames
    # first; otherwise a stale frame from the last render sits next to the new one.
    for old in frames.glob("*.png"):
        old.unlink()
    for i, (label, t) in enumerate(review.items()):
        out = frames / f"{i:02d}-{label}-{t:05.2f}s.png"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", str(path), "-frames:v", "1", str(out)], check=True)
    print(f"  {len(review)} review frames -> {frames}/")

    if problems:
        for p in problems:
            print(f"  FAIL {p}")
        raise SystemExit(1)
    print("  pass")


if __name__ == "__main__":
    main()
