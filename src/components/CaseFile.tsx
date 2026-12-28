/* =============================================================
   Case file: the dossier for the one alert the story follows.

   It starts mostly redacted and declassifies as you scroll: each
   part is blacked out until the story reaches the step that
   produces it, and the bar slides off when it does. Your
   decision lands on it as a rubber stamp, and the isolation step
   draws the host's link to the network being cut.

   Pure presentation of `stage` and `decision`; AlertStory owns
   both. It's aria-hidden because the steps beside it say the
   same things in words, in reading order, with the real buttons.
   ============================================================= */

import type { ReactNode } from "react";
import { CASE, type Decision } from "@/lib/story";

interface CaseFileProps {
  /** How far the story has got: 0 is the alert, 4 is the record. */
  stage: number;
  decision: Decision;
  /** How many audit entries exist so far. */
  entries: number;
}

/**
 * One redactable part of the file, under a small label. On a phone some
 * parts are hidden through className: the file is pinned over the top of the
 * screen there, so every line it keeps is a line the steps can't use.
 */
function Part({ open, label, children, className = "" }: { open: boolean; label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`case-part ${className}`} data-open={open}>
      <p className="case-label">{label}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

/** Text that sits under a redaction bar until its part opens. */
function R({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`redact ${className}`}>{children}</span>;
}

/** The sticky dossier: alert, verdict, decision stamp, action and record. */
export default function CaseFile({ stage, decision, entries }: CaseFileProps) {
  const decided = decision !== "pending";
  const isolated = decision === "approved";

  return (
    <div className="case" aria-hidden="true">
      <div className="case-head">
        <span className="font-mono">{CASE.id}</span>
        <span>{CASE.client}</span>
        <span className="ml-auto text-ink-3">Example data</span>
      </div>

      <Part open label={`${CASE.edr}, ${CASE.times.alert}`}>
        <p className="text-title">{CASE.title}</p>
        <dl className="case-data mt-4 max-lg:hidden">
          <dt>host</dt>
          <dd>{CASE.host}</dd>
          <dt>user</dt>
          <dd>{CASE.user}</dd>
          <dt>command</dt>
          <dd className="truncate">{CASE.command}</dd>
        </dl>
      </Part>

      <Part open={stage >= 1} label="Verdict">
        <p className="flex flex-wrap items-center gap-3">
          <R className="case-chip">{CASE.severity}</R>
          <R className="text-ink-2">{CASE.confidence}% confident</R>
        </p>
        <p className="mt-2 text-ui text-ink-2 max-lg:hidden">
          <R>{CASE.reason}</R>
        </p>
      </Part>

      <Part open={stage >= 2} label="Decision">
        {decided ? (
          // Rendered only once you decide, so @starting-style in the CSS
          // gives it the thump of a stamp coming down.
          <p className="stamp" data-decision={decision}>
            {decision === "approved" ? "Approved" : "Denied"}
            <span className="stamp-by">by you, {CASE.times.decision}</span>
          </p>
        ) : (
          <p className="flex items-center gap-2.5 text-ink-2">
            <span className="size-2 rounded-full bg-ember" />
            <R>Waiting for a person</R>
          </p>
        )}
      </Part>

      <Part open={stage >= 3} label="Action">
        {/* The cut waits for step 4 even if you approved earlier: the story
            shows the proxy acting when it gets there, not before. */}
        <div className="iso" data-isolated={isolated && stage >= 3}>
          <span className="iso-node">{CASE.host}</span>
          <span className="iso-link" />
          <span className="iso-node">network</span>
        </div>
        <p className="mt-2 text-ui text-ink-2">
          <R>
            {isolated
              ? `Isolated by the proxy, ${CASE.times.action}`
              : decided
                ? "No action. The proxy was never asked."
                : "Nothing happens until someone decides."}
          </R>
        </p>
      </Part>

      <Part open={stage >= 4} label="Record" className="max-lg:hidden">
        <p className="text-ui text-ink-2">
          <R>
            {entries} entries, each sealed with the hash of the last.
          </R>
        </p>
      </Part>
    </div>
  );
}
