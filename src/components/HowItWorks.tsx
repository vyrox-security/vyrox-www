/* =============================================================
   How it works: what happens to one alert, start to finish.

   This is the only numbered list on the page, and it is numbered
   because the steps really do run in this order. I render it as
   an <ol> so the order lives in the markup; the digits are just
   the visual echo of that, so they're hidden from screen readers
   to avoid hearing every number twice.
   ============================================================= */

// Each claim here matches the pipeline as documented in vyrox-docs.
const STEPS = [
  {
    title: "An alert arrives",
    body: "Your EDR sends the alert to Vyrox. We check its signature, put it into one common format and file it under the right client. CrowdStrike Falcon, SentinelOne, Microsoft Defender for Endpoint and a generic JSON webhook are supported.",
  },
  {
    title: "Rules first, then a model",
    body: "Deterministic rules score every alert. Only the ones the rules can't settle go to a language model, which writes a verdict and its reasoning but has no way to act. Critical and high verdicts go to a person.",
  },
  {
    title: "A person approves",
    body: "Your analyst sees the verdict, the reasoning and the proposed action, then approves, denies or investigates. The model can't trigger containment. Only that click can.",
  },
  {
    title: "The proxy acts, and can undo it",
    body: "The approved action is signed and sent to the open-source Rust proxy. It checks the signature, rejects replays and calls your EDR. If the action needs reversing, the proxy rolls it back the same way.",
  },
  {
    title: "Everything goes on the record",
    body: "Each step is appended to a SHA-256 hash-chained audit trail. Export a signed evidence pack for any client and date range, and anyone can verify it offline.",
  },
];

/** The five-step pipeline: heading pinned on the left on wide screens, the steps on the right. */
export default function HowItWorks() {
  return (
    <section
      id="how"
      aria-labelledby="how-title"
      className="mx-auto grid max-w-[72rem] gap-10 px-5 py-24 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:py-32"
    >
      <div className="lg:sticky lg:top-28 lg:self-start">
        <h2 id="how-title" className="text-h3 sm:text-h2">
          What happens to an alert
        </h2>
        <p className="mt-4 max-w-[36ch] text-lead text-ink-2">
          Every alert from every client goes through the same five steps.
        </p>
      </div>

      <ol>
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-baseline gap-x-3 border-t border-line py-7 first:border-0 first:pt-0"
          >
            <span aria-hidden="true" className="text-title tabular-nums text-ink-3">
              {i + 1}
            </span>
            <div>
              <h3 className="text-lead font-bold">{s.title}</h3>
              <p className="mt-2 max-w-[60ch] text-ink-2">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
