"""Assemble the HyperFrames project: shot list, captions, chapters and the audio mix.

Inputs: script.md (the words), build/voice/timeline.json (when each word is said) and
build/footage/footage.json (where each thing the voice names sits on the console shots).
Output: build/project/, a standalone HyperFrames composition (index.html + data.js + the
shots, fonts and mix) that `hyperframes render` turns into the MP4, plus chapters.json for
the site's chapter list and review.json for tools/check.py.

Every visual event is anchored to a spoken word, so if the script or the voice changes, the
camera, the highlights and the cuts move with it. The rules that tie the shots to the lines
live in `shots()` below; script.md's "on screen" column says the same thing for people.
"""

from __future__ import annotations

import json
import re
import shutil

from audio import mix
from script import BUILD, ROOT

PROJECT = BUILD / "project"
FPS = 30
TAIL = 3.0  # the end card holds after the last word while the music fades
MIN_S, MAX_S = 35, 60  # the same bounds tools/check.py holds the render to
LEAD_IN = 0.6  # a screen arrives this long before the line that talks about it
TAG_HOLD = 3.2  # how long a chapter's tag stays up
FONTS = ROOT / "node_modules" / "@fontsource-variable"

# Frame boxes the camera fits a target into: centre x, centre y, width, height, max scale.
# Every box keeps its target between y = 110 (under the chapter tag) and y = 880 (over
# the captions, centred on y = 950). The shots are 2x, so 2.0 is the sharpest zoom.
# The console's main column is ~1280 px wide, so anything full-width (a queue row, the
# verdict panel, the PASS/FAIL banner) can only grow by running edge to edge: that's
# "bleed". Narrow panels (the scores, the reasoning, the chain) get "focus".
BOXES = {
    "wide": (960, 495, 1760, 770, 1.1),
    "bleed": (960, 495, 1880, 640, 2.0),
    "focus": (960, 495, 1400, 700, 1.8),
}


class Clock:
    """Word lookups on the voice timeline: every shot is anchored to something she says."""

    def __init__(self, timeline: dict):
        self.lines = {l["id"]: l for l in timeline["lines"]}

    def line(self, lid: str) -> dict:
        return self.lines[lid]

    def word(self, lid: str, prefix: str) -> dict:
        """The first word of line `lid` that starts with `prefix` (punctuation and case
        ignored). Raises SystemExit when there is none: the script and this file disagree."""
        for w in self.lines[lid]["words"]:
            if re.sub(r"[^\w-]", "", w["text"]).lower().startswith(prefix.lower()):
                return w
        raise SystemExit(f"compose: no word starting {prefix!r} in {lid}; script.md and compose.py disagree")


def pad(rect: list[float], px: float, py: float | None = None) -> tuple:
    """A box grown by px left/right and py (default px) top/bottom, as (x0, y0, x1, y1)."""
    x, y, w, h = rect
    py = px if py is None else py
    return (x - px, y - py, x + w + px, y + h + py)


def union(*boxes: tuple) -> tuple:
    """The smallest (x0, y0, x1, y1) that holds every box."""
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


class Scene:
    """One console shot on screen: when it shows, where the camera points, what's outlined."""

    def __init__(self, name: str, meta: dict):
        self.name, self.m = name, meta
        self.vis: list[float] = [0.0, 0.0]
        self.fade = 0.45  # cross-fade in; a cut that stands for the page updating uses less
        self.cam: list[dict] = []
        self.hl: list[dict] = []

    def r(self, key: str) -> list[float]:
        return self.m["rects"][key]

    def whole(self) -> tuple:
        return (0, 0, self.m["w"], self.m["h"])

    def move(self, t: float, box: tuple, frame: str, dur: float = 0.75, ease: str = "power3.inOut") -> None:
        """Point the camera at `box` (x0, y0, x1, y1) by `t`, fitted into frame box `frame`.

        The first key is where the shot opens, so it has no duration. A move that starts
        before the last one finished cuts the last one short instead of overlapping it.
        Raises SystemExit if keys arrive out of order (two anchors too close together)."""
        cx, cy, bw, bh, smax = BOXES[frame]
        x0, y0, x1, y1 = box
        s = min(bw / (x1 - x0), bh / (y1 - y0), smax)
        if self.cam and t < self.cam[-1]["t"]:
            raise SystemExit(f"compose: {self.name} camera keys out of order at {t:.2f}s")
        if self.cam and t < self.cam[-1]["t"] + self.cam[-1]["dur"]:
            self.cam[-1]["dur"] = round(max(0.0, t - self.cam[-1]["t"]), 3)
        self.cam.append({"t": round(t, 3), "dur": dur if self.cam else 0.0, "ease": ease, "s": round(s, 4),
                         "x": round(cx - s * (x0 + x1) / 2, 2), "y": round(cy - s * (y0 + y1) / 2, 2),
                         "cx": cx, "cy": cy})

    def push(self, t: float, dur: float, factor: float) -> None:
        """A slow push-in about the frame point the camera is centred on."""
        k = dict(self.cam[-1])
        k.update(t=round(t, 3), dur=round(dur, 3), ease="sine.inOut", s=round(k["s"] * factor, 4),
                 x=round(k["cx"] - factor * (k["cx"] - k["x"]), 2), y=round(k["cy"] - factor * (k["cy"] - k["y"]), 2))
        self.cam.append(k)

    def outline(self, t_in: float, t_out: float, key: str, grow: float = 8) -> None:
        """A hairline in the action colour around rect `key` while she talks about it."""
        x0, y0, x1, y1 = pad(self.r(key), grow)
        self.hl.append({"t_in": round(t_in, 3), "t_out": round(t_out, 3), "rect": [x0, y0, x1 - x0, y1 - y0]})

    def export(self) -> dict:
        return {"name": self.name, "png": self.m["png"], "w": self.m["w"], "h": self.m["h"],
                "vis": [round(v, 3) for v in self.vis], "fade": self.fade, "cam": self.cam, "hl": self.hl}


def shots(clk: Clock, sc: dict[str, Scene]) -> dict:
    """The shot list, line by line (script.md's "on screen" column, made exact)."""
    L, W = clk.line, clk.word
    T = lambda lid: L(lid)["start"]  # noqa: E731
    q, d, ap, pp, pf = (sc[n] for n in ("queue", "decision", "approved", "pack_pass", "pack_fail"))
    sfx: list[dict] = []

    def arrive(s: Scene, a: float, b: float, cut: bool = False) -> None:
        """Shot s is on screen from a to b. A cut (the same page, updated) is quick and
        silent; a new screen gets the soft whoosh under its fade."""
        s.vis = [a, b]
        if cut:
            s.fade = 0.2
        else:
            sfx.append({"t": max(0.0, a - 0.1), "sfx": "whoosh", "gain": -2})

    # L1, the queue: the whole page, then the table, then Meridian's row on "client".
    arrive(q, T("L1") - LEAD_IN, T("L2") - LEAD_IN)
    q.move(q.vis[0], q.whole(), "wide")
    q.move(W("L1", "lands")["start"] - 0.1, pad(q.r("table"), 24), "bleed", dur=0.9)
    q.move(W("L1", "files")["start"] - 0.1, pad(q.r("row"), 20, 120), "bleed", dur=0.8)
    t_client = W("L1", "client")["start"]
    q.outline(t_client, q.vis[1], "row", grow=4)
    sfx.append({"t": t_client, "sfx": "pop", "gain": -6})

    # L2, the decision: the rules' scores on "Rules", the model's reasoning on "model".
    t_approves = W("L3", "approves")["start"]
    arrive(d, T("L2") - LEAD_IN, t_approves - 0.05)
    d.move(d.vis[0], d.whole(), "wide")
    t_rules, t_model = W("L2", "rules")["start"], W("L2", "model")["start"]
    d.move(t_rules - 0.15, pad(d.r("heuristics"), 24), "focus", dur=0.8)
    d.outline(t_rules + 0.25, t_model, "heuristics")
    d.move(t_model - 0.15, pad(d.r("reasoning"), 24), "focus", dur=0.8)
    d.outline(t_model + 0.25, T("L3") - 0.5, "reasoning")

    # L3, your call: up to the verdict and the Approve button; the page updates on "approves".
    d.move(T("L3") - 0.7, pad(d.r("head"), 28), "bleed", dur=0.85)
    d.outline(W("L3", "person")["start"], t_approves, "approve", grow=6)
    sfx.append({"t": t_approves, "sfx": "click"})
    arrive(ap, t_approves - 0.05, T("L5") - LEAD_IN, cut=True)
    ap.move(ap.vis[0], pad(d.r("head"), 28), "bleed")  # same framing as the frame it replaces
    ap.move(t_approves + 0.4, pad(ap.r("head"), 28), "bleed", dur=0.5, ease="power2.out")

    # L4, the proxy acts: the recorded result while she says what the proxy does with it.
    ap.push(T("L4"), L("L4")["end"] - T("L4"), 1.05)
    ap.outline(W("L4", "isolates")["start"], ap.vis[1], "result", grow=6)

    # L5, on the record: Meridian's pack verifies and its chain, then Northwind's fails.
    t_fails = W("L5", "fails")["start"]
    arrive(pp, T("L5") - LEAD_IN, t_fails - 0.2)
    pp.move(pp.vis[0], union(pad(pp.r("banner"), 24), pad(pp.r("chain"), 24), pad(pp.r("cover"), 24)), "wide")
    t_hash = W("L5", "hash-chained")["start"]
    pp.move(t_hash - 0.15, pad(pp.r("chain"), 24), "focus", dur=0.8)
    pp.outline(t_hash + 0.2, W("L5", "change")["start"], "chain")
    # The verdict banner alone, edge to edge: framing it with the cover under it (my first
    # cut) left FAIL small enough to miss.
    banner_view = lambda s: pad(s.r("banner"), 24, 40)  # noqa: E731
    pp.move(W("L5", "change")["start"] - 0.1, banner_view(pp), "bleed", dur=0.7)
    arrive(pf, t_fails - 0.2, T("L6") - 0.5, cut=True)
    pf.move(pf.vis[0], banner_view(pf), "bleed")
    pf.outline(t_fails, pf.vis[1], "banner")
    sfx.append({"t": t_fails, "sfx": "pop", "gain": -2})

    # The chapter tag in the corner: each chapter's number and label as its screen arrives.
    # It leaves after TAG_HOLD, because once the camera zooms in, a tag that stays sits on
    # top of the very thing she's talking about.
    chapters_on = [l for l in clk.lines.values() if l["chapter"]]
    tags = []
    for i, line in enumerate(chapters_on):
        nxt = chapters_on[i + 1]["start"] if i + 1 < len(chapters_on) else T("L6")
        t_in = line["start"] - LEAD_IN + 0.15
        tags.append({"n": line["chapter"], "label": line["label"], "t_in": round(t_in, 3),
                     "t_out": round(min(nxt - LEAD_IN, t_in + TAG_HOLD), 3)})

    # The intro and end cards. The end card writes itself in step with the voice.
    intro = {"t_in": 0.1, "t_out": round(T("L1") - LEAD_IN, 3)}
    chunks = L("L6")["chunks"]
    end = {"t_in": round(T("L6") - 0.5, 3), "t_mark": round(chunks[0]["start"] - 0.1, 3),
           "t_line": round(chunks[1]["start"] - 0.05, 3), "t_cta": round(chunks[1]["end"] + 0.35, 3)}
    sfx.append({"t": end["t_in"] - 0.1, "sfx": "whoosh", "gain": -4})
    return {"intro": intro, "end": end, "tags": tags, "sfx": sorted(sfx, key=lambda c: c["t"])}


def captions(timeline: dict) -> list[dict]:
    """Caption chunks with in/out times: each holds until the next one, with no flicker
    between lines, but never sits on screen through a long pause."""
    chunks = [c for l in timeline["lines"] if l["captions"] for c in l["chunks"]]
    out = []
    for i, c in enumerate(chunks):
        nxt = chunks[i + 1]["start"] if i + 1 < len(chunks) else c["end"] + 0.4
        t_out = nxt - 0.01 if nxt - c["end"] < 0.45 else c["end"] + 0.3
        out.append({"t_in": round(c["start"] - 0.02, 3), "t_out": round(t_out, 3), "words": c["caption"]})
    return out


def chapters(timeline: dict) -> list[dict]:
    """The site's chapter list: number, label, the second a click should seek to (when the
    chapter's screen starts to arrive, not when she starts talking) and what she says, which
    the page prints under each label as the transcript, since the captions are burned in."""
    return [{"n": l["chapter"], "label": l["label"], "start": round(max(0.0, l["start"] - LEAD_IN), 2),
             "said": " ".join(w["text"] for w in l["words"])}
            for l in timeline["lines"] if l["chapter"]]


def main() -> None:
    """Build build/project/ from the voice timeline and the footage. Raises SystemExit if
    either is missing or stale, or if the cut would land outside MIN_S-MAX_S."""
    try:
        timeline = json.loads((BUILD / "voice" / "timeline.json").read_text())
        footage = json.loads((BUILD / "footage" / "footage.json").read_text())
    except FileNotFoundError as err:
        raise SystemExit(f"compose: {err.filename} is missing; run ./build.sh footage and ./build.sh voice first")
    clk = Clock(timeline)
    sc = {name: Scene(name, meta) for name, meta in footage.items()}
    data = shots(clk, sc)
    duration = round(timeline["lines"][-1]["end"] + TAIL, 2)
    if not MIN_S <= duration <= MAX_S:
        raise SystemExit(f"compose: the video would be {duration}s; this cut must be {MIN_S}-{MAX_S}s")
    data.update(duration=duration, fps=FPS, captions=captions(timeline), scenes={n: s.export() for n, s in sc.items()})

    # The project: fresh each time, so nothing stale survives a footage or script change.
    shutil.rmtree(PROJECT, ignore_errors=True)
    (PROJECT / "fonts").mkdir(parents=True)
    comp = ROOT / "composition"
    html = (comp / "index.html").read_text().replace("{{DURATION}}", str(duration))
    # main.js is inlined because `hyperframes lint` only finds the window.__timelines
    # registration in inline scripts; I keep it a separate file in composition/ for reading.
    html = html.replace('<script src="main.js"></script>', f"<script>\n{(comp / 'main.js').read_text()}\n    </script>")
    (PROJECT / "index.html").write_text(html)
    shutil.copy(ROOT / "node_modules" / "gsap" / "dist" / "gsap.min.js", PROJECT)
    for fam in ("next", "mono"):
        name = f"atkinson-hyperlegible-{fam}-latin-wght-normal.woff2"
        shutil.copy(FONTS / f"atkinson-hyperlegible-{fam}" / "files" / name, PROJECT / "fonts" / f"{fam}.woff2")
    shutil.copy(ROOT / "assets" / "brand" / "vyrox-mark.png", PROJECT)
    for meta in footage.values():
        shutil.copy(BUILD / "footage" / meta["png"], PROJECT)
    (PROJECT / "data.js").write_text("// Written by tools/compose.py. Do not edit; edit script.md or compose.py.\n"
                                     f"window.VIDEO = {json.dumps(data, indent=1)};\n")
    stats = mix(BUILD / "voice" / "voice.wav", data["sfx"], duration, PROJECT / "mix.wav")
    (PROJECT / "chapters.json").write_text(json.dumps(chapters(timeline), indent=1) + "\n")

    # The frames worth eyeballing after a render (tools/check.py pulls these; build.sh web
    # takes the poster from "intro").
    L, W = clk.line, clk.word
    review = {"intro": 1.2, "queue": L("L1")["end"] - 0.1, "decision": W("L2", "model")["start"] + 1.0,
              "approve": W("L3", "approves")["start"] - 0.15, "approved": L("L4")["end"] - 0.2,
              "chain": W("L5", "change")["start"] - 0.2, "fail": L("L5")["end"] - 0.1, "end": duration - 0.4}
    (PROJECT / "review.json").write_text(json.dumps({k: round(v, 2) for k, v in review.items()}, indent=1))

    print(f"compose: {duration}s, {len(data['captions'])} caption chunks, {len(data['sfx'])} effects, "
          f"mix peak {stats['peak_dbfs']} dBFS -> {PROJECT}")
    for c in chapters(timeline):
        print(f"  chapter {c['n']}  {c['start']:5.2f}s  {c['label']}")


if __name__ == "__main__":
    main()
