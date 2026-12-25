/* =============================================================
   Pricing: the free 30-day design-partner pilot. There is no
   public price list yet, and this section must not imply one.
   The offer and every included item are the same facts the page
   has always stated; I've only reworded the two items that were
   written as three-beat slogans and restyled the panel.
   ============================================================= */

import { Check } from "lucide-react";

const INCLUDED = [
  "Runs on your own EDRs and tenants, with your real alerts",
  "Triage and human-approved containment from day one",
  "An owned, SHA-256 evidence pack you keep",
  "No credit card and no commitment; cancel at any time",
];

/** The pilot offer in one content panel: the offer on the left, what it includes on the right. */
export default function Pricing() {
  return (
    <section
      id="pricing"
      aria-labelledby="pricing-title"
      className="mx-auto max-w-[72rem] px-5 py-24 sm:px-8 lg:py-32"
    >
      <h2 id="pricing-title" className="text-h3 sm:text-h2">
        Start with a free 30-day pilot
      </h2>
      <p className="mt-4 max-w-[60ch] text-lead text-ink-2">
        We&apos;re onboarding design partners and aren&apos;t publishing a price list yet. Run Vyrox on your own
        EDR alerts for 30 days, free. Afterwards we set pricing with you, scaled to your environment.
      </p>

      {/* A content panel, so translucent-solid with a hairline and no blur or
          shadow; the glass treatment is reserved for the nav and hero. */}
      <div className="mt-12 grid overflow-hidden rounded-panel border border-line bg-surface lg:grid-cols-2">
        <div className="p-6 sm:p-10">
          <h3 className="text-title">Design-partner pilot</h3>
          <p className="mt-5 flex items-baseline gap-2">
            <span className="text-h2">Free</span>
            <span className="text-lead text-ink-2">for 30 days</span>
          </p>
          <p className="mt-4 max-w-[46ch] text-ink-2">
            Bring the EDRs you already run. We triage, you approve, and you keep the audit trail whether you
            continue or not.
          </p>
          <a href="#access" className="btn btn-primary mt-8">
            Request access
          </a>
        </div>

        <div className="border-t border-line p-6 sm:p-10 lg:border-l lg:border-t-0">
          <h3 className="text-lead font-bold">The pilot includes</h3>
          <ul className="mt-5 flex flex-col gap-3.5">
            {INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-3 text-ink-2">
                <Check className="mt-1 size-4 shrink-0 text-ink" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="mt-6 max-w-[72ch] text-ui text-ink-3">
        Every engagement includes the owned SHA-256 audit trail. Pricing is set with design partners and
        scales with your book.
      </p>
    </section>
  );
}
