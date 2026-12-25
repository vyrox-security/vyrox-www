/* =============================================================
   Vyrox console mock-ups for the marketing site.

   In-DOM reproductions of two real console screens, the work
   queue and an evidence-pack check, restyled as the frosted panes
   the hero layers on top of each other. Pure presentation: no
   hooks, no browser APIs, so the hero can stay the only client
   code that touches them.

   The data is example data and the clients are made up; the hero
   says so in a caption under the panes. Each pane is exposed to
   assistive tech as one labelled image, because the rows are a
   picture of the product, not content anyone should tab through.
   ============================================================= */

import Image from "next/image";
import type { ReactNode } from "react";
import { CircleCheck, OctagonAlert, TriangleAlert, type LucideIcon } from "lucide-react";

type Verdict = "critical" | "high" | "benign";
type QueueStatus = "pending" | "closed";

interface QueueRow {
  id: string;
  client: string;
  title: string;
  verdict: Verdict;
  confidence: number;
  status: QueueStatus;
}

/* Severity never rides on colour alone: every verdict carries its own icon
   shape and a word, same rule the console follows. The class strings are
   written out in full so Tailwind's scanner can see them. */
const VERDICT: Record<Verdict, { label: string; icon: LucideIcon; tone: string }> = {
  critical: { label: "Critical", icon: OctagonAlert, tone: "bg-critical-bg text-critical" },
  high: { label: "High", icon: TriangleAlert, tone: "bg-high-bg text-high" },
  benign: { label: "Benign", icon: CircleCheck, tone: "bg-benign-bg text-benign" },
};

const STATUS: Record<QueueStatus, string> = {
  pending: "Needs approval",
  closed: "Closed by rules",
};

// Mirrors the console's mock fixtures, with the client names kept fictional.
const QUEUE_ROWS: QueueRow[] = [
  { id: "alr_0xC1", client: "Meridian Health", title: "Credential dumping via LSASS access", verdict: "critical", confidence: 0.94, status: "pending" },
  { id: "alr_0xC3", client: "Northwind Capital", title: "Lateral movement over SMB", verdict: "high", confidence: 0.77, status: "pending" },
  { id: "alr_0xC2", client: "Meridian Health", title: "Encoded PowerShell on a domain controller", verdict: "high", confidence: 0.81, status: "pending" },
  { id: "alr_0xC5", client: "Northwind Capital", title: "nmap scan", verdict: "benign", confidence: 0.88, status: "closed" },
];

// The tail of one client's audit chain: what happened, and the hash that pins it.
const CHAIN = [
  { label: "Alert received", hash: "a4f1c9e2b7d8" },
  { label: "Verdict: critical", hash: "0631f5ac24e9" },
  { label: "Approved by r.mehta", hash: "018b7c3d6e5f" },
  { label: "Host isolated", hash: "4a2b1c0d9e8f" },
];

/**
 * Frosted window chrome shared by both panes: the V mark, a route in mono,
 * then the body. The pane is also a container-query root, so the queue table
 * can drop columns based on how wide the pane really is (it sits in a column
 * on desktop and full-bleed on a phone), not on the viewport.
 */
function Pane({ route, label, children }: { route: string; label: string; children: ReactNode }) {
  return (
    <div role="img" aria-label={label} className="glass @container overflow-hidden rounded-pane">
      <div className="flex h-10 items-center gap-2.5 border-b border-line px-4">
        <Image src="/vyrox-mark.png" alt="" width={581} height={569} className="size-4 shrink-0 object-contain" />
        <span className="truncate font-mono text-small text-ink-3">{route}</span>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

/** Verdict tag: tinted background, severity colour, its own icon, and the word. */
function VerdictChip({ v }: { v: Verdict }) {
  const { label, icon: Icon, tone } = VERDICT[v];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-tag px-1.5 py-0.5 text-small font-bold ${tone}`}>
      <Icon className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}

/**
 * The cross-client work queue. Columns fall away as the pane narrows:
 * status below 24rem, client below 28rem, confidence below 32rem. The alert
 * and its verdict always stay, because together they are the point.
 */
export function QueueWindow() {
  const waiting = QUEUE_ROWS.filter((r) => r.status === "pending").length;
  return (
    <Pane
      route="console.vyrox.dev/queue"
      label="Example Vyrox work queue with alerts from two made-up clients: one critical and two high alerts waiting for a person to approve, and a benign scan closed by the rules."
    >
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-ui font-bold">Work queue</span>
        <span className="text-small text-ink-3">{waiting} need approval</span>
      </div>
      <table className="w-full border-collapse text-left text-ui">
        <thead className="text-small text-ink-3">
          <tr className="border-b border-line">
            <th className="hidden py-2 pr-3 font-normal @md:table-cell">Client</th>
            <th className="py-2 pr-3 font-normal">Alert</th>
            <th className="py-2 pr-3 font-normal">Verdict</th>
            <th className="hidden py-2 pr-3 font-normal @lg:table-cell">Confidence</th>
            <th className="hidden py-2 font-normal @sm:table-cell">Status</th>
          </tr>
        </thead>
        <tbody>
          {QUEUE_ROWS.map((r) => (
            <tr key={r.id} className="border-b border-line last:border-0">
              <td className="hidden whitespace-nowrap py-2.5 pr-3 text-ink-2 @md:table-cell">{r.client}</td>
              <td className="py-2.5 pr-3 font-bold">{r.title}</td>
              <td className="py-2.5 pr-3">
                <VerdictChip v={r.verdict} />
              </td>
              <td className="hidden py-2.5 pr-3 tabular-nums text-ink-2 @lg:table-cell">
                {Math.round(r.confidence * 100)}%
              </td>
              <td
                className={`hidden whitespace-nowrap py-2.5 @sm:table-cell ${
                  r.status === "pending" ? "font-bold" : "text-ink-3"
                }`}
              >
                {STATUS[r.status]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Pane>
  );
}

/**
 * The evidence-pack check: the verification result on top, then the last few
 * links of the hash chain it just re-computed. Small on purpose; in the hero
 * it lands over the corner of the queue, so you see the alert and the proof
 * of what was done about it at once.
 */
export function EvidenceWindow() {
  return (
    <Pane
      route="evidence/meridian-health"
      label="Example evidence pack check for a made-up client: 44 records re-hashed, the chain is unbroken and the signature is valid."
    >
      <div className="flex items-start gap-3 rounded-control bg-pass-bg p-3">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-pass" />
        <div>
          <p className="font-bold text-pass">Evidence pack verified</p>
          <p className="text-small text-ink-2">44 records re-hashed. Chain unbroken, signature valid.</p>
        </div>
      </div>
      <ol className="mt-3">
        {CHAIN.map((n) => (
          <li key={n.hash} className="flex items-baseline justify-between gap-3 py-1 text-small">
            <span className="text-ink-2">{n.label}</span>
            <span className="font-mono text-ink-3">{n.hash}</span>
          </li>
        ))}
      </ol>
    </Pane>
  );
}
