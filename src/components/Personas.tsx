/* =============================================================
   Who it's for: the same product read from the two seats that
   buy it, an MSSP running many clients and a small in-house team
   doing its own triage. Two columns of plain prose split by a
   hairline, not cards: there is nothing to click inside them, so
   I don't dress them up as if there were.
   ============================================================= */

const AUDIENCES = [
  {
    title: "MSSPs and MDR providers",
    body: "One analyst can work alerts for many clients from a single queue, and every query is scoped to one client, so their data never mixes. When a client or their auditor asks what happened, you hand them a signed evidence pack of every alert, verdict, approval and action, which they can check without taking your word for it.",
  },
  {
    title: "Lean in-house teams",
    body: "If you own security and also work the alerts yourself, Vyrox takes the first pass and brings you only the ones that need a decision. You still approve every containment, you can roll it back, and the audit trail is there when someone asks what happened.",
  },
];

/** Two-column comparison of the two buyers; stacks on narrow screens. */
export default function Personas() {
  return (
    <section
      id="who"
      aria-labelledby="who-title"
      className="mx-auto max-w-[72rem] px-5 py-24 sm:px-8 lg:py-32"
    >
      <h2 id="who-title" className="text-h3 sm:text-h2">
        Who it&apos;s for
      </h2>
      <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-0 md:divide-x md:divide-line">
        {AUDIENCES.map((a, i) => (
          <div key={a.title} className={i === 0 ? "md:pr-10" : "md:pl-10"}>
            <h3 className="text-title">{a.title}</h3>
            <p className="mt-3 max-w-[60ch] text-lead text-ink-2">{a.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
