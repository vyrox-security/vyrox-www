/* =============================================================
   Footer: the last ask and the links. It doubles as the #access
   target every "Request access" button on the page scrolls to,
   so the final CTA lives here and says exactly what happens when
   you press it (it opens an email to us). This is also where the
   v0.1.0 release gets its one mention.
   ============================================================= */

import Image from "next/image";

const MAILTO =
  "mailto:hello@vyrox.dev?subject=Vyrox%20early%20access&body=Tell%20us%20about%20your%20team%20(MSSP%20or%20in-house)%20and%20which%20EDR%20you%20run%2C%20and%20we%27ll%20get%20you%20onboarded.";

const LINKS = [
  { label: "Docs", href: "https://docs.vyrox.dev" },
  { label: "GitHub", href: "https://github.com/vyrox-security" },
  { label: "Security disclosure", href: "https://vyrox.dev/.well-known/security.txt" },
  { label: "hello@vyrox.dev", href: "mailto:hello@vyrox.dev" },
  { label: "security@vyrox.dev", href: "mailto:security@vyrox.dev" },
];

/** Final CTA band, then one quiet row with the brand, the links and the release. */
export default function Footer() {
  return (
    <footer id="access" aria-labelledby="access-title">
      <div className="mx-auto max-w-[72rem] px-5 pb-24 pt-8 sm:px-8 lg:pb-32">
        <h2 id="access-title" className="max-w-[20ch] text-h3 sm:text-h2">
          Try it on your own alerts
        </h2>
        <p className="mt-4 max-w-[52ch] text-lead text-ink-2">
          Tell us whether you&apos;re an MSSP or an in-house team and which EDR you run. We&apos;ll set up a free
          30-day pilot on your real alerts.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={MAILTO} className="btn btn-primary">
            Request access
          </a>
          <a href="https://docs.vyrox.dev" className="btn btn-secondary">
            Read the docs
          </a>
        </div>
        <p className="mt-4 text-small text-ink-3">Request access opens an email to hello@vyrox.dev.</p>
      </div>

      <div className="mx-auto flex max-w-[72rem] flex-col gap-6 border-t border-line px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2.5">
          <Image src="/vyrox-mark.png" alt="" width={581} height={569} className="size-5 object-contain" />
          <p className="text-ui text-ink-2">© 2026 Vyrox Security. Current release v0.1.0.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LINKS.map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  className="rounded-control text-ui text-ink-2 underline-offset-4 transition-colors duration-150 ease-out hover:text-ink hover:underline"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
