# How it works: script

The pipeline reads this file. `tools/script.py` parses the table below, so keep its columns
as they are. Every word the voice says and every caption lives here, so the truth check
happens in one place.

Rules I hold this script to:

- Every claim is one the landing page already makes; the last column says where.
- No marketing filler. `tools/script.py` refuses to build if a banned word slips in.
- Every frame of the console is the real console in mock mode (Meridian Health, alert
  `alr_0xC1`; Northwind's pack is the tampered one), screenshotted by `tools/footage.mjs`.

How to read a row:

- **chapter**: `1 An alert lands` starts chapter 1 with that label on the site's chapter
  list. `intro` and `outro` belong to no chapter.
- **spoken**: what Kokoro (`af_heart`) says. ` / ` splits it into caption chunks; the voice
  never hears the slashes.
- **captions**: one chunk per spoken chunk, 1-3 words, exactly one `*keyword*` (drawn in
  the action colour). When a chunk's caption has fewer words than it speaks, its words are
  spread over the chunk. `—` means no captions, because a card carries the words.

## Lines

| id | chapter | spoken | captions | on screen | source |
|---|---|---|---|---|---|
| L0 | intro | This is Vyrox. | — | the mark and the wordmark rise on the void | site name |
| L1 | 1 An alert lands | An alert lands / from CrowdStrike. / Vyrox checks / it's real, / and files it / under the right client. | An alert *lands* / from *CrowdStrike* / Vyrox *checks* / it's *real* / and *files* it / right *client* | the work queue; push in on the Meridian row as she says "client" | hero, "An alert lands" step (CrowdStrike Falcon) |
| L2 | 2 Rules first, then a model | Rules go first. / A model / reads the rest, / and writes down why. / It can't press / anything. | *Rules* go first / A *model* / reads the *rest* / writes down *why* / It *can't* press / *anything* | the decision page; the heuristics panel, then the reasoning panel | "Rules first, then a model" step |
| L3 | 3 Your call | Nothing touches / the host / until a person / approves. | Nothing *touches* / the *host* / until a *person* / *approves* | push to the Approve button; cut to the approved state on "approves" | hero line "Nothing touches a host until your analyst approves" |
| L4 | 4 The proxy acts | Our open-source proxy / checks the signed approval, / and isolates the host. / It can undo it / the same way. | open-source *proxy* / signed *approval* / *isolates* the host / can *undo* it / the *same* way | the approved decision; the status and result | "Our open-source Rust proxy checks your signed approval, isolates the host ... and can undo it" |
| L5 | 5 On the record | Every step / lands on a hash-chained record. / Change one byte, / and the pack fails. | Every *step* / *hash-chained* record / change one *byte* / the pack *fails* | Meridian's evidence pack, PASS; cut to Northwind's tampered pack, FAIL, on "fails" | "every step lands on a hash chain"; the audit chain demo |
| L6 | outro | Vyrox. / A person makes every call. | — | the end card: mark, "Vyrox Security", the line, "Request access at vyrox.dev" | the site's promise; the CTA |
