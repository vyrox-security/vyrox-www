/* =============================================================
   The five steps every alert goes through, in order, as the
   hero's row of dotted icons. One word each; the story below the
   hero tells each step in full.

   The order matches the pipeline as documented in vyrox-docs.
   ============================================================= */

import { FileLock, Inbox, ListFilter, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react";

export interface PipelineStep {
  Icon: LucideIcon;
  label: string;
}

export const PIPELINE: readonly PipelineStep[] = [
  { Icon: Inbox, label: "Alert" },
  { Icon: ListFilter, label: "Triage" },
  { Icon: UserCheck, label: "Approve" },
  { Icon: ShieldCheck, label: "Act" },
  { Icon: FileLock, label: "Record" },
];

/** Props that turn any lucide stroke into a dotted line: a zero-length dash with round caps is a dot. */
export const DOTTED = { strokeDasharray: "0 2.6", strokeLinecap: "round" } as const;
