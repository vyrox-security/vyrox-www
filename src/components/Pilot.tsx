/* =============================================================
   Pilot: the offer, printed. The free 30-day design-partner
   pilot comes out of a slot as a paper receipt as you scroll to
   it: bone paper on the void, the one light object on the page,
   ending in a total of $0.00. It's the last thing you read, so it
   should be the easiest to remember.

   There is no public price list yet, and this section must not
   imply one: the receipt says pricing is set with you after.

   It doubles as the #access target every "Request access" button
   scrolls to, and that button says exactly what happens when you
   press it (it opens an email to us). The print-out motion is a
   CSS scroll-driven animation in globals.css; without it, or with
   reduced motion, the receipt is simply there.
   ============================================================= */

import MagneticButton from "@/components/MagneticButton";

const MAILTO =
  "mailto:hello@vyrox.dev?subject=Vyrox%20early%20access&body=Tell%20us%20about%20your%20team%20(MSSP%20or%20in-house)%20and%20which%20EDR%20you%20run%2C%20and%20we%27ll%20get%20you%20onboarded.";

const LINES: readonly [string, string][] = [
  ["Term", "30 days"],
  ["Runs on", "your EDRs, real alerts"],
  ["Containment", "approved by a person"],
  ["Evidence pack", "yours to keep"],
  ["Pricing", "agreed with you"],
];

// Bar widths for the barcode, in px. Decorative, so any fixed pattern does;
// fixed rather than random so server and client render the same markup.
const BARS = [2, 1, 3, 1, 1, 2, 4, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 2, 1, 4, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 4, 1, 1, 2];

/** The final section: the ask on the left, the printed pilot receipt on the right. */
export default function Pilot() {
  return (
    <section id="access" aria-labelledby="access-title" className="mx-auto max-w-[76rem] px-5 pb-28 pt-12 sm:px-8 lg:pb-40">
      <div className="grid items-start gap-16 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-24">
        <div className="lg:pt-20">
          <h2 id="access-title" className="max-w-[14ch] text-balance text-h2">
            Start with a free pilot.
          </h2>
          <p className="mt-5 max-w-[36ch] text-pretty text-lead text-ink-2">
            For MSSPs running many clients, and lean teams running their own. Tell us your EDR and we&apos;ll set it up.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
            <MagneticButton href={MAILTO} className="btn btn-primary">
              Request access
            </MagneticButton>
            <a href="https://docs.vyrox.dev" className="link-quiet">
              Read the docs
            </a>
          </div>
          <p className="mt-5 text-small text-ink-3">Request access opens an email to hello@vyrox.dev.</p>
        </div>

        <figure className="receipt-printer justify-self-center lg:justify-self-end">
          <div className="receipt-window">
            <div className="receipt">
              <p className="text-center font-bold tracking-[0.2em]">VYROX SECURITY</p>
              <p className="text-center">Design-partner pilot</p>
              <hr className="receipt-rule" />
              <dl className="flex flex-col gap-2">
                {LINES.map(([label, value]) => (
                  <div key={label} className="flex items-baseline gap-2">
                    <dt className="shrink-0">{label}</dt>
                    <span aria-hidden="true" className="receipt-leader" />
                    <dd className="text-right">{value}</dd>
                  </div>
                ))}
              </dl>
              <hr className="receipt-rule" />
              <p className="flex items-baseline justify-between font-bold">
                <span>Total today</span>
                <span className="text-[1.6em]">$0.00</span>
              </p>
              <hr className="receipt-rule" />
              <div aria-hidden="true" className="flex h-12 items-stretch justify-center gap-[2px]">
                {BARS.map((w, i) => (
                  <span key={i} className="bg-current" style={{ width: w }} />
                ))}
              </div>
              <p className="mt-3 text-center">No card. No commitment.</p>
            </div>
          </div>
          <figcaption className="sr-only">
            The pilot: 30 days on your own EDRs and real alerts, every containment approved by a person, an evidence pack
            you keep, pricing agreed with you afterwards. Total today: nothing.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
