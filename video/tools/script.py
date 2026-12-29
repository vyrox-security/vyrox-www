"""Parse script.md into the lines every other tool uses.

I keep script.md as the single source of truth for every spoken and on-screen word, so this
module is also where the script's rules get enforced: a chunk count that doesn't match its
captions, a caption chunk without exactly one keyword, or a banned marketing word all stop
the build here, before any audio or video gets made.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"

# Words that make a product video sound like every other product video. I match them
# case-insensitively anywhere in the voice and the captions.
BANNED = [
    "seamless",
    "revolutionary",
    "leverage",
    "cutting-edge",
    "unlock",
    "empower",
    "game-changer",
    "ai-powered",
    "next-gen",
    "robust",
    "supercharge",
    "effortless",
]


@dataclass
class Chunk:
    spoken: list[str]  # the words the voice says for this chunk
    caption: list[tuple[str, bool]]  # (word, is_keyword) as drawn on screen


@dataclass
class Line:
    id: str
    chapter: int | None  # None for the intro and the outro
    label: str | None  # the chapter's name on the site's chapter list
    spoken: str  # what Kokoro reads, chunk slashes removed
    chunks: list[Chunk] = field(default_factory=list)
    captions: bool = True  # False when a card carries the words ("—")


def check_banned(text: str, where: str) -> None:
    """Stop the build if `text` carries a banned word.

    Raises SystemExit naming the word and where it was found, so the fix is one search away.
    """
    low = text.lower()
    for word in BANNED:
        if word in low:
            raise SystemExit(f'banned word "{word}" in {where}: {text!r}')


def _table(md: str, heading: str) -> list[list[str]]:
    """Rows of the first pipe table under `## heading`, header and rule rows dropped."""
    section = md.split(f"## {heading}", 1)[1].split("\n## ", 1)[0]
    rows = [r for r in section.splitlines() if r.startswith("|")]
    return [[c.strip() for c in r.strip().strip("|").split("|")] for r in rows[2:]]


def _caption_words(chunk: str, where: str) -> list[tuple[str, bool]]:
    """Split one caption chunk into (word, is_keyword) pairs and hold it to the 1-3 word,
    one-keyword rule. Raises SystemExit naming the line when the chunk breaks it."""
    words = [(w.strip("*"), w.startswith("*") and w.endswith("*")) for w in chunk.split()]
    if not 1 <= len(words) <= 3:
        raise SystemExit(f"{where}: caption chunk {chunk!r} must be 1-3 words")
    if sum(k for _, k in words) != 1:
        raise SystemExit(f"{where}: caption chunk {chunk!r} needs exactly one *keyword*")
    return words


def load_lines(path: Path = ROOT / "script.md") -> list[Line]:
    """Every line of the script, in order, with its chunks paired to their captions.

    Raises SystemExit on any rule the script breaks (see the module docstring).
    """
    lines = []
    for row in _table(path.read_text(), "Lines"):
        lid, chapter, spoken, captions, _screen, _source = row
        check_banned(spoken, f"{lid} spoken")
        check_banned(captions, f"{lid} captions")
        m = re.match(r"(\d+)\s+(.+)", chapter)
        sp_chunks = [c.split() for c in spoken.split(" / ")]
        line = Line(id=lid, chapter=int(m.group(1)) if m else None, label=m.group(2) if m else None,
                    spoken=" ".join(w for c in sp_chunks for w in c))
        if captions == "—":
            line.captions = False
            line.chunks = [Chunk(spoken=c, caption=[]) for c in sp_chunks]
        else:
            cap_chunks = captions.split(" / ")
            if len(cap_chunks) != len(sp_chunks):
                raise SystemExit(f"{lid}: {len(sp_chunks)} spoken chunks but {len(cap_chunks)} caption chunks")
            line.chunks = [Chunk(spoken=s, caption=_caption_words(c, lid)) for s, c in zip(sp_chunks, cap_chunks)]
        lines.append(line)
    return lines


if __name__ == "__main__":
    # Self-check: the script parses, the chapters run 1..5 in order, and the guards fire.
    ls = load_lines()
    assert [l.id for l in ls] == [f"L{i}" for i in range(7)], [l.id for l in ls]
    assert [l.chapter for l in ls] == [None, 1, 2, 3, 4, 5, None], [l.chapter for l in ls]
    assert all(l.chunks for l in ls) and not ls[0].captions and not ls[-1].captions
    for bad in ["a Seamless handoff", "AI-powered triage"]:
        try:
            check_banned(bad, "selftest")
        except SystemExit:
            continue
        raise AssertionError(f"banned check missed {bad!r}")
    for bad in ["TWO *KEY* *WORDS*", "one two three *four*", "no keyword"]:
        try:
            _caption_words(bad, "selftest")
        except SystemExit:
            continue
        raise AssertionError(f"caption check missed {bad!r}")
    print(f"script ok: {len(ls)} lines, {sum(len(l.spoken.split()) for l in ls)} words")
