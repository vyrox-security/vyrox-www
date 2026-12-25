/* =============================================================
   Trust: what a buyer can check for themselves.

   I'm deliberately honest about the open-core split here. The
   detection rules are private (vyrox-heuristics is not public),
   so I don't claim they're inspectable. What is open is the code
   that acts on customer hosts and the tooling that proves what
   happened: the MIT proxy, the MIT simulator, the hash-chain spec
   and the offline verifier that ships with each evidence pack.
   ============================================================= */

const FACTS = [
  {
    title: "Open source where it touches your hosts",
    body: "The Rust proxy that carries out containment is MIT licensed, so you can read the code that isolates your machines. The alert simulator is MIT licensed too, so you can replay signed alerts against a local copy.",
  },
  {
    title: "An audit trail that shows tampering",
    body: "Every entry carries the SHA-256 hash of the one before it. Change a single byte anywhere and the chain breaks at exactly that point.",
  },
  {
    title: "Evidence packs you can verify offline",
    body: "Each pack is signed and comes with a small open-source script that re-hashes the chain and checks the signature, with no Vyrox software involved.",
  },
];

/** Heading and a short framing line, then the three checkable facts side by side on wide screens. */
export default function TrustModel() {
  return (
    <section
      id="trust"
      aria-labelledby="trust-title"
      className="mx-auto max-w-[72rem] px-5 py-24 sm:px-8 lg:py-32"
    >
      <h2 id="trust-title" className="text-h3 sm:text-h2">
        What you can check yourself
      </h2>
      <p className="mt-4 max-w-[52ch] text-lead text-ink-2">
        Our detection rules stay private. The code that acts on your hosts, and the tools that prove what
        happened, are open.
      </p>

      <div className="mt-12 grid gap-10 lg:grid-cols-3 lg:gap-12">
        {FACTS.map((f) => (
          <div key={f.title} className="border-t border-line pt-6">
            <h3 className="text-lead font-bold">{f.title}</h3>
            <p className="mt-2 max-w-[60ch] text-ink-2">{f.body}</p>
          </div>
        ))}
      </div>

      <a
        href="https://github.com/vyrox-security/vyrox-proxy"
        className="mt-12 inline-block rounded-control font-bold text-action underline underline-offset-4 transition-colors duration-150 ease-out hover:text-action-hover"
      >
        Read the proxy source on GitHub
      </a>
    </section>
  );
}
