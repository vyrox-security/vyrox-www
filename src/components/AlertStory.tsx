/* =============================================================
   Alert story: everything between the hero and the pilot.

   How it works (#how) is a 39-second walk through the real
   console on sample data: an alert lands, rules and a model sort
   it, a person approves, the proxy acts, and every step lands on
   the record. video/ builds it from one script, so the words and
   the cuts can't disagree.

   Then the record (#record) hands you the audit trail that same
   alert wrote, and lets you try to change it.
   ============================================================= */

import AuditChain from "@/components/AuditChain";
import DemoVideo from "@/components/DemoVideo";

/** The demo video (#how) and the editable audit chain (#record). */
export default function AlertStory() {
  return (
    <>
      <section id="how" aria-labelledby="how-title" className="mx-auto max-w-[76rem] px-5 pt-24 sm:px-8 lg:pt-36">
        <h2 id="how-title" className="max-w-[18ch] text-balance text-h2">
          Five steps. One of them is yours.
        </h2>
        <p className="mt-4 max-w-[48ch] text-pretty text-lead text-ink-2">
          Rules and a model sort every alert. Nothing touches a host until your analyst approves, and every step lands on
          a record your clients can verify.
        </p>
        <DemoVideo />
      </section>

      <section id="record" aria-labelledby="record-title" className="mx-auto max-w-[76rem] px-5 py-24 sm:px-8 lg:py-36">
        <h2 id="record-title" className="max-w-[18ch] text-balance text-h2">
          Now try to change the record.
        </h2>
        <p className="mt-4 max-w-[48ch] text-lead text-ink-2">
          Each entry stores the SHA-256 hash of the one before it, and the signed pack covers the last. Edit any line.
        </p>
        <AuditChain />
      </section>
    </>
  );
}
