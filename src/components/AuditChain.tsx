"use client";

/* =============================================================
   Audit chain: "now try to change the record". The entries your
   decision just wrote, sealed with real SHA-256 in your browser,
   every line editable. Change one character and the chain breaks
   at exactly the next entry, the way the product's audit trail
   does, with the hashes re-decrypting as they change.

   It's the one claim on the page you can test instead of trust,
   so it does the real work: chain.ts hashes the same way the
   evidence pack verifier does, and nothing here is faked.

   AlertStory remounts this with key={decision}, so a new decision
   starts a fresh, untouched chain without any reset logic here.
   ============================================================= */

import { useEffect, useMemo, useState } from "react";
import DecryptedText from "@/components/reactbits/DecryptedText";
import { seal, verify, type SealedEntry, type Verification } from "@/lib/chain";
import { storyEntries, type Decision } from "@/lib/story";

/** First 8 and last 6 hex digits: enough to compare by eye, short enough to fit a phone. */
const short = (hash: string) => `${hash.slice(0, 8)}…${hash.slice(-6)}`;

/** A hash that scrambles and decrypts whenever its value changes. */
function Hash({ value }: { value: string }) {
  // Keyed by value, so a new hash remounts the text and replays the decrypt.
  return <DecryptedText key={value} text={short(value)} animateOn="view" sequential speed={18} encryptedClassName="text-ember" />;
}

interface AuditChainProps {
  decision: Decision;
}

/** The editable, live-verified hash chain for the story's alert. */
export default function AuditChain({ decision }: AuditChainProps) {
  const entries = useMemo(() => storyEntries(decision), [decision]);
  const [drafts, setDrafts] = useState(() => entries.map((e) => e.payload));
  const [sealed, setSealed] = useState<SealedEntry[] | null>(null);
  const [check, setCheck] = useState<Verification | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Seal once per mount. The `live` flag drops a late result if the
  // component has already been swapped out for another decision.
  useEffect(() => {
    let live = true;
    seal(entries)
      .then((s) => live && setSealed(s))
      .catch((err: unknown) => live && setError(err instanceof Error ? err.message : String(err)));
    return () => {
      live = false;
    };
  }, [entries]);

  // Re-verify on every keystroke. Hashing a few short strings takes well
  // under a millisecond, so there's nothing to debounce.
  useEffect(() => {
    if (!sealed) return;
    let live = true;
    verify(sealed, drafts)
      .then((v) => live && setCheck(v))
      .catch((err: unknown) => live && setError(err instanceof Error ? err.message : String(err)));
    return () => {
      live = false;
    };
  }, [sealed, drafts]);

  const brokenAt = check?.brokenAt ?? null;
  const n = entries.length;
  const edited = drafts.some((d, i) => d !== entries[i].payload);

  let status: string;
  if (error) status = `This browser won't hash on this page (${error}). Open the site over https to try it.`;
  else if (!check) status = "Sealing the chain…";
  else if (brokenAt === null) status = `Intact. All ${n} entries verify, and the last one matches the signed pack.`;
  else if (brokenAt < n)
    status = `Broken at entry ${brokenAt + 1}. It recorded entry ${brokenAt}'s hash, and entry ${brokenAt} no longer has it.`;
  else status = `Broken at the seal. Entry ${n} no longer matches the hash the pack was signed over.`;

  return (
    <div className="mt-12">
      <p role="status" className="chain-status" data-ok={!error && brokenAt === null && !!check}>
        {status}
      </p>

      <ol className="chain mt-8">
        {entries.map((e, i) => {
          const linkBroken = brokenAt !== null && i === brokenAt;
          const hash = check?.hashes[i];
          return (
            <li key={e.type} className="chain-entry" data-broken={linkBroken} data-after={brokenAt !== null && i > brokenAt}>
              <div className="chain-meta">
                <span className="chain-index">{i + 1}</span>
                <span className="font-mono text-small text-ink-3">{e.time}</span>
                <span className="font-mono text-small text-ink-2">{e.type}</span>
              </div>
              {/* A textarea, not an input, so a long payload wraps instead of
                  hiding off the edge of a phone; field-sizing in the CSS
                  grows it to fit, one row when it fits on one. */}
              <textarea
                rows={1}
                className="chain-input"
                value={drafts[i]}
                spellCheck={false}
                aria-label={`Entry ${i + 1}, ${e.type}`}
                onChange={(ev) => {
                  const value = ev.target.value;
                  setDrafts((d) => d.map((x, j) => (j === i ? value : x)));
                }}
              />
              <dl className="chain-hashes">
                <dt>prev</dt>
                <dd>{sealed ? short(sealed[i].prev) : "…"}</dd>
                <dt>hash</dt>
                <dd data-changed={!!sealed && !!hash && hash !== sealed[i].hash}>{hash ? <Hash value={hash} /> : "…"}</dd>
              </dl>
              {linkBroken && (
                <p className="chain-break">
                  Expected entry {i}&apos;s hash {sealed && short(sealed[i].prev)}, found {check && short(check.hashes[i - 1])}
                </p>
              )}
            </li>
          );
        })}

        {decision === "pending" && (
          <li className="chain-entry chain-ghost">
            <div className="chain-meta">
              <span className="chain-index">{n + 1}</span>
              <span className="font-mono text-small text-ink-3">waiting</span>
            </div>
            <p className="text-ink-3">Your decision will be the next entry.</p>
          </li>
        )}

        <li className="chain-seal" data-broken={brokenAt === n}>
          <span className="font-mono text-small text-ink-3">pack.signature</span>
          <span className="text-ui text-ink-2">
            {sealed ? <>Signed over entry {n}&apos;s hash, {short(sealed[n - 1].hash)}</> : "…"}
          </span>
        </li>
      </ol>

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!edited}
          onClick={() => setDrafts(entries.map((e) => e.payload))}
        >
          Put it back
        </button>
        <p className="text-small text-ink-3">Your clients run this same check offline with our open-source verifier.</p>
      </div>
    </div>
  );
}
