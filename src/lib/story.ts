/* =============================================================
   The one alert the landing page walks you through, and the
   audit entries it writes for each decision you can make.

   Example data with a made-up client (Meridian Health is the
   same mock tenant the console uses). Every step matches the real
   pipeline as documented in vyrox-docs; only the names and times
   are invented.
   ============================================================= */

import type { Entry } from "@/lib/chain";

export type Decision = "pending" | "approved" | "denied";

export const CASE = {
  id: "VX-2291",
  client: "Meridian Health",
  edr: "CrowdStrike Falcon",
  title: "Encoded PowerShell on a finance laptop",
  host: "fin-ws-014",
  user: "a.ross",
  command: "powershell.exe -nop -w hidden -enc JABjAGwAaQBlAG4AdAA9AE4AZQB3AC0A",
  severity: "Critical",
  confidence: 94,
  reason: "Pulls a remote script and reads LSASS memory. Likely credential theft.",
  times: {
    alert: "10:41:07",
    verdict: "10:41:08",
    decision: "10:41:32",
    action: "10:41:33",
    pack: "10:41:34",
  },
} as const;

/**
 * The audit entries that exist once you've made `decision`. Entries only
 * appear when the thing they record has happened, so while the decision is
 * pending the chain is two entries long.
 */
export function storyEntries(decision: Decision): Entry[] {
  const t = CASE.times;
  const entries: Entry[] = [
    { time: t.alert, type: "alert.received", payload: `${CASE.edr}: encoded PowerShell on ${CASE.host}` },
    { time: t.verdict, type: "triage.verdict", payload: "critical, 0.94, likely credential theft" },
  ];
  if (decision === "approved") {
    entries.push(
      { time: t.decision, type: "decision.approved", payload: `isolate ${CASE.host}, approved by you` },
      { time: t.action, type: "action.isolated", payload: `proxy isolated ${CASE.host} through ${CASE.edr}` },
      { time: t.pack, type: "pack.signed", payload: `evidence pack signed for ${CASE.client}` },
    );
  } else if (decision === "denied") {
    entries.push(
      { time: t.decision, type: "decision.denied", payload: `isolate ${CASE.host}, denied by you` },
      { time: t.pack, type: "pack.signed", payload: `evidence pack signed for ${CASE.client}` },
    );
  }
  return entries;
}
