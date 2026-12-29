"""Voice the script with Kokoro, locally and offline, and keep word timestamps for captions.

Writes build/voice/L*.wav (one per line, silence trimmed, pauses inside it capped at
MAX_PAUSE), build/voice/voice.wav (the lines joined with short gaps) and
build/voice/timeline.json (every word's start and end on the video's clock, grouped into
the caption chunks from script.md).

Kokoro's English pipeline already returns per-token timestamps, so I don't need a separate
forced aligner; I only map its tokens back onto the script's words by character offset.
"""

from __future__ import annotations

import argparse
import json
import re
import warnings

import numpy as np
import soundfile as sf

from script import BUILD, load_lines

VOICE = "af_heart"  # warm and steady; the same voice the rest of my videos use
SPEED = 0.95  # a touch under 1.0 reads as confident rather than rushed
SR = 24000  # Kokoro's native rate; tools/audio.py resamples for the mix

LEAD = 0.8  # the mark rises first; she starts once it has landed
GAP = 0.13  # added between lines; with the trim margins below, the silence is about 0.2 s
# Every line here starts a new chapter, and each chapter changes the screen, so the gap
# between chapters is where the new screen lands and gets read. At 0.75 s the cuts felt
# rushed and the cut came out at 34 s; 1.4 s gives each screen a beat on its own.
CHAPTER_GAP = 1.4
TRIM_DB = -42.0  # what counts as silence, relative to the line's peak
KEEP_BEFORE, KEEP_AFTER = 0.02, 0.05  # breath kept around the trimmed speech
# Kokoro leaves up to half a second of silence at a full stop or colon inside a line. I
# don't want dead air, so I shorten any pause inside a line to this.
MAX_PAUSE = 0.25
BLOCK = 0.01  # the silence detector's resolution, in seconds

OUT = BUILD / "voice"


def speakable(text: str) -> str:
    """Kokoro reads 1234 as a year ("twelve thirty-four"); 1,234 reads as a quantity."""
    return re.sub(r"\b\d{4,}\b", lambda m: f"{int(m.group()):,}", text)


def synth(pipe, text: str) -> tuple[np.ndarray, list[tuple[str, float | None, float | None]]]:
    """Audio plus (token, start, end) in seconds. Kokoro may split long text into several
    results, each timed from its own start, so I shift every result by the audio before it."""
    audio, tokens, offset = [], [], 0.0
    for result in pipe(text, voice=VOICE, speed=SPEED):
        for tok in result.tokens:
            start = None if tok.start_ts is None else tok.start_ts + offset
            end = None if tok.end_ts is None else tok.end_ts + offset
            tokens.append((tok.text, start, end))
        chunk = result.audio.numpy()
        audio.append(chunk)
        offset += len(chunk) / SR
    return np.concatenate(audio), tokens


def word_times(text: str, tokens) -> list[dict]:
    """Time each whitespace word of `text` from the tokens that overlap it, by char offset.

    Tokens arrive in order and their text is a slice of the input (punctuation becomes its own
    token), so a forward search finds each one. A word no timed token covers gets its
    neighbours' times interpolated, so captions never lose a word."""
    spans, cursor = [], 0
    for tok, start, end in tokens:
        at = text.find(tok, cursor)
        if at < 0 or start is None:
            continue
        spans.append((at, at + len(tok), start, end))
        cursor = at + len(tok)
    words = [{"text": m.group(), "a": m.start(), "b": m.end()} for m in re.finditer(r"\S+", text)]
    for w in words:
        hits = [(s, e) for a, b, s, e in spans if a < w["b"] and b > w["a"]]
        w["start"] = min(s for s, _ in hits) if hits else None
        w["end"] = max(e for _, e in hits) if hits else None
    for i, w in enumerate(words):  # fill gaps from the nearest timed neighbours
        if w["start"] is None:
            prev = next((x["end"] for x in reversed(words[:i]) if x["end"] is not None), 0.0)
            nxt = next((x["start"] for x in words[i + 1 :] if x["start"] is not None), prev)
            w["start"], w["end"] = prev, max(prev, nxt)
            print(f"  warn: no timestamp for {w['text']!r}; interpolated")
    return [{"text": w["text"], "start": w["start"], "end": w["end"]} for w in words]


def trim(audio: np.ndarray) -> tuple[np.ndarray, float]:
    """Cut leading and trailing silence; return the audio and how much I cut from the front."""
    loud = np.flatnonzero(np.abs(audio) > np.abs(audio).max() * 10 ** (TRIM_DB / 20))
    a = max(0, loud[0] - int(KEEP_BEFORE * SR))
    b = min(len(audio), loud[-1] + int(KEEP_AFTER * SR))
    return audio[a:b], a / SR


def tighten(audio: np.ndarray) -> tuple[np.ndarray, list[tuple[float, float]]]:
    """Shorten every silence inside a trimmed line to MAX_PAUSE.

    Silence means a BLOCK-long stretch whose peak is under TRIM_DB of the line's peak, the same
    rule trim() uses for the line's ends. Returns the shorter audio and the cuts as (where the
    cut starts, seconds removed), both on the input's clock, in order, for shift().

    I cut the middle out of each long pause and keep half of MAX_PAUSE on each side, so the
    previous word's decay and the breath before the next one both survive. I don't crossfade
    the splice: both sides are under TRIM_DB of the peak, so the step it leaves is inaudible
    under the music bed. One pass over the blocks, so it's linear in the line's length."""
    blk = int(BLOCK * SR)
    n = len(audio) // blk
    floor = np.abs(audio).max() * 10 ** (TRIM_DB / 20)
    quiet = np.abs(audio[: n * blk]).reshape(n, blk).max(axis=1) < floor
    # Each silent run starts where quiet flips on and ends where it flips off; the padding
    # makes a run that touches either end of the line still produce both edges.
    edges = np.flatnonzero(np.diff(np.r_[0, quiet.astype(np.int8), 0])) * blk
    keep = int(MAX_PAUSE * SR)
    pieces, cuts, at = [], [], 0
    for start, end in zip(edges[::2], edges[1::2]):
        extra = (end - start) - keep
        if extra <= 0:
            continue
        cut = start + keep // 2
        pieces.append(audio[at:cut])
        cuts.append((cut / SR, extra / SR))
        at = cut + extra
    pieces.append(audio[at:])
    return np.concatenate(pieces), cuts


def shift(t: float, cuts: list[tuple[float, float]]) -> float:
    """Move a time on the untightened clock onto the tightened one.

    Every cut that ends before t pulls it back by the whole cut. A time inside a cut (a word
    boundary Kokoro placed in the silence) lands on the splice, so a word's start and end both
    keep their order and no word loses its timestamp."""
    return t - sum(min(max(t - at, 0.0), extra) for at, extra in cuts)


def selftest() -> None:
    """Check tighten() and shift() on a made-up line: tone, a 0.6 s pause, tone, a 0.1 s pause, tone."""
    tone = 0.5 * np.sin(np.linspace(0, 400, int(0.2 * SR)))
    gap = lambda s: np.zeros(int(s * SR))  # noqa: E731
    line = np.concatenate([tone, gap(0.6), tone, gap(0.1), tone])
    out, cuts = tighten(line)
    # Only the long pause is cut, down to MAX_PAUSE; the short one is left alone.
    assert len(cuts) == 1 and abs(cuts[0][1] - (0.6 - MAX_PAUSE)) < 1e-9, cuts
    assert len(out) == len(line) - int(round(cuts[0][1] * SR))
    # The second tone moves back by the cut, the first one doesn't move, and a time in the
    # middle of the cut lands on the splice.
    assert abs(shift(0.8, cuts) - (0.8 - 0.35)) < 1e-9 and shift(0.1, cuts) == 0.1
    assert abs(shift(cuts[0][0] + 0.1, cuts) - cuts[0][0]) < 1e-9
    print("voice.py selftest ok", [(round(a, 3), round(b, 3)) for a, b in cuts])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--selftest", action="store_true", help="check the pause cap and exit (no Kokoro)")
    args = ap.parse_args()
    if args.selftest:
        selftest()
        return

    warnings.filterwarnings("ignore")  # torch and spaCy are chatty about things that don't matter here
    from kokoro import KPipeline  # imported late: it takes seconds, and --help should not

    lines = load_lines()
    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    OUT.mkdir(parents=True, exist_ok=True)

    clock, parts, timeline = LEAD, [np.zeros(int(LEAD * SR), np.float32)], []
    for i, line in enumerate(lines):
        text = speakable(line.spoken)
        audio, tokens = synth(pipe, text)
        audio, cut = trim(audio)
        audio, cuts = tighten(audio)
        sf.write(OUT / f"{line.id}.wav", audio, SR)
        words = word_times(text, tokens)
        for w in words:  # move onto the video's clock: past the trim, then past each shortened pause
            w["start"] = round(clock + shift(max(0.0, w["start"] - cut), cuts), 3)
            w["end"] = round(clock + shift(max(0.0, w["end"] - cut), cuts), 3)

        chunks, k = [], 0
        for ch in line.chunks:
            ws = words[k : k + len(ch.spoken)]
            k += len(ch.spoken)
            # Pop each caption word on its own spoken word when the counts match; when the
            # caption trims the words ("right client" for "under the right client"), spread them.
            if len(ch.caption) == len(ws):
                times = [w["start"] for w in ws]
            else:
                span = ws[-1]["start"] - ws[0]["start"]
                times = [ws[0]["start"] + span * j / max(1, len(ch.caption)) for j in range(len(ch.caption))]
            chunks.append({
                "start": ws[0]["start"],
                "end": ws[-1]["end"],
                "spoken": [w["text"] for w in ws],
                "caption": [{"text": t, "key": key, "t": round(tm, 3)} for (t, key), tm in zip(ch.caption, times)],
            })
        assert k == len(words), f"{line.id}: chunks cover {k} of {len(words)} words"

        end = clock + len(audio) / SR
        timeline.append({
            "id": line.id, "chapter": line.chapter, "label": line.label, "start": round(clock, 3),
            "end": round(end, 3), "captions": line.captions, "words": words, "chunks": chunks,
        })
        parts.append(audio.astype(np.float32))
        nxt = lines[i + 1] if i + 1 < len(lines) else None
        gap = 0.0 if nxt is None else (CHAPTER_GAP if nxt.chapter != line.chapter else GAP)
        parts.append(np.zeros(int(round(gap * SR)), np.float32))
        clock = end + gap
        removed = f"  (pauses -{sum(x for _, x in cuts):.2f}s)" if cuts else ""
        print(f"  {line.id:4} {timeline[-1]['start']:6.2f}-{end:6.2f}s  {line.spoken}{removed}")

    voice = np.concatenate(parts)
    sf.write(OUT / "voice.wav", voice, SR)
    (OUT / "timeline.json").write_text(json.dumps({
        "voice": VOICE, "speed": SPEED, "sr": SR,
        "end": round(len(voice) / SR, 3), "lines": timeline,
    }, indent=1))
    print(f"voice: {len(lines)} lines, speech ends at {len(voice) / SR:.2f}s -> {OUT / 'voice.wav'}")


if __name__ == "__main__":
    main()
