/* =============================================================
   The alert the How it works video follows, and the audit
   entries it writes, for the record section under the video.

   Example data from the console's mock tenant (Meridian Health),
   so the entries match what the video shows: the same alert, the
   same host, the same analyst approving the same action. Every
   step matches the real pipeline as documented in vyrox-docs;
   only the names and times are invented.
   ============================================================= */

import type { Entry } from "@/lib/chain";

const HOST = "MERIDIAN-DC-02";
const EDR = "CrowdStrike Falcon";

/** The entries the alert writes, from the moment it lands to the signed pack. */
export const STORY_ENTRIES: readonly Entry[] = [
  { time: "11:03:12", type: "alert.received", payload: `${EDR}: LSASS memory read on ${HOST}` },
  { time: "11:03:13", type: "triage.verdict", payload: "critical, 0.94, credential dumping (mimikatz)" },
  { time: "11:04:40", type: "decision.approved", payload: `isolate ${HOST}, approved by r.mehta` },
  { time: "11:04:41", type: "action.isolated", payload: `proxy isolated ${HOST} through ${EDR}` },
  { time: "11:04:42", type: "pack.signed", payload: "evidence pack signed for Meridian Health" },
];
